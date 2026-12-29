"""تجهيز صفحات المصحف من النسخة الرقمية الرسمية لمجمع الملك فهد (إصدار 1441).

python scripts/mushaf.py <mushaf.zip> <quran-data-hafs-3.0.zip>

كل صفحة بتطلع صورة فيها 15 شريط (سطر في كل شريط)، والتطبيق بيوزّعهم على طول الشاشة.
الحروف بتتنقل كأشكال كاملة من ملف المجمع، من غير أي كتابة أو قص. أي فحص يفشل بيوقف السكربت.
المتطلبات: pip install pymupdf pillow numpy
"""
import hashlib, io, json, os, re, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import pymupdf
from PIL import Image

SHA = 'c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb'  # المنشورة في qurancomplex.gov.sa/mushaf-printing
# علامات التشكيل القريبة من الفاصل بين سطرين، وسطر كل واحدة بعد المراجعة بالعين: {صفحة: [[x, y, سطر]]}
MARKS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mushaf-marks.json')))
DATA_SHA = '6d4b6b2b6a290bda1d8e3179bc6aab7d49f6faedd3f2d31f7d589d5e6e99f8f4'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'mushaf')
PITCH, FIRST, SHIFT = 26.86, 88.0, 2.6   # المسافة بين السطور، نص أول سطر عند علامة الآية، ومكان الفراغ بين السطور
TOP, CELL = 22.5, 44.0                   # بداية الشريط فوق نص السطر، وارتفاعه
TEXTW, PAD, WIDTH = 247.0, 3.0, 1080     # عرض الكلام بالنقطة، والهامش، وعرض الصورة بالبكسل
P2 = 21.37                               # المسافة بين سطور صفحتي 1 و2

P = pymupdf.Point


class Shape_:
    """شكل واحد متصل من ملف المجمع"""
    __slots__ = ('items', 'x0', 'y0', 'x1', 'y1', 'pts', 'line', 'rule')

    def __init__(self, items):
        self.items = items
        pts = []
        for it in items:
            if it[0] == 're': pts += [(it[1].x0, it[1].y0), (it[1].x1, it[1].y1), (it[1].x0, it[1].y1), (it[1].x1, it[1].y0)]
            elif it[0] == 'l':
                a, b = it[1], it[2]
                pts += [(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t) for t in (0, .25, .5, .75, 1)]
            else:
                a, b, c, d = it[1:5]
                for t in (0, .25, .5, .75, 1):
                    u = 1 - t
                    pts.append((u**3*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t**3*d.x, u**3*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t**3*d.y))
        self.pts = np.array(pts)
        self.x0, self.y0 = self.pts.min(0); self.x1, self.y1 = self.pts.max(0)
        self.line = self.rule = None

    cy = property(lambda s: (s.y0 + s.y1) / 2)
    cx = property(lambda s: (s.x0 + s.x1) / 2)


def split(path):
    out, cur, end = [], [], None
    for it in path['items']:
        if it[0] not in ('l', 'c', 're'): raise SystemExit(f'شكل غير معروف {it[0]}')
        if it[0] == 're':
            out.append(Shape_([it])); continue
        if end is None or abs(it[1].x - end.x) + abs(it[1].y - end.y) > .01:
            if cur: out.append(Shape_(cur))
            cur = []
        cur.append(it); end = it[-1]
    if cur: out.append(Shape_(cur))
    return out


def dist(a, b):
    gx, gy = max(a.x0 - b.x1, b.x0 - a.x1, 0), max(a.y0 - b.y1, b.y0 - a.y1, 0)
    if gx > 12 or gy > 14: return 99.
    d = a.pts[:, None] - b.pts[None]
    return float(np.sqrt((d * d).sum(2)).min())


