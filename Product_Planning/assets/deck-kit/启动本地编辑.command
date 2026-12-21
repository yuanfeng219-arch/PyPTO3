#!/bin/bash
set -e
cd "$(dirname "$0")"
PORT=4195
BASE_URL="http://127.0.0.1:${PORT}"
DECK_URL="${BASE_URL}/Product_Planning/PyPTO_%E5%8F%AF%E8%A7%82%E6%B5%8BUX%E4%BD%93%E9%AA%8C%E8%AE%BE%E8%AE%A1%E6%B1%87%E6%8A%A5_%E6%96%B0%E7%89%88.html"
LOG_FILE="${TMPDIR:-/tmp}/pypto-deck-local-edit-server.log"

if ! curl -fsS --max-time 1 "${BASE_URL}/__deck_edit_api__/ping" >/dev/null 2>&1; then
  nohup python3 local-edit-server.py --port "${PORT}" >"${LOG_FILE}" 2>&1 &
  disown 2>/dev/null || true
  for _ in $(seq 1 40); do
    if curl -fsS --max-time 1 "${BASE_URL}/__deck_edit_api__/ping" >/dev/null 2>&1; then
      break
    fi
    sleep 0.1
  done
fi

if ! curl -fsS --max-time 1 "${BASE_URL}/__deck_edit_api__/ping" >/dev/null 2>&1; then
  echo "本地编辑服务启动失败，请查看日志：${LOG_FILE}"
  exit 1
fi

open "${DECK_URL}"
echo "已打开：${DECK_URL}"
