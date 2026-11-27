// Запускает JS в окне игры и (по желанию) снимает экран: node tools/cdp_act.mjs "<js>" out.png
const fs = await import('node:fs');
const expr = process.argv[2] || '1';
const out = process.argv[3];
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find(t => t.type === 'page');
if (!page) { console.log('no page'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const call = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const r = await call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
if (r.result?.exceptionDetails) console.log('EXC', JSON.stringify(r.result.exceptionDetails).slice(0, 600));
else console.log('RES', JSON.stringify(r.result?.result?.value ?? null).slice(0, 2500));
if (out) {
  await new Promise(r => setTimeout(r, 700));
  const t0 = Date.now();
  const shot = await Promise.race([call('Page.captureScreenshot', { format: 'png' }), new Promise(r => setTimeout(() => r(null), 8000))]);
  if (shot?.result?.data) { fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64')); console.log('shot', out); }
  else console.log('shot failed/timeout');
}
ws.close();
