#!/bin/sh
# Verify determinístico do NS Abissal: sintaxe de todo JS + testes
# node existentes em scripts/test-*.mjs. Sem rede, sem build.
# POSIX sh (dash no CI): nada de bashismo. Fail-closed: sintaxe
# quebrada, js/ ausente ou lista vazia derrubam o verify.
set -eu
cd "$(dirname "$0")/.."
[ -d js ] || { echo "verify: js/ não encontrado" >&2; exit 1; }
list=$(mktemp)
trap 'rm -f "$list"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
find js -type f -name '*.js' -print0 > "$list"
[ -s "$list" ] || { echo "verify: nenhum arquivo js/**/*.js" >&2; exit 1; }
xargs -0 -n 1 node --check < "$list"
for t in scripts/test-*.mjs; do
  echo "== $t"
  node "$t"
done
echo "verify OK"
