// Rewords the phone's walkthrough for a PC: node scripts/desktop-welcome.mjs <darrencode-welcome folder>
// Same steps, artwork and order; only what is untrue on a PC changes.
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const text = {
    'walkthrough.description': 'Set up your development environment',
    'walkthrough.claude.description': 'Claude Code opens in the side bar and edits the file you are working in.\n\nIt talks to **Styx Router**, which DarrenCode installs and starts for you on first launch. Add a provider there before your first session: without one the chat shows an error.\n\n[Add a provider](http://localhost:20128)\n\n[Open Claude Code](command:darrencode.openClaudeCode)',
    'walkthrough.folder.description': 'Open the folder that holds your project.\n\n[Open Folder](command:workbench.action.files.openFolder)',
    'walkthrough.run.description': 'Press F5 to run and debug the open file, or run it from the terminal. DarrenCode uses the languages installed on your PC.\n\n[Open Run and Debug](command:workbench.view.debug)',
    'walkthrough.tools.description': 'DarrenCode finds these on your PC:\n\n**Git**: for source control\n\n**Python 3.10 or newer**: for Styx Harness\n\nStyx Router needs nothing extra.\n\n[Got It](command:darrencode.welcome.toolsDismissed)',
    'walkthrough.terminal.description': 'Open a terminal in your project folder, with every tool on your PC ready to use.\n\n[Open Terminal](command:workbench.action.terminal.new)',
    'walkthrough.extensions.description': 'Install extensions from the Open VSX marketplace for language support, themes, and tools.\n\n[Browse Extensions](command:workbench.view.extensions)',
};
for (const f of fs.readdirSync(dir).filter((n) => /^package\.nls.*\.json$/.test(n))) {
    const file = path.join(dir, f), nls = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const [k, v] of Object.entries(text)) {
        if (f === 'package.nls.json') { if (!(k in nls)) throw new Error(k + ' is gone from the phone walkthrough'); nls[k] = v; }
        else delete nls[k]; // falls back to the English above instead of phone text
    }
    fs.writeFileSync(file, JSON.stringify(nls, null, 2) + '\n');
}
const file = path.join(dir, 'package.json'), raw = fs.readFileSync(file, 'utf8');
if (!raw.includes('onCommand:darrencode.openFolderFromDevice')) throw new Error('the folder step changed');
fs.writeFileSync(file, raw.replace('onCommand:darrencode.openFolderFromDevice', 'onCommand:workbench.action.files.openFolder')
    .replace('onCommand:claude-vscode.sidebar.open', 'onCommand:darrencode.openClaudeCode'));
