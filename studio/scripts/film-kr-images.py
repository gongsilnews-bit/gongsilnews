# 한국 그림 넣기 — 웹 public/images 에서 골라 public/film/img(+cut) 로 (2026-12-26, 롱폼 L101~L500 재료)
import os, sys
from PIL import Image, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "images"); F = os.path.join(R, "..", "..", "studio", "public", "film")
P = dict(alley="homepage-kinds/shop.jpg", depot="homepage-kinds/factory.jpg", river="study/benefit-youtube-hero-drone.webp", sunset="study/benefit_drone_sample.jpg", deal="study/benefit_joint_contract_stamp.jpg", boss="study/benefit_market_50s_broker.jpg", team="newsrealty/newsrealty_partner_trio_success.jpg", yes="study/benefit-blog-hero-real.webp", lady="study/benefit-vacancy-hero-real.webp", win="study/hero-cheering-man.jpg", talk="study/real-estate-youtube-filming.png", note="realty/newsrealty_local_reporter.jpg", tired="study/study-real-local-busy.webp", worry="study/study-real-local-cost.webp", granny="study/study-real-local-camera.webp", cheer="study/study-real-trio-cheer.webp", walk="study/recommend_real_teheran_man.jpg", tour="study/recommend_real_villa.jpg", shoot="study/study-real-corp-filming.webp", nightwork="study/benefit_blog_hero.jpg", flyer="study/benefit_window_flyer.jpg", toonworry="study/char-local-40s-agency-cost.jpg", toongran="study/char-broker-camera.jpg", toonnight="study/char-broker-busy.jpg", toonmess="study/char-broker-present.jpg", tooncall="newsrealty/sns-busy-agent.webp")
C = dict(figok="realty/sales_news_way.png", figsad="realty/sales_old_way.png", figapt="study/recommend-char-apartment.jpg", figplan="study/recommend-char-office.jpg", figcam="study/recommend-char-villa.jpg", figkey="study/step-char-register.jpg", figphone="study/step-char-webpage.jpg", icgavel="realty/icons/icon_auction_gavel.jpg", icchat="realty/icons/icon_chat_bubbles.jpg", icchart="realty/icons/icon_doc_chart.jpg", icpin="realty/icons/icon_map_pin.jpg")
def fit(im, m=1920):
    k = min(1, m / max(im.size)); return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
for n, p in {**P, **C}.items():
    im = Image.open(os.path.join(R, p)); 
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA"); b = Image.new("RGBA", im.size, "white"); b.alpha_composite(im); im = b
    im = fit(im.convert("RGB")); im.save(os.path.join(F, "img", n + ".jpg"), quality=88)
    if n in C:
        g = im.copy(); w, h = g.size; KEY = (255, 0, 255)
        for x, y in [(2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3), (w // 2, 2), (2, h // 2), (w - 3, h // 2), (w // 2, h - 3)]:
            if g.getpixel((x, y)) != KEY and min(g.getpixel((x, y))) > 200: ImageDraw.floodfill(g, (x, y), KEY, thresh=26)
        a = Image.new("L", g.size, 255); a.putdata([0 if px == KEY else 255 for px in g.getdata()])
        a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1)); o = im.convert("RGBA"); o.putalpha(a); o.save(os.path.join(F, "cut", n + ".webp"), quality=88)
    print(n, im.size, round(im.width / im.height, 3))
