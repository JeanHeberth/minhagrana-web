#!/usr/bin/env bash
# Gera o .apk de debug do app Android (Capacitor sobre o Angular).
# Uso: scripts/mobile/gerar-apk.sh  (ou npm run mobile:apk)
# Requisitos: Node, JDK 21 e Android SDK (ANDROID_HOME ou ANDROID_SDK_ROOT).
set -euo pipefail

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$raiz"

sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$sdk" || ! -d "$sdk" ]]; then
  echo 'Erro: defina ANDROID_HOME (ou ANDROID_SDK_ROOT) apontando para o Android SDK.' >&2
  exit 1
fi
export ANDROID_HOME="$sdk"

echo '1/3 Compilando o Angular (configuration mobile, API em http://10.0.2.2:18089/api)'
./node_modules/.bin/ng build --configuration mobile

echo '2/3 Sincronizando o projeto Android (cap sync)'
./node_modules/.bin/cap sync android

echo '3/3 Montando o APK de debug (gradlew assembleDebug)'
(cd android && ./gradlew assembleDebug)

apk="$raiz/android/app/build/outputs/apk/debug/app-debug.apk"
if [[ ! -f "$apk" ]]; then
  echo "Erro: APK nao encontrado em $apk" >&2
  exit 1
fi
echo "APK gerado: $apk"
echo 'Instalar no emulador: adb install -r' "$apk"
