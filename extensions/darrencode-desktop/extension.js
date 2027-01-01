'use strict';
const vscode = require('vscode');
const { createRouter } = require('./router');

const CLAUDE = 'anthropic.claude-code';

/* Claude Code is proprietary, so it is fetched from Open VSX on first run,
   as on the phone, and not packed into the installer. Offered once: someone
   who removes it is not given it again. */
async function installClaude(context, log) {
    if (vscode.extensions.getExtension(CLAUDE)) { await context.globalState.update('claudeOffered', true); return; }
    if (context.globalState.get('claudeOffered')) { return; }
    try {
        await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: 'Installing Claude Code' },
            () => vscode.commands.executeCommand('workbench.extensions.installExtension', CLAUDE));
        await context.globalState.update('claudeOffered', true);
        log('Claude Code installed');
    } catch (e) { log('Claude Code was not installed, will retry next launch: ' + e.message); }
}
function activate(context) {
    const channel = vscode.window.createOutputChannel('DarrenCode Desktop');
    const log = (line) => channel.appendLine(new Date().toISOString() + ' ' + line);
    const router = createRouter({ appRoot: vscode.env.appRoot, log });
    const enabled = () => vscode.workspace.getConfiguration('darrencode.desktop').get('startRouter', true);
    const bring = async (asked) => {
        let result = '';
        await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: 'StyxRouter' }, async (p) => {
            result = await router.ensure(() => p.report({ message: 'installing' }));
        });
        log('router: ' + result);
        if (asked || result.startsWith('failed')) {
            const text = result === 'answering' || result === 'started' ? 'StyxRouter is running.'
                : 'StyxRouter is not running (' + result + ').';
            vscode.window.showInformationMessage(text, 'Show log').then((c) => { if (c) { channel.show(); } });
        }
    };
    context.subscriptions.push(channel,
        vscode.commands.registerCommand('darrencode.desktop.startRouter', () => { router.retryNow(); return bring(true); }),
        vscode.commands.registerCommand('darrencode.desktop.showLog', () => channel.show()));
    const timer = setInterval(() => { router.tick(enabled()).catch((e) => log(e.message)); }, 2000);
    context.subscriptions.push({ dispose: () => clearInterval(timer) });
    installClaude(context, log);
    if (enabled()) { bring(false); }
}
function deactivate() {}
module.exports = { activate, deactivate };
