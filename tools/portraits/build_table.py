import json,re
d=json.load(open("wd/heads.json"))
import subprocess
tags=json.loads(subprocess.check_output(["node","-e",'''
const vm=require("vm"),fs=require("fs");const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("/data/rz/src/geo.js","utf8"),ctx);
const G=ctx.window.GEO;const o={};G.c.forEach(c=>o[c.id]=c.n);Object.assign(o,G.cn);console.log(JSON.stringify(o));''']))
alias={"SDS":"SSD","KOS":"XKX","PSX":"PSE","SAH":"ESH","ALD":"ALA"}
by={}
for P in ["P35","P6"]:
    for r in d[P]:
        by.setdefault(r["iso"],{}).setdefault(P,[]).append(r)
def fmt(rows):
    seen={}
    for r in rows:
        k=r["person"].rsplit("/",1)[1]
        s=(r.get("start","")[:10]); e=(r.get("end","")[:10])
        nm=r.get("ru") or r.get("en") or k
        key=(k,s)
        if key in seen: continue
        seen[key]=f'{nm}[{s}..{e}]{"*" if r.get("img") else ""}'
    return "; ".join(sorted(seen.values(),key=lambda x:x.split("[")[1]))
missing=[]
lines=[]
for t,n in sorted(tags.items()):
    iso=alias.get(t,t)
    b=by.get(iso)
    if not b: missing.append(t+":"+n); continue
    lines.append(f'{t} {n} | HoS: {fmt(b.get("P35",[]))} | HoG: {fmt(b.get("P6",[]))}')
open("wd/summary.txt","w").write("\n".join(lines))
print(len(lines),"with data; missing:",", ".join(missing))
