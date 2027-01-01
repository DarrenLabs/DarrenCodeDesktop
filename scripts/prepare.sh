#!/usr/bin/env bash
# Turns a stock Code - OSS checkout into DarrenCode for PC, from the same
# artwork, patches and extension folders the phone app ships.
set -euo pipefail
TAG="${VSCODE_TAG:?set VSCODE_TAG}"
VERSION="$(cat VERSION)"
HERE="$PWD"
# Unix line endings on every runner. Git for Windows defaults to CRLF, which
# breaks the hashed skills bundle and stops the phone's patches from applying.
LF=(-c core.autocrlf=false -c core.eol=lf -c core.longpaths=true)
# Upstream keeps only Copilot's test databases in Git LFS; Copilot is not shipped.
export GIT_LFS_SKIP_SMUDGE=1
[ -d vscode ] || git "${LF[@]}" clone --depth 1 --branch "$TAG" -c core.autocrlf=false -c core.eol=lf https://github.com/microsoft/vscode.git vscode
[ -d android-src ] || git "${LF[@]}" clone --depth 1 -c core.autocrlf=false -c core.eol=lf -c core.longpaths=true https://github.com/DarrenLabs/DarrenCode.git android-src

# Identity. The internal version stays Code - OSS's: extensions check their
# engine range against it, and 0.0.x made every one of them incompatible.
node -e '
const fs=require("fs");
const p=JSON.parse(fs.readFileSync("vscode/product.json","utf8"));
Object.assign(p,JSON.parse(fs.readFileSync("product.json","utf8")));
p.version=process.argv[1];
for (const k of ["defaultChatAgent","builtInExtensionsEnabledWithAutoUpdates"])
  if (!(k in p)) throw new Error("product.json lost "+k+": the window opens blank without it");
fs.writeFileSync("vscode/product.json",JSON.stringify(p,null,"\t")+"\n");
const pkg=JSON.parse(fs.readFileSync("vscode/package.json","utf8"));
pkg.name="darrencode"; pkg.version=process.argv[1];
fs.writeFileSync("vscode/package.json",JSON.stringify(pkg,null,"  ")+"\n");
' "$TAG"

# Look. Same patches and artwork as the phone build.
for p in 0011-brand-web-walkthrough-title 0056-activitybar-manage-menu-extension-point; do
  git -C vscode apply "$HERE/android-src/patches/$p.patch"
done
# Desktop-only first-run page that asks for a GitHub Copilot sign-in; the phone never shows it.
node -e '
const fs=require("fs"),f="vscode/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStarted.contribution.ts";
const s=fs.readFileSync(f,"utf8");
const a=s.replace(/(\x27workbench\.welcomePage\.experimentalOnboarding\x27: \{[^}]*?default: )true/,"$1false");
if(a===s) throw new Error("onboarding default not found in "+f);
// The bundled default arrives after the first window has already read this one.
const b=a.replace(/(\x27workbench\.startupEditor\x27: \{[\s\S]*?\x27default\x27: )\x27welcomePage\x27/,"$1\x27none\x27");
if(b===a) throw new Error("startup editor default not found in "+f);
fs.writeFileSync(f,b);'
# Extension walkthroughs wait up to 5s for an experiment service DarrenCode does not
# have, so ours was not registered when asked for and the stock one opened instead.
node -e '
const fs=require("fs"),f="vscode/src/vs/workbench/contrib/welcomeGettingStarted/browser/gettingStartedService.ts";
const s=fs.readFileSync(f,"utf8"),o=s.replace("setTimeout(() => resolve(walkthrough.when), 5000)","setTimeout(() => resolve(walkthrough.when), 0)");
if(o===s) throw new Error("walkthrough wait not found in "+f);
fs.writeFileSync(f,o);'
# The phone's server hides the built-in chat side bar before the first window loads.
node -e '
const fs=require("fs"),f="vscode/src/vs/workbench/browser/workbench.contribution.ts";
const s=fs.readFileSync(f,"utf8"),o=s.replace(/(\x27workbench\.secondarySideBar\.defaultVisibility\x27: \{[\s\S]*?\x27default\x27: )\x27visibleInWorkspace\x27/,"$1\x27hidden\x27");
if(o===s) throw new Error("secondary side bar default not found in "+f);
fs.writeFileSync(f,o);'
ART=android-src/branding/workbench
cp "$ART/code-icon.svg" vscode/src/vs/workbench/browser/media/code-icon.svg
for v in dark light hcDark hcLight; do cp "$ART/letterpress.svg" "vscode/src/vs/workbench/browser/parts/editor/media/letterpress-$v.svg"; done
for v in dark light; do cp "$ART/letterpress.svg" "vscode/src/vs/sessions/contrib/chat/browser/media/letterpress-sessions-$v.svg"; done
cp resources/win32/* vscode/resources/win32/

# Extensions: the folders the phone app ships, not their older sources.
for e in styx-router styx-harness styx-skills styx-stack superhive welcome editor-menus; do
  d=(android-src/android/app/src/main/assets/extensions/darrencode.darrencode-"$e"-*)
  test "${#d[@]}" -eq 1 && test -f "${d[0]}/package.json" || { echo "missing or ambiguous extension $e"; exit 1; }
  cp -R "${d[0]}" "vscode/extensions/darrencode-$e"
done
cp -R extensions/darrencode-desktop vscode/extensions/darrencode-desktop
node scripts/desktop-welcome.mjs vscode/extensions/darrencode-welcome
# Declarative phone extensions (editor-menus) ship without a main entry; the
# phone packager accepts that, vsce does not once it derives activation
# events from contributed commands. Give those a no-op entry, and fail here
# rather than after npm install if any copied manifest is unpackagable.
node -e '
const fs=require("fs"),path=require("path");
for (const d of fs.readdirSync("vscode/extensions").filter(n=>n.startsWith("darrencode-"))) {
  const dir=path.join("vscode/extensions",d), f=path.join(dir,"package.json");
  const p=JSON.parse(fs.readFileSync(f,"utf8"));
  if (!p.main && !p.browser) {
    fs.writeFileSync(path.join(dir,"extension.js"),"module.exports={activate(){},deactivate(){}};\n");
    p.main="./extension.js"; fs.writeFileSync(f,JSON.stringify(p,null,2)+"\n");
    console.log(d+": added no-op main for vsce packaging");
  }
  if (!fs.existsSync(path.join(dir,p.main||p.browser))) throw new Error(d+" entry "+(p.main||p.browser)+" is missing");
}'

# DarrenCode ships without Copilot; skip its packaging shim instead of failing
if test -f vscode/build/lib/copilot.ts; then
  node -e 'const fs=require("fs");let f="vscode/build/lib/copilot.ts";let s=fs.readFileSync(f,"utf8");s=s.replace(/throw new Error\(`\[prepareBuiltInCopilotRipgrepShim\][^`]*`\);/,"return;");fs.writeFileSync(f,s);'
  if grep -q 'Copilot SDK directory not found' vscode/build/lib/copilot.ts; then echo "copilot shim patch failed"; exit 1; fi
fi
echo "Prepared DarrenCode $VERSION on Code - OSS $TAG"
