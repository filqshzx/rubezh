import json,subprocess
d=json.load(open("wd/heads.json")); p39=json.load(open("wd/p39.json"))
tags=json.loads(subprocess.check_output(["node","-e",'''
const vm=require("vm"),fs=require("fs");const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("/data/rz/src/geo.js","utf8"),ctx);
const G=ctx.window.GEO;const o={};G.c.forEach(c=>o[c.id]=c.n);Object.assign(o,G.cn);console.log(JSON.stringify(o));''']))
alias={"SDS":"SSD","KOS":"XKX","PSX":"PSE","SAH":"ESH","ALD":"ALA"}
inv={v:k for k,v in alias.items()}
H={}  # iso -> kind -> qid -> rec
def add(iso,kind,r):
    q=r["person"].rsplit("/",1)[1]
    if not q.startswith("Q"): return
    rec=H.setdefault(iso,{}).setdefault(kind,{}).setdefault(q,{"q":q,"ru":r.get("ru"),"en":r.get("en"),"img":r.get("img"),"terms":set()})
    rec["ru"]=rec["ru"] or r.get("ru"); rec["en"]=rec["en"] or r.get("en"); rec["img"]=rec["img"] or r.get("img")
    rec["terms"].add((r.get("start","")[:10],r.get("end","")[:10]))
for P,kind in (("P35","hos"),("P6","hog")):
    for r in d[P]: add(r["iso"],kind,r)
for r in p39: add(r["iso"],r["kind"],r)
def overl(t):
    s,e=t
    return (not e or e>="2022-02-24")
out={}
for t,n in tags.items():
    iso=alias.get(t,t); b=H.get(iso,{})
    out[t]={"name":n,"hos":[],"hog":[]}
    for kind in ("hos","hog"):
        rows=[]
        for q,rec in b.get(kind,{}).items():
            terms=sorted(x for x in rec["terms"] if overl(x))
            if not terms: continue
            # merge: earliest start, latest end ('' = open)
            st=min((x[0] for x in terms if x[0]),default="")
            en="" if any(not x[1] for x in terms) else max(x[1] for x in terms)
            rows.append({"q":q,"ru":rec["ru"],"en":rec["en"],"img":rec["img"],"start":st,"end":en})
        rows.sort(key=lambda r:(r["start"] or "0000"))
        out[t][kind]=rows
json.dump(out,open("wd/combined.json","w"),ensure_ascii=False,indent=0)
lines=[]
for t in sorted(out):
    o=out[t]
    f=lambda rows:"; ".join(f'{(r["ru"] or r["en"] or r["q"])}[{r["start"]}..{r["end"]}]{"*" if r["img"] else ""}' for r in rows)
    lines.append(f'{t} {o["name"]} | S: {f(o["hos"])} | G: {f(o["hog"])}')
open("wd/combined.txt","w").write("\n".join(lines)); print(len(lines))
