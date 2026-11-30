#!/bin/sh
# Encodes a closed loop (alt-A-f/) into the four files a card plays: two sizes, AV1 and H.264, 600 KB at most each.
# Usage: ./encode.sh <slug> [frames dir]   (writes into public/videos/cards/)
set -e
SLUG=$1
SRC=${2:-alt-A-f}/c_%04d.png
OUT=../../../public/videos/cards
mkdir -p "$OUT"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=1120:630:flags=lanczos -c:v libsvtav1 -preset 3 -crf 44 -g 300 -pix_fmt yuv420p -an "$OUT/$SLUG-desktop-av1.mp4"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=1120:630:flags=lanczos -c:v libx264 -preset veryslow -crf 29 -profile:v high -pix_fmt yuv420p -movflags +faststart -an "$OUT/$SLUG-desktop-h264.mp4"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=720:404:flags=lanczos -c:v libsvtav1 -preset 3 -crf 42 -g 300 -pix_fmt yuv420p -an "$OUT/$SLUG-mobile-av1.mp4"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=720:404:flags=lanczos -c:v libx264 -preset veryslow -crf 28 -pix_fmt yuv420p -movflags +faststart -an "$OUT/$SLUG-mobile-h264.mp4"
# The AV1 files start playing before they are fully loaded.
for f in "$OUT/$SLUG"-*-av1.mp4; do ffmpeg -v error -y -i "$f" -c copy -movflags +faststart "$f.tmp.mp4" && mv "$f.tmp.mp4" "$f"; done
ls -l "$OUT/$SLUG"-*.mp4
