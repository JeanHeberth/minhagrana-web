#!/usr/bin/env bash
# MG-185: remove o material de assinatura do runner, mesmo quando o job falha.
set -uo pipefail

security delete-keychain "$RUNNER_TEMP/assinatura.keychain-db" 2> /dev/null || true
rm -f "$RUNNER_TEMP/distribuicao.p12" "$RUNNER_TEMP/perfil.mobileprovision" \
  "$RUNNER_TEMP/perfil.plist" "$RUNNER_TEMP/chave-app-store-connect.p8"
[[ -n "${IOS_PERFIL_ARQUIVO:-}" ]] && rm -f "$IOS_PERFIL_ARQUIVO"
exit 0
