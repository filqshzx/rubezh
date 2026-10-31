# Сетка контроля фронта (≈9 км) + населённые пункты для карты боевых действий.
# Вход: src/geo.js, /tmp/cities500.txt (GeoNames). Выход: src/front_data.js
import json,re,sys
from shapely.geometry import Polygon,Point,MultiPolygon
from shapely.prepared import prep
from shapely.ops import unary_union
src=open('/data/pax/src/geo.js',encoding='utf-8').read()
GEO=json.loads(src[src.index('=')+1:].strip().rstrip(';'))
RIDS=[r for r in GEO['r'] if r['id'].startswith('UA-') or r['id'] in('RU-BRY','RU-KRS','RU-BEL')]
def poly(r):
    ps=[]
    for ring in r['p']:
        pts=list(zip(ring[0::2],ring[1::2]))
        if len(pts)>=3:
            p=Polygon(pts)
            if not p.is_valid: p=p.buffer(0)
            ps.append(p)
    return unary_union(ps)
polys=[(r['id'],poly(r)) for r in RIDS]
prepd=[(i,prep(p),p) for i,p in polys]
allu=unary_union([p for _,p in polys])
LON0,LAT0,DX,DY=22.0,44.2,0.06,0.04
W=int((40.4-LON0)/DX)+1; H=int((54.1-LAT0)/DY)+1
ids=[i for i,_ in polys]
cells=[]
for y in range(H):
    row=[]
    lat=LAT0+(y+0.5)*DY
    for x in range(W):
        lon=LON0+(x+0.5)*DX; pt=Point(lon,lat); k=' '
        for j,(i,pp,p) in enumerate(prepd):
            if pp.contains(pt): k=chr(48+j); break
        row.append(k)
    cells.append(''.join(row))
grid=''.join(cells)
print('grid',W,H,'inside',sum(c!=' ' for c in grid),file=sys.stderr)
# населённые пункты
UKR=set('іїєґІЇЄҐ')
def norm(s):
    s=s.lower().replace('ё','е').replace('і','и').replace('ї','и').replace('є','е').replace('ґ','г').replace('ы','и').replace('э','е').replace('й','и')
    return re.sub(r"[ьъ'’ʼ`\-\s\.]",'',s)
towns=[]
RU={};UK={};HIST=set()
for c in('UA','RU'):
    for line in open('/tmp/an_%s/%s.txt'%(c,c),encoding='utf-8'):
        f=line.rstrip('\n').split('\t')
        if len(f)<8: continue
        gid,lang,nm,pref,hist=f[1],f[2],f[3],f[4],f[7]
        if hist=='1' or (len(f)>9 and f[9]): HIST.add((gid,nm)); continue
        if lang=='ru':
            if gid not in RU or pref=='1': RU[gid]=nm
        elif lang=='uk':
            if gid not in UK or pref=='1': UK[gid]=nm
bad={'PPLX','PPLH','PPLQ','PPLW','PPLCH'}
aprep=prep(allu.buffer(0.15))
for line in open('/tmp/cities500.txt',encoding='utf-8'):
    f=line.rstrip('\n').split('\t')
    if f[8] not in('UA','RU'): continue
    if f[7] in bad: continue
    lat,lon=float(f[4]),float(f[5])
    if f[8]=='RU' and not(43.5<lat<54.2 and 31<lon<41): continue
    if not aprep.contains(Point(lon,lat)): continue
    pop=int(f[14] or 0)
    alts=[a for a in f[3].split(',') if re.search('[а-яА-ЯіїєґІЇЄҐ]',a)]
    ru=[a for a in alts if not (set(a)&UKR) and not re.search('[ўЎ]',a) and ' ' not in a or (f[8]=='RU' and a)]
    gid=f[0]
    name=RU.get(gid) or UK.get(gid) or (ru[0] if ru else (alts[0] if alts else f[1]))
    al=sorted(set([norm(a) for a in alts+[f[1],f[2],name,UK.get(gid,'')] if a and len(a)<40 and (f[0],a) not in HIST]))
    towns.append([name,round(lon,4),round(lat,4),pop,'|'.join(al)])
towns.sort(key=lambda t:-t[3])
print('towns',len(towns),file=sys.stderr)
out='window.FRONT='+json.dumps({'lon0':LON0,'lat0':LAT0,'dx':DX,'dy':DY,'W':W,'H':H,'regs':ids,'grid':grid,'towns':towns},ensure_ascii=False,separators=(',',':'))+';\n'
open('/data/pax/src/front_data.js','w',encoding='utf-8').write(out)
print('bytes',len(out.encode()),file=sys.stderr)
