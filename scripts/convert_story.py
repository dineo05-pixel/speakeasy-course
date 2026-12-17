"""Convert SpeakEasy .story slides into JSON element lists for exact-position rendering."""
import xml.etree.ElementTree as ET, re, json, hashlib, glob, os, base64, html, shutil

SRC = '/home/claude/story_x/story'
OUT = '/home/claude/speakeasy-course/src/slides'
PUB = '/home/claude/speakeasy-course/public/sl'
os.makedirs(OUT, exist_ok=True); os.makedirs(PUB, exist_ok=True)
PT = 16 / 9  # Storyline font points -> slide px (measured from captures)

# --- asset map: media g -> file in media/ by md5
md5 = {}
for f in glob.glob(f'{SRC}/media/*'):
    md5[hashlib.md5(open(f, 'rb').read()).hexdigest()] = os.path.basename(f)
assets = {}
for xf in [f'{SRC}/story.xml', f'{SRC}/theme/theme.xml'] + glob.glob(f'{SRC}/slideMasters/*.xml'):
    t = open(xf, encoding='utf-8-sig').read()
    for m in re.finditer(r'<(media|image|picture|svg|svgasset|audio)\b[^>]*\bg="([^"]+)"[^>]*>(.*?)</\1>', t, re.S):
        h = re.search(r'<stream>([0-9a-f]{32})</stream>', m.group(3))
        if h and h.group(1) in md5: assets[m.group(2)] = md5[h.group(1)]

used = set()
def asset(g):
    f = assets.get(g)
    if f: used.add(f)
    return f and f'/sl/{f}'

def clr(el):
    if el is None: return None
    c = el.find('.//srgbClr')
    if c is None:
        s = el.find('.//schemeClr')
        return {'lt1': '#FFFFFF', 'dk1': '#000000', 'bg1': '#FFFFFF', 'tx1': '#000000'}.get(s.get('val')) if s is not None else None
    a = c.find('alpha')
    col = '#' + c.get('val')
    if a is not None:
        al = int(a.get('val')) / 100000
        return f'rgba({int(col[1:3],16)},{int(col[3:5],16)},{int(col[5:7],16)},{al:.3f})'
    return col

def bg(b):
    if b is None: return {}
    o = {}
    sf = b.find('solidFill')
    if sf is not None: o['fill'] = clr(sf)
    pf = b.find('picFill')
    if pf is not None: o['img'] = asset(pf.get('assetG'))
    sl = b.find('solidLine')
    if sl is not None:
        o['line'] = clr(sl)
        ls = b.find('lineStyle')
        o['lw'] = float(ls.get('w', 1)) if ls is not None else 1
        if ls is not None and ls.get('dash') not in ('sld', 'cstm', None): o['dash'] = ls.get('dash')
    return o

def fcolor(v):
    if not v: return None
    if v == 'window': return '#FFFFFF'
    if v.startswith('#'):
        p = v.split(',')
        if len(p) == 2: return None if p[1] == '00' else p[0]
        return v
    return {'windowText': '#000000', 'black': '#000000', 'white': '#FFFFFF'}.get(v)

def parse_text(tel):
    if tel is None or not tel.text: return None
    try: d = ET.fromstring(tel.text)
    except Exception: return None
    blocks = []
    for b in d.iter('Block'):
        st = b.find('Style')
        bs = {}
        if st is not None:
            bs['align'] = {'Left': 'left', 'Center': 'center', 'Right': 'right', 'Justify': 'justify'}.get(st.get('Justification'), None)
            rule, val = st.get('LineSpacingRule'), st.get('LineSpacing')
            if rule == 'Exactly' and val: bs['lh'] = round(float(val) * PT, 2)
            elif val: bs['lhm'] = round(float(val) / 20, 3)
            if st.get('SpacingAfter') not in (None, '0'): bs['sa'] = float(st.get('SpacingAfter')) * PT
            if st.get('SpacingBefore') not in (None, '0'): bs['sb'] = float(st.get('SpacingBefore')) * PT
            if st.get('LeadingMargin') not in (None, '0'): bs['indent'] = float(st.get('LeadingMargin')) * PT
            ls = st.find('ListStyle')
            if ls is not None and ls.get('ListType') not in (None, 'None'):
                bs['bullet'] = ls.get('BulletChar') or '•'
        spans = []
        for s in b.findall('Span'):
            ss = s.find('Style'); sp = {'t': s.get('Text', '').replace('\r', '\n')}
            if ss is not None:
                if ss.get('FontSize'): sp['fs'] = round(float(ss.get('FontSize')) * PT, 2)
                if ss.get('FontIsBold') == 'True': sp['b'] = 1
                if ss.get('FontIsItalic') == 'True': sp['i'] = 1
                if ss.get('FontIsUnderline') == 'True': sp['u'] = 1
                c = fcolor(ss.get('ForegroundColor'))
                if c: sp['c'] = c
                if ss.get('FontFamily'): sp['ff'] = ss.get('FontFamily')
                if ss.get('Spacing') not in (None, '0'): sp['ls'] = float(ss.get('Spacing'))
            spans.append(sp)
        if spans and all(sp['t'] == '' for sp in spans): spans = [dict(spans[0], t='')]
        blocks.append({**{k: v for k, v in bs.items() if v is not None}, 's': spans})
    if all(''.join(sp['t'] for sp in b['s']).strip() == '' for b in blocks): return None
    return blocks

