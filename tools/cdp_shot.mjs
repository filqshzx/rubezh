// Снимок окна игры через CDP (не зависит от того, перекрыто ли окно на рабочем столе)
const out = process.argv[2] || 'tools/shot.png';
const fs = await import('node:fs');
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const call = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const r = await call('Page.captureScreenshot', { format: 'png' });
if (r.result) { fs.writeFileSync(out, Buffer.from(r.result.data, 'base64')); console.log('saved', out); }
else console.log('fail', JSON.stringify(r).slice(0, 400));
ws.close();
