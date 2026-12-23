#!/bin/sh
# Watch a rule get earned, then lost. Uses a throwaway save and made-up work.
# Usage: sh examples/first-lesson.sh
set -eu
genesis="$(cd "$(dirname "$0")/.." && pwd)/genesis"
room="$(mktemp -d)"; trap 'rm -rf "$room"' EXIT
export GENESIS_HOME="$room/save"; cd "$room"
say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
run() { printf '$ genesis %s\n' "$*"; "$genesis" "$@"; }

say '1. The agent said the site was live because the change had merged. It was not.'
echo 'Is the new price on the site?' > ask.txt
echo 'The site still shows the old price.' > found.txt
run start is-it-live --skill confirm --goal 'Say whether the new price is live' --input ask.txt > /dev/null
run finish is-it-live miss --evidence found.txt > /dev/null
"$genesis" status

say '2. It writes down what it should have done, and when that would be wrong.'
run learn look-first --from is-it-live \
  --when 'About to say something has shipped' \
  --move 'Open the thing people use and read its version' \
  --unless 'They only asked whether it merged' \
  --test 'A merged change whose release failed' > /dev/null
echo 'So far this is a draft. Nothing uses it yet.'

say '3. The rule is tried on two kinds of work it was not written for.'
trial() { # family, question, right answer, answer without the rule, answer with it
  echo "$2" > "$1.txt"; echo "$3" > "$1.key"; echo "$4" > "$1.old"; echo "$5" > "$1.new"
  "$genesis" trial look-first --family "$1" --input "$1.txt" --expected "$1.key" --before "$1.old" --after "$1.new" > /dev/null
  printf '%-10s without: %-24s with: %s\n' "$1" "$4" "$5"
}
trial phone-app 'Can customers update to 2.4?' 'Not yet, still in review' 'Yes, 2.4 is out' 'Not yet, still in review'
trial invoices 'Did the July invoices go out?' 'No, the send failed' 'Yes, they were created' 'No, the send failed'
"$genesis" status

say '4. Later it makes something worse, so it comes off.'
trial release-notes 'Has the fix merged?' 'Yes, merged Tuesday' 'Yes, merged Tuesday' 'No, the site is unchanged'
"$genesis" status
