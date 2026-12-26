# Uygulama simgeleri: saydam zeminde bisikletli Popeye -> android-res/mipmap-*, assets/icon.png, assets/icon-512.png
from PIL import Image, ImageDraw
import os, math
ROOT = os.path.join(os.path.dirname(__file__), '..')
src = Image.open(os.path.join(ROOT, 'assets/src/hero.png')).convert('RGBA')
cw, ch = src.width / 4, src.height / 3
cell = src.crop((round(1 * cw), 0, round(2 * cw), round(ch)))  # kare 1: öne eğik (sürüş)
hero = cell.crop(cell.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())

def art(size=1024):
    im = Image.new('RGBA', (size, size))
    d = ImageDraw.Draw(im)
    s = size / 1024
    r = 170 * s
    cy = 790 * s
    rx, fx = 250 * s, 780 * s
    ink = (26, 17, 16, 255)
    red = (210, 58, 44, 255)
    for x in (rx, fx):
        d.ellipse([x - r, cy - r, x + r, cy + r], outline=(27, 27, 31, 255), width=round(44 * s))
        d.ellipse([x - r + 30 * s, cy - r + 30 * s, x + r - 30 * s, cy + r - 30 * s], outline=(80, 81, 88, 255), width=round(8 * s))
        for k in range(6):
            a = k * math.pi / 6
            d.line([x - math.cos(a) * (r - 30 * s), cy - math.sin(a) * (r - 30 * s), x + math.cos(a) * (r - 30 * s), cy + math.sin(a) * (r - 30 * s)], fill=(201, 204, 212, 255), width=round(7 * s))
    crank = (480 * s, cy)
    seat = (400 * s, 520 * s)
    head = (690 * s, 500 * s)
    for a, b in [((rx, cy), crank), ((rx, cy), seat), (crank, seat), (crank, head), (seat, head), (head, (fx, cy))]:
        d.line([a, b], fill=ink, width=round(46 * s))
        d.line([a, b], fill=red, width=round(32 * s))
    d.line([head, (730 * s, 420 * s)], fill=(154, 160, 170, 255), width=round(22 * s))
    d.line([(690 * s, 420 * s), (790 * s, 420 * s)], fill=(42, 42, 42, 255), width=round(28 * s))
    # Popeye (öne eğik)
    k = 640 * s / max(hero.size)
    hh = hero.resize((round(hero.width * k), round(hero.height * k)), Image.LANCZOS)
    im.alpha_composite(hh, (round(190 * s), round(770 * s - hh.height)))
    # rulo gazete
    pap = Image.new('RGBA', (round(300 * s), round(120 * s)))
    pd = ImageDraw.Draw(pap)
    pd.rounded_rectangle([8 * s, 8 * s, 292 * s, 112 * s], radius=round(50 * s), fill=(244, 241, 232, 255), outline=(58, 52, 40, 255), width=round(10 * s))
    pd.rectangle([200 * s, 8 * s, 230 * s, 112 * s], fill=(216, 52, 44, 255))
    pap = pap.rotate(-35, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(pap, (round(690 * s), round(40 * s)))
    return im.crop(im.getbbox())

base = art()
def fit(size, fill):
    im = Image.new('RGBA', (size, size))
    k = fill * size / max(base.size)
    c = base.resize((round(base.width * k), round(base.height * k)), Image.LANCZOS)
    im.alpha_composite(c, ((size - c.width) // 2, (size - c.height) // 2))
    return im

dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for dn, sz in dens.items():
    out = os.path.join(ROOT, 'android-res', 'mipmap-' + dn)
    os.makedirs(out, exist_ok=True)
    fit(sz, 0.96).save(os.path.join(out, 'ic_launcher.png'))
    fit(sz, 0.96).save(os.path.join(out, 'ic_launcher_round.png'))
    fs = sz * 108 // 48  # uyarlanabilir simge ön katmanı (güvenli alan %66)
    fit(fs, 0.64).save(os.path.join(out, 'ic_launcher_foreground.png'))
os.makedirs(os.path.join(ROOT, 'android-res/values'), exist_ok=True)
open(os.path.join(ROOT, 'android-res/values/ic_launcher_background.xml'), 'w').write(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#00000000</color>\n</resources>\n')
fit(192, 0.96).save(os.path.join(ROOT, 'assets/icon.png'))
fit(512, 0.96).save(os.path.join(ROOT, 'assets/icon-512.png'))
print('ok')
