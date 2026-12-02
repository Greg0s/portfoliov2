#!/bin/sh
# Encodes a closed loop (alt-A-f/) into the four files a card plays: two sizes, AV1 and H.264, 600 KB at most each.
# Usage: ./encode.sh <slug> [frames dir]   (writes into public/videos/cards/)
# A busier loop needs a higher CRF to fit: AV1_D, H264_D, AV1_M and H264_M override the four (Siemens: AV1_D=53 H264_D=34; Obaine: AV1_D=52 H264_D=32; What we play?: AV1_D=55 H264_D=35 AV1_M=45 H264_M=30; Littérature & Combinatoire: AV1_D=45 H264_D=29; SNCF Wrapped: AV1_D=48 H264_D=31).
set -e
SLUG=$1
SRC=${2:-alt-A-f}/c_%04d.png
OUT=../../../public/videos/cards
mkdir -p "$OUT"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=1120:630:flags=lanczos -c:v libsvtav1 -preset 3 -crf ${AV1_D:-44} -g 300 -pix_fmt yuv420p -an "$OUT/$SLUG-desktop-av1.mp4"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=1120:630:flags=lanczos -c:v libx264 -preset veryslow -crf ${H264_D:-29} -profile:v high -pix_fmt yuv420p -movflags +faststart -an "$OUT/$SLUG-desktop-h264.mp4"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=720:404:flags=lanczos -c:v libsvtav1 -preset 3 -crf ${AV1_M:-42} -g 300 -pix_fmt yuv420p -an "$OUT/$SLUG-mobile-av1.mp4"
ffmpeg -v error -y -framerate 60 -i "$SRC" -vf scale=720:404:flags=lanczos -c:v libx264 -preset veryslow -crf ${H264_M:-28} -pix_fmt yuv420p -movflags +faststart -an "$OUT/$SLUG-mobile-h264.mp4"
# The AV1 files start playing before they are fully loaded.
for f in "$OUT/$SLUG"-*-av1.mp4; do ffmpeg -v error -y -i "$f" -c copy -movflags +faststart "$f.tmp.mp4" && mv "$f.tmp.mp4" "$f"; done
ls -l "$OUT/$SLUG"-*.mp4
