import json,sys,time
from wd_api import api
names=sys.argv[1:]
for n in names:
    r=api({"action":"wbsearchentities","search":n,"language":"en","limit":3,"type":"item"})
    print(n,"=>",[(x["id"],x.get("description","")[:60]) for x in r.get("search",[])])
    time.sleep(.3)
