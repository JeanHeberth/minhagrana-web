#!/usr/bin/env bash
# MG-185: exporta o archive para a App Store Connect; só envia ao TestFlight com ENVIAR=true.
set -euo pipefail

opcoes="$RUNNER_TEMP/ExportOptions.plist"
destino='export'
autenticacao=()

if [[ "${ENVIAR:-false}" == 'true' ]]; then
  for nome in APP_STORE_CONNECT_API_KEY_ID APP_STORE_CONNECT_API_ISSUER_ID \
    APP_STORE_CONNECT_API_KEY_BASE64; do
    if [[ -z "${!nome:-}" ]]; then
      echo "::error::Secret $nome ausente."
      exit 1
    fi
  done
  umask 077
  chave="$RUNNER_TEMP/chave-app-store-connect.p8"
  printf '%s' "$APP_STORE_CONNECT_API_KEY_BASE64" | base64 --decode > "$chave"
  destino='upload'
  autenticacao=(
    -authenticationKeyPath "$chave"
    -authenticationKeyID "$APP_STORE_CONNECT_API_KEY_ID"
    -authenticationKeyIssuerID "$APP_STORE_CONNECT_API_ISSUER_ID"
  )
fi

adicionar() { /usr/libexec/PlistBuddy -c "Add :$1 $2 $3" "$opcoes" > /dev/null; }
rm -f "$opcoes"
adicionar method string app-store-connect
adicionar destination string "$destino"
adicionar teamID string "$IOS_TEAM_ID"
adicionar signingStyle string manual
adicionar signingCertificate string '"Apple Distribution"'
adicionar manageAppVersionAndBuildNumber bool false
/usr/libexec/PlistBuddy -c 'Add :provisioningProfiles dict' "$opcoes"
adicionar provisioningProfiles:br.com.minhagrana.app string "\"$IOS_PERFIL_NOME\""

# `${autenticacao[@]+...}`: o bash 3.2 do macOS falha com array vazio sob `set -u`.
xcodebuild -exportArchive -archivePath "$RUNNER_TEMP/App.xcarchive" \
  -exportPath "$RUNNER_TEMP/ipa" -exportOptionsPlist "$opcoes" \
  ${autenticacao[@]+"${autenticacao[@]}"}
