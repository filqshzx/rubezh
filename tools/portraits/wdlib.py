import json, urllib.request, urllib.parse, sys, time
EP="https://query.wikidata.org/sparql"
UA="Rubezh2022-portraits/1.0 (game dev; github mihailbondov6-oss)"
def q(sparql):
    data=urllib.parse.urlencode({"query":sparql,"format":"json"}).encode()
    req=urllib.request.Request(EP,data=data,headers={"User-Agent":UA,"Accept":"application/sparql-results+json"})
    for i in range(4):
        try:
            with urllib.request.urlopen(req,timeout=150) as r: return [{k:v["value"] for k,v in b.items()} for b in json.load(r)["results"]["bindings"]]
        except Exception as e:
            print("retry",e,file=sys.stderr); time.sleep(5*(i+1))
    raise SystemExit("failed")
