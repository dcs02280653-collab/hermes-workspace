# Video Intake Tools

Local/free fallback tools for extracting reusable knowledge from public videos.

## `video_ocr_subtitles.py`

Extracts hardcoded subtitle-like text from video frames by:

1. sampling frames with `ffmpeg`;
2. cropping the likely subtitle area;
3. using macOS Vision OCR locally;
4. merging adjacent duplicate OCR rows.

This is a fallback when no subtitle track is available and ASR is unavailable/too expensive.
It does not require a cloud API or multimodal LLM.

Example:

```bash
tools/video-intake/video_ocr_subtitles.py input.mp4 \
  --out /tmp/video_ocr.json \
  --txt /tmp/video_ocr.txt \
  --fps 0.5 \
  --crop 'crop=iw:ih*0.38:0:ih*0.55'
```

Notes:

- Best for videos with stable, large hard subtitles.
- It is weaker than ASR when the subtitle overlaps with busy slides/UI text.
- Tune `--crop` per platform/video layout.
- Prefer platform/native subtitles first, then ASR, then OCR fallback.
