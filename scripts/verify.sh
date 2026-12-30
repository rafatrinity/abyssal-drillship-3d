#!/bin/sh
# Verify determinístico do NS Abissal: sintaxe de todo JS + testes
# node existentes em scripts/test-*.mjs. Sem rede, sem build.
set -eu
cd "$(dirname "$0")/.."
find js -name '*.js' -print0 | while IFS= read -r -d '' f; do
  node --check "$f"
done
for t in scripts/test-*.mjs; do
  echo "== $t"
  node "$t"
done
echo "verify OK"