def assign(shapes, first, pitch, n, seen={}):
    """سطر كل شكل: بمكانه، وبأقرب شكل ليه. بترجّع أي علامة لسه محتاجة مراجعة"""
    k = pitch / PITCH
    mid = first - SHIFT * k
    for s in shapes: s.rule = min(n - 1, max(0, round((s.cy - mid) / pitch)))
    # الحروف الكبيرة مكانها واضح، والباقي (التشكيل القريب من الفاصل) بأقرب شكل
    core = [s for s in shapes if abs(s.cy - mid - s.rule * pitch) < (6.5 if s.y1 - s.y0 < 8 * k else 11) * k]
    for s in core: s.line = s.rule
    rest = [s for s in shapes if s.line is None]
    # الفاصل الفعلي بين سطرين بعد نص السطر بـ12.7 نقطة
    for s in rest: s.rule = min(n - 1, max(0, int(np.floor((s.cy - mid) / pitch + 1 - 12.7 / PITCH))))
    # الأقرب فالأقرب، عشان العلامة فوق العلامة تتبع اللي تحتها
    best = {id(s): {} for s in rest}
    def relax(s, by):
        d = dist(s, by); b = best[id(s)]
        if d < b.get(by.line, 99): b[by.line] = d
    for s in rest:
        for c in core: relax(s, c)
    lost = []
    while rest:
        s = min(rest, key=lambda s: min(best[id(s)].values(), default=98))
        b = best[id(s)]
        near = min(b, key=b.get) if b else None
        fixed = seen.get((round(float(s.cx), 1), round(float(s.cy), 1)))
        s.line = fixed if fixed is not None else s.rule
        # الطريقتين لازم يتفقوا، أو الحالة تكون متراجعة
        if fixed is None and near != s.rule: lost.append((round(float(s.cx), 1), round(float(s.cy), 1), s.rule, near))
        rest.remove(s)
        for r in rest: relax(r, s)
    # مفيش علامة طايرة: كل علامة قريبة من كلام سطرها
    for s in shapes:
        if (round(float(s.cx), 1), round(float(s.cy), 1)) not in seen and s.y1 - s.y0 < 6 * k and abs(s.cy - mid - s.line * pitch) > 9 * k:
            d = min((dist(s, o) for o in shapes if o is not s and o.line == s.line and o.y1 - o.y0 > 3 * k and o.x1 - o.x0 < 60), default=99)
            if d > 10 * k: lost.append(('float', round(float(s.cx), 1), round(float(s.cy), 1), s.line, round(d, 1)))
    return lost


def load(raw):
    pg = pymupdf.open(stream=raw, filetype='pdf')[0]
    green, ink = [], []
    for x in pg.get_drawings():
        # رأس الصفحة ورقمها بيكتبهم التطبيق، والأبيض خلفية
        if x['layer'].strip().startswith('Header') or not x['fill'] or min(x['fill']) > .99: continue
        (green if x['fill'][0] > .5 else ink).append(x)
    return pg, green, ink


def draw(page, shapes, m, fill):
    if not shapes: return
    sh = page.new_shape()
    for s in shapes:
        for it in s.items:
            if it[0] == 'l': sh.draw_line(it[1] * m, it[2] * m)
            elif it[0] == 'c': sh.draw_bezier(*(q * m for q in it[1:5]))
            else: sh.draw_rect(it[1] * m)
    sh.finish(fill=fill, color=None, width=0, even_odd=True, closePath=True); sh.commit()


def layout(p, raw):
    """أشكال الصفحة كلها ومعاها رقم سطرها"""
    pg, green, ink = load(raw)
    # البرواز وزخرفة الهامش (الجزء والحزب والسجدة) بره عمود الكلام
    side = (lambda s: s.x0 > 300) if p % 2 else (lambda s: s.x1 < 80)
    limit = 12 if p < 3 else 280  # خلفية صفحتي 1 و2 مش مطلوبة
    marks = [(s, x['fill']) for x in green for s in split(x) if s.x1 - s.x0 < limit and s.y1 - s.y0 < 40 and not (p > 2 and side(s))]
    text = [(s, x['fill']) for x in ink for s in split(x)]
    return pg, marks, text


