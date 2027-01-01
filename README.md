# DarrenCode

**Your editor and your agents, on every device.**

DarrenCode is a code editor with Claude Code and the Styx stack built in. Open a project, pick a model from the providers you already pay for, and start building. No wiring up endpoints, no copying keys between tools, no second app for your agent.

[Download DarrenCode](https://darrencode.pages.dev)

## Why DarrenCode

Most editors treat AI as a plugin you bolt on later. DarrenCode starts the other way around. The agent sits next to your code, your models route through one local gateway, and the same setup follows you from phone to desktop.

- **Claude Code, ready on first launch.** It routes through StyxRouter on your own machine. Pick a model and DarrenCode proves it with a real call before saving, so a broken pick never lands in your settings.
- **Your providers, your keys.** Add the providers you already use in StyxRouter. The picker only shows models you can actually call.
- **The Styx stack in one place.** StyxRouter for models, StyxHarness for agent sessions, StyxRoom for your team room, skills ready for branding, video, motion and engineering work.
- **Familiar from minute one.** Dark Modern theme, native panels, your keybindings and extensions from Open VSX.
- **Backup that respects your secrets.** Settings travel light. Sessions and router data only move passphrase-encrypted.

## Download

| Platform | Get it |
| --- | --- |
| Android | [darrencode.pages.dev](https://darrencode.pages.dev) |
| Windows | [Latest release](https://github.com/DarrenLabs/DarrenCodeDesktop/releases) |
| Mac and Linux | Coming soon |

## Install on Windows

1. Download the `DarrenCode-*-windows-x64-setup.exe` installer from the latest release and run it. It installs per-user, adds Start menu and desktop shortcuts, and uninstalls cleanly from Windows Settings. A portable zip is there too if you would rather unzip and run.
3. Windows may show a SmartScreen warning because this early build is unsigned. Choose **More info**, then **Run anyway**.
4. Open StyxRouter from the activity bar, add a provider, then pick your model. Claude Code is ready when the test call passes.

## Build from source

You need Node 24.18.0, Python 3.11, and the Visual Studio 2022 C++ build tools on Windows.

```bash
VSCODE_TAG=1.141.2 ./scripts/prepare.sh
cd vscode
npm install
npm run gulp -- vscode-win32-x64-min
```

## Questions

Found a bug or want a feature? [Open an issue](https://github.com/DarrenLabs/DarrenCodeDesktop/issues). Tell us what you were doing when it broke. Screenshots help.

## License

MIT. DarrenCode is built on [Code - OSS](https://github.com/microsoft/vscode) by Microsoft. It is not a Microsoft product.
