#!/usr/bin/env python3
"""Generate Libepan app icons: a white L whose foot connects to a ring (pan).

Run: python3 scripts/generate-icons.py  (requires Pillow)
Outputs icon / favicon / splash / Android adaptive assets into assets/images/.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "images"
SS = 4  # supersampling factor for antialiasing


def draw_symbol(size: int, pad_ratio: float = 0.0) -> Image.Image:
    """White L+ring symbol on transparent background, `size`x`size`."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Design space is 1024; pad_ratio shrinks the symbol toward the center.
    scale = s / 1024 * (1 - pad_ratio)
    off = s * pad_ratio / 2

    def x(v: float) -> float:
        return off + v * scale

    stroke = 96 * scale
    # L stem + foot as a thick polyline with a rounded corner.
    stem_x, top, foot_y = 272, 168, 700
    ring_cx, ring_cy, ring_r = 668, 676, 176
    d.line(
        [(x(stem_x), x(top)), (x(stem_x), x(foot_y)), (x(ring_cx - ring_r + 40), x(foot_y))],
        fill=(255, 255, 255, 255),
        width=int(stroke),
        joint="curve",
    )
    # Ring (the pan).
    d.ellipse(
        [x(ring_cx - ring_r), x(ring_cy - ring_r), x(ring_cx + ring_r), x(ring_cy + ring_r)],
        outline=(255, 255, 255, 255),
        width=int(stroke),
    )
    return img.resize((size, size), Image.LANCZOS)


def on_black(size: int, pad_ratio: float = 0.0) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 255))
    img.alpha_composite(draw_symbol(size, pad_ratio))
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    on_black(1024).save(OUT / "icon.png")
    on_black(192).save(OUT / "favicon.png")
    draw_symbol(1024, pad_ratio=0.35).save(OUT / "splash-icon.png")
    # Android adaptive icon: foreground symbol with safe-zone padding,
    # solid black background, monochrome symbol.
    draw_symbol(512, pad_ratio=0.28).save(OUT / "android-icon-foreground.png")
    Image.new("RGBA", (512, 512), (0, 0, 0, 255)).save(OUT / "android-icon-background.png")
    draw_symbol(432, pad_ratio=0.28).save(OUT / "android-icon-monochrome.png")
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
