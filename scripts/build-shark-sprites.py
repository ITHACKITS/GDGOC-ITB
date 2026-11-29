"""Extract clean transparent 2048x1016 RGBA watercolor reef shark sprites (.webp)
from the original AI-illustrated Blacktip Reef Shark master for FlagKoiPondCanvas.tsx.

Outputs 5 distinct naturalist watercolor reef shark varieties in frontend/public/images/koi/:
  - koi.webp       : Blacktip Reef Shark (natural bronze-taupe & crisp black fin tips)
  - koi-white.webp : Pearl-Ivory Reef Shark (high-luminance watercolor base for country-flag shader)
  - koi-black.webp : Galapagos / Obsidian Reef Shark (deep charcoal-indigo dorsal, silver fin sheen)
  - koi-asagi.webp : Pelagic Blue Shark (cobalt-indigo dorsal wash, pale translucent flanks)
  - koi-gold.webp  : Golden Leopard / Zebra Shark (warm golden-ochre with organic dark leopard spots)
"""
from __future__ import annotations

import os
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

MASTER = r"C:\Users\arya4\.gemini\antigravity\brain\a66c2671-e028-4ef5-a05d-b0e3612ecfc1\blacktip_reef_shark_top_down_1795951590134.jpg"
OUT_DIR = os.path.join("frontend", "public", "images", "koi")
W, H = 2048, 1016
TARGET_CENTER_V = 0.47  # Matches CENTER_V = 0.47 in frontend/lib/koi-meta.ts


def flood_fill_white_bg(rgb: np.ndarray, thresh: float = 242.0) -> np.ndarray:
    """Connected-component flood fill from image borders so interior pale highlights stay 100% opaque."""
    h, w, _ = rgb.shape
    min_ch = rgb.min(axis=2)
    is_bg_cand = min_ch >= thresh
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited  # True = background


def extract_clean_shark(path: str) -> tuple[np.ndarray, np.ndarray]:
    """Load JPEG master, perform border flood-fill + anti-aliased de-halo matting, align to 2048x1016."""
    im = Image.open(path).convert("RGB")
    rgb = np.asarray(im, dtype=np.float32)

    # 1. Strict exterior background mask via flood fill from border
    bg = flood_fill_white_bg(rgb, thresh=238.0)

    # 2. Build soft edge transition only within 3px of exterior background boundary
    fg_mask = (~bg).astype(np.float32)
    fg_img = Image.fromarray((fg_mask * 255).astype(np.uint8), mode="L")
    # Dilate exterior bg by 2px to detect fringe pixels
    bg_dilated = np.asarray(
        Image.fromarray((bg.astype(np.uint8) * 255), mode="L").filter(ImageFilter.MaxFilter(5)),
        dtype=np.float32,
    ) > 127.0
    fringe = (~bg) & bg_dilated

    # Compute soft alpha for fringe pixels from whiteness distance; keep interior 100% solid
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    fringe_alpha = np.clip((248.0 - lum) / 36.0 + sat / 30.0, 0.0, 1.0)
    alpha = np.where(bg, 0.0, np.where(fringe, fringe_alpha, 1.0)).astype(np.float32)

    # Gentle 0.8px Gaussian anti-alias on alpha edge only
    alpha_blur = np.asarray(
        Image.fromarray(np.clip(alpha * 255, 0, 255).astype(np.uint8), mode="L").filter(
            ImageFilter.GaussianBlur(radius=0.8)
        ),
        dtype=np.float32,
    ) / 255.0
    alpha = np.where(bg & (alpha_blur < 0.05), 0.0, np.where(~bg_dilated, 1.0, alpha_blur))

    # Color de-contamination on fringe pixels (remove white paper bleed)
    a_safe = np.maximum(alpha, 0.12)[..., None]
    dehalo_rgb = np.clip((rgb - 255.0 * (1.0 - a_safe)) / a_safe, 0.0, 255.0)
    clean_rgb = np.where(fringe[..., None], dehalo_rgb, rgb)

    # 3. Tight crop to shark bbox and place cleanly onto 2048x1016 canvas
    ys, xs = np.where(alpha > 0.05)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    crop_rgba = np.zeros((y1 - y0, x1 - x0, 4), dtype=np.uint8)
    crop_rgba[..., :3] = np.clip(clean_rgb[y0:y1, x0:x1], 0, 255).astype(np.uint8)
    crop_rgba[..., 3] = np.clip(alpha[y0:y1, x0:x1] * 255.0, 0, 255).astype(np.uint8)
    crop_im = Image.fromarray(crop_rgba, mode="RGBA")

    # Fit inside 95% width x 90% height while preserving aspect ratio
    max_w = int(W * 0.94)
    max_h = int(H * 0.90)
    scale = min(max_w / crop_im.width, max_h / crop_im.height)
    nw = int(round(crop_im.width * scale))
    nh = int(round(crop_im.height * scale))
    resized = crop_im.resize((nw, nh), Image.Resampling.LANCZOS)

    # Align shark torso midline (right half centroid) to TARGET_CENTER_V = 0.47
    r_arr = np.asarray(resized, dtype=np.float32)
    right_half = r_arr[:, int(nw * 0.45):int(nw * 0.92), 3]
    wy = np.arange(nh, dtype=np.float32)[:, None]
    torso_cy = float((right_half * wy).sum() / max(right_half.sum(), 1.0))

    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = int(round((W - nw) * 0.50))
    py = int(round(H * TARGET_CENTER_V - torso_cy))
    py = max(4, min(H - nh - 4, py))
    canvas.paste(resized, (px, py))

    out = np.asarray(canvas, dtype=np.float32)
    return out[..., :3] / 255.0, out[..., 3] / 255.0


