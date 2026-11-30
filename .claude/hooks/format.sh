#!/usr/bin/env bash
# PostToolUse (Edit|Write): prettier --write sobre el archivo editado y, si es TS/JS,
# eslint. Los errores de eslint vuelven a Claude (exit 2); prettier no se queja, arregla.
command -v jq >/dev/null 2>&1 || exit 0

f=$(jq -r '.tool_input.file_path // empty')
[ -f "$f" ] || exit 0

root=$(cd "$(dirname "$0")/../.." && pwd)
case "$f" in "$root"/*) ;; *) exit 0 ;; esac
case "$f" in */node_modules/* | */dist/*) exit 0 ;; esac

cd "$root" || exit 0
bin=node_modules/.bin

case "$f" in
  *.ts | *.tsx | *.js | *.mjs | *.json | *.md | *.css | *.yml | *.yaml | *.html)
    "$bin/prettier" --write --ignore-unknown --log-level warn "$f" >/dev/null 2>&1
    ;;
esac

case "$f" in
  *.ts | *.tsx | *.js | *.mjs)
    out=$(timeout 60 "$bin/eslint" --no-warn-ignored "$f" 2>&1)
    if [ $? -eq 1 ]; then
      echo "eslint en $f:" >&2
      echo "$out" >&2
      exit 2
    fi
    ;;
esac
exit 0
