# -*- coding: utf-8 -*-
"""立绘水平对齐：把人物推到舞台最左端。

引擎把立绘纹理按高度 contain 到 960×1440 的容器（舞台左半屏），
纹理在容器内水平居中。当前纹理 500×1311（宽高比 0.38），
缩放 1.098 后显示宽只有 549，容器宽 960 → 左右各空 205，
人物实际落在屏幕 x≈250 处，左边留一大块空白。

做法：把纹理画布补到 2:3（= 容器比例 960:1440），这样 contain 之后
纹理正好填满容器，左边缘对齐 x=0；再把人物放到画布左侧 PAD_L 处。

只改横向，纵向构图（头顶留白、脚被文本框切）保持原样。
幂等：宽高比已经接近 2:3 的跳过。
"""
import os
import sys
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIG = os.path.join(ROOT, "game", "figure")
BAK = os.path.join(ROOT, "_toolchain", "bak-figure-align")

RATIO = 2.0 / 3.0     # 容器 960×1440
PAD_L = 10            # 人物左缘距画布左边（纹理像素）


def rd(p):
    b = np.fromfile(p, dtype=np.uint8)
    return cv2.imdecode(b, cv2.IMREAD_UNCHANGED) if b.size else None


def wr(p, im):
    ok, b = cv2.imencode(".png", im)
    if ok:
        b.tofile(p)


def align(name):
    p = os.path.join(FIG, name)
    im = rd(p)
    if im is None:
        return None
    if im.shape[2] == 3:
        im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    h, w = im.shape[:2]

    # 已处理过（比例已是 2:3）就跳过
    if abs(w / h - RATIO) < 0.02:
        return (w, h, "skip")

    a = im[..., 3]
    ys, xs = np.where(a > 25)
    if not len(ys):
        return None
    x0, x1 = xs.min(), xs.max()

    cw = int(round(h * RATIO))
    if cw <= w:
        return (w, h, "narrow")
    canvas = np.zeros((h, cw, 4), np.uint8)

    px = PAD_L - x0          # 让人物左缘落到 PAD_L
    px = max(0, min(cw - w, px))
    canvas[:, px:px + w] = im

    # 备份一次
    os.makedirs(BAK, exist_ok=True)
    bp = os.path.join(BAK, name)
    if not os.path.exists(bp):
        wr(bp, im)

    wr(p, canvas)
    return (cw, h, "ok")


def main():
    if "--restore" in sys.argv:
        for n in sorted(f for f in os.listdir(BAK) if f.endswith(".png")):
            im = rd(os.path.join(BAK, n))
            if im is not None:
                wr(os.path.join(FIG, n), im)
                print(n, "restored", im.shape[1], "x", im.shape[0])
        return
    for n in sorted(f for f in os.listdir(FIG) if f.endswith(".png")):
        r = align(n)
        if r:
            print("%-10s -> %dx%d  %s" % (n, r[0], r[1], r[2]))


if __name__ == "__main__":
    main()
