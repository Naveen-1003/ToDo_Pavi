"""Chroma-key and slice green-screen sprite/part sheets into transparent PNGs."""
import os
import sys
import numpy as np
from PIL import Image


def chroma_key_and_slice(src_path: str, out_dir: str, prefix: str, min_area: int = 400):
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Measure how much green dominates over max(R, B)
    rb_max = np.maximum(r, b)
    green_excess = g - rb_max

    # Alpha mask: strong green -> transparent; clean transition -> de-spilled edge
    alpha = np.clip(1.0 - (green_excess - 25.0) / 55.0, 0.0, 1.0)
    # De-spill green channel along semi-transparent edges
    g_despilled = np.where(green_excess > 10.0, np.minimum(g, rb_max + 8.0), g)

    out = np.stack([r, g_despilled, b, alpha * 255.0], axis=-1).astype(np.uint8)
    mask = alpha > 0.2

    # BFS connected components (pure NumPy + queue, no scipy dependency needed)
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    islands = []
    for y in range(h):
        xs = np.where(mask[y] & ~visited[y])[0]
        for x in xs:
            if visited[y, x]:
                continue
            stack = [(y, int(x))]
            visited[y, x] = True
            min_y, max_y, min_x, max_x = y, y, int(x), int(x)
            count = 0
            while stack:
                cy, cx = stack.pop()
                count += 1
                if cy < min_y: min_y = cy
                if cy > max_y: max_y = cy
                if cx < min_x: min_x = cx
                if cx > max_x: max_x = cx
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        stack.append((ny, nx))
            if count >= min_area:
                islands.append((min_y, min_x, max_y + 1, max_x + 1, count))

    # Sort top-to-bottom, left-to-right (row-major)
    islands.sort(key=lambda box: (box[0] // 120, box[1]))
    saved = []
    for idx, (y0, x0, y1, x1, area) in enumerate(islands, start=1):
        crop = Image.fromarray(out[y0:y1, x0:x1])
        crop.thumbnail((256, 256), Image.Resampling.LANCZOS)
        dest = os.path.join(out_dir, f"{prefix}_{idx}.png")
        crop.save(dest)
        saved.append((dest, crop.size, area))
    return saved


if __name__ == "__main__":
    src = sys.argv[1]
    out_dir = sys.argv[2]
    prefix = sys.argv[3]
    min_area = int(sys.argv[4]) if len(sys.argv) > 4 else 400
    items = chroma_key_and_slice(src, out_dir, prefix, min_area)
    for path, size, area in items:
        print(f"{path} {size} area={area}")
