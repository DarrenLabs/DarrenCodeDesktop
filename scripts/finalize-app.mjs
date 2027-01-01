// Runs on the packaged app, before it is zipped: node scripts/finalize-app.mjs <VSCode-win32-x64> <android-src>
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const NPM_VERSION = '11.6.2';
const [app, android] = process.argv.slice(2).map((p) => path.resolve(p));
// Stable builds may nest resources under a commit folder.
const root = [path.join(app, 'resources', 'app'), ...fs.readdirSync(app).map((d) => path.join(app, d, 'resources', 'app'))]
    .find((d) => fs.existsSync(path.join(d, 'product.json')));
if (!root) throw new Error('resources/app not found in ' + app);

// Packaging minifies every .json inside extensions, which changes hashed skill
// files. Put the originals back, then check every hash the installer will check.
const assets = path.join(android, 'android/app/src/main/assets/extensions');
const stack = fs.readdirSync(assets).filter((d) => d.startsWith('darrencode.darrencode-styx-stack-'));
if (stack.length !== 1) throw new Error('expected one styx-stack, found ' + stack.length);
const from = path.join(assets, stack[0]), to = path.join(root, 'extensions', 'darrencode-styx-stack');
fs.rmSync(path.join(to, 'skills'), { recursive: true, force: true });
fs.cpSync(path.join(from, 'skills'), path.join(to, 'skills'), { recursive: true });
let files = 0; const bad = [];
for (const s of JSON.parse(fs.readFileSync(path.join(to, 'skills-manifest.json'), 'utf8')).skills) for (const f of s.files) {
    files++;
    if (createHash('sha256').update(fs.readFileSync(path.join(to, 'skills', s.name, f.path))).digest('hex') !== f.sha256) bad.push(s.name + '/' + f.path);
}
if (bad.length) throw new Error(bad.length + ' skill files differ from the manifest: ' + bad.slice(0, 5).join(', '));

// npm, run by the editor's own runtime, so a PC without Node can install the Styx tools.
const dest = path.join(root, 'darrencode', 'npm');
if (!fs.existsSync(path.join(dest, 'bin', 'npm-cli.js'))) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dcnpm-'));
    execFileSync('npm', ['pack', 'npm@' + NPM_VERSION, '--silent'], { cwd: tmp, shell: true });
    execFileSync('tar', ['-xzf', 'npm-' + NPM_VERSION + '.tgz'], { cwd: tmp });
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(path.join(tmp, 'package'), dest, { recursive: true });
    fs.rmSync(tmp, { recursive: true, force: true });
}
const product = JSON.parse(fs.readFileSync(path.join(root, 'product.json'), 'utf8'));
for (const k of ['defaultChatAgent', 'builtInExtensionsEnabledWithAutoUpdates']) if (!(k in product)) throw new Error('packaged product.json has no ' + k);
if (/^0\./.test(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version)) throw new Error('packaged version is 0.x; extensions will refuse it');
console.log(`finalized ${root}: ${files} skill files match, npm ${NPM_VERSION} bundled`);
