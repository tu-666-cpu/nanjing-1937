# -*- coding: utf-8 -*-
"""
立绘重调：从 _toolchain/bak-figure（未提亮的原图）重新出发。

上一版用 gamma 0.52 硬提亮，结果：
  p50 从 17 拉到 77、p95 从 84 拉到 156 —— 暗部被抬成灰雾，制服层次全平，
  剪影风格彻底丢了，人像像一层灰纸片。

本次改用「保留剪影的抬亮」：
  1) 只抬暗部到刚好能看清轮廓（目标 p25≈38、p50≈52），不动高光；
  2) 用 S 曲线压住高光溢出，保留脸/领章的亮部对比；
  3) 冷调偏移（往 #2B556E 的青蓝方向靠），和背景同色系；
  4) 边缘 1px 冷色描边 + 外发光，把人物从深色背景里"抠"出来；
  5) 底部 22% 渐变淡出，避免和文本框硬切。

用法：
  python tools/_figure-tone2.py --preview    # 只出对比图
  python tools/_figure-tone2.py              # 就地替换
"""
import os
import sys
import cv2
import numpy as np


def imread_u(path, flags=cv2.IMREAD_UNCHANGED):
    """cv2.imread 在 Windows 上读不了中文路径，统一走 np.fromfile。"""
    buf = np.fromfile(path, dtype=np.uint8)
    if buf.size == 0:
        return None
    return cv2.imdecode(buf, flags)


def imwrite_u(path, img):
    ext = os.path.splitext(path)[1] or ".png"
    ok, buf = cv2.imencode(ext, img)
    if ok:
        buf.tofile(path)
    return ok

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIG = os.path.join(ROOT, "game", "figure")
BAK = os.path.join(ROOT, "_toolchain", "bak-figure")
PREVIEW = os.path.join(ROOT, "_shots", "figprev")

# 目标亮度（0-255）
# 上一轮把 p50 定在 54，结果人物亮度（50）和背景（55~60）几乎一样，
# 立绘"糊"进背景里，只能靠轮廓光分辨 —— 剪影风格不是这样。
# 剪影要成立：人物必须比背景明显更暗（p50≈30 vs 背景 58），
# 高光留给领章/纽扣/帽檐这些识别点。
P25_TARGET = 22
P50_TARGET = 30
P95_TARGET = 112


def tone(img_bgr):
    """img_bgr: float32 0-255，返回同样尺寸的 float32。"""
    # 用三通道均值而不是 BT.601 灰度：统计口径要和最终观感一致，
    # 否则蓝调图的灰度会把 p95 抬高，映射后高光反而塌下去。
    lum = img_bgr.mean(axis=2)
    opaque = lum > 4
    if opaque.sum() < 100:
        return img_bgr
    vals = lum[opaque]
    p25, p50, p95 = np.percentile(vals, [25, 50, 95])

    # 分段线性映射：暗部抬亮、中间调温和、高光保形
    src = np.array([0.0, max(p25, 1), max(p50, 2), max(p95, 3), 255.0], np.float32)
    dst = np.array([0.0, P25_TARGET, P50_TARGET, P95_TARGET, 168.0], np.float32)
    # 单调化，避免 np.interp 反折
    for i in range(1, len(src)):
        if src[i] <= src[i - 1]:
            src[i] = src[i - 1] + 1e-3
    for i in range(1, len(dst)):
        if dst[i] <= dst[i - 1]:
            dst[i] = dst[i - 1] + 1e-3

    ratio = np.interp(lum, src, dst) / np.maximum(lum, 1.0)
    ratio = cv2.GaussianBlur(ratio, (0, 0), 2.0)
    out = img_bgr * ratio[..., None]

    # 冷调偏移：往青蓝方向压红、抬蓝，跟背景同色系
    b, g, r = out[..., 0], out[..., 1], out[..., 2]
    out = np.dstack([b * 1.06 + 15.0, g * 0.98 + 9.0, r * 0.86 + 4.0])
    return np.clip(out, 0, 255)


def clean_edge(img_bgra, sigma=1.15):
    """重做边缘：把原画自带的「白色羽化描边」换成实心区颜色的柔和过渡。

    原画为了在浅色底上好看，边缘画了一圈偏白的抗锯齿像素
    （实测半透明像素平均 RGB 66/58/48、亮度 84~98，
      而实心区只有 44/33/25、亮度 44）。
    放到深色背景上，这圈白边就是一条发光轮廓，读起来像描了框。

    做法：
      1) 取 alpha>=250 的实心区，用 inpaint 把它周围的颜色填满整张画布；
      2) 边缘像素的 RGB 一律换成 inpaint 出来的实心色（不再偏白）；
      3) alpha 用实心区高斯羽化重算，边缘宽度由 sigma 控制。
    这样边缘颜色来自衣服本身，淡出自然，不会发亮。
    """
    a = img_bgra[..., 3]
    solid = (a >= 250).astype(np.uint8)
    if solid.sum() < 100:
        return img_bgra

    rgb = img_bgra[..., :3].copy()
    filled = cv2.inpaint(rgb, (1 - solid).astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA)
    rgb = np.where(solid[..., None].astype(bool), rgb, filled)

    soft = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), sigma)
    soft = np.clip(soft * 1.15, 0.0, 1.0)
    # 内部保持原 alpha（抗锯齿细节），只在边缘用重算的软边
    inner = (a >= 250)
    alpha = np.where(inner, a.astype(np.float32), soft * 255.0)
    return np.dstack([rgb, np.clip(alpha, 0, 255)]).astype(np.uint8)


