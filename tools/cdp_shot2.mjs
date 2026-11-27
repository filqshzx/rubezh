const fs = await import('node:fs');
const out = process.argv[2] || 'tools/shot.png';
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = list.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const call = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
let shot = await Promise.race([call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }), new Promise(r => setTimeout(() => r(null), 9000))]);
if (!shot?.result?.data) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  shot = await Promise.race([call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }), new Promise(r => setTimeout(() => r(null), 9000))]);
  await call('Emulation.clearDeviceMetricsOverride');
}
if (shot?.result?.data) { fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64')); console.log('shot', out); }
else console.log('shot failed');
ws.close();
