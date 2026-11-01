import json,re,subprocess
from datetime import date
CUR=json.load(open("wd/curated.json"))
HEADS=json.load(open("wd/heads.json"))
COMB=json.load(open("wd/combined.json"))
SPEC=json.load(open("wd/special.json"))
KEY=json.loads(subprocess.check_output(["node","-e",'''const vm=require("vm"),fs=require("fs");const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("/data/rz/src/data.js","utf8"),ctx);console.log(JSON.stringify(ctx.window.KEY.map(k=>({t:k.t,L:k.L,lt:k.lt,img:k.img||null}))))''']))
KEY={k["t"]:k for k in KEY}
offs={}
for r in HEADS["offices"]:
    for k in ("hos","hog"):
        if r.get(k+"ru"): offs.setdefault(r["iso"],{}).setdefault(k,r[k+"ru"])
alias={"SDS":"SSD","KOS":"XKS","PSX":"PSE","SAH":"ESH","ALD":"ALA"}
PAT=re.compile(r"(ович|евич|овна|евна|ична|инична|ьевич|ьевна|ыевич|улы|оглы|кызы)$")
TR={"Ellis Webster":"Эллис Уэбстер","Lemanu Peleti Mauga":"Леману Пелети Маука","Pula Nikolao Pula":"Пула Николао Пула","Wayne Panton":"Уэйн Пантон","Andre M. Ebanks":"Андре Эбанкс","Lou Leon Guerrero":"Лу Леон Герреро","John Le Fondré":"Джон Ле Фондре","Kristina Moore":"Кристина Мур","Arnold Palacios":"Арнольд Паласиос","Reuben Meade":"Рубен Мид","Jenniffer González":"Дженнифер Гонсалес","Silveria Jacobs":"Сильверия Джейкобс","Luc Mercelina":"Люк Мерселина","Andrew Fahie":"Эндрю Фэйхи","Natalio D. Wheatley":"Наталио Уитли","Albert Bryan Jr.":"Альберт Брайан","Matthew Wale":"Мэтью Уэйл","Américo Ramos":"Америку Рамуш","Lindsay de Sausmarez":"Линдси де Сосмарез","Beinir Johannesen":"Бейнир Йоханнесен","Laʻauli Leuatea Schmidt":"Лаули Леуатеа Шмидт","Colin Martin-Reynolds":"Колин Мартин-Рейнольдс","Rumen Radev":"Румен Радев","Sifi Ghrieb":"Сифи Гриб","Justin Nsengiyumva":"Жюстен Нсенгиюмва","Nestor Ntahontuye":"Нестор Нтахонтуйе","Eugen Osmochescu":"Эуджен Осмокеску","Christophe Mirmand":"Кристоф Мирман","Kamil Idris":"Камиль Идрис","Maung Maung Aye":"Маунг Маунг Эй","Moe Aung":"Мо Аунг","Phil Baker":"Фил Бейкер","Stéphane Artano":"Стефан Артано","Mike Eman":"Майк Эман","Harriet Cross":"Харриет Кросс","Sarah Tucker":"Сара Такер","Lyndon Trott":"Линдон Тротт","Lyndon Farnham":"Линдон Фарнхэм","Peter Ferbrache":"Питер Фербраш","Washington Misick":"Вашингтон Мисик"}
def norm(n):
    if not n: return n
    n=re.sub(r"\s*\([^)]*\)","",n).strip()
    if n in TR: return TR[n]
    if "," in n:
        a,b=[x.strip() for x in n.split(",",1)]
        n=b+" "+a
    w=n.split()
    if len(w)==3 and PAT.search(w[1]): w=[w[0],w[2]]
    n=" ".join(w)
    n=n.replace("Аз-Зейди","аз-Зейди") if n.startswith("Али ") else n
    return n
def title(t,kind,rec_name=None):
    lab=re.sub(r"(?i)^список\s+","",(offs.get(alias.get(t,t),{}).get(kind) or ""))
    lab=re.sub(r"(?i)^президентов","президент",lab)
    l=lab.lower()
    for k,v in (("президент","Президент"),("премьер-министр","Премьер-министр"),("федеральный канцлер","Федеральный канцлер"),("председатель правительства","Председатель правительства"),("председатель кабинета министров","Председатель Кабинета министров"),("губернатор","Губернатор"),("главный министр","Главный министр"),("премьер","Премьер"),("король","Король"),("эмир","Эмир"),("султан","Султан"),("князь","Князь")):
        if l.startswith(k): return v
    if not lab: return "Президент" if kind=="hos" else "Глава правительства"
    w=lab.split()
    while len(w)>1 and w[-1][:1].isupper(): w.pop()
    s=" ".join(w); return s[:1].upper()+s[1:]
