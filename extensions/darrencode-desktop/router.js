'use strict';
/* StyxRouter on a PC. The phone's server.js owns this job there; here the
   extension host does it, under the same rules and the same control files
   (~/.darrencode/child-control/styxrouter.*), so the Styx Router panel's
   Restart button works unchanged:
     - anything already answering on the port is adopted, never replaced;
     - a port that is held but silent is left alone, nothing is killed;
     - <key>.paused stops respawning, <key>.start asks for a start.
   The router is detached, so reloading a window does not restart it. */
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const KEY = 'styxrouter';
const PORT = 20128;
const LOCK_STALE_MS = 30000;

function createRouter(deps) {
    const home = deps.home || os.homedir();
    const port = deps.port || PORT;
    const log = deps.log || (() => {});
    const dir = path.join(home, '.darrencode', 'child-control');
    const file = (name) => path.join(dir, KEY + '.' + name);
    const prefix = path.join(home, '.local');
    const shims = path.join(home, '.darrencode', 'runtime');
    const pkgDir = path.join(prefix, process.platform === 'win32' ? 'node_modules' : 'lib/node_modules', 'styx-router');
    const entry = path.join(pkgDir, 'app', 'custom-server.js');
    let failures = 0, nextTry = 0, busy = false, child = null;

    /* packages' own install scripts call `node`; a PC may not have it. */
    function runtimeEnv(extra) {
        fs.mkdirSync(shims, { recursive: true });
        if (process.platform === 'win32') {
            fs.writeFileSync(path.join(shims, 'node.cmd'),
                '@echo off\r\nset ELECTRON_RUN_AS_NODE=1\r\n"' + process.execPath + '" %*\r\n');
        }
        const env = Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }, extra);
        for (const k of Object.keys(env)) {
            if (/^(NODE_OPTIONS|VSCODE_.*|ELECTRON_NO_ATTACH_CONSOLE)$/.test(k)) { delete env[k]; }
        }
        const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
        env[key] = [env[key], prefix, shims].filter(Boolean).join(path.delimiter);
        return env;
    }
    function probe() {
        return new Promise((resolve) => {
            let settled = false;
            const done = (v) => { if (!settled) { settled = true; resolve(v); } };
            const req = http.get({ host: '127.0.0.1', port, path: '/v1/models', timeout: 2500 }, (res) => {
                res.resume(); done('healthy');
            });
            req.once('timeout', () => { req.destroy(); done('silent'); });
            req.once('error', (e) => done(e.code === 'ECONNREFUSED' ? 'free' : 'silent'));
        });
    }
    function alive(pid) {
        if (!Number.isInteger(pid) || pid <= 0) { return false; }
        try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
    }
    function state() { try { return JSON.parse(fs.readFileSync(file('state.json'), 'utf8')); } catch (e) { return null; } }
    function writeState(patch) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file('state.json'), JSON.stringify(Object.assign({
            name: KEY, port, pid: null, running: false, adopted: false, ownerPid: null, restarts: failures,
            lastError: '', paused: fs.existsSync(file('paused')), updatedAt: new Date().toISOString()
        }, patch)) + '\n');
    }
    /* Several windows run this at once; one creates the lock and starts it. */
    function lock() {
        fs.mkdirSync(dir, { recursive: true });
        for (let i = 0; i < 2; i++) {
            try { fs.writeFileSync(file('lock'), JSON.stringify({ pid: process.pid, at: Date.now() }), { flag: 'wx' }); return true; }
            catch (e) {
                if (e.code !== 'EEXIST') { return false; }
                let owner = null;
                try { owner = JSON.parse(fs.readFileSync(file('lock'), 'utf8')); } catch (x) { /* unreadable: stale */ }
                const installing = owner && owner.installing && alive(owner.pid);
                if (owner && alive(owner.pid) && (installing || Date.now() - owner.at < LOCK_STALE_MS)) { return false; }
                try { fs.unlinkSync(file('lock')); } catch (x) { return false; }
            }
        }
        return false;
    }
    function unlock() {
        try {
            if (JSON.parse(fs.readFileSync(file('lock'), 'utf8')).pid === process.pid) { fs.unlinkSync(file('lock')); }
        } catch (e) { /* already gone */ }
    }
    function installed() {
        return fs.existsSync(entry) && fs.existsSync(path.join(pkgDir, 'app', '.next-cli-build', 'BUILD_ID'));
    }
    function install() {
        const npm = path.join(deps.appRoot, 'darrencode', 'npm', 'bin', 'npm-cli.js');
        if (!fs.existsSync(npm)) { return Promise.resolve('the bundled npm is missing from this build'); }
        fs.writeFileSync(file('lock'), JSON.stringify({ pid: process.pid, at: Date.now(), installing: true }));
        return new Promise((resolve) => {
            let tail = '';
            const p = spawn(process.execPath, [npm, 'install', '-g', '--prefix', prefix, '--no-audit', '--no-fund',
                '--progress=false', 'styx-router@' + (deps.version || 'latest')], { env: runtimeEnv(), windowsHide: true });
            const keep = (c) => { tail = (tail + c).slice(-3000); };
            p.stdout.on('data', keep); p.stderr.on('data', keep);
            const timer = setTimeout(() => p.kill(), 600000);
            p.once('error', (e) => { clearTimeout(timer); resolve(e.message); });
            p.once('close', (code) => {
                clearTimeout(timer);
                log('npm install styx-router: exit ' + code + '\n' + tail);
                resolve(code === 0 && installed() ? '' : 'npm exited ' + code);
            });
        });
    }
    /* Its own folder, never another router's: ~/.9router belongs to 9Router. */
    function start() {
        const data = process.env.DATA_DIR || path.join(home, '.styx-router');
        fs.mkdirSync(data, { recursive: true });
        const out = fs.openSync(path.join(data, 'launcher.log'), 'a');
        const mb = Math.max(256, Math.min(1024, Math.floor(os.totalmem() / 1048576 / 8)));
        child = spawn(process.execPath, ['--max-old-space-size=' + mb, entry], {
            cwd: path.dirname(entry), detached: true, windowsHide: true, stdio: ['ignore', out, out],
            env: runtimeEnv({ PORT: String(port), HOST: '127.0.0.1', HOSTNAME: '127.0.0.1', DATA_DIR: data,
                NODE_PATH: path.join(pkgDir, 'app', 'node_modules') })
        });
        fs.closeSync(out);
        child.once('error', (e) => log('router could not start: ' + e.message));
        child.unref();
        writeState({ pid: child.pid, running: true });
        return child.pid;
    }
    /* Returns answering | started | paused | busy | held | failed: <why>. */
    async function ensure(onInstall) {
        if (fs.existsSync(file('paused'))) { return 'paused'; }
        if (busy) { return 'busy'; }
        busy = true;
        try {
            const h = await probe();
            if (h === 'healthy') {
                failures = 0;
                const s = state();
                if (!s || !s.running || !alive(s.pid)) { writeState({ running: true, adopted: true }); }
                return 'answering';
            }
            if (h === 'silent') {
                writeState({ lastError: 'port ' + port + ' is held by a process that does not answer' });
                return 'held';
            }
            if (Date.now() < nextTry) { return 'busy'; }
            if (!lock()) { return 'busy'; }
            try {
                if (!installed()) {
                    if (onInstall) { onInstall(); }
                    const error = await install();
                    if (error) { return fail(error); }
                }
                const pid = start();
                for (let i = 0; i < 60; i++) {
                    await new Promise((r) => setTimeout(r, 1000));
                    if (await probe() === 'healthy') { failures = 0; return 'started'; }
                    if (!alive(pid)) { return fail('the router exited; see launcher.log in ~/.styx-router'); }
                }
                return fail('the router did not answer within a minute');
            } finally { unlock(); }
        } catch (e) { return fail(e.message); } finally { busy = false; }
    }
    function fail(why) {
        failures += 1;
        nextTry = Date.now() + Math.min(600000, 15000 * Math.pow(2, failures));
        writeState({ lastError: why });
        log('router: ' + why);
        return 'failed: ' + why;
    }
    let ticks = 0;
    async function tick(enabled) {
        ticks += 1;
        if (fs.existsSync(file('start'))) {
            try { fs.unlinkSync(file('start')); } catch (e) { return; }
            nextTry = 0;
            await ensure();
        } else if (enabled && ticks % 15 === 0) { await ensure(); }
    }
    return { ensure, tick, probe, installed, file, retryNow: () => { nextTry = 0; } };
}
module.exports = { createRouter };
