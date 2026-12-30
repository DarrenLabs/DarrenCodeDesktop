# DarrenCode Desktop

Your editor and agents, on every device.

DarrenCode Desktop is the Windows, Mac and Linux build of DarrenCode: a Code - OSS based editor with Claude Code routed through StyxRouter, the Styx stack in one native theme, the skills bundle, and tiered backup. The Android build lives in [DarrenCode](https://github.com/DarthSandD/DarrenCode).

Website: https://darrencode.pages.dev

## Status

Version **0.0.1**, first desktop builds. Unsigned: Windows SmartScreen and Mac Gatekeeper will warn until signing and notarization land. The download page says which build is which, and only real builds get a button.

## Downloads

- Android 1.14.6: https://darrencode.pages.dev
- Windows / Mac / Linux 0.0.1: GitHub Releases on this repo once the first matrix build is green

## What is inside

- Claude Code through StyxRouter at `127.0.0.1:20128`, model picker that proves a real call before saving, only providers you added
- StyxRouter, StyxHarness, StyxSkills, StyxStack and StyxRoom as built-in extensions, same folders the Android build ships, no forked copies
- Open VSX extension gallery, telemetry off
- Claude settings seed with no token in the template, first run syncs the real router key locally

## Build it yourself

Prerequisites: Node 24.18.0, Python 3.11, and per platform: Visual Studio 2022 C++ tools on Windows, Xcode command line tools on Mac, `libx11-dev libxkbfile-dev libsecret-1-dev libkrb5-dev` on Linux.

```bash
VSCODE_TAG=1.141.2 ./scripts/prepare.sh
cd vscode
npm install
npm run gulp -- vscode-win32-x64-min    # Windows
npm run gulp -- vscode-darwin-arm64-min  # Mac Apple Silicon
npm run gulp -- vscode-linux-x64-min     # Linux
```

`prepare.sh` clones Code - OSS at the pinned tag, merges the DarrenCode product identity over its `product.json` (version from `VERSION`, currently 0.0.1), and copies the five Styx extensions in from the Android repo. CI runs the same steps on all three platforms and smoke-tests the Linux build: version, extensions present, launch under Xvfb.

## Honest limits

- Microsoft Marketplace is restricted to Microsoft products, so extensions come from Open VSX. Some Microsoft extensions (C/C++ debugger, Remote, Copilot) will not run.
- Unsigned first. Signing costs real money yearly, so it comes after people actually install this.
- iOS has no native build. A browser session into your own server is the later answer.

## License

MIT. DarrenCode Desktop is built on [Code - OSS](https://github.com/microsoft/vscode) by Microsoft, MIT licensed. DarrenCode, StyxRouter, StyxHarness, StyxRoom and the Darren Labs marks belong to Darren Labs. This is not a Microsoft product and is not endorsed by Microsoft.
