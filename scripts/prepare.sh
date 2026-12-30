#!/usr/bin/env bash
set -euo pipefail
TAG="${VSCODE_TAG:?set VSCODE_TAG}"
VERSION="$(cat VERSION)"
git clone --depth 1 --branch "$TAG" https://github.com/microsoft/vscode.git vscode
git clone --depth 1 https://github.com/DarthSandD/DarrenCode.git android-src
node -e '
const fs=require("fs");
const p=JSON.parse(fs.readFileSync("vscode/product.json","utf8"));
const o=JSON.parse(fs.readFileSync("product.json","utf8"));
Object.assign(p,o);
delete p.defaultChatAgent; delete p.builtInExtensionsEnabledWithAutoUpdates; delete p.voiceWsUrl;
p.version=process.argv[1];
fs.writeFileSync("vscode/product.json",JSON.stringify(p,null,"\t")+"\n");
const pkg=JSON.parse(fs.readFileSync("vscode/package.json","utf8"));
pkg.name="darrencode"; pkg.version=process.argv[1];
fs.writeFileSync("vscode/package.json",JSON.stringify(pkg,null,"  ")+"\n");
# Internal version must stay the Code-OSS version: extensions declare
# engines ^1.96+, so a 0.0.x app version makes every extension
# incompatible and the welcome/dashboard never loads (black window).
# DarrenCode release version lives in VERSION / artifact names.
' "$TAG"
for e in styx-router styx-harness styx-skills styx-stack superhive; do
  test -f "android-src/extensions/$e/package.json" || { echo "missing extension $e"; exit 1; }
  cp -R "android-src/extensions/$e" "vscode/extensions/$e"
done
WELCOME="$(ls -d android-src/android/app/src/main/assets/extensions/darrencode.darrencode-welcome-* | head -1)"
test -n "$WELCOME" && cp -R "$WELCOME" vscode/extensions/darrencode-welcome
# Desktop first run must show a dashboard, not an empty dark window
sed -i 's/"workbench.startupEditor": "none"/"workbench.startupEditor": "welcomePage"/' vscode/extensions/darrencode-welcome/package.json
grep -q '"workbench.startupEditor": "welcomePage"' vscode/extensions/darrencode-welcome/package.json
# DarrenCode ships without Copilot; skip its packaging shim instead of failing
node -e 'const fs=require("fs");let f="vscode/build/lib/copilot.ts";let s=fs.readFileSync(f,"utf8");s=s.replace(/throw new Error\(`\[prepareBuiltInCopilotRipgrepShim\][^`]*`\);/,"return;");fs.writeFileSync(f,s);'
grep -q 'Copilot SDK directory not found' vscode/build/lib/copilot.ts && { echo "copilot shim patch failed"; exit 1; } || true
mkdir -p vscode/resources/darrencode-seed
cp seed/claude-settings.template.json vscode/resources/darrencode-seed/
echo "Prepared DarrenCode $VERSION on Code-OSS $TAG with 5 Styx extensions"
