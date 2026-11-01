import json,time
from wdlib import q
d=json.load(open("wd/heads.json"))
offs={}
for r in d["offices"]:
    for k in ("hos","hog"):
        if r.get(k): offs.setdefault(r[k].rsplit("/",1)[1],set()).add((r["iso"],k))
ids=sorted(offs); print("offices",len(ids))
out=[]
B=30
for i in range(0,len(ids),B):
    vals=" ".join("wd:"+x for x in ids[i:i+B])
    sp='''SELECT ?office ?person ?ru ?en ?start ?end ?img WHERE {
  VALUES ?office { %s }
  ?person p:P39 ?st . ?st ps:P39 ?office .
  OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end }
  FILTER(!BOUND(?end) || ?end >= "2022-02-01T00:00:00Z"^^xsd:dateTime)
  FILTER(BOUND(?start) || BOUND(?end))
  FILTER(!BOUND(?start) || ?start >= "1970-01-01T00:00:00Z"^^xsd:dateTime)
  OPTIONAL { ?person rdfs:label ?ru FILTER(lang(?ru)="ru") }
  OPTIONAL { ?person rdfs:label ?en FILTER(lang(?en)="en") }
  OPTIONAL { ?person wdt:P18 ?img }
}'''%vals
    rows=q(sp)
    for r in rows:
        o=r["office"].rsplit("/",1)[1]
        for iso,k in offs[o]: out.append({**r,"iso":iso,"kind":k})
    print(i,len(rows),flush=True); time.sleep(2)
json.dump(out,open("wd/p39.json","w"),ensure_ascii=False,indent=0); print("total",len(out))
