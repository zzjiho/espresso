#!/bin/bash
# settings.json registration:
#   "statusLine": { "type": "command",
#     "command": "bash \"$HOME/.claude/plugins/cache/espresso/espresso/<ver>/hooks/espresso-statusline.sh\"" }

f="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/.espresso-active"
[ -f "$f" ] || exit 0
level=$(tr -d '[:space:]' < "$f" 2>/dev/null)
case "$level" in
  lite|full|ultra|ristretto) printf '☕ %s' "$level" ;;
esac