def page(args):
    p, raw, rows, title = args
    pg, marks, text = layout(p, raw)
    small = p < 3
    med = [s for s, _ in marks if (9 < s.x1 - s.x0 < 11.5 if small else 11.5 < s.x1 - s.x0 < 14) and (12 if small else 15) < s.y1 - s.y0 < 19]
    if len(med) != len(rows): raise SystemExit(f'صفحة {p}: {len(med)} علامة آية، والمفروض {len(rows)}')
    first, pitch, n = (210.9, P2, 7) if small else (FIRST, PITCH, 15)
    name = [s for s, _ in text if small and s.cy < 170]
    body = [s for s, _ in text if not (small and s.cy < 170)]
    odd = assign(body, first, pitch, n, {(a, b): l for a, b, l in MARKS.get(str(p), [])})
    for s, _ in marks: s.line = s.rule = min(n - 1, max(0, round((s.cy - first) / pitch)))
    return p, pg, marks, body, name, med, odd, first, pitch, n


def order(med): return sorted(med, key=lambda s: (s.line, -s.cx))


def build(args):
    p, raw, rows, orn = args
    _, pg, marks, body, name, med, odd, first, pitch, n = page(args)
    small = p < 3; k = PITCH / pitch; off = 4 if small else 0
    allx = [s for s in body] + [s for s, _ in marks if s.x1 - s.x0 < 280]
    # عمود الكلام ثابت في كل الصفحات الفردية والزوجية
    x0 = (191.35 - TEXTW / 2 / k) if small else (168.1 if p % 2 else 214.6) - TEXTW / 2
    lo, hi = min(s.x0 for s in body), max(s.x1 for s in body)
    if not small and (lo < x0 - PAD or hi > x0 + TEXTW + PAD): raise SystemExit(f'صفحة {p}: الكلام بره العمود {lo:.1f} {hi:.1f} {x0:.1f}')
    W = TEXTW + 2 * PAD; z = WIDTH / W
    doc = pymupdf.open(); q = doc.new_page(width=W, height=CELL * 15)
    lines = {}
    def mat(l, extra=0): return pymupdf.Matrix(k, 0, 0, k, PAD - x0 * k, (l + off) * CELL + TOP - (first + l * pitch) * k)
    for s, f in marks: lines.setdefault(s.line, []).append((s, f))
    for l, ss in sorted(lines.items()): draw(q, [s for s, _ in ss], mat(l), ss[0][1])
    INK = (.137, .122, .125)
    for l in range(n): draw(q, [s for s in body if s.line == l], mat(l), INK)
    if small:  # عنوان السورة بنفس زخرفة باقي عناوين المجمع
        o = [Shape_(i) for i in orn[0]]; ox0, ox1 = min(s.x0 for s in o), max(s.x1 for s in o); oy = (min(s.y0 for s in o) + max(s.y1 for s in o)) / 2
        draw(q, o, pymupdf.Matrix(1, 0, 0, 1, W / 2 - (ox0 + ox1) / 2, 3 * CELL + TOP - oy), orn[1])
        cx, cy = (min(s.x0 for s in name) + max(s.x1 for s in name)) / 2, (min(s.y0 for s in name) + max(s.y1 for s in name)) / 2
        draw(q, name, pymupdf.Matrix(1.2, 0, 0, 1.2, W / 2 - cx * 1.2, 3 * CELL + TOP - cy * 1.2), INK)
    far = []  # مفيش شكل خارج شريطه
    for s in [*body, *[m for m, _ in marks]]:
        a, b = [(y - first - s.line * pitch) * k + TOP for y in (s.y0, s.y1)]
        if a < .3 or b > CELL - .3: far.append((round(s.cx, 1), round(s.cy, 1), s.line, s.rule, round(a, 1), round(b, 1)))
    pm = q.get_pixmap(matrix=pymupdf.Matrix(z, z), alpha=True)
    a = np.asarray(Image.frombytes('RGBa', (pm.width, pm.height), pm.samples).convert('RGBA')).copy()
    # لونين بس و4 درجات لتنعيم الحواف: الحجم بينزل من 125 ميجا لـ50
    al = np.round(a[..., 3] / 85).astype(np.uint8) * 85
    a[..., :3] = np.where((a[..., 1] > 140)[..., None], (192, 226, 202), (35, 31, 32)); a[..., 3] = al; a[al == 0] = 0
    im = Image.fromarray(a)

    # أماكن الآيات، ومراجعتها مع أرقام السطور في بيانات المجمع
    rng = {}
    for s in body:
        a, b = rng.get(s.line, (1e9, -1e9)); rng[s.line] = (min(a, s.x0), max(b, s.x1))
    X = lambda x: round(((x - x0) * k + PAD) / W * 1000)
    out, prev = [], None
    for m, r in zip(order(med), rows):
        l1 = m.line + 1 + (1 if small else 0)
        if l1 != r['line_end']: raise SystemExit(f"صفحة {p} آية {r['sura_no']}:{r['aya_no']}: آخر سطر {l1} والمفروض {r['line_end']}")
        ls = r['line_start'] - 1 - (1 if small else 0)
        same = prev is not None and prev.line == ls
        if prev is not None and prev.line > ls: raise SystemExit(f"صفحة {p}: ترتيب السطور {r['aya_no']}")
        out.append([ls + off, X(prev.x0) if same else X(rng[ls][1]) + 3, m.line + off, X(m.x0)])
        prev = m
    # إعادة التركيب على المسافات الأصلية لازم تطلع نفس صفحة المجمع
    bad = 0
    if not small:
        a = np.asarray(im).astype(float); cell = pm.height / 15; H = int((CELL + 14 * PITCH) * z) + 2; comp = np.zeros((H, WIDTH))
        dark = a[..., 3] * (a[..., 1] < 150)
        for l in range(15):
            y = l * PITCH * z; c0 = round(l * cell); seg = dark[c0:round((l + 1) * cell)]; y = round(y); comp[y:y + len(seg)] = np.maximum(comp[y:y + len(seg)], seg)
        cl = pymupdf.Rect(x0 - PAD, FIRST - TOP, x0 + TEXTW + PAD, FIRST - TOP + CELL + 14 * PITCH)
        o = pg.get_pixmap(matrix=pymupdf.Matrix(z, z), clip=cl); O = np.frombuffer(o.samples, np.uint8).reshape(o.height, o.width, 3).astype(float)
        od = (O[..., 1] < 110); cd = comp > 145; h, w = min(H, o.height), min(WIDTH, o.width); od, cd = od[:h, :w], cd[:h, :w]
        # سماحية 3 بكسل للتقريب، أصغر من أي نقطة في الخط
        def fat(m, r=3):
            f = m.copy()
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1): f |= np.roll(m, (dy, dx), (0, 1))
            return f
        bad = int((od & ~fat(cd)).sum() + (cd & ~fat(od)).sum())
    return p, im, out, odd, bad, [[float(v) for v in f] for f in far]


