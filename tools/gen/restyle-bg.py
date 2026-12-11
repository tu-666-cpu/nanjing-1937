# -*- coding: utf-8 -*-
"""
把 game/background/*.jpg 重绘成参考图那种「深蓝青战略态势图」风格。

参考图取色（sRGB，ref1/ref2 实测）：
  底色 #2B556E  暗部 #243941  水面 #3E4C5F  亮部 #496676
  青色高亮 #3CAEC5  橙色标记 #BE892A  白字 #FAFBFC
  亮度 p5=52 / p50=79 / p95=96（动态范围极窄，细节靠色相层次承载）

做法：
  1) 保留原图细节（轻度边缘保留平滑，不做重度水彩化）；
  2) 亮度压缩到窄带（0.13~0.52），整体压向深蓝青；
  3) 原图暖色（灯火/烛光/夕照）映射为琥珀点缀；
  4) 叠极淡等高线 + 细网格 + 四角刻度，做出测绘态势图的骨架感；
  5) 弱暗角 + 纸纹颗粒收尾。

用法：
  python tools/gen/restyle-bg.py --preview     # 只出预览到 _shots/style/prev
  python tools/gen/restyle-bg.py               # 就地替换（原图备份到 _toolchain/bak-bg）
  python tools/gen/restyle-bg.py title.jpg     # 只处理指定文件
"""
import os
import sys
import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BG = os.path.join(ROOT, "game", "background")
BAK = os.path.join(ROOT, "_toolchain", "bak-bg")
PREVIEW = os.path.join(ROOT, "_shots", "style", "prev")


def rgb(*v):
    """RGB(0-1) → BGR float32 ndarray。"""
    r, g, b = v
    return np.array([b, g, r], np.float32)


# ---------- 色阶 ----------
RAMP_POS = [0.00, 1/6, 2/6, 3/6, 4/6, 5/6, 1.00]
RAMP_COL = [
    rgb(0.125, 0.224, 0.275),   # #203946
    rgb(0.137, 0.251, 0.310),   # #23404F
    rgb(0.153, 0.286, 0.361),   # #27495C
    rgb(0.169, 0.333, 0.431),   # #2B556E ← ref1 底色
    rgb(0.184, 0.369, 0.463),   # #2F5E76
    rgb(0.200, 0.388, 0.486),   # #33637C
    rgb(0.220, 0.412, 0.494),   # #38697E
]
AMBER = rgb(0.745, 0.537, 0.157)   # #BE8927
CYAN = rgb(0.235, 0.682, 0.773)    # #3CAEC5

WARM_KEEP = 0.55      # 暖色保留强度
CHROMA_KEEP = 0.16    # 冷色相对起伏保留
AUTO_LO = 2.0        # 自动色阶下限分位
AUTO_HI = 99.0       # 自动色阶上限分位
BLUR_LUM = 1.2       # 亮度通道预模糊，压噪保形
GAMMA = 1.0
LIFT = 0.0

VIG_STRENGTH = 0.10
VIG_START = 0.50
GRAIN = 9.0

SIGMA_S = 32
SIGMA_R = 0.24
EDGE_KEEP = 0.62      # 与原图边缘保留图混合比例（越高越保留细节）

CONTOUR_ALPHA = 0.08
CONTOUR_LEVELS = 11
GRID_ALPHA = 0.05
GRID_CELL = 88
TICK_ALPHA = 0.22


# ---------- 工具 ----------
def imread_unicode(path):
    buf = np.fromfile(path, dtype=np.uint8)
    return cv2.imdecode(buf, cv2.IMREAD_COLOR) if buf.size else None


def imwrite_unicode(path, img, quality=93):
    ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise SystemExit("编码失败：" + path)
    buf.tofile(path)


