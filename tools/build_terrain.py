# Местность для фронта: на сетке FRONT (≈5 км) — вода, реки (барьеры), мосты, дороги, соседние страны вне сетки.
# Источники: Natural Earth 10m (public domain). Выход: src/terrain_data.js  window.TERR={t:"...",oc:"...",ocs:[...]}
import json,sys,math,shapefile
sys.path.insert(0,'/data/pax/tools'); from geo_load import load
from shapely.geometry import shape,Point,box,Polygon
from shapely.prepared import prep
from shapely.ops import unary_union
from shapely.strtree import STRtree
NE='/data/cache/ne/'
s=open('/data/pax/src/front_data.js').read(); F=json.loads(s[s.index('=')+1:].strip().rstrip(';'))
W,H,lon0,lat0,dx,dy=F['W'],F['H'],F['lon0'],F['lat0'],F['dx'],F['dy']; grid=F['grid']
BB=box(lon0-0.5,lat0-0.5,lon0+W*dx+0.5,lat0+H*dy+0.5)
def rd(n):
    r=shapefile.Reader(NE+f'{n}/{n}.shp'); fl=[x[0] for x in r.fields[1:]]
    for rec,sh in zip(r.records(),r.shapes()):
        b=sh.bbox
        if b[2]<BB.bounds[0] or b[0]>BB.bounds[2] or b[3]<BB.bounds[1] or b[1]>BB.bounds[3]: continue
        yield dict(zip(fl,rec)),shape(sh.__geo_interface__)
cx=lambda x: lon0+(x+0.5)*dx; cy=lambda y: lat0+(y+0.5)*dy
T=bytearray(b'0'*(W*H))   # 0 суша,1 дорога,2 малая река,3 средняя река,4 большая река/водохранилище,5 мост,6 море
# вода: море + озёра/водохранилища/лиманы (по центру клетки)
water=[g.intersection(BB) for rec,g in rd('ne_10m_ocean')]
lakes=[g for rec,g in rd('ne_10m_lakes')]+[g for rec,g in rd('ne_10m_lakes_europe')]
sea=prep(unary_union(water)); lk=prep(unary_union(lakes)) if lakes else None
for y in range(H):
    for x in range(W):
        p=Point(cx(x),cy(y))
        if sea.contains(p): T[y*W+x]=ord('6')
        elif lk and lk.contains(p): T[y*W+x]=ord('4')
# линии с суперпокрытием (все задетые клетки — без диагональных «щелей»)
def cells_line(coords):
    out=[]
    for (a,b),(c,d) in zip(coords,coords[1:]):
        x0=(a-lon0)/dx; y0=(b-lat0)/dy; x1=(c-lon0)/dx; y1=(d-lat0)/dy
        n=int(max(abs(x1-x0),abs(y1-y0))*4)+1
        px=py=None
        for k in range(n+1):
            t=k/n; X=int(math.floor(x0+(x1-x0)*t)); Y=int(math.floor(y0+(y1-y0)*t))
            if px is not None and X!=px and Y!=py: out.append((X,py))  # заполняем угол
            out.append((X,Y)); px,py=X,Y
    return [(x,y) for x,y in out if 0<=x<W and 0<=y<H]
def lines(g):
    if g.geom_type=='LineString': return [list(g.coords)]
    if g.geom_type=='MultiLineString': return [list(l.coords) for l in g.geoms]
    return []
MAJ={'Dnipro','Dnieper'}; MED={'Desna','Dniester','Pripyat','Prypyat','Donets','Seversky Donets','Southern Bug','Bug','Oskol','Inhulets','Seym','Psel','Vorskla','Sula','Samara','Zakhidnyy Buh'}
rv={}
for n in ['ne_10m_rivers_lake_centerlines','ne_10m_rivers_europe']:
    for rec,g in rd(n):
        nm=(rec.get('name') or '').strip(); lvl=4 if nm in MAJ else 3 if nm in MED else 2
        if rec.get('featurecla','').lower().startswith('lake') and lvl<4: lvl=max(lvl,3)
        for l in lines(g):
            for c in cells_line(l):
                i=c[1]*W+c[0]; rv[i]=max(rv.get(i,0),lvl)