def inputs(mz, dz):
    raw = open(mz, 'rb').read()
    if hashlib.sha256(raw).hexdigest() != SHA: raise SystemExit('بصمة ملف المصحف مش مطابقة للمنشورة عند المجمع')
    draw_ = open(dz, 'rb').read()
    if hashlib.sha256(draw_).hexdigest() != DATA_SHA: raise SystemExit('بصمة ملف البيانات اتغيرت')
    z, d = zipfile.ZipFile(io.BytesIO(raw)), zipfile.ZipFile(io.BytesIO(draw_))
    rows = json.loads(d.read(next(n for n in d.namelist() if n.endswith('.json'))).decode('utf-8-sig'))
    for r in rows:
        for c in ('page', 'sura_no', 'aya_no', 'line_start', 'line_end'): r[c] = int(r[c])
    if len(rows) != 6236 or len({r['sura_no'] for r in rows}) != 114 or [r['page'] for r in rows] != sorted(r['page'] for r in rows): raise SystemExit('بيانات الآيات ناقصة')
    files = {int(re.match(r'(\d{3})_', os.path.basename(n))[1]): z.read(n) for n in z.namelist() if n.endswith('.ai')}
    if sorted(files) != list(range(1, 605)): raise SystemExit('الصفحات مش 604')
    return files, rows


