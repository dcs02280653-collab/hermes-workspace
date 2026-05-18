#!/usr/bin/env python3
"""Extract hardcoded subtitle-like text from a video by frame sampling + macOS Vision OCR.

Free/local fallback for public videos when no subtitle track is available.
Requires macOS Vision framework and ffmpeg.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

from Foundation import NSURL  # type: ignore
from Vision import (  # type: ignore
    VNImageRequestHandler,
    VNRecognizeTextRequest,
    VNRequestTextRecognitionLevelAccurate,
    VNRequestTextRecognitionLevelFast,
)


def run(cmd: list[str]) -> str:
    proc = subprocess.run(cmd, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if proc.returncode != 0:
        raise SystemExit(f"Command failed ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr}")
    return proc.stdout


def video_duration(path: Path) -> float:
    out = run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path),
    ]).strip()
    return float(out or 0)


def norm_text(text: str) -> str:
    text = re.sub(r"\s+", "", text)
    text = re.sub(r"[·•|｜_\-—~～,，.。:：;；!！?？'‘’\"“”()（）\[\]【】]", "", text)
    return text.lower()


def similarity(a: str, b: str) -> float:
    a, b = norm_text(a), norm_text(b)
    if not a or not b:
        return 0.0
    # Character 3-gram Jaccard; robust enough for OCR subtitle de-dup.
    def grams(s: str) -> set[str]:
        if len(s) <= 3:
            return {s}
        return {s[i:i+3] for i in range(len(s)-2)}
    ga, gb = grams(a), grams(b)
    return len(ga & gb) / max(1, len(ga | gb))


def ocr_image(path: Path, fast: bool = False) -> str:
    req = VNRecognizeTextRequest.alloc().init()
    req.setRecognitionLevel_(VNRequestTextRecognitionLevelFast if fast else VNRequestTextRecognitionLevelAccurate)
    req.setRecognitionLanguages_(["zh-Hans", "en-US"])
    req.setUsesLanguageCorrection_(True)
    handler = VNImageRequestHandler.alloc().initWithURL_options_(NSURL.fileURLWithPath_(str(path)), None)
    ok = handler.performRequests_error_([req], None)
    if not ok:
        return ""
    chunks: list[str] = []
    for obs in req.results() or []:
        cand = obs.topCandidates_(1)
        if cand and len(cand) > 0:
            chunks.append(str(cand[0].string()))
    return " ".join(chunks).strip()


def extract_frames(video: Path, frames_dir: Path, fps: float, crop: str, scale: float) -> None:
    frames_dir.mkdir(parents=True, exist_ok=True)
    vf = f"fps={fps},{crop}"
    if scale and scale != 1:
        vf += f",scale=iw*{scale}:ih*{scale}"
    run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(video), "-vf", vf, "-q:v", "2", str(frames_dir / "frame_%06d.jpg")])


@dataclass
class Row:
    start: float
    end: float
    text: str
    frame: str


def main() -> int:
    ap = argparse.ArgumentParser(description="Extract hard subtitles by ffmpeg frame sampling + macOS Vision OCR")
    ap.add_argument("video", type=Path)
    ap.add_argument("--out", type=Path, default=Path("/tmp/video_ocr_subtitles.json"))
    ap.add_argument("--txt", type=Path, default=None)
    ap.add_argument("--fps", type=float, default=0.5, help="frames per second; 0.5 = one frame every 2s")
    ap.add_argument("--crop", default="crop=iw:ih*0.38:0:ih*0.55", help="ffmpeg crop filter focused on subtitle area")
    ap.add_argument("--scale", type=float, default=2.0)
    ap.add_argument("--fast", action="store_true")
    ap.add_argument("--dedupe", type=float, default=0.72, help="similarity threshold for merging adjacent OCR rows")
    ap.add_argument("--keep-frames", type=Path, default=None)
    args = ap.parse_args()

    if not args.video.exists():
        raise SystemExit(f"video not found: {args.video}")
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        raise SystemExit("ffmpeg/ffprobe required")

    duration = video_duration(args.video)
    work = args.keep_frames or Path(tempfile.mkdtemp(prefix="video-ocr-frames-"))
    extract_frames(args.video, work, args.fps, args.crop, args.scale)

    raw_rows: list[Row] = []
    interval = 1.0 / args.fps
    for idx, frame in enumerate(sorted(work.glob("frame_*.jpg")), start=1):
        t = (idx - 1) * interval
        text = ocr_image(frame, fast=args.fast)
        # Keep mostly Chinese/ASCII rows with enough signal.
        text = re.sub(r"\s+", " ", text).strip()
        if len(norm_text(text)) >= 4:
            raw_rows.append(Row(t, min(duration, t + interval), text, frame.name))

    merged: list[Row] = []
    for row in raw_rows:
        if merged and similarity(merged[-1].text, row.text) >= args.dedupe:
            merged[-1].end = row.end
            # Prefer shorter text if it is likely subtitle-only; otherwise keep richer row.
            if len(row.text) < len(merged[-1].text) * 0.85 and len(row.text) > 4:
                merged[-1].text = row.text
        else:
            merged.append(row)

    result = {
        "source": str(args.video),
        "duration": duration,
        "method": "ffmpeg_frame_sampling_macos_vision_ocr",
        "fps": args.fps,
        "crop": args.crop,
        "scale": args.scale,
        "raw_count": len(raw_rows),
        "count": len(merged),
        "segments": [r.__dict__ for r in merged],
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    txt = args.txt or args.out.with_suffix(".txt")
    txt.write_text("\n".join(f"[{r.start:06.2f}-{r.end:06.2f}] {r.text}" for r in merged) + "\n", encoding="utf-8")
    print(json.dumps({"out": str(args.out), "txt": str(txt), "count": len(merged), "raw_count": len(raw_rows), "duration": duration}, ensure_ascii=False))
    if args.keep_frames is None:
        shutil.rmtree(work, ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
