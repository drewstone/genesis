#!/usr/bin/env bash
# Does one plan always win? Every plan, with a good hand and a clumsy one: plans.sh [seeds]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); seeds=${1:-1,2,3,4,5,6}; out=$(mktemp -d); trap 'rm -r "$out"' EXIT
plans="guard door judge stay burn quick newguard newdoor newjudge new newburn"
for p in $plans; do nice -n 15 node "$here/bot.js" "$p" "$seeds" > "$out/$p" & done; wait
for p in $plans; do printf '%-9s won %s of %s   reached day %s   young left %s\n' "$p" "$(grep -c ' won ' "$out/$p" || true)" "$(grep -c ' s[0-9]' "$out/$p")" "$(grep -oE 'day [0-9] [0-9]+s' "$out/$p" | cut -d' ' -f2 | tr '\n' ' ')" "$(grep -oE 'grubs [0-9]+' "$out/$p" | cut -d' ' -f2 | tr '\n' ' ')"; done