def paper(h, w, seed=7):
    rng = np.random.default_rng(seed)
    acc = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for s in (3, 6, 12, 24, 48, 96):
        n = rng.normal(0, 1, (max(2, h // s), max(2, w // s))).astype(np.float32)
        n = cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)
        acc += n * amp
        tot += amp
        amp *= 0.62
    acc /= tot
    acc = cv2.GaussianBlur(acc, (0, 0), 1.2)
    return (acc - acc.min()) / (acc.max() - acc.min() + 1e-6)


def vignette(h, w):
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / 1.414
    return np.clip(1 - VIG_STRENGTH * np.clip((d - VIG_START) / (1 - VIG_START), 0, 1) ** 1.45, 0, 1)


# ---------- 1. 轻度平滑（保留细节） ----------
def soften(img):
    st = cv2.stylization(img, sigma_s=SIGMA_S, sigma_r=SIGMA_R)
    ep = cv2.edgePreservingFilter(img, flags=1, sigma_s=50, sigma_r=0.20)
    return cv2.addWeighted(st, 1 - EDGE_KEEP, ep, EDGE_KEEP, 0)


# ---------- 2. 色调映射 ----------
def remap_ramp(lum):
    pos = np.array(RAMP_POS, np.float32)
    cols = np.stack(RAMP_COL, axis=0)
    out = np.empty(lum.shape + (3,), np.float32)
    for c in range(3):
        out[:, :, c] = np.interp(lum, pos, cols[:, c])
    return out


def restyle_color(img):
    f = img.astype(np.float32) / 255.0
    b, g, r = f[:, :, 0], f[:, :, 1], f[:, :, 2]
    lum = 0.114 * b + 0.587 * g + 0.299 * r
    lum = cv2.GaussianBlur(lum, (0, 0), BLUR_LUM)
    # 自动色阶：把每张图各自的亮度分布拉满，八张才统一
    lo, hi = np.percentile(lum, AUTO_LO), np.percentile(lum, AUTO_HI)
    lum = np.clip((lum - lo) / max(hi - lo, 1e-4), 0, 1) + LIFT
    lum = np.clip(lum, 0, 1) ** GAMMA

    base = remap_ramp(lum)

    mean = f.reshape(-1, 3).mean(axis=0)
    rel = (f - mean[None, None, :]) * CHROMA_KEEP

    mx, mn = f.max(axis=2), f.min(axis=2)
    sat = np.where(mx > 1e-4, (mx - mn) / np.maximum(mx, 1e-4), 0.0)
    warmth = np.clip(r - b, 0, 1) * sat
    warmth = cv2.GaussianBlur(warmth, (0, 0), 4.0)
    w = np.clip(warmth * 3.6, 0, 1)[:, :, None] * WARM_KEEP
    warm_layer = AMBER[None, None, :] * (0.42 + 0.58 * lum[:, :, None])

    out = base + rel
    out = out * (1 - w) + warm_layer * w
    return np.clip(out, 0, 1)


# ---------- 3. 测绘骨架 ----------
def contour_layer(lum, h, w):
    lines = np.zeros((h, w), np.float32)
    field = cv2.GaussianBlur(lum, (0, 0), max(1.4, min(h, w) / 420.0))
    for lv in np.linspace(0.10, 0.90, CONTOUR_LEVELS):
        m = (field >= lv).astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(lines, cs, -1, 1.0, 1, cv2.LINE_AA)
    return cv2.GaussianBlur(lines, (0, 0), 0.6)


def grid_layer(h, w):
    g = np.zeros((h, w), np.float32)
    g[::GRID_CELL, :] = 1.0
    g[:, ::GRID_CELL] = 1.0
    return cv2.GaussianBlur(g, (0, 0), 0.5)


def corner_ticks(h, w):
    layer = np.zeros((h, w), np.float32)
    L = int(min(h, w) * 0.05)
    t = max(1, int(min(h, w) * 0.0014))
    m = int(min(h, w) * 0.026)
    for (x, y, dx, dy) in [(m, m, 1, 1), (w - m, m, -1, 1), (m, h - m, 1, -1), (w - m, h - m, -1, -1)]:
        cv2.line(layer, (x, y), (x + dx * L, y), 1.0, t, cv2.LINE_AA)
        cv2.line(layer, (x, y), (x, y + dy * L), 1.0, t, cv2.LINE_AA)
    return layer


def overlay_map_feel(out, h, w):
    lum = cv2.cvtColor(np.clip(out * 255, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    lines = contour_layer(lum, h, w)[:, :, None]
    grid = grid_layer(h, w)[:, :, None]
    ticks = corner_ticks(h, w)[:, :, None]

    out = out + CYAN[None, None, :] * lines * CONTOUR_ALPHA
    out = out + np.array([0.55, 0.62, 0.66], np.float32)[None, None, :] * grid * GRID_ALPHA
    out = out + np.array([0.72, 0.80, 0.84], np.float32)[None, None, :] * ticks * TICK_ALPHA
    return np.clip(out, 0, 1)


# ---------- 主流程 ----------
def restyle(path, out_path):
    src = imread_unicode(path)
    if src is None:
        raise SystemExit("读不到：" + path)
    h, w = src.shape[:2]
    out = restyle_color(soften(src))
    out = overlay_map_feel(out, h, w)
    out = np.clip(out + (paper(h, w) - 0.5)[:, :, None] * (GRAIN / 255.0), 0, 1)
    out = out * vignette(h, w)[:, :, None]
    imwrite_unicode(out_path, np.clip(out * 255.0, 0, 255).astype(np.uint8), 93)
    return w, h, os.path.getsize(out_path)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    preview = "--preview" in sys.argv
    os.makedirs(BAK, exist_ok=True)
    if preview:
        os.makedirs(PREVIEW, exist_ok=True)
    targets = args or sorted(f for f in os.listdir(BG) if f.lower().endswith((".jpg", ".jpeg")))
    for name in targets:
        src = os.path.join(BG, name)
        if preview:
            out = os.path.join(PREVIEW, name)
        else:
            bak = os.path.join(BAK, name)
            if not os.path.exists(bak):
                with open(src, "rb") as r, open(bak, "wb") as wf:
                    wf.write(r.read())
            out = src
        w, h, size = restyle(src, out)
        print("%-14s %4dx%-4d %6.0fKB -> %s" % (name, w, h, size / 1024, os.path.relpath(out, ROOT)))


if __name__ == "__main__":
    main()
