#!/usr/bin/env bash
# Make poster.png and play.mp4: play.sh <tools dir> [poster|a|b|join]
# The film is two stretches of one hand really playing: the first two hornets, then a break-in and a rescue on day four.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tools=$1; part=${2:-all}; keep=${TMPDIR:-/tmp}/swarm-film; mkdir -p "$keep"
look='"size":[1280,720],"hash":"ms=4&sh=2048","style":"guard","fps":30,"log":1'
want() { [ "$part" = all ] || [ "$part" = "$1" ]; }
if want poster; then nice -n 15 node "$here/shoot.js" "$tools" "$keep/poster" '{"size":[1280,720],"hash":"ms=4&sh=2048","fps":30,"wait":1,"lead":9,"seed":5,"shots":[[3.4,"poster"]]}'; cp "$keep/poster/poster.png" "$here/../poster.png"; fi
if want a; then bash "$here/film.sh" "$tools" "$keep/a.mp4" "{$look,\"seed\":5,\"title\":1.3,\"lead\":4.2,\"video\":16.9}" 30; fi
if want b; then bash "$here/film.sh" "$tools" "$keep/b.mp4" "{$look,\"seed\":6,\"day\":4,\"lead\":0.6,\"from\":34.2,\"video\":47.2}" 30; fi
if want join; then
  la=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$keep/a.mp4"); out=$(awk -v l="$la" 'BEGIN { print l - 0.3 }')
  nice -n 15 ffmpeg -v error -y -i "$keep/a.mp4" -i "$keep/b.mp4" -filter_complex "[0:a]afade=t=out:st=$out:d=0.3[x];[1:a]afade=t=in:d=0.3[y];[0:v][x][1:v][y]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -threads 8 -c:v libx264 -crf 22 -preset medium -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart "$here/../play.mp4"
fi
