#!/usr/bin/env bash
# core/mux.sh
# Pipeline v5.0 Audio Mix + Two-Pass EBU R128 Loudnorm (-14 LUFS) + ASS Subtitle Burn-In
#
# Mix Spec (Channel Bible v5.0):
#   - VO Master (Senandika): -6 dB (dominant & crisp)
#   - Procedural SFX:       -10 dB
#   - BGM CC0 (optional):   -22 dB with sidechain ducking under VO
#   - Master Loudness:      Two-pass loudnorm I=-14 LUFS, TP=-1.2 dBTP, LRA=11
#   - Subtitles:            Burn-in subtitles.ass (MarginV=380, no double top badge)
#
# Usage (ONLY run after explicit ACC STORYBOARD & --final render):
#   bash 03_pipeline/threejs_studio/core/mux.sh \
#     <video_only.mp4> <vo_master.wav> <sfx_track.wav> <subtitles.ass> <final_out.mp4> [bgm_optional.mp3]

set -euo pipefail
LC_ALL=C; export LC_ALL

VIDEO="${1:?Missing video_only.mp4}"
VO="${2:?Missing vo_master.wav}"
SFX="${3:?Missing sfx_track.wav}"
SUBS="${4:?Missing subtitles.ass}"
OUT="${5:?Missing final_out.mp4}"
BGM="${6:-}"

for f in "$VIDEO" "$VO" "$SFX" "$SUBS"; do
  [ -f "$f" ] || { echo "mux.sh: file not found: $f" >&2; exit 1; }
done

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

MIX_RAW="$TMP_DIR/mix_raw.wav"
MIX_NORM="$TMP_DIR/mix_norm.wav"
OUT_TMP="${OUT}.$$.part.mp4"

# Step 1: Mix VO (-6 dB) + SFX (-10 dB) + optional BGM (-22 dB ducked by VO)
if [ -n "$BGM" ] && [ -f "$BGM" ]; then
  ffmpeg -y -loglevel error \
    -i "$VO" -i "$SFX" -stream_loop -1 -i "$BGM" \
    -filter_complex "
      [0:a]aresample=48000,aformat=channel_layouts=stereo,volume=-6dB,asplit=2[vo_main][vo_sc];
      [1:a]aresample=48000,aformat=channel_layouts=stereo,volume=-10dB[sfx_bus];
      [2:a]aresample=48000,aformat=channel_layouts=stereo,volume=-22dB[bgm_raw];
      [bgm_raw][vo_sc]sidechaincompress=threshold=0.04:ratio=5:attack=15:release=220[bgm_duck];
      [vo_main][sfx_bus][bgm_duck]amix=inputs=3:duration=first:dropout_transition=0:normalize=0[mix]
    " \
    -map "[mix]" -c:a pcm_s24le -ar 48000 "$MIX_RAW"
else
  ffmpeg -y -loglevel error \
    -i "$VO" -i "$SFX" \
    -filter_complex "
      [0:a]aresample=48000,aformat=channel_layouts=stereo,volume=-6dB[vo_main];
      [1:a]aresample=48000,aformat=channel_layouts=stereo,volume=-10dB[sfx_bus];
      [vo_main][sfx_bus]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[mix]
    " \
    -map "[mix]" -c:a pcm_s24le -ar 48000 "$MIX_RAW"
fi

# Step 2: Two-Pass Loudnorm to -14 LUFS / -1.2 dBTP
PASS1_LOG="$(ffmpeg -hide_banner -nostats -i "$MIX_RAW" \
  -af "loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json" -f null - 2>&1)"
JSON_BLOCK="$(echo "$PASS1_LOG" | sed -n '/{/,/}/p')"

extract_val() {
  echo "$JSON_BLOCK" | grep "\"$1\"" | sed -E 's/.*: *"([^"]+)".*/\1/' | head -1
}

MI="$(extract_val input_i)"
MTP="$(extract_val input_tp)"
MLRA="$(extract_val input_lra)"
MTH="$(extract_val input_thresh)"
MOFF="$(extract_val target_offset)"

ffmpeg -y -loglevel error -i "$MIX_RAW" \
  -af "loudnorm=I=-14:TP=-1.2:LRA=11:measured_I=${MI}:measured_TP=${MTP}:measured_LRA=${MLRA}:measured_thresh=${MTH}:offset=${MOFF}:linear=true,alimiter=limit=0.89:attack=5:release=80:level=disabled" \
  -c:a pcm_s24le -ar 48000 "$MIX_NORM"

# Step 3: Burn subtitles.ass (MarginV=380) & Mux Final 1080x1920 @ 30fps MP4
SUBS_ESC="$(printf '%s' "$SUBS" | sed -e "s/\\\\/\\\\\\\\/g" -e "s/:/\\\\:/g" -e "s/'/\\\\'/g")"

ffmpeg -y -loglevel error \
  -i "$VIDEO" -i "$MIX_NORM" \
  -vf "ass='${SUBS_ESC}',format=yuv420p" \
  -map 0:v:0 -map 1:a:0 \
  -c:v libx264 -preset medium -crf 18 -r 30 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest \
  "$OUT_TMP"

mv -f "$OUT_TMP" "$OUT"
echo "[mux.sh] Final master written: $OUT"
ffmpeg -hide_banner -nostats -i "$OUT" -vn -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|LRA|Peak):" | head -3 || true