def main():
    files, rows = inputs(*sys.argv[1:3])
    only = [int(a) for a in sys.argv[3].split(',')] if len(sys.argv) > 3 else list(files)
    dbg = os.environ.get('MUSHAF_OUT', OUT); os.makedirs(dbg, exist_ok=True)
    _, g187, _ = load(files[187]); o = next(x for x in g187 if 200 < x['rect'].width < 280); orn = ([s.items for s in split(o)], o['fill'])
    by = {}
    for r in rows: by.setdefault(r['page'], []).append(r)
    regions, sums, odds, bads, fars, size = {}, {}, {}, {}, {}, 0
    with ProcessPoolExecutor() as ex:
        for p, im, reg, odd, bad, far in ex.map(build, [(p, files[p], by[p], orn if p < 3 else None) for p in only], chunksize=4):
            b = io.BytesIO()
            im.save(b, 'WEBP', method=6, lossless=True)
            b = b.getvalue(); size += len(b); open(os.path.join(dbg, f'{p}.webp'), 'wb').write(b)
            regions[p] = reg; sums[p] = hashlib.sha256(b).hexdigest()[:16]
            if odd: odds[p] = odd
            if bad: bads[p] = bad
            if far: fars[p] = far
    print('MB', round(size / 1e6, 1), 'pages', len(only), 'recompose diffs', dict(sorted(bads.items(), key=lambda x: -x[1])[:20]))
    if odds: raise SystemExit(f'علامات محتاجة مراجعة: {odds}')
    if max(bads.values(), default=0) > 40: raise SystemExit('صفحة مختلفة عن أصل المجمع')
    if fars: raise SystemExit(f'أشكال خارج الشريط: {fars}')
    if len(only) == 604: write_data(rows, regions, sums)


def write_data(rows, regions, sums):
    names, counts, starts = [], [], {}
    for i, r in enumerate(rows):
        if r['aya_no'] == 1: names.append(r['sura_name_ar']); counts.append(0)
        counts[-1] += 1; starts.setdefault(r['page'], i)
        if r['aya_no'] != counts[-1]: raise SystemExit('ترتيب الآيات فيه فجوة')
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(ROOT, 'src', 'mushaf-data.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// ناتج scripts/mushaf.py من بيانات مجمع الملك فهد، ماتعدلوش بإيدك\n'
                f'export const SURAS = {dump(names)};\n// عدد آيات كل سورة\nexport const COUNTS = {dump(counts)};\n'
                f'// ترتيب أول آية في كل صفحة، من صفر\nexport const PAGE_START = {dump([starts[p] for p in range(1, 605)])};\n')
    # لكل آية: [سطر البداية، مكانها فيه، سطر النهاية، مكانها فيه]، والمكان من ألف من عرض الصورة
    with open(os.path.join(ROOT, 'src', 'mushaf-regions.json'), 'w', newline='\n') as f: f.write('[' + ',\n'.join(dump(regions[p]) for p in range(1, 605)) + ']\n')
    with open(os.path.join(ROOT, 'scripts', 'mushaf-sums.json'), 'w', newline='\n') as f: json.dump(sums, f, indent=0)


if __name__ == '__main__': main()