TITLE={"AFG":"Верховный лидер","CHE":"Президент Конфедерации","VNM":"Генеральный секретарь ЦК КПВ","LAO":"Генеральный секретарь ЦК НРПЛ, президент","MMR":"Председатель Госсовета","SDN":"Председатель Суверенного совета","YEM":"Председатель Президентского совета","BIH":"Председатель Совета министров","SMR":"Государственный секретарь по иностранным делам","HKG":"Глава администрации","MAC":"Глава администрации","SAH":"Президент САДР","KOS":"Премьер-министр","CYN":"Президент","SOL":"Президент","JOR":"Король","MAR":"Король","SWZ":"Король","BHR":"Король","BRN":"Султан","OMN":"Султан","QAT":"Эмир","KWT":"Эмир","LIE":"Князь","MCO":"Князь","VAT":"Папа Римский","NCL":"Председатель правительства","PYF":"Президент","ALD":"Премьер-министр","FLK":"Губернатор","GGY":"Председатель Комитета политики","JEY":"Главный министр","IMN":"Главный министр","GRL":"Премьер-министр","FRO":"Премьер-министр","TGO":"Президент","LBY":"Премьер-министр ПНЕ","PSX":"Президент","TWN":"Президент","CUB":"Президент","PCN":"Мэр","GUM":"Губернатор","PRI":"Губернатор","VIR":"Губернатор","ASM":"Губернатор","MNP":"Губернатор","BMU":"Премьер-министр","CYM":"Премьер-министр","VGB":"Премьер","TCA":"Премьер","AIA":"Премьер","MSR":"Премьер","ABW":"Премьер-министр","CUW":"Премьер-министр","SXM":"Премьер-министр","NIU":"Премьер","COK":"Премьер-министр","HTI":"Премьер-министр","NRU":"Президент","IRN":"Президент","ALB":"Премьер-министр","BFA":"Президент","GRD":"Премьер-министр","YEM":"Президент","PAN":"Президент","AND":"Глава правительства"}
# manual overrides: tag -> (first, [succ...]); each item (q, name, start)
MAN={
 "VNM":[("Q318458","Нгуен Фу Чонг",""),[("Q10831196","То Лам","2024-08-03")]],
 "SOL":[("Q17155777","Муса Бихи Абди",""),[("Q4664994","Абдирахман Мохамед Абдуллахи","2024-12-12")]],
 "NCL":[("Q78223158","Луи Мапу",""),[("Q65596784","Альсид Понга","2025-01-08")]],
 "PYF":[(None,"Эдуар Фрич",""),[("Q30350575","Моэтаи Бразерсон","2023-05-12")]],
 "GRD":[("Q370110","Кит Митчелл",""),[("Q112679881","Дикон Митчелл","2022-06-24")]],
 "KNA":[("Q3529064","Тимоти Харрис",""),[("Q113443525","Терренс Дрю","2022-08-06")]],
 "GGY":[("Q103964036","Питер Фербраш",""),[("Q3269515","Линдон Тротт","2023-10-18"),(None,"Линдси де Сосмарез","2025-07-01")]],
 "JEY":[(None,"Джон Ле Фондре",""),[(None,"Кристина Мур","2022-07-12"),("Q12057510","Линдон Фарнхэм","2024-01-30")]],
 "MMR":[("Q3462649","Мин Аун Хлайн",""),[]],
 "TGO":[(None,"Фор Эссозимна Гнассингбе",""),[]],
 "SMR":[("Q15998324","Лука Беккари",""),[]],
 "KOS":[(None,"Альбин Курти",""),[]],
 "CYN":[(None,"Эрсин Татар",""),[(None,"Туфан Эрхюрман","2025-10-24")]],
 "SAH":[(None,"Брахим Гали",""),[]],
 "LBY":[(None,"Абдель Хамид Дбейба",""),[]],
 "NER":[(None,"Мохамед Базум",""),[(None,"Омар Чиани","2023-07-28")]],
 "VEN":[(None,"Николас Мадуро",""),[(None,"Дельси Родригес","2026-01-03")]],
 "FLK":[(None,"Найджел Филлипс",""),[(None,"Элисон Блейк","2022-07-23"),(None,"Колин Мартин-Рейнольдс","2025-07-29")]],
 "WLF":[None,[]],"BLM":[None,[]],"MAF":[None,[]],"NFK":[None,[]],"IOA":[None,[]],"SPM":[None,[]],"SHN":[None,[]],"SGS":[None,[]],"ATC":[None,[]],"ATF":[None,[]],"HMD":[None,[]],"IOT":[None,[]],"KAS":[None,[]],
 "BRN":[(None,"Хассанал Болкиах",""),[]],
 "FRO":[(None,"Боардур оа Стайг Нильсен",""),[(None,"Аксель Йоханнесен","2022-12-22"),(None,"Бейнир Йоханнесен","2026-04-01")]],
 "VUT":[(None,"Боб Лафман",""),[(None,"Ишмаэль Калсакау","2022-11-04"),("Q22696254","Шарло Сальваи","2023-10-06"),("Q115252004","Джотам Напат","2025-02-11")]],
 "VCT":[(None,"Ральф Гонсалвеш",""),[("Q28319076","Годвин Фрайдей","2025-11-28")]],
}
# index of all person records by name and q (for images)
PQ={}
for t,o in COMB.items():
    for k in ("hos","hog"):
        for r in o[k]: PQ.setdefault(r["q"],r)
