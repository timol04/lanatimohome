#!/bin/bash
# ============================================================
# LanaTimoHome – Deploy auf den Raspberry Pi (Home Assistant)
# Holt den neusten Stand aus GitHub und kopiert NUR die App-Dateien
# nach /config/www/lanatimo (öffentlich lesbar unter /local/lanatimo/).
#
# Aufruf im Terminal von Studio Code Server:
#   /config/lanatimohome-repo/ha/deploy.sh
# Anderer Branch (z.B. zum Testen vor dem Merge):
#   BRANCH=claude/project-thread-jwdn7j /config/lanatimohome-repo/ha/deploy.sh
# ============================================================
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
TARGET="${TARGET:-/config/www/lanatimo}"
BRANCH="${BRANCH:-main}"

cd "$REPO"
echo "Hole $BRANCH …"
git fetch -q origin "$BRANCH"
git checkout -q -B "$BRANCH" "origin/$BRANCH"
VERSION="$(git rev-parse --short HEAD)"

# Erst in einen Zwischenordner, dann austauschen: so ist die App nie halb kopiert
STAGE="$(mktemp -d)"
cp -R lanatimo-panel.js styles.css js assets vendor fonts "$STAGE"/
printf '{ "v": "%s" }\n' "$VERSION" > "$STAGE/version.json"
chmod -R a+rX "$STAGE"

mkdir -p "$(dirname "$TARGET")"
rm -rf "$TARGET.alt"
[ -d "$TARGET" ] && mv "$TARGET" "$TARGET.alt"
mv "$STAGE" "$TARGET"
rm -rf "$TARGET.alt"

echo "Fertig: Version $VERSION in $TARGET"
echo "Im Panel oben rechts auf «Neu laden» tippen."
