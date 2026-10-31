import json,re
def load(path='/data/pax/src/geo.js'):
    s=open(path).read(); s=s[s.index('=')+1:].strip().rstrip(';')
    G=json.loads(s); R=[]
    for c in G['c']: R.append({'id':c['id'],'p':c['p'],'whole':True})
    for r in G['r']: R.append({'id':r['id'],'p':r['p']})
    return R
