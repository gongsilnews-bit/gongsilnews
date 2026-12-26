# 한국 그림 오리기 — 흰 바탕 그림은 테두리와 이어진 옅은 무채색을 지우고, 사람 사진은 배경 제거 도구 결과(인자 폴더)를 쓴다
import os, sys, numpy as np
from PIL import Image, ImageFilter
from collections import deque
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "film"); M = sys.argv[1]
AI = "figsad icgavel icchat icchart icpin win walk yes granny tour".split()
WH = "figok figapt figplan figcam figkey figphone".split()
def save(im, n):  # 빈 둘레를 자르고 떨어진 부스러기를 지운다 (actor·fig 전용)
    a = np.array(im)
    if n == "figapt": a[:, :330, 3] = 0
    if n == "win": a[:, :482, 3] = 0
    a[..., 3][a[..., 3] < 40] = 0
    im = Image.fromarray(a); im = im.crop(im.getchannel("A").getbbox())
    im.save(os.path.join(F, "cut", n + ".webp"), quality=88)
for n in AI:
    im = Image.open(os.path.join(M, n + ".png")).convert("RGBA"); a = np.array(im); a[..., 3] = np.clip((a[..., 3].astype(int) - 60) * 255 // 150, 0, 255); save(Image.fromarray(a.astype("uint8")), n)
for n in WH:
    im = Image.open(os.path.join(F, "img", n + ".jpg")).convert("RGB"); p = np.array(im).astype(int); lo = {"figkey": 178, "figplan": 178}.get(n, 188)
    bg = (p.min(2) > lo) & (p.max(2) - p.min(2) < 22); h, w = bg.shape; seen = np.zeros_like(bg); q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = 1; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y, x] and not seen[y, x]: seen[y, x] = 1; q.append((y, x))
    while q:
        y, x = q.popleft()
        for b, c in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= b < h and 0 <= c < w and bg[b, c] and not seen[b, c]: seen[b, c] = 1; q.append((b, c))
    al = Image.fromarray(np.where(seen, 0, 255).astype("uint8")).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8)); o = im.convert("RGBA"); o.putalpha(al); save(o, n)
