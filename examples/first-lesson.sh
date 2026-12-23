#!/bin/sh
# Watch a rule get earned, then lost. Uses a throwaway save and made-up work.
# No agent runs here: the answers are typed in, and Genesis compares them.
# Usage: sh examples/first-lesson.sh
set -eu
genesis="$(cd "$(dirname "$0")/.." && pwd)/genesis"
room="$(mktemp -d)"; trap 'rm -rf "$room"' EXIT
export GENESIS_HOME="$room/save"; cd "$room"
card() { "$genesis" status | tail -n 1 | sed 's/^/   /'; }

echo '1. An agent said a new price was live because the change had merged. The site still showed the old one.'
echo 'Is the new price on the site?' > ask.txt
echo 'The site still shows the old price.' > found.txt
"$genesis" start is-it-live --skill confirm --goal 'Say whether the new price is live' --input ask.txt > /dev/null
"$genesis" finish is-it-live miss --evidence found.txt > /dev/null

when='About to say something has shipped'
move='Open the thing people use and look'
unless='They only asked whether it merged'
echo '2. It writes a rule.'
printf '   When:   %s\n   Do:     %s\n   Unless: %s\n' "$when" "$move" "$unless"
"$genesis" learn look-first --from is-it-live --when "$when" --move "$move" --unless "$unless" \
  --test 'A merged change whose release failed' > /dev/null
card

trial() { # name, question, right answer, answer without the rule, answer with it
  echo "$2" > "$1.txt"; echo "$3" > "$1.key"; echo "$4" > "$1.old"; echo "$5" > "$1.new"
  "$genesis" trial look-first --family "$1" --input "$1.txt" --expected "$1.key" --before "$1.old" --after "$1.new" > /dev/null
  printf '   %s\n     without the rule: %s\n     with the rule:    %s\n     right answer:     %s\n' "$2" "$4" "$5" "$3"
}
echo '3. The rule is tried on two kinds of work it was not written for, and helps on both.'
trial app 'Can customers update to 2.4?' 'Not yet, still in review' 'Yes, 2.4 is out' 'Not yet, still in review'
trial invoices 'Did the July invoices go out?' 'No, the send failed' 'Yes, they were created' 'No, the send failed'
card

echo '4. Later it turns a right answer into a wrong one, so it comes off.'
trial testers 'Can our testers see the new checkout?' 'Yes, testers only' 'Yes, testers only' 'No, the site is unchanged'
card
