#!/usr/bin/env bash
# MG-235: publica o build num Tomcat descartável (CATALINA_BASE temporário) e confere o fallback.
# Uso: npm run build:homologacao -- --base-href /minhagrana-web/ && npm run test:tomcat
# Variáveis opcionais: CATALINA_HOME e PORTA.
set -euo pipefail

raiz="$(cd "$(dirname "$0")/../.." && pwd)"
dist="$raiz/dist/minhagrana-web/browser"
home="${CATALINA_HOME:-/opt/homebrew/opt/tomcat/libexec}"
porta="${PORTA:-18935}"
url="http://127.0.0.1:$porta"

[[ -f "$dist/index.html" ]] || { echo "Build não encontrado em $dist" >&2; exit 1; }
if curl -s -o /dev/null "$url"; then
  echo "A porta $porta já está em uso; informe outra em PORTA." >&2
  exit 1
fi

base="$(mktemp -d)"
pid=''
encerrar() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf "$base"
}
trap encerrar EXIT

mkdir -p "$base/conf" "$base/logs" "$base/temp" "$base/work" "$base/webapps"
cp "$home/conf/web.xml" "$base/conf/"
cat >"$base/conf/server.xml" <<XML
<Server port="-1">
  <Service name="Catalina">
    <Connector port="$porta" address="127.0.0.1" protocol="HTTP/1.1" />
    <Engine name="Catalina" defaultHost="localhost">
      <Host name="localhost" appBase="webapps" />
    </Engine>
  </Service>
</Server>
XML
cp -R "$dist" "$base/webapps/minhagrana-web"

CATALINA_HOME="$home" CATALINA_BASE="$base" "$home/bin/catalina.sh" run >"$base/logs/run.log" 2>&1 &
pid=$!
curl -s -o /dev/null --retry 30 --retry-delay 1 --retry-connrefused "$url/minhagrana-web/"

falhas=0
# conferir <caminho> <status esperado> <app: sim|nao>
conferir() {
  local status app=nao
  status="$(curl -s -o "$base/corpo" -w '%{http_code}' "$url$1")"
  if grep -q '<app-root' "$base/corpo"; then app=sim; fi
  if [[ "$status" == "$2" && "$app" == "$3" ]]; then
    echo "ok    $1 -> $status (app: $app)"
  else
    echo "FALHA $1 -> $status (app: $app), esperado $2 (app: $3)"
    falhas=$((falhas + 1))
  fi
}

conferir /minhagrana-web 302 nao
for rota in '' lancamentos login 'lancamentos?mes=2026-12' a/b/c nao-existe index.html; do
  conferir "/minhagrana-web/$rota" 200 sim
done
for arquivo in favicon.ico assets/logo-minha-grana.svg; do
  conferir "/minhagrana-web/$arquivo" 200 nao
done
for ausente in nao-existe.js assets/x.png WEB-INF/rewrite.config META-INF/context.xml; do
  conferir "/minhagrana-web/$ausente" 404 nao
done
conferir /minhagrana-api/api/x 404 nao

[[ "$falhas" -eq 0 ]] || { echo "$falhas verificação(ões) falharam." >&2; exit 1; }
echo 'Fallback de SPA conferido.'
