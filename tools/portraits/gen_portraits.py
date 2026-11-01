import json,os,re,shutil,subprocess
P={p['q']:p for p in json.load(open('wd/persons.json'))}
L=json.load(open('wd/leaders.json')); M=json.load(open('wd/imgmeta.json'))
exec(open('build_leaders.py').read().split('def title(')[0].split('KEY=json.loads')[0])  # imports + TR
src=open('build_leaders.py').read(); exec(src[src.index('PAT=re.compile'):src.index('def title(')])
KEY=json.loads(subprocess.check_output(["node","-e",'const vm=require("vm"),fs=require("fs");const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync("/data/rz/src/data.js","utf8"),ctx);console.log(JSON.stringify(ctx.window.KEY.map(k=>({t:k.t,L:k.L,lt:k.lt,img:k.img||null}))))']))
KEY={k['t']:k for k in KEY}
OLD={'Владимир Путин':'l_putin','Владимир Зеленский':'l_zelensky','Александр Лукашенко':'l_lukashenko','Джо Байден':'l_biden','Борис Джонсон':'l_johnson','Олаф Шольц':'l_scholz','Эммануэль Макрон':'l_macron','Анджей Дуда':'l_duda','Реджеп Тайип Эрдоган':'l_erdogan','Си Цзиньпин':'l_xi','Нарендра Моди':'l_modi','Дмитрий Медведев':'l_medvedev','Евгений Пригожин':'l_prigozhin','Геннадий Зюганов':'l_zyuganov','Григорий Явлинский':'l_yavlinsky','Леонид Слуцкий':'l_slutsky'}
OLDQ={'Q7747':'l_putin','Q3874799':'l_zelensky','Q9055':'l_lukashenko','Q6279':'l_biden','Q180589':'l_johnson','Q61053':'l_scholz','Q3052772':'l_macron','Q39259':'l_erdogan','Q15031':'l_xi','Q1058':'l_modi','Q23530':'l_medvedev'}
dst='/data/rz/src/portraits'; shutil.rmtree(dst,ignore_errors=True); os.makedirs(dst)
names={}  # q -> set of aliases
def add(q,n):
    if q and n: names.setdefault(q,set()).add(n)
for q,p in P.items():
    for n in p.get('names') or []: add(q,n)
    if p.get('ru'): add(q,norm(p['ru']))
tags={}
for t,v in L.items():
    if v.get('q'): add(v['q'],v.get('L')); tags.setdefault(v['q'],set()).add(t)
    for s in v.get('succ',[]): add(s['q'],s['name']); tags.setdefault(s['q'],set()).add(t)
    for e in v.get('extra') or []: add(e['q'],e['name']); tags.setdefault(e['q'],set()).add(t)
# Duda by name
for q,ns in names.items():
    for n in ns:
        if n in OLD and q not in OLDQ: OLDQ[q]=OLD[n]
manifest={}; keyof={}
for q in sorted(set(names)):
    if q in OLDQ: keyof[q]=OLDQ[q]; continue
    p=P.get(q); f=p and p.get('img'); fn=f'out/{q}.jpg'
    if not f or not os.path.exists(fn): keyof[q]=None; continue
    m=M.get(f) or M.get(f.replace('_',' ')) or {}
    k='q_'+q; keyof[q]=k; shutil.copy(fn,f'{dst}/{q}.jpg')
    al=sorted(names[q],key=len)
    manifest[k]={'file':q+'.jpg','name':norm(p.get('ru') or al[0]) if p.get('ru') else al[0],'aliases':al,'tags':sorted(tags.get(q,[])),'wikidata':q,
      'license':m.get('license',''),'licenseUrl':m.get('licenseUrl',''),'author':re.sub(r'\s+',' ',m.get('artist',''))[:160],'credit':re.sub(r'\s+',' ',m.get('credit',''))[:160],
      'source':m.get('desc') or ('https://commons.wikimedia.org/wiki/File:'+f.replace(' ','_'))}
json.dump(manifest,open(f'{dst}/manifest.json','w'),ensure_ascii=False,indent=0)
with open(f'{dst}/ATTRIBUTION.txt','w') as o:
    o.write('Портреты глав государств и правительств — фотографии с Викисклада (Wikimedia Commons).\nКаждый файл кадрирован (голова и плечи), переведён в оттенки серого и уменьшен до 180×224;\nобработанные версии распространяются на условиях исходных лицензий (для CC BY-SA — на тех же условиях).\nИмена и должности — Викиданные (CC0).\n\n')
    for k,v in manifest.items(): o.write(f"{v['file']}\t{v['name']}\tАвтор: {v['author'] or v['credit'] or 'см. источник'}\tЛицензия: {v['license']} {v['licenseUrl']}\tИсточник: {v['source']}\n")
# leaders_data.js
def js(s): return json.dumps(s,ensure_ascii=False)
rows=[]
for t in sorted(L):
    v=L[t]
    if not v.get('L'): continue
    lead=v['L']; img=keyof.get(v.get('q'))
    if t in KEY and KEY[t].get('img'): img=KEY[t]['img']
    succ=[{'L':s['name'],'img':keyof.get(s['q']),'from':s['from']} for s in v.get('succ',[]) if s.get('from')]
    ext=[{'L':e['name'],'img':keyof.get(e['q'])} for e in v.get('extra') or []]
    o={'L':lead,'lt':v.get('lt') or 'Глава государства','img':img}
    if succ:o['succ']=succ
    if ext:o['extra']=ext
    rows.append(f'"{t}":'+js(o))
open('/data/rz/src/leaders_data.js','w').write('// Главы государств/правительств на 24.02.2022 и их реальные преемники (Викиданные, CC0).\n// Портреты: src/portraits (Викисклад; авторы и лицензии — src/portraits/ATTRIBUTION.txt).\n// Сгенерировано tools/portraits; вручную правьте осторожно.\nconst LEADERS={\n'+',\n'.join(rows)+'\n};\n')
print('manifest',len(manifest),'leaders',len(rows),'noimg',[q for q,k in keyof.items() if not k])
