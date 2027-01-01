// Opens the packaged app with a clean profile and fails unless the workbench is
// really drawn: node scripts/check-window.mjs <DarrenCode.exe> <screenshot.png>
// Brightness cannot tell: a healthy Dark Modern window is about 95% near-black.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [exe, shot] = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dcwin-')), port = 9400 + Math.floor(Math.random() * 400);
const env = { ...process.env, USERPROFILE: tmp, HOME: tmp }; delete env.ELECTRON_RUN_AS_NODE;
const p = spawn(exe, [`--user-data-dir=${tmp}/data`, `--extensions-dir=${tmp}/ext`, `--remote-debugging-port=${port}`, '--disable-gpu', '--no-sandbox'], { env, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let why = 'no window opened', text = '';
const need = ['Styx Router', 'Styx Harness', 'Styx Skills', 'StyxStack', 'Get Started with DarrenCode', 'Open Claude Code'], never = ['Welcome to VS Code', 'Setup VS Code', 'GitHub Copilot', 'Use AI Features', 'Build with Agent', 'Do you trust the publisher'];
try {
    for (let i = 0; i < 90 && why; i++) {
        await sleep(1000);
        try {
            const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
            if (!t) continue;
            const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
            let id = 0; const wait = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait[d.id](d.result); };
            const call = (method, params = {}) => new Promise((r) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
            const expression = `JSON.stringify({ok:!!document.querySelector('.monaco-workbench .activitybar'),text:document.body.innerText+' '+[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).join(' ')})`;
            const r = JSON.parse((await call('Runtime.evaluate', { expression, returnByValue: true })).result.value);
            text = r.text;
            why = !r.ok ? 'the workbench was not drawn (blank window)' : need.filter((n) => !text.includes(n)).map((n) => n + ' is missing').join(', ');
            if (!why || i === 89) {
                if (!why) await sleep(6000);
                const s = await call('Page.captureScreenshot', { format: 'png' });
                if (shot) { fs.mkdirSync(path.dirname(path.resolve(shot)), { recursive: true }); fs.writeFileSync(shot, Buffer.from(s.data, 'base64')); }
            }
            ws.close();
        } catch { /* still starting */ }
    }
    const wrong = never.filter((n) => text.includes(n));
    if (!why && wrong.length) why = 'stock screens still show: ' + wrong.join(', ');
} finally {
    try { process.platform === 'win32' ? execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' }) : p.kill(); } catch { /* closed */ }
}
if (why) { console.error('FAIL ' + why); console.error('window text: ' + text.slice(0, 2000)); process.exit(1); }
console.log('ok: workbench drawn, Styx panels present, DarrenCode walkthrough open'); process.exit(0);
