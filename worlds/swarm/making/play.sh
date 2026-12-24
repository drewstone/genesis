#!/usr/bin/env bash
# Make poster.png and play.mp4: play.sh <tools dir>
# The film is two stretches of one hand really playing: the first hornet, then three at once on day four.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); tools=$1; tmp=$(mktemp -d); trap 'rm -r "$tmp"' EXIT
look='"size":[1280,720],"hash":"ms=4&sh=2048","style":"judge","fps":30,"seed":5,"log":1'
nice -n 15 node "$here/shoot.js" "$tools" "$tmp/poster" '{"size":[1280,720],"hash":"ms=4&sh=2048","fps":30,"wait":1,"lead":9,"seed":5,"shots":[[3.4,"poster"]]}'
cp "$tmp/poster/poster.png" "$here/../poster.png"
bash "$here/film.sh" "$tools" "$tmp/a.mp4" "{$look,\"title\":1.4,\"lead\":4.2,\"video\":13}" 30
bash "$here/film.sh" "$tools" "$tmp/b.mp4" "{$look,\"day\":4,\"lead\":0.6,\"from\":9.5,\"video\":26.5}" 30
nice -n 15 ffmpeg -v error -y -i "$tmp/a.mp4" -i "$tmp/b.mp4" -filter_complex "[0:a]afade=t=out:st=12.7:d=0.3[x];[1:a]afade=t=in:d=0.3[y];[0:v][x][1:v][y]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -threads 8 -c:v libx264 -crf 22 -preset medium -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart "$here/../play.mp4"
