import json,time
from wdlib import q
items={"KOS":"Q1246","CYN":"Q23681","SOL":"Q34754","SAH":"Q40362","BLM":"Q25362","MAF":"Q126125","WLF":"Q35555","NFK":"Q31057","IOA":"Q31063"}
out=[]
for P,kind in (("P35","hos"),("P6","hog")):
    vals=" ".join(f'(wd:{v} "{k}")' for k,v in items.items())
    sp='''SELECT ?iso ?person ?ru ?en ?start ?end ?img WHERE { VALUES (?country ?iso) { %s }
 ?country p:%s ?st . ?st ps:%s ?person . OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end }
 FILTER(!BOUND(?end) || ?end >= "2022-02-01T00:00:00Z"^^xsd:dateTime)
 OPTIONAL { ?person rdfs:label ?ru FILTER(lang(?ru)="ru") } OPTIONAL { ?person rdfs:label ?en FILTER(lang(?en)="en") } OPTIONAL { ?person wdt:P18 ?img } }'''%(vals,P,P)
    for r in q(sp): out.append({**r,"kind":kind})
    time.sleep(1)
# offices for these
vals=" ".join(f'(wd:{v} "{k}")' for k,v in items.items())
sp='''SELECT ?iso ?kind ?office ?person ?ru ?en ?start ?end ?img WHERE { VALUES (?country ?iso) { %s }
 { ?country wdt:P1906 ?office . BIND("hos" AS ?kind) } UNION { ?country wdt:P1313 ?office . BIND("hog" AS ?kind) }
 ?person p:P39 ?st . ?st ps:P39 ?office . OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end }
 FILTER(!BOUND(?end) || ?end >= "2022-02-01T00:00:00Z"^^xsd:dateTime) FILTER(BOUND(?start) || BOUND(?end))
 OPTIONAL { ?person rdfs:label ?ru FILTER(lang(?ru)="ru") } OPTIONAL { ?person rdfs:label ?en FILTER(lang(?en)="en") } OPTIONAL { ?person wdt:P18 ?img } }'''%vals
for r in q(sp): out.append(r)
json.dump(out,open("wd/special.json","w"),ensure_ascii=False,indent=0)
for r in out: print(r["iso"],r["kind"],r.get("ru") or r.get("en"),r.get("start","")[:10],r.get("end","")[:10],"*" if r.get("img") else "")
