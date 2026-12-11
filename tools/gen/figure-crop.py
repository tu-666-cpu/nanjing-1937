# -*- coding: utf-8 -*-
"""
立绘裁边：去掉大片透明留白，让人物在舞台容器里占得更满、更靠左。

原图统一 1024×1536，但人物实际只占中间 x≈252~744（约 45% 宽度），
引擎把整张纹理按容器 960×1440 等比适配，于是人物只剩舞台左半屏的
不到一半宽度，看着又小又居中。

做法：按 alpha 包围盒外扩一点边距后裁切，人物占比立刻上去。
裁切后的宽高比不再是 2:3，正好用来验证引擎的适配模式
（contain / cover / stretch 三者行为完全不同）。

用法：
  python tools/_figure-crop.py            # 就地裁切（原图在 _toolchain/bak-figure）
  python tools/_figure-crop.py --restore  # 从备份还原成 1024×1536
"""
import os
import sys
import numpy as np
import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FIG = os.path.join(ROOT, "game", "figure")
BAK = os.path.join(ROOT, "_toolchain", "bak-figure")

PAD_X = 0.10      # 左右各留 10% 包围盒宽度
ALPHA_TH = 25

# 垂直构图：人物占成品图高度的 BODY_H，上方留 TOP_H 给头顶，
# 下方留 BOT_H（脚略出画面，被文本框自然切断）。
# 上一版直接裁到包围盒，人物铺满整图 → 引擎 contain 后头顶贴屏幕顶端。
BODY_H = 0.88
TOP_H = 0.10
BOT_H = 0.02


def imread_u(path):
    buf = np.fromfile(path, dtype=np.uint8)
    return cv2.imdecode(buf, cv2.IMREAD_UNCHANGED) if buf.size else None


def imwrite_u(path, img):
    ok, buf = cv2.imencode(os.path.splitext(path)[1] or ".png", img)
    if ok:
        buf.tofile(path)
    return ok


def crop_one(name, restore=False):
    # 注意：裁边必须作用在「已调色」的成品上，不能回头读 bak-figure。
    # 之前读 BAK 导致 tone2 的成果被原图裁切版覆盖，两轮截图字节完全相同。
    src = os.path.join(FIG, name)
    if not os.path.exists(src):
        src = os.path.join(BAK, name)
    im = imread_u(src)
    if im is None:
        return None
    if im.shape[2] == 3:
        im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    h, w = im.shape[:2]
    if restore:
        imwrite_u(os.path.join(FIG, name), im)
        return (w, h)

    a = im[..., 3]
    ys, xs = np.where(a > ALPHA_TH)
    if len(ys) == 0:
        return None
    x0, x1 = xs.min(), xs.max()
    y0, y1 = ys.min(), ys.max()
    bw, bh = x1 - x0 + 1, y1 - y0 + 1

    pad_x = int(bw * PAD_X)
    cx0 = max(0, x0 - pad_x)
    cx1 = min(w, x1 + 1 + pad_x)
    body = im[y0:y1 + 1, cx0:cx1]
    bh2, bw2 = body.shape[:2]

    # 把人物放进更高的透明画布：上方留 TOP_H、下方留 BOT_H
    out_h = int(round(bh2 / BODY_H))
    pad_t = int(round(out_h * TOP_H))
    canvas = np.zeros((out_h, bw2, 4), np.uint8)
    end = min(out_h, pad_t + bh2)
    canvas[pad_t:end] = body[: end - pad_t]
    imwrite_u(os.path.join(FIG, name), canvas)
    return (canvas.shape[1], canvas.shape[0])


def main():
    restore = "--restore" in sys.argv
    for n in sorted(f for f in os.listdir(BAK) if f.endswith(".png")):
        r = crop_one(n, restore)
        if r:
            print("%-10s -> %dx%d" % (n, *r))


if __name__ == "__main__":
    main()
