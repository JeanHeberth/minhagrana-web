#!/usr/bin/env bash
# Apenas consulta as ferramentas e os simuladores instalados.
set -euo pipefail

node --version
node -e 'const [major, minor] = process.versions.node.split(".").map(Number);
if (!(major >= 26 || (major === 24 && minor >= 15))) {
  console.error("Use Node 24.15+ da série 24 ou Node 26+.");
  process.exit(1);
}'
xcode-select -p
xcodebuild -version
xcrun --sdk iphonesimulator --show-sdk-version
if command -v pod >/dev/null; then
  echo "CocoaPods $(pod --version) (opcional)"
else
  echo 'CocoaPods ausente (opcional com Swift Package Manager).'
fi

xcrun simctl list runtimes available
dispositivos="$(xcrun simctl list devices available)"
printf '%s\n' "$dispositivos"
if ! grep -Fq 'iPhone 18 Pro (' <<< "$dispositivos"; then
  echo 'Crie um simulador iPhone 18 Pro no Xcode para usar mobile:ios:run.' >&2
  exit 1
fi