def save_variant(name: str, rgb01: np.ndarray, alpha01: np.ndarray) -> None:
    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[..., :3] = np.clip(rgb01 * 255.0, 0, 255).astype(np.uint8)
    rgba[..., 3] = np.clip(alpha01 * 255.0, 0, 255).astype(np.uint8)
    # Zero RGB where fully transparent for clean WebP compression
    rgba[rgba[..., 3] == 0, :3] = 0
    out_path = os.path.join(OUT_DIR, f"{name}.webp")
    Image.fromarray(rgba, mode="RGBA").save(out_path, format="WEBP", quality=92, method=5)
    print(f"Saved {out_path} ({W}x{H}, {os.path.getsize(out_path):,} bytes)")


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    rgb, alpha = extract_clean_shark(MASTER)
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2])[..., None]

    # Coordinate grids for dorsal/fin-tip subtle artistic pigment washes
    xs = np.linspace(0.0, 1.0, W, dtype=np.float32)
    ys = np.linspace(0.0, 1.0, H, dtype=np.float32)
    u, v = np.meshgrid(xs, ys)
    spine_dist = np.abs(v - TARGET_CENTER_V)

    # Preserve glossy dark eyes & darkest ink outlines
    eye_preserve = (1.0 - np.clip((lum[..., 0] - 0.14) / 0.16, 0.0, 1.0))[..., None]

    # 1. koi.webp -> Authentic Blacktip Reef Shark (direct naturalist watercolor master!)
    save_variant("koi", rgb, alpha)

    # 2. koi-white.webp -> Luminous Pearl-Ivory Reef Shark (ideal luminance base for flag shader!)
    # Lift midtones cleanly to pearl-ivory while preserving dark eyes, gill slits, fin veins & shading relief
    ivory_lum = np.power(np.clip(lum, 0.0, 1.0), 0.52)
    pearl = np.concatenate([
        ivory_lum * 0.985,
        ivory_lum * 0.980,
        ivory_lum * 0.965,
    ], axis=2)
    # Keep dark eyes and crisp black fin-edge linework intact
    pearl = pearl * (1.0 - eye_preserve * 0.85) + rgb * (eye_preserve * 0.85)
    save_variant("koi-white", np.clip(pearl, 0.0, 1.0), alpha)

    # 3. koi-black.webp -> Deep Obsidian / Galapagos Reef Shark (cool charcoal-slate with silver sheen)
    slate_lum = np.power(np.clip(lum, 0.0, 1.0), 1.48)
    obsidian = np.concatenate([
        slate_lum * 0.42 + 0.04,
        slate_lum * 0.46 + 0.05,
        slate_lum * 0.55 + 0.07,
    ], axis=2)
    # Delicate silver highlight along fin outer edges & dorsal specular
    fin_silver = np.clip((spine_dist - 0.15) / 0.25, 0.0, 1.0)[..., None] * lum * 0.28
    obsidian = np.clip(obsidian + fin_silver, 0.0, 1.0)
    save_variant("koi-black", obsidian, alpha)

    # 4. koi-asagi.webp -> Pelagic Blue Shark (rich oceanic cobalt-indigo dorsal, silver-pearl flanks)
    dorsal_zone = np.exp(-((spine_dist / 0.13) ** 2))[..., None]
    blue_dorsal = np.concatenate([
        lum * 0.34,
        lum * 0.58,
        np.clip(lum * 0.96 + 0.06, 0.0, 1.0),
    ], axis=2)
    silver_flank = np.concatenate([
        np.clip(lum * 0.84 + 0.10, 0.0, 1.0),
        np.clip(lum * 0.90 + 0.10, 0.0, 1.0),
        np.clip(lum * 0.96 + 0.10, 0.0, 1.0),
    ], axis=2)
    blue_shark = blue_dorsal * (0.45 + 0.55 * dorsal_zone) + silver_flank * (0.55 * (1.0 - dorsal_zone))
    blue_shark = blue_shark * (1.0 - eye_preserve * 0.85) + rgb * (eye_preserve * 0.85)
    save_variant("koi-asagi", np.clip(blue_shark, 0.0, 1.0), alpha)

    # 5. koi-gold.webp -> Golden Leopard / Zebra Shark (warm amber-gold wash + organic umber leopard spots)
    gold_base = np.concatenate([
        np.clip(lum * 1.12 + 0.06, 0.0, 1.0),
        np.clip(lum * 0.88 + 0.02, 0.0, 1.0),
        np.clip(lum * 0.44, 0.0, 1.0),
    ], axis=2)
    # Subtle organic leopard-spot pattern along dorsal back & tail
    spot_wave = (
        np.sin(u * 92.0 + np.cos(v * 58.0) * 1.6) * np.cos(v * 68.0 - np.sin(u * 44.0) * 1.4)
        + 0.35 * np.sin(u * 145.0 - v * 110.0)
    )
    spot_mask = np.clip((spot_wave - 0.58) / 0.22, 0.0, 1.0) * np.exp(-((spine_dist / 0.16) ** 2))
    spot_mask = (spot_mask * np.clip((u - 0.10) / 0.15, 0.0, 1.0) * (1.0 - np.clip((u - 0.84) / 0.08, 0.0, 1.0)))[..., None]
    umber = np.array([0.24, 0.15, 0.07], dtype=np.float32)
    gold_shark = gold_base * (1.0 - spot_mask * 0.62) + umber * (spot_mask * 0.62)
    gold_shark = gold_shark * (1.0 - eye_preserve * 0.85) + rgb * (eye_preserve * 0.85)
    save_variant("koi-gold", np.clip(gold_shark, 0.0, 1.0), alpha)


if __name__ == "__main__":
    main()
