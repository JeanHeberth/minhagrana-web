#!/usr/bin/env bash
# MG-185: importa o certificado de distribuição e o perfil num keychain temporário do runner.
set -euo pipefail

for nome in IOS_DISTRIBUTION_CERTIFICATE_BASE64 IOS_DISTRIBUTION_CERTIFICATE_PASSWORD \
  IOS_PROVISIONING_PROFILE_BASE64; do
  if [[ -z "${!nome:-}" ]]; then
    echo "::error::Secret $nome ausente."
    exit 1
  fi
done

umask 077
keychain="$RUNNER_TEMP/assinatura.keychain-db"
senha_keychain="$(openssl rand -hex 24)"
certificado="$RUNNER_TEMP/distribuicao.p12"
perfil="$RUNNER_TEMP/perfil.mobileprovision"
perfil_plist="$RUNNER_TEMP/perfil.plist"

printf '%s' "$IOS_DISTRIBUTION_CERTIFICATE_BASE64" | base64 --decode > "$certificado"
printf '%s' "$IOS_PROVISIONING_PROFILE_BASE64" | base64 --decode > "$perfil"

security create-keychain -p "$senha_keychain" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "$senha_keychain" "$keychain"
security import "$certificado" -k "$keychain" -P "$IOS_DISTRIBUTION_CERTIFICATE_PASSWORD" \
  -f pkcs12 -T /usr/bin/codesign -T /usr/bin/security
security set-key-partition-list -S apple-tool:,apple: -s -k "$senha_keychain" "$keychain" > /dev/null
security list-keychains -d user -s "$keychain" login.keychain-db
rm -f "$certificado"

security cms -D -i "$perfil" > "$perfil_plist"
ler() { /usr/libexec/PlistBuddy -c "Print :$1" "$perfil_plist"; }
uuid="$(ler UUID)"
nome="$(ler Name)"
time_id="$(ler TeamIdentifier:0)"
app_id="$(ler Entitlements:application-identifier)"

if [[ "$app_id" != "$time_id.br.com.minhagrana.app" ]]; then
  echo '::error::O provisioning profile não é do App ID br.com.minhagrana.app.'
  exit 1
fi
# Perfil de App Store não lista aparelhos (desenvolvimento e Ad Hoc listam).
if ler ProvisionedDevices > /dev/null 2>&1; then
  echo '::error::O provisioning profile não é do tipo App Store Connect.'
  exit 1
fi

pasta="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$pasta"
cp "$perfil" "$pasta/$uuid.mobileprovision"

{
  echo "IOS_TEAM_ID=$time_id"
  echo "IOS_PERFIL_NOME=$nome"
  echo "IOS_PERFIL_ARQUIVO=$pasta/$uuid.mobileprovision"
} >> "$GITHUB_ENV"
