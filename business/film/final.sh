#!/usr/bin/env bash
# Son çıktı: görüntü + müzik/efekt (+ varsa seslendirme) -> metropol_business_reklam_4k.mp4
set -e; cd "$(dirname "$0")"
RAW=${1:-video_raw.mp4}
if [ -f vo.wav ]; then python3 audio.py mix vo.wav; else ffmpeg -y -loglevel error -i music.wav -i sfx.wav -filter_complex amix=inputs=2:normalize=0 mix.wav; fi
ffmpeg -y -loglevel error -i "$RAW" -i mix.wav -map 0:v -map 1:a -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=9" -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart metropol_business_reklam_4k.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration -of compact metropol_business_reklam_4k.mp4
