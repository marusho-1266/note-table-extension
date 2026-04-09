#!/usr/bin/env python3
"""Resize screenshots to Chrome Web Store size: 1280x800, RGB PNG (no alpha)."""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image


def composite_rgb(im: Image.Image, bg: tuple[int, int, int]) -> Image.Image:
    if im.mode == "RGBA":
        base = Image.new("RGB", im.size, bg)
        base.paste(im, mask=im.split()[3])
        return base
    return im.convert("RGB")


def fit_letterbox(
    im: Image.Image,
    canvas_w: int,
    canvas_h: int,
    bg: tuple[int, int, int],
) -> Image.Image:
    im = composite_rgb(im, bg)
    w, h = im.size
    scale = min(canvas_w / w, canvas_h / h)
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (canvas_w, canvas_h), bg)
    x = (canvas_w - nw) // 2
    y = (canvas_h - nh) // 2
    canvas.paste(im, (x, y))
    return canvas


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument(
        "--dir",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "image assets",
    )
    p.add_argument("--width", type=int, default=1280)
    p.add_argument("--height", type=int, default=800)
    args = p.parse_args()

    bg_dark = (0x25, 0x25, 0x25)
    bg_light = (0xFF, 0xFF, 0xFF)

    targets = [
        ("screenshot1.png", bg_dark),
        ("screenshot2.png", bg_dark),
        ("screenshot3.png", bg_light),
    ]

    for name, bg in targets:
        path = args.dir / name
        if not path.exists():
            raise SystemExit(f"missing: {path}")
        src = Image.open(path)
        out = fit_letterbox(src, args.width, args.height, bg)
        out.save(path, format="PNG", optimize=True)
        print(f"Wrote {path} ({args.width}x{args.height} RGB)")


if __name__ == "__main__":
    main()
