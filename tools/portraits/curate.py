import json,re,sys
C=json.load(open("wd/combined.json"))
try:
    SP=json.load(open("wd/special.json"))
except Exception: SP=[]
# merge special rows
for r in SP:
    t=r["iso"];k=r["kind"];q=r["person"].rsplit("/",1)[1]
    C.setdefault(t,{"name":t,"hos":[],"hog":[]})
    rows=C[t][k]
    ex=[x for x in rows if x["q"]==q]
    st=r.get("start","")[:10];en=r.get("end","")[:10]
    if ex:
        x=ex[0]; x["start"]=min(filter(None,[x["start"],st]),default=""); x["end"]="" if (not en or not x["end"]) else max(en,x["end"]); x["img"]=x["img"] or r.get("img")
    else: rows.append({"q":q,"ru":r.get("ru"),"en":r.get("en"),"img":r.get("img"),"start":st,"end":en})
HOS=set("""AFG AGO ARG AZE BDI BEN BFA BHR BLR BOL BRA BRN BWA CAF CHL CHN CIV CMR COD COG COL COM CRI CUB CYP DJI DOM DZA ECU EGY ERI FIN FRA GAB GHA GIN GMB GNB GNQ GTM GUY HND IDN JOR KAZ KEN KGZ KIR KOR KWT LAO LBR LKA LTU MAR MCO LIE MDA MDG MDV MEX MHL MLI MNG MOZ MRT MWI NAM NER NGA NIC NRU OMN PAN PER PHL PLW POL PRK PRY PSX QAT ROU RUS RWA SDN SDS SEN SLE SLV SOM SRB SUR SWZ SYC SYR TCD TJK TKM TUN TUR TWN TZA UGA UKR URY USA UZB VAT VEN YEM ZAF ZMB ZWE ARE FSM SOL SAH CYN FLK""".split())
D0="2022-02-24"
def clean(rows):
    out=[]
    for r in rows:
        if not r["start"] and not r["end"]: continue
        if r["start"] and r["start"]<"1975": continue
        if r["start"] and r["end"] and r["end"]<r["start"]: continue
        if r["start"] and r["end"]:
            from datetime import date
            a=date.fromisoformat(r["start"]);b=date.fromisoformat(r["end"])
            if (b-a).days<6: continue
        out.append(r)
    return out
def pick(rows):
    cur=[r for r in rows if (not r["start"] or r["start"]<=D0) and (not r["end"] or r["end"]>=D0)]
    cur.sort(key=lambda r:r["start"] or "0")
    first=cur[-1] if cur else None
    succ=[r for r in rows if r["start"] and r["start"]>D0 and (not first or r["q"]!=first["q"])]
    succ.sort(key=lambda r:r["start"])
    seen=set();s2=[]
    for r in succ:
        if r["q"] in seen: continue
        seen.add(r["q"]);s2.append(r)
    return first,s2
res={}
for t,o in C.items():
    kind="hos" if t in HOS else "hog"
    rows=clean(o[kind])
    first,succ=pick(rows)
    if not first and not succ and kind=="hog":
        kind="hos"; first,succ=pick(clean(o["hos"]))
    res[t]={"name":o["name"],"kind":kind,"first":first,"succ":succ}
json.dump(res,open("wd/curated.json","w"),ensure_ascii=False,indent=0)
nm=lambda r:(r["ru"] or r["en"] or r["q"])+("*" if r["img"] else "")
for t in sorted(res):
    o=res[t]
    print(t,o["kind"],"|",nm(o["first"]) if o["first"] else "-","|"," → ".join(nm(r)+"("+r["start"][:7]+")" for r in o["succ"]))
