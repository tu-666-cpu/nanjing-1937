# 生成「地图推近 → 穿云 → 落到城墙」转场视频
# 输出 game/video/trans_map.mp4 (1600x900, 20fps, 约 4.8s)
import os
import numpy as np
import cv2

W, H = 1600, 900
FPS = 20
DUR = 4.8
N = int(FPS * DUR)          # 96
OUT_DIR = "_toolchain/frames"
os.makedirs(OUT_DIR, exist_ok=True)


def load(p):
    return cv2.imdecode(np.fromfile(p, np.uint8), cv2.IMREAD_COLOR)


def fit(img):
    """等比裁切到 16:9，避免拉伸"""
    h, w = img.shape[:2]
    s = max(W / w, H / h)
    nw, nh = int(round(w * s)), int(round(h * s))
    img = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_AREA)
    x0, y0 = (nw - W) // 2, (nh - H) // 2
    return img[y0:y0 + H, x0:x0 + W]


map_img = fit(load("game/background/map.jpg")).astype(np.float32)
wall_img = fit(load("game/background/wall.jpg")).astype(np.float32)


def zoom_at(img, cx, cy, s):
    M = np.array([[s, 0, (1 - s) * cx], [0, s, (1 - s) * cy]], np.float32)
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR,
                          borderMode=cv2.BORDER_REPLICATE)


def cloud(seed):
    rng = np.random.default_rng(seed)
    acc = np.zeros((H, W), np.float32)
    tot, amp = 0.0, 1.0
    for s in (240, 120, 60, 28, 13):
        h2, w2 = max(2, int(H / s)), max(2, int(W / s))
        n = rng.random((h2, w2)).astype(np.float32)
        n = cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC)
        acc += n * amp
        tot += amp
        amp *= 0.55
    acc /= tot
    acc = cv2.GaussianBlur(acc, (0, 0), 11)
    lo, hi = acc.min(), acc.max()
    return (acc - lo) / (hi - lo + 1e-6)


CA = cloud(11)
CB = cloud(29)


def shift(a, dx, dy):
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    return cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR,
                          borderMode=cv2.BORDER_REFLECT)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-9), 0, 1)
    return t * t * (3 - 2 * t)


CX, CY = W * 0.525, H * 0.655      # 城墙一带，推近后落在墙体上
vign = None
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
d = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
vign = np.clip(1.0 - 0.42 * np.clip((d - 0.55) / 0.95, 0, 1) ** 1.6, 0, 1)[..., None]

for i in range(N):
    t = i / (N - 1)

    # 1) 地图推近：前 78% 从 1 倍推到 6 倍，ease-in
    zt = min(1.0, t / 0.78)
    s = 1.0 + 5.0 * (zt ** 2.1)
    base = zoom_at(map_img, CX, CY, s)

    # 2) 云层涌入：从 12% 开始，55% 时几乎全遮
    st = smooth(0.12, 0.55, t) * 0.98
    cA = shift(CA, -t * 260, -t * 96)
    cB = shift(CB, t * 190, -t * 62)
    cm = np.clip(0.56 * cA + 0.44 * cB, 0, 1)
    cm = np.clip(cm * 1.35 - 0.12, 0, 1) * st

    # 云的颜色：先亮灰（穿过云顶），再转暗蓝（穿出云底）
    k = smooth(0.50, 0.74, t)
    cloud_rgb = np.array([214, 219, 227], np.float32) * (1 - k) + \
                np.array([92, 106, 120], np.float32) * k
    frame = base * (1 - cm[..., None]) + cloud_rgb * cm[..., None]

    # 3) 出云：云散开，露出城墙，同时城墙从暗到正常
    o = smooth(0.70, 0.97, t)
    if o > 0:
        wall = wall_img * (0.30 + 0.70 * o)
        wall = wall * (1 - 0.55 * (1 - o))
        # 散云：用同一张云图反向淡出，边缘先散
        cm2 = np.clip(cm * (1 - o) * 1.15, 0, 1)
        frame = frame * (1 - o) + wall * o
        frame = frame * (1 - cm2[..., None] * 0.55) + \
            np.array([120, 133, 146], np.float32) * (cm2[..., None] * 0.55)

    # 4) 统一调色：整体压暗、偏冷、暗角、轻噪点
    frame = frame * 0.90 + np.array([-4, 2, 8], np.float32)
    frame *= vign
    n = np.random.default_rng(1000 + i).normal(0, 1.1, (H, W, 1)).astype(np.float32)
    frame = frame + n

    frame = np.clip(frame, 0, 255).astype(np.uint8)
    cv2.imwrite(f"{OUT_DIR}/{i:04d}.png", frame)

print("frames", N)