def path_from(el):
    pts = el.find('points'); ty = el.find('types')
    if pts is None or ty is None or not ty.text: return None
    P = [(float(p.get('x')), float(p.get('y'))) for p in pts]
    T = base64.b64decode(ty.text)
    d = []; i = 0
    while i < len(P):
        t = T[i] if i < len(T) else 1
        kind = t & 0x7
        if kind == 0: d.append(f'M{P[i][0]:.2f} {P[i][1]:.2f}'); i += 1
        elif kind == 1: d.append(f'L{P[i][0]:.2f} {P[i][1]:.2f}'); i += 1
        elif kind == 3:
            c = P[i:i + 3]
            if len(c) < 3: break
            d.append('C' + ' '.join(f'{x:.2f} {y:.2f}' for x, y in c)); t = T[i + 2] if i + 2 < len(T) else t; i += 3
        else: i += 1
        if t & 0x80: d.append('Z')
    return ''.join(d)

SKIP = {'sound', 'clkAreaRect', 'webObject'}

def conv(el):
    tag = el.tag
    loc = el.find('loc')
    if loc is None: return None
    l, t, r, b = (float(loc.get(k)) for k in 'ltrb')
    o = {'k': tag, 'n': el.get('name') or '', 'x': round(l, 2), 'y': round(t, 2), 'w': round(r - l, 2), 'h': round(b - t, 2)}
    if el.get('customName'): o['cn'] = el.get('customName')
    if tag == 'sound': o['audio'] = el.get('typeName'); return o
    if tag == 'clkAreaRect': o['hot'] = 1; return o
    rot = el.get('rot')
    if rot not in (None, '-1', '0'): o['rot'] = float(rot)
    o.update(bg(el.find('bG')))
    pg = el.find('prstGeom')
    if pg is not None and len(pg):
        g = pg[0]
        if g.tag == 'roundRect' or g.tag == 'roundedCorners':
            if g.get('radius'): o['rad'] = float(g.get('radius'))
            else: o['radc'] = 1
        elif g.tag == 'oval': o['oval'] = 1
        elif 'Call' in g.tag:
            v = g.find('v'); o['callout'] = [float(v.get('x')), float(v.get('y'))] if v is not None else [0, 1]; o['rad'] = 0.1667
        elif g.tag not in ('rect',): o['geom'] = g.tag
    if tag == 'roundRect' and 'rad' not in o: o['radc'] = 1
    if tag == 'oval': o['oval'] = 1
    if tag in ('pic', 'svgimage'):
        o['img'] = asset(el.get('assetG')) or o.get('img')
    if tag == 'importedVector':
        o['path'] = path_from(el)
        pts = el.find('points')
        if pts is not None and len(pts):
            xs = [float(p.get('x')) for p in pts]; ys = [float(p.get('y')) for p in pts]
            o['vb'] = [round(min(xs), 3), round(min(ys), 3), round(max(max(xs) - min(xs), 0.01), 3), round(max(max(ys) - min(ys), 0.01), 3)]
    tm = el.find('textMargin')
    if tm is not None and tm.get('l') != '-1': o['pad'] = [float(tm.get(k)) for k in 'ltrb']
    txt = parse_text(el.find('text'))
    if txt:
        o['text'] = txt; o['va'] = el.get('vertAlign') or 't'
        if el.get('wrap') == 'false' or el.get('wrap') == 'none': o['nowrap'] = 1
    tc = el.find('tmCtxLst')
    if tc is not None and len(tc):
        st = int(tc[0].get('start', 0))
        if st > 0: o['start'] = st
        if tc[0].get('untilEnd') == 'false': o['dur'] = int(tc[0].get('dur', 0))
    if el.get('initState') and el.get('initState') not in ('',): o['init'] = el.get('initState')
    sl = el.find('stateLst')
    if sl is not None and len(sl):
        states = {}
        for s in sl:
            nm = s.get('name')
            inner = s.find('shapeLst')
            inner = inner[0] if inner is not None and len(inner) else s
            so = bg(inner.find('bG'))
            stx = parse_text(inner.find('text'))
            if stx: so['text'] = stx
            loc2 = s.find('loc')
            states[nm] = so
        o['states'] = states
    if 'text' not in o and o.get('states', {}).get('Normal', {}).get('text'):
        o['text'] = o['states']['Normal']['text']; o['va'] = el.get('vertAlign') or 'm'
    if tag in ('checkBox', 'radioButton'):
        o['tm'] = [float(el.find('textMargin').get(k)) for k in 'ltrb'] if el.find('textMargin') is not None else None
    return o

