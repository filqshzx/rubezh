import json,urllib.request,urllib.parse,time,sys,os,re,html
UA="Rubezh2022-portraits/1.0 (game dev; github mihailbondov6-oss)"
P=json.load(open("wd/persons.json"))
def get(url,tries=6):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=60) as r: return r.read()
        except Exception as e:
            print("retry",url[:80],e,file=sys.stderr); time.sleep(4*(i+1))
    return None
files=[p["img"] for p in P if p["img"]]
meta={}
for i in range(0,len(files),40):
    titles="|".join("File:"+f for f in files[i:i+40])
    url="https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode({"action":"query","titles":titles,"prop":"imageinfo","iiprop":"url|extmetadata|size","iiurlwidth":"520","format":"json"})
    d=json.loads(get(url))
    norm={n["to"]:n["from"] for n in d.get("query",{}).get("normalized",[])}
    for pg in d["query"]["pages"].values():
        t=pg["title"]; src=norm.get(t,t)
        ii=(pg.get("imageinfo") or [{}])[0]; em=ii.get("extmetadata",{})
        g=lambda k:re.sub(r"<[^>]+>","",html.unescape(em.get(k,{}).get("value",""))).strip()
        meta[src[5:]]={"thumb":ii.get("thumburl"),"desc":ii.get("descriptionurl"),"license":g("LicenseShortName"),"licenseUrl":g("LicenseUrl"),"artist":g("Artist")[:200],"credit":g("Credit")[:200],"attr":g("AttributionRequired"),"usage":g("UsageTerms"),"w":ii.get("width"),"h":ii.get("height")}
    time.sleep(1)
json.dump(meta,open("wd/imgmeta.json","w"),ensure_ascii=False,indent=1)
print("meta",len(meta),flush=True)
for p in P:
    f=p["img"]
    if not f: continue
    m=meta.get(f) or meta.get(f.replace("_"," "))
    if not m or not m.get("thumb"): print("nometa",f); continue
    out=f"raw/{p['q']}.jpg"
    if os.path.exists(out): continue
    b=get(m["thumb"])
    if b: open(out,"wb").write(b)
    time.sleep(.4)
print("done",len(os.listdir("raw")))