for i,l in rv.items():
    if T[i]==ord('6'): continue
    T[i]=ord(str(max(l,int(chr(T[i])) if T[i]!=ord('1') else 0)))
# дороги
road=set()
for rec,g in rd('ne_10m_roads'):
    if rec.get('featurecla','')=='Ferry' or 'ferry' in str(rec.get('type','')).lower(): continue
    for l in lines(g):
        for c in cells_line(l): road.add(c[1]*W+c[0])
for i in road:
    t=T[i]
    if t==ord('0'): T[i]=ord('1')
    elif t in (ord('2'),ord('3')): T[i]=ord('5')   # дорога через малую/среднюю реку = мост
# мосты и плотины через Днепр/водохранилища (вручную, т.к. дороги часто идут вдоль берега)
BR=[('Антоновский мост',46.672,32.712),('Каховская ГЭС',46.778,33.370),('Запорожье (Хортица)',47.840,35.090),('Запорожье ДнепроГЭС',47.870,35.085),('Днепр',48.455,35.060),('Днепр-2',48.48,35.00),('Каменское',48.52,34.62),('Кременчуг',49.065,33.425),('Черкассы',49.43,32.13),('Канев',49.73,31.48),('Ржищев/Трипольская',50.10,30.85),('Киев-юг',50.40,30.58),('Киев-центр',50.45,30.57),('Киев-север',50.50,30.55),('Вышгород (Киевская ГЭС)',50.59,30.50),('Чонгар',46.00,34.48),('Перекоп',46.15,33.70),('Геническ-Арабатка',46.17,34.82),('Светловодск',49.05,33.25),('Новый Кайдак',48.50,34.95)]
def setb(lat,lon):
    x=int((lon-lon0)/dx); y=int((lat-lat0)/dy)
    for yy in range(y-1,y+2):
        for xx in range(x-1,x+2):
            if 0<=xx<W and 0<=yy<H:
                i=yy*W+xx
                if T[i] in (ord('3'),ord('4')): T[i]=ord('5')
for nm,la,lo in BR: setb(la,lo)
# перешейки/мосты к Крыму могут быть «водой» у берега — оставляем сушей там, где есть клетка сетки
# соседние страны вне сетки (для «тыла»: Беларусь, Россия и т.д.)
R=load(); geoms=[];tags=[]
for r in R:
    for q in r['p']:
        if len(q)<6: continue
        p=Polygon(list(zip(q[0::2],q[1::2])))
        if not p.is_valid: p=p.buffer(0)
        if p.intersects(BB): geoms.append(p); tags.append(r.get('c') or r['id'] if r.get('whole') else None)
# у регионов (не стран) берём страну из GEO.r
s2=open('/data/pax/src/geo.js').read(); GJ=json.loads(s2[s2.index('=')+1:].strip().rstrip(';'))
cof={r['id']:r['c'] for r in GJ['r']}; cof.update({c['id']:c['id'] for c in GJ['c']})
geoms=[];tags=[]
for r in R:
    for q in r['p']:
        if len(q)<6: continue
        p=Polygon(list(zip(q[0::2],q[1::2])))
        if not p.is_valid: p=p.buffer(0)
        if p.intersects(BB): geoms.append(p); tags.append(cof.get(r['id'],r['id']))
tree=STRtree(geoms); ocs=[]; OC=bytearray(b' '*(W*H))
for y in range(H):
    for x in range(W):
        i=y*W+x
        if grid[i]!=' ': continue
        p=Point(cx(x),cy(y)); hit=None
        for k in tree.query(p):
            if geoms[k].contains(p): hit=tags[k]; break
        if hit and T[i]!=ord('6'):
            if hit not in ocs: ocs.append(hit)
            OC[i]=48+ocs.index(hit)
out={'t':T.decode(),'oc':OC.decode(),'ocs':ocs,'bridges':[[n,la,lo] for n,la,lo in BR]}
open('/data/pax/src/terrain_data.js','w').write('window.TERR='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
from collections import Counter
print(Counter(T.decode()), ocs)
