#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.bun/bin:$PATH"

if ! command -v bun >/dev/null 2>&1; then
  echo "Bun no está instalado. Ejecuta la configuración del contenedor."
  exit 1
fi

# Avoid starting duplicate servers when Codespaces reruns its start hook.
if ! curl -sS --max-time 2 http://127.0.0.1:8080/blox/ -o /dev/null >/dev/null 2>&1; then
  nohup bun start > /tmp/webblox-server.log 2>&1 < /dev/null &
fi

if ! curl -sS --max-time 2 http://127.0.0.1:5173/ -o /dev/null >/dev/null 2>&1; then
  nohup bun run dev:scramjet > /tmp/scramjet-server.log 2>&1 < /dev/null &
fi

echo "Servicios iniciándose automáticamente."
echo "Scramjet: puerto 5173 | WebBlox: puerto 8080"
