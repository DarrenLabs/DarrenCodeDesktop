#!/usr/bin/env bash
set -euo pipefail
# Phase 1 scaffold: clone Code - OSS at a pinned tag, lay DarrenCode identity over it.
# Usage: VSCODE_TAG=1.141.2 ./scripts/prepare.sh
TAG="${VSCODE_TAG:?set VSCODE_TAG to a microsoft/vscode release tag}"
git clone --depth 1 --branch "$TAG" https://github.com/microsoft/vscode.git vscode
cp product.json vscode/product.json
echo "Prepared vscode@$TAG with DarrenCode product.json. Next: copy shared extensions, then gulp build per platform."