def rim_light(img_bgra):
    """外发光 + 冷色描边：把人物从深背景里分离出来。

    关键：轮廓掩膜必须取 alpha>200 的实心区域。
    原画里躯干上有一块 alpha 20~220 的软阴影矩形（x274-469,y266-998），
    用 a>40 做掩膜会把它整个框进去，形态学梯度沿着这个矩形描出一圈亮边，
    屏幕上就是"人物身上套了个发光方框"。用实心阈值即可彻底避开。
    """
    rgb = img_bgra[..., :3].astype(np.float32)
    a = img_bgra[..., 3]
    mask = (a > 200).astype(np.uint8)
    # 轮廓 = 掩膜边缘
    k = np.ones((9, 9), np.uint8)
    edge = cv2.morphologyEx(mask, cv2.MORPH_GRADIENT, k)
    edge = cv2.GaussianBlur(edge.astype(np.float32), (0, 0), 2.6)
    edge = (edge / max(edge.max(), 1e-6))[..., None]
    # 轮廓光必须克制：大衣本身就是方肩直摆的剪影，
    # 0.6 以上的强度会沿着「肩线—摆线—裤线」描出一整圈直边，
    # 在屏幕上读起来就是一个发光方框。0.26 只留一层薄边。
    glow = np.array([168.0, 150.0, 126.0], np.float32)  # BGR 冷白
    rgb = rgb * (1 - edge * 0.26) + glow * (edge * 0.26)
    return np.dstack([np.clip(rgb, 0, 255), a])


def rebuild_alpha(img_bgra):
    """重建 alpha：只保留实心人像，抹掉原画自带的柔化阴影矩形。

    原画在人物躯干周围压了一块 alpha 20~220 的大矩形软阴影（用于柔化边缘），
    在浅色底上它是优点，但在深色背景上会显出方框：
      · 阴影区把背景压暗 → 深色矩形
      · 轮廓光沿矩形梯度描边 → 发光方框
    做法：取 alpha>=250 的实心区域作核心 → 形态学闭运算补洞 →
    高斯羽化当遮罩 → 与原 alpha 相乘。人像内部 alpha 不变（保留抗锯齿），
    远处阴影被乘到 0。
    """
    a = img_bgra[..., 3]
    core = (a >= 250).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(core, 8)
    if n > 1:
        big = 1 + int(np.argmax(stats[1:, 4]))
        core = (lab == big).astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, k)
    mask = cv2.GaussianBlur(core.astype(np.float32), (0, 0), 4.0)
    mask = np.clip(mask * 1.25, 0.0, 1.0)
    out = img_bgra.copy()
    out[..., 3] = np.clip(a.astype(np.float32) * mask, 0, 255).astype(np.uint8)
    return out


def fade_bottom(img_bgra, frac=0.22):
    h = img_bgra.shape[0]
    y0 = int(h * (1 - frac))
    ramp = np.linspace(1.0, 0.0, h - y0, dtype=np.float32) ** 2.2
    img_bgra = img_bgra.astype(np.float32)
    img_bgra[y0:, :, 3] *= ramp[:, None]
    return img_bgra.astype(np.uint8)


def main():
    preview = "--preview" in sys.argv
    os.makedirs(PREVIEW, exist_ok=True)
    names = sorted(f for f in os.listdir(FIG) if f.endswith(".png"))
    tiles = []
    for n in names:
        src_path = os.path.join(BAK, n)
        if not os.path.exists(src_path):
            src_path = os.path.join(FIG, n)
        im = imread_u(src_path, cv2.IMREAD_UNCHANGED)
        if im is None:
            continue
        if im.shape[2] == 3:
            im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
        rgb = tone(im[..., :3].astype(np.float32))
        out = np.dstack([rgb, im[..., 3].astype(np.float32)]).astype(np.uint8)
        out = rebuild_alpha(out)
        out = clean_edge(out)
        out = rim_light(out)
        out = fade_bottom(out)
        if preview:
            prev = out.copy()
            bg = np.full((prev.shape[0], prev.shape[1], 3), (46, 35, 27), np.uint8)
            al = prev[..., 3:4].astype(np.float32) / 255.0
            comp = (prev[..., :3].astype(np.float32) * al + bg * (1 - al)).astype(np.uint8)
            comp = cv2.resize(comp, (256, 384))
            cv2.putText(comp, n.split(".")[0], (6, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1)
            tiles.append(comp)
            imwrite_u(os.path.join(PREVIEW, n), out)
        else:
            imwrite_u(os.path.join(FIG, n), out)
        v = out[..., :3][out[..., 3] > 40].mean(1)
        print("%-10s p25=%.0f p50=%.0f p95=%.0f" % (n, *np.percentile(v, [25, 50, 95])))
    if preview and tiles:
        imwrite_u(os.path.join(ROOT, "_shots", "figprev.png"), np.hstack(tiles))
        print("preview -> _shots/figprev.png")


if __name__ == "__main__":
    main()
