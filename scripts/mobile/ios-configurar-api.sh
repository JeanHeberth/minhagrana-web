#!/usr/bin/env bash
# MG-185: grava a API HTTPS do build do TestFlight (só no workspace do runner, nunca commitado).
set -euo pipefail

url="${IOS_API_URL:-}"
if [[ ! "$url" =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._/-]*)?$ ]]; then
  echo '::error::Variável IOS_API_URL ausente ou inválida: informe a base HTTPS da API (ex.: https://host/api).'
  exit 1
fi

cat > src/environments/environment.mobile-ios.ts <<TS
export const environment = {
  production: true,
  apiUrl: '${url%/}',
};
TS
