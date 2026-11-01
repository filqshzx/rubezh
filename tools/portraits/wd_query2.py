import json, urllib.request, urllib.parse, sys, time
from wdlib import q
sparql='''SELECT ?iso ?kind ?office ?person ?ru ?en ?start ?end ?img WHERE {
  ?country wdt:P298 ?iso .
  { ?country wdt:P1906 ?office . BIND("hos" AS ?kind) } UNION { ?country wdt:P1313 ?office . BIND("hog" AS ?kind) }
  ?person p:P39 ?st . ?st ps:P39 ?office .
  OPTIONAL { ?st pq:P580 ?start } OPTIONAL { ?st pq:P582 ?end }
  FILTER(BOUND(?start) || BOUND(?end))
  FILTER(!BOUND(?end) || ?end >= "2022-02-01T00:00:00Z"^^xsd:dateTime)
  FILTER(!BOUND(?start) || ?start >= "1960-01-01T00:00:00Z"^^xsd:dateTime)
  OPTIONAL { ?person rdfs:label ?ru FILTER(lang(?ru)="ru") }
  OPTIONAL { ?person rdfs:label ?en FILTER(lang(?en)="en") }
  OPTIONAL { ?person wdt:P18 ?img }
}'''
out=q(sparql); print(len(out))
json.dump(out,open("wd/p39.json","w"),ensure_ascii=False,indent=0)
