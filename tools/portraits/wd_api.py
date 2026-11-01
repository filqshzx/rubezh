import json,urllib.request,urllib.parse,time,sys
UA="Rubezh2022-portraits/1.0 (game dev; github mihailbondov6-oss)"
def api(params):
    params={**params,"format":"json"}
    url="https://www.wikidata.org/w/api.php?"+urllib.parse.urlencode(params)
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=60) as r: return json.load(r)
        except Exception as e: print("retry",e,file=sys.stderr); time.sleep(3*(i+1))
    raise SystemExit("api failed")
def entities(ids,props="claims|labels"):
    out={}
    ids=list(ids)
    for i in range(0,len(ids),50):
        r=api({"action":"wbgetentities","ids":"|".join(ids[i:i+50]),"props":props,"languages":"ru|en"})
        out.update(r.get("entities",{})); time.sleep(.5)
    return out
def tval(snak):
    try: return snak["datavalue"]["value"]["time"][1:11]
    except Exception: return ""
def holders(ent,P):
    rows=[]
    for st in ent.get("claims",{}).get(P,[]):
        if st.get("rank")=="deprecated": continue
        try: q=st["mainsnak"]["datavalue"]["value"]["id"]
        except Exception: continue
        qs=st.get("qualifiers",{})
        s=tval(qs["P580"][0]) if "P580" in qs else ""; e=tval(qs["P582"][0]) if "P582" in qs else ""
        rows.append((q,s,e))
    return rows
if __name__=="__main__":
    items={"KOS":"Q1246","CYN":"Q23681","SOL":"Q34754","SAH":"Q40362","BLM":"Q25362","MAF":"Q126125","WLF":"Q35555","NFK":"Q31057","IOA":"Q31063","NCL":"Q33788","PYF":"Q30971","SPM":"Q34617","SHN":"Q192184"}
    E=entities(items.values())
    rows=[]
    for t,qid in items.items():
        for P,k in (("P35","hos"),("P6","hog")):
            for q,s,e in holders(E[qid],P): rows.append({"iso":t,"kind":k,"q":q,"start":s,"end":e})
    P=entities({r["q"] for r in rows})
    out=[]
    for r in rows:
        p=P.get(r["q"],{});L=p.get("labels",{})
        img=""
        try: img=p["claims"]["P18"][0]["mainsnak"]["datavalue"]["value"]
        except Exception: pass
        out.append({"iso":r["iso"],"kind":r["kind"],"person":"http://www.wikidata.org/entity/"+r["q"],"ru":L.get("ru",{}).get("value"),"en":L.get("en",{}).get("value"),"start":r["start"],"end":r["end"],"img":("http://commons.wikimedia.org/wiki/Special:FilePath/"+urllib.parse.quote(img.replace(" ","_"))) if img else None})
    out=[o for o in out if not o["end"] or o["end"]>="2022-02-01"]
    json.dump(out,open("wd/special.json","w"),ensure_ascii=False,indent=0)
    for o in out: print(o["iso"],o["kind"],o["ru"] or o["en"],o["start"],o["end"],"*" if o["img"] else "")
