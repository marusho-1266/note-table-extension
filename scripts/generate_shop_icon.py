"""Generate 128x128 Chrome Web Store style icon for note 表インサーター."""
from __future__ import annotations

from PIL import Image, ImageDraw

W = H = 128
# Brand (popup.css)
BG = (15, 15, 17)
C1 = (65, 217, 160)  # --accent
C2 = (62, 196, 244)  # --accent2
GRID = (15, 15, 17, 200)
HEADER = (255, 255, 255, 38)


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def diagonal_gradient(
    w: int,
    h: int,
    top_left: tuple[int, int, int],
    bottom_right: tuple[int, int, int],
) -> Image.Image:
    im = Image.new("RGB", (w, h))
    px = im.load()
    r1, g1, b1 = top_left
    r2, g2, b2 = bottom_right
    for y in range(h):
        for x in range(w):
            tx = x / (w - 1) if w > 1 else 0.0
            ty = y / (h - 1) if h > 1 else 0.0
            t = (tx + ty) / 2
            r = int(lerp(r1, r2, t))
            g = int(lerp(g1, g2, t))
            b = int(lerp(b1, b2, t))
            px[x, y] = (r, g, b)
    return im


def main() -> None:
    out = Image.new("RGBA", (W, H), (*BG, 255))
    # Inner card (rounded) — gradient panel
    pad = 18
    cw, ch = W - 2 * pad, H - 2 * pad
    grad = diagonal_gradient(cw, ch, C1, C2)

    # Rounded mask
    mask = Image.new("L", (cw, ch), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, cw, ch), radius=14, fill=255)

    card = Image.new("RGBA", (cw, ch))
    card.paste(grad, (0, 0))
    card.putalpha(mask)

    ox, oy = pad, pad
    out.alpha_composite(card, (ox, oy))

    # Table grid on top (3 cols x 3 rows, header band)
    draw = ImageDraw.Draw(out)
    x0, y0 = ox + 10, oy + 10
    x1, y1 = ox + cw - 10, oy + ch - 10
    cols, rows = 3, 3
    cell_w = (x1 - x0) / cols
    cell_h = (y1 - y0) / rows
    header_h = cell_h * 0.38

    # Header strip
    hx1 = x0 + (x1 - x0)
    draw.rounded_rectangle(
        (x0, y0, hx1, y0 + header_h),
        radius=4,
        fill=HEADER,
    )

    # Vertical lines
    for i in range(1, cols):
        xi = x0 + i * cell_w
        draw.line((xi, y0, xi, y1), fill=GRID, width=2)
    # Horizontal lines
    for j in range(1, rows):
        yj = y0 + j * cell_h
        draw.line((x0, yj, x1, yj), fill=GRID, width=2)
    # Outer frame
    draw.rounded_rectangle((x0, y0, x1, y1), radius=6, outline=GRID, width=2)

    dest = "src/shop-icon-128.png"
    out.convert("RGB").save(dest, "PNG", optimize=True)
    print("Wrote", dest)


if __name__ == "__main__":
    main()
