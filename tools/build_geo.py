import json
from shapely.geometry import shape, mapping, Polygon, MultiPolygon, box
from shapely.ops import unary_union
from shapely import affinity
R='/data/game/raw/'
a0=json.load(open(R+'a0_50.json'))['features']
a1=json.load(open(R+'a1_10.json'))['features']
SPLIT=['RUS','UKR','BLR','USA','CAN','CHN','IND','BRA','AUS','KAZ']
FIXN={'RU-ALT':'Алтайский край','UA-32':'Киевская область','RU-MOW':'Московская область','RU-MOS':'Москва'}
def shift(g,iso):
    # antimeridian: Russia east to +, USA west to -
    polys=list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
    out=[]
    for p in polys:
        x=p.centroid.x
        if iso in('RUS',) and x<0: p=affinity.translate(p,360)
        if iso in('USA',) and x>0: p=affinity.translate(p,-360)
        out.append(p)
    return MultiPolygon(out) if len(out)>1 else out[0]
def enc(g,tol,dec,minarea):
    g=g.simplify(tol,preserve_topology=True)
    polys=list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
    res=[]
    for p in polys:
        if p.is_empty or p.area<minarea: continue
        ring=[]
        for x,y in p.exterior.coords: ring+= [round(x,dec),round(y,dec)]
        if len(ring)>=6: res.append(ring)
    if not res and polys: # keep biggest
        p=max(polys,key=lambda q:q.area); ring=[]
        for x,y in p.exterior.coords: ring+=[round(x,dec),round(y,dec)]
        res.append(ring)
    return res
countries=[]
for f in a0:
    p=f['properties']; a3=p['ADM0_A3']
    if a3 in SPLIT or a3=='ATA': continue
    g=shape(f['geometry'])
    if a3=='FJI':
        g=MultiPolygon([q if q.centroid.x>0 else affinity.translate(q,360) for q in (g.geoms if g.geom_type=='MultiPolygon' else [g])])
    countries.append({'id':a3,'n':p.get('NAME_RU') or p['NAME'],'p':enc(g,0.03,2,0.002)})
regs=[]
DPR=Polygon([(40.6,49.2),(39.9,48.95),(39.6,48.72),(39.3,48.62),(38.95,48.62),(38.65,48.68),(38.45,48.6),(38.28,48.48),(38.05,48.42),(37.95,48.32),(37.84,48.2),(37.72,48.12),(37.64,48.02),(37.55,47.95),(37.6,47.78),(37.72,47.5),(37.86,47.12),(37.9,46.8),(40.6,46.8)])
for f in a1:
    p=f['properties']; a3=p['adm0_a3']
    if a3 not in SPLIT: continue
    iso=p['iso_3166_2']
    if not p.get('name_ru') or '~' in iso: continue
    g=shift(shape(f['geometry']),a3)
    n=FIXN.get(iso,p['name_ru'])
    origin='UKR' if iso.startswith('UA-') else a3
    tol=0.012 if a3 in('UKR','BLR') or iso.startswith('UA-') else (0.025 if a3=='RUS' else 0.04)
    dec=3 if tol<0.02 else 2
    ma=0.0005 if tol<0.02 else 0.004
    if iso in('UA-14','UA-09'):
        occ=g.intersection(DPR); rest=g.difference(DPR)
        sub='ДНР' if iso=='UA-14' else 'ЛНР'
        regs.append({'id':iso,'c':'UKR','n':n,'p':enc(rest,tol,dec,ma)})
        regs.append({'id':iso+'D','c':'UKR','n':n+' ('+sub+')','p':enc(occ,tol,dec,ma)})
        continue
    # merge duplicate iso (e.g. KZ-ALA, AU-NSW)
    ex=[r for r in regs if r['id']==iso]
    if ex:
        iso=iso+'b'
    regs.append({'id':iso,'c':origin,'n':n,'p':enc(g,tol,dec,ma)})
regs=[r for r in regs if r['p']]
cnames={f['properties']['ADM0_A3']:(f['properties'].get('NAME_RU') or f['properties']['NAME']) for f in a0}
out={'c':countries,'r':regs,'cn':{k:cnames[k] for k in SPLIT}}
s='window.GEO='+json.dumps(out,separators=(',',':'),ensure_ascii=False)+';'
open('/data/pax/src/geo.js','w').write(s)
print(len(countries),len(regs),len(s))
import collections;print(collections.Counter(r['c'] for r in regs))
