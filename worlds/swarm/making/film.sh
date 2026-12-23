#!/usr/bin/env bash
# Film a stretch of real play, picture and sound: film.sh <tools dir> <out.mp4> '<plan json for shoot.js>' [fps] [skip seconds]
# shoot.js keeps every frame and the log of what happened; score.js plays that log through the game's own instrument.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tools=$1; out=$2; plan=$3; fps=${4:-30}; skip=${5:-0}
work=$(mktemp -d); trap 'rm -r "$work"' EXIT
nice -n 15 node "$here/shoot.js" "$tools" "$work" "$plan"
nice -n 15 node "$here/score.js" "$tools" "$work"
nice -n 15 ffmpeg -v error -y -framerate "$fps" -i "$work/f%05d.jpg" -i "$work/sound.wav" -ss "$skip" -threads 8 -c:v libx264 -crf 20 -preset medium -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart "$out"
