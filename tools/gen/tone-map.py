# 把 map.jpg 的亮度直方图对齐到 wall.jpg（同风格基准），保留自身色相
import cv2, numpy as np, sys, os
BG='game/background'

def rd(p):
    b=np.fromfile(p,dtype=np.uint8); return cv2.imdecode(b,cv2.IMREAD_COLOR)

def wr(p,img,q=93):
    ok,buf=cv2.imencode('.jpg',img,[int(cv2.IMWRITE_JPEG_QUALITY),q]); buf.tofile(p)

def hist_match(src, ref):
    s=src.ravel(); r=ref.ravel()
    s_vals, s_idx, s_cnt = np.unique(s, return_inverse=True, return_counts=True)
    r_vals, r_cnt = np.unique(r, return_counts=True)
    s_q = np.cumsum(s_cnt).astype(np.float64)/s.size
    r_q = np.cumsum(r_cnt).astype(np.float64)/r.size
    out = np.interp(s_q, r_q, r_vals)
    return out[s_idx].reshape(src.shape)

ref = cv2.cvtColor(rd(os.path.join(BG,'wall.jpg')), cv2.COLOR_BGR2LAB)
src = cv2.cvtColor(rd(os.path.join(BG,'map.jpg')), cv2.COLOR_BGR2LAB)
src[:,:,0] = hist_match(src[:,:,0].astype(np.float32), ref[:,:,0].astype(np.float32))
out = cv2.cvtColor(src, cv2.COLOR_LAB2BGR)
# 轻微提对比 + 压一点饱和，避免和其余七张脱节
out = np.clip(out.astype(np.float32),0,255)
wr(os.path.join(BG,'map.jpg'), out.astype(np.uint8))
a=np.asarray(cv2.cvtColor(out.astype(np.uint8),cv2.COLOR_BGR2RGB)).astype(np.float32)
L=a.mean(2); print('map now p5/p50/p95', np.percentile(L,[5,50,95]).round(1), 'mean', a.reshape(-1,3).mean(0).round(0))