def tstart(el):
    tc = el.find('tmCtxLst')
    if tc is not None and len(tc): return int(tc[0].get('start', 0))
    return 0

def shapes(lst):
    out = []
    if lst is None: return out
    gstart = {}
    for el in lst:
        if el.tag == 'group':
            gstart[el.get('g')] = (tstart(el), el.get('parentG'), el.get('initState'))
    def inherited(pg):
        best, hid = 0, False
        while pg in gstart:
            st, par, ini = gstart[pg]
            best = max(best, st); hid = hid or ini == 'Hidden'
            pg = par
        return best, hid
    zinfo = {e.get('g'): (int(e.get('zOrder') or 0), e.get('parentG')) for e in lst}
    def zkey(el):
        chain = [int(el.get('zOrder') or 0)]; pg = el.get('parentG')
        while pg in zinfo:
            z, par = zinfo[pg]; chain.insert(0, z); pg = par
        return chain
    ordered = sorted([e for e in lst], key=zkey)
    for el in ordered:
        if el.tag == 'group': continue  # children are listed flat
        c = conv(el)
        if not c: continue
        st, hid = inherited(el.get('parentG'))
        if st > c.get('start', 0): c['start'] = st
        if hid: c['init'] = 'Hidden'
        if el.get('parentG'): c['grp'] = el.get('parentG')[:8]
        out.append(c)
    return out

story = ET.parse(f'{SRC}/story.xml').getroot()
rels = dict((i, t) for t, i in re.findall(r'Target="(/story/slides/[^"]+)" Id="([^"]+)"', open(f'{SRC}/_rels/story.xml.rels', encoding='utf-8-sig').read()))
index = []
for sc in story.iter('scene'):
    for sid in sc.iter('sldId'):
        f = rels.get(sid.text)
        if not f: continue
        x = ET.parse(SRC + f[6:]).getroot()
        key = os.path.basename(f)[:-4]
        bgo = bg(x.find('bg'))
        nm = x.get('name') or ''
        if not bgo.get('fill'):
            bgo = {'fill': '#F3EBDD'} if (nm in ('Title', 'Reflection', 'Call goals', "Who's on the call", "Laura's desk") or nm.startswith('6.')) else ({} if nm.startswith('Overlay') else {'fill': '#15191E'})
        data = {'id': key, 'name': x.get('name'), 'bg': bgo, 'el': shapes(x.find('shapeLst')), 'layers': []}
        ll = x.find('sldLayerLst')
        if ll is not None:
            for ly in ll:
                data['layers'].append({'name': ly.get('name'), 'el': shapes(ly.find('shapeLst'))})
        json.dump(data, open(f'{OUT}/{key}.json', 'w'), separators=(',', ':'))
        index.append([key, x.get('name'), sc.get('name')])
json.dump(index, open(f'{OUT}/index.json', 'w'), indent=0)
for f in used: shutil.copy(f'{SRC}/media/{f}', PUB)
print(len(index), 'slides;', len(used), 'images;', len(assets), 'assets mapped')
