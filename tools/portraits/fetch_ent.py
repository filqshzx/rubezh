import json,urllib.parse
from wd_api import entities
L=json.load(open("wd/leaders.json"))
ppl={}
for t,o in L.items():
    rows=([{"q":o["q"],"name":o["L"]}] if o["L"] else [])+o["succ"]+o.get("extra",[])
    for r in rows:
        if not r["q"]: continue
        p=ppl.setdefault(r["q"],{"q":r["q"],"names":[],"tags":[]})
        if r["name"] not in p["names"]: p["names"].append(r["name"])
        if t not in p["tags"]: p["tags"].append(t)
E=entities(ppl.keys(),props="claims|labels")
for q,p in ppl.items():
    e=E.get(q,{});lab=e.get("labels",{})
    p["ru"]=lab.get("ru",{}).get("value");p["en"]=lab.get("en",{}).get("value")
    try: p["img"]=e["claims"]["P18"][0]["mainsnak"]["datavalue"]["value"]
    except Exception: p["img"]=None
    # prefer a P18 with preferred rank
    for st in e.get("claims",{}).get("P18",[]):
        if st.get("rank")=="preferred":
            p["img"]=st["mainsnak"]["datavalue"]["value"]
json.dump(list(ppl.values()),open("wd/persons.json","w"),ensure_ascii=False,indent=1)
print(len(ppl),"persons;",sum(1 for p in ppl.values() if p["img"]),"with P18")
print("no image:",[p["names"][0] for p in ppl.values() if not p["img"]])
