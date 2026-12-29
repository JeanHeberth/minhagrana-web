#!/usr/bin/env bash
# Sobe a API do E2E e só retorna com ela saudável; sem API, falha com mensagem clara (MG-107 / TS-004).
set -euo pipefail

compose=(docker compose -f "$(cd "$(dirname "$0")" && pwd)/docker-compose.yml")
espera="${API_ESPERA_SEGUNDOS:-240}"
porta="${API_PORT:-18089}"

falhar() {
  echo "::error title=API do E2E indisponivel::$1 Os testes E2E nao foram executados."
}

# Outra API na mesma porta (por exemplo, um bootRun em IPv6) receberia os testes no lugar do
# container, gravando a massa no banco dela.
if [[ -z "$("${compose[@]}" ps -q api 2>/dev/null)" ]] && (exec 3<>"/dev/tcp/localhost/${porta}") 2>/dev/null; then
  falhar "A porta ${porta} ja esta em uso por outro processo; encerre-o antes de subir a API do E2E."
  exit 1
fi

if ! "${compose[@]}" up -d --wait --wait-timeout "$espera"; then
  falhar "A API em container nao subiu (imagem indisponivel ou /actuator/health sem UP em ${espera}s)."
  "${compose[@]}" ps -a || true
  "${compose[@]}" logs --no-color --tail 100 api || true
  exit 1
fi

echo "API do E2E no ar em http://localhost:${porta}."
