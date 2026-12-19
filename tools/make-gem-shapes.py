"""Dev tool (not shipped): builds src/gems/oval-{0..7}.webp (橢圓鑽) and src/gems/marquise-{0..7}.webp (馬眼鑽) from the finished
faceted round gems (src/gems/round-{0..7}.webp), so the new cuts keep exactly the same colour, transparency, facets, refraction and highlights.

  oval      the round stone stretched into an ellipse (facets lengthen with the stone)
  marquise  every row of the round stone is mapped across the matching row of a pointed lens shape (facets converge toward the tips)

Both get the same kind of soft contact shadow as the existing gems. Output: 160x160 transparent canvases (the long axis is vertical, like the drop),
so a sticker's `size` is the length of the stone and rotation is applied by the app.
    python tools/make-gem-shapes.py            (needs Pillow and numpy)
"""
import os
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
GEMS = os.path.join(HERE, '..', 'src', 'gems')
SS = 2                       # supersampling
S = 160 * SS                 # canvas
CX, CY = 80 * SS, 78 * SS    # stone centre on the canvas (a little above centre: room for the shadow)
SRC_C, SRC_R = 78.0, 77.0    # the round stone's centre / radius inside round-N.webp


def sample(src, sx, sy):
    """Bilinear sampling of an RGB float image at float coordinates."""
    h, w, _ = src.shape
    x0 = np.clip(np.floor(sx).astype(int), 0, w - 2)
    y0 = np.clip(np.floor(sy).astype(int), 0, h - 2)
    fx = (np.clip(sx, 0, w - 1) - x0)[..., None]
    fy = (np.clip(sy, 0, h - 1) - y0)[..., None]
    return (src[y0, x0] * (1 - fx) * (1 - fy) + src[y0, x0 + 1] * fx * (1 - fy) +
            src[y0 + 1, x0] * (1 - fx) * fy + src[y0 + 1, x0 + 1] * fx * fy)


def build(shape, src):
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64)
    dx, dy = xx + .5 - CX, yy + .5 - CY
    if shape == 'oval':
        a, b = 56 * SS, 78 * SS
        inside = (dx / a) ** 2 + (dy / b) ** 2 <= 1
        sx = SRC_C + dx / a * SRC_R
        sy = SRC_C + dy / b * SRC_R
    else:  # marquise: pointed at both ends
        A, b = 36 * SS, 78 * SS
        v = np.clip(dy / b, -1, 1)
        w = A * np.maximum(1 - v * v, 1e-6) ** .8
        inside = (np.abs(dy) < b) & (np.abs(dx) <= w)
        rs = SRC_R * np.sqrt(np.maximum(1 - v * v, 0))
        sx = SRC_C + dx / w * rs
        sy = SRC_C + v * SRC_R
    rgb = sample(src, sx, sy)
    alpha = inside.astype(np.float64)
    # soft contact shadow (blurred silhouette, pushed down a little)
    sh = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3 * SS))
    sh = np.roll(np.array(sh, dtype=np.float64) / 255, 4 * SS, axis=0) * .34
    out = np.zeros((S, S, 4))
    shadow_rgb = np.array([70, 25, 50], dtype=np.float64)
    out[..., :3] = shadow_rgb
    out[..., 3] = sh
    # stone over shadow (straight alpha "over")
    a = alpha[..., None]
    out_rgb = rgb * a + out[..., :3] * (1 - a)
    out_a = alpha + out[..., 3] * (1 - alpha)
    res = np.concatenate([out_rgb, (out_a * 255)[..., None]], axis=2)
    img = Image.fromarray(np.clip(res, 0, 255).astype(np.uint8), 'RGBA')
    return img.resize((160, 160), Image.LANCZOS)


if __name__ == '__main__':
    for i in range(8):
        round_img = Image.open(os.path.join(GEMS, 'round-%d.webp' % i)).convert('RGBA')
        src = np.array(round_img, dtype=np.float64)[..., :3]
        for shape in ('oval', 'marquise'):
            img = build(shape, src)
            path = os.path.join(GEMS, '%s-%d.webp' % (shape, i))
            img.save(path, 'WEBP', quality=88, method=6)
            print(shape, i, os.path.getsize(path), 'B')
