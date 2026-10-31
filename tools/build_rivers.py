# Реки и водохранилища для отрисовки на карте (Natural Earth 10m, public domain) → src/rivers_data.js
# window.RIV={r:[[ранг, lon,lat,...]], l:[[lon,lat,...]]}; ранг 4 Днепр/Дунай, 3 крупные, 2 средние, 1 малые
import json,shapefile
from shapely.geometry import shape,box
B=box(20,43.3,42.5,54.5)
MED={'Desna','Dniester','Pripyat','Prypyat','Donets','Seversky Donets','Southern Bug','Bug','Oskol','Inhulets','Seym','Psel','Vorskla','Sula','Samara','Prut','Don','Sozh','Teteriv','Ros','Horyn','Haryn','Sluch','Styr','Siret','Zakhidnyy Buh','Tisza','Byarezina'}
def rd(n):
    r=shapefile.Reader(f'/data/cache/ne/{n}/{n}.shp'); fl=[x[0] for x in r.fields[1:]]
    for rec,sh in zip(r.records(),r.shapes()):
        b=sh.bbox
        if b[2]<B.bounds[0] or b[0]>B.bounds[2] or b[3]<B.bounds[1] or b[1]>B.bounds[3]: continue
        yield dict(zip(fl,rec)),shape(sh.__geo_interface__)
def q(cs): out=[]; [out.extend([round(x,3),round(y,3)]) for x,y in cs]; return out
def lines(g):
    if g.is_empty: return []
    if g.geom_type=='LineString': return [g]
    if hasattr(g,'geoms'): return [x for x in g.geoms if x.geom_type=='LineString']
    return []
R=[]
for n,src in [('ne_10m_rivers_lake_centerlines',0),('ne_10m_rivers_europe',1)]:
    for rec,g in rd(n):
        nm=(rec.get('name') or '').strip(); sr=int(rec.get('scalerank') or 12)
        if nm in ('Dnipro','Dnieper','Danube','Volga'): rk=4
        elif nm in MED or sr<=7: rk=3
        elif sr<=10: rk=2
        else: rk=1
        if src==1 and rk==3 and nm not in MED: rk=2
        for l in lines(g.intersection(B)):
            s=l.simplify(0.006 if rk<3 else 0.004)
            if len(s.coords)>=2: R.append([rk]+q(s.coords))
L=[]
for n in ['ne_10m_lakes','ne_10m_lakes_europe']:
    for rec,g in rd(n):
        sr=int(rec.get('scalerank') or 12)
        if sr>11: continue
        gs=[g] if g.geom_type=='Polygon' else list(g.geoms)
        for p in gs:
            p=p.intersection(B).simplify(0.004)
            for pp in ([p] if p.geom_type=='Polygon' else getattr(p,'geoms',[])):
                if pp.geom_type=='Polygon' and pp.area>0.0008: L.append(q(pp.exterior.coords))
R.sort(key=lambda a:a[0])
open('/data/pax/src/rivers_data.js','w').write('window.RIV='+json.dumps({'r':R,'l':L},separators=(',',':'))+';\n')
import os; print(len(R),len(L),os.path.getsize('/data/pax/src/rivers_data.js'))