for r in SPEC:
    q=r["person"].rsplit("/",1)[1]; PQ.setdefault(q,{"q":q,"ru":r["ru"],"en":r["en"],"img":r["img"]})
byname={}
for q,r in PQ.items():
    for n in (r.get("ru"),r.get("en"),norm(r.get("ru") or r.get("en"))):
        if n: byname.setdefault(n,q)
def fuzzy(name):
    w=name.split()
    for k,q in byname.items():
        kw=k.split()
        if len(kw)>=2 and len(w)>=2 and kw[0]==w[0] and kw[-1]==w[-1]: return q
    return None
def person(q,name):
    if not q: q=byname.get(name) or fuzzy(name)
    return {"q":q,"name":name}
out={}
for t in ("DPR","LPR"): CUR.setdefault(t,{"name":t,"kind":"hos","first":None,"succ":[]})
for t,o in sorted(CUR.items()):
    kind=o["kind"]
    if t in MAN:
        f,s=MAN[t]
        first=person(f[0],f[1]) if f else None
        succ=[{**person(q,n),"from":d} for q,n,d in s]
    else:
        first=person(o["first"]["q"],norm(o["first"]["ru"] or o["first"]["en"])) if o["first"] else None
        succ=[{**person(r["q"],norm(r["ru"] or r["en"])),"from":r["start"]} for r in o["succ"]]
    lt=TITLE.get(t) or title(t,kind)
    if t in KEY:
        k=KEY[t]; kq={"SAU":"Q6892571","ARE":"Q1951896","DPR":"Q16514790","LPR":"Q43590358"}.get(t) or byname.get(k["L"]) or fuzzy(k["L"]) or (first["q"] if first else None)
        first={"q":kq,"name":k["L"]}; lt=k["lt"]
        succ=[x for x in succ if x["name"]!=k["L"] and x["q"]!=kq]
    # drop monarchs/odd from successors of territories
    succ=[x for x in succ if x["name"] not in ("Карл III","Елизавета II","Виллем-Александр","Маргрете II","Фредерик X","Эмманюэль Макрон")]
    if t in ("SAU","ARE"): succ=[]
    if t=="LBY": succ=[]
    if t=="NER": succ=[x for x in succ if "Массауду" not in x["name"]]
    out[t]={"name":o["name"],"L":first["name"] if first else "","q":first["q"] if first else None,"lt":lt if first else "","succ":succ}
EXTRA={"RUS":[("Q4298520","Михаил Мишустин")],"UKR":[("Q66094865","Денис Шмыгаль"),("Q61112536","Юлия Свириденко")],"IRN":[("Q57336","Али Хаменеи"),("Q2919350","Моджтаба Хаменеи")],"BLR":[("Q27043179","Роман Головченко")]}
for t,rows in EXTRA.items(): out[t]["extra"]=[{"q":q,"name":n} for q,n in rows]
json.dump(out,open("wd/leaders.json","w"),ensure_ascii=False,indent=1)
for t,o in out.items():
    print(t,o["L"]+("" if o["q"] else "?"),"/",o["lt"],"|"," → ".join(x["name"]+("" if x["q"] else "?") for x in o["succ"]))
