import json, urllib.request, urllib.parse, sys, time
EP="https://query.wikidata.org/sparql"
def q(sparql):
    data=urllib.parse.urlencode({"query":sparql,"format":"json"}).encode()
    req=urllib.request.Request(EP,data=data,headers={"User-Agent":"Rubezh2022-portraits/1.0 (game dev; contact via github mihailbondov6-oss)","Accept":"application/sparql-results+json"})
    for i in range(4):
        try:
            with urllib.request.urlopen(req,timeout=120) as r: return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("retry",e,file=sys.stderr); time.sleep(5*(i+1))
    raise SystemExit("failed")
tmpl='''SELECT ?iso ?country ?person ?ru ?en ?start ?end ?img WHERE {
  ?country wdt:P298 ?iso .
  ?country p:%(P)s ?st . ?st ps:%(P)s ?person .
  OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end }
  FILTER(!BOUND(?end) || ?end >= "2022-02-01T00:00:00Z"^^xsd:dateTime)
  OPTIONAL { ?person rdfs:label ?ru FILTER(lang(?ru)="ru") }
  OPTIONAL { ?person rdfs:label ?en FILTER(lang(?en)="en") }
  OPTIONAL { ?person wdt:P18 ?img }
}'''
def main():
    out={}
  for P in ["P35","P6"]:
      rows=q(tmpl%{"P":P})
      out[P]=[{k:v["value"] for k,v in r.items()} for r in rows]
      print(P,len(rows))
  offices='''SELECT ?iso ?hos ?hosru ?hog ?hogru WHERE { ?country wdt:P298 ?iso .
   OPTIONAL { ?country wdt:P1906 ?hos . OPTIONAL { ?hos rdfs:label ?hosru FILTER(lang(?hosru)="ru") } }
   OPTIONAL { ?country wdt:P1313 ?hog . OPTIONAL { ?hog rdfs:label ?hogru FILTER(lang(?hogru)="ru") } } }'''
  rows=q(offices); out["offices"]=[{k:v["value"] for k,v in r.items()} for r in rows]; print("offices",len(rows))
  json.dump(out,open("wd/heads.json","w"),ensure_ascii=False,indent=0)

if __name__=="__main__": main()