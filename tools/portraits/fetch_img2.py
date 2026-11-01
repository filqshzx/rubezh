import json,urllib.request,urllib.parse,time,sys,os,hashlib
UA="Rubezh2022-portraits/1.0 (https://github.com/mihailbondov6-oss; game portraits, low volume)"
P=json.load(open("wd/persons.json")); meta=json.load(open("wd/imgmeta.json"))
W=int(sys.argv[1]) if len(sys.argv)>1 else 500
def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            ra=e.headers.get("Retry-After"); w=int(ra) if ra and ra.isdigit() else 10*(i+1)
            print("http",e.code,url[-60:],"wait",w,file=sys.stderr,flush=True)
            if e.code==404: return None
            time.sleep(min(w,90))
        except Exception as e:
            print("err",e,file=sys.stderr,flush=True); time.sleep(5)
    return None
def url_for(f,m):
    name=f.replace(" ","_"); h=hashlib.md5(name.encode()).hexdigest(); enc=urllib.parse.quote(name)
    base=f"https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{enc}"
    if m and m.get("w") and m["w"]<=W: return base
    ext=name.rsplit(".",1)[-1].lower(); suf=".jpg" if ext in("tif","tiff","pdf") else (".png" if ext=="svg" else "")
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{enc}/{W}px-{enc}{suf}"
n=0
for p in P:
    f=p["img"]
    if not f: continue
    out=f"raw/{p['q']}.jpg"
    if os.path.exists(out) and os.path.getsize(out)>1000: continue
    m=meta.get(f) or meta.get(f.replace("_"," "))
    b=get(url_for(f,m))
    if b: open(out,"wb").write(b); n+=1
    else: print("fail",p['q'],f,flush=True)
    time.sleep(1.0)
print("done",n,len(os.listdir("raw")),flush=True)
