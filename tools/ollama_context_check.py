"""Verify installed Ollama rejects overflow, without touching game saves."""
import json, urllib.request, urllib.error
body = dict(model='qwen2.5:3b', messages=[dict(role='user', content='hello world '*5000)], stream=False, truncate=False, shift=False, options=dict(num_ctx=2048,num_predict=1))
try:
    r=urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/chat', data=json.dumps(body).encode(),headers={'Content-Type':'application/json'}),timeout=120)
    print(r.status, r.read().decode())
except urllib.error.HTTPError as e:
    print(e.code,e.read().decode())
