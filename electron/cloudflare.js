const ENDPOINT='https://api.cloudflare.com/client/v4/accounts';

async function chat({account,key,body,timeout=180000}={}){
  account=String(account||'').trim();key=String(key||'').trim();
  if(!/^[a-f0-9]{32}$/i.test(account))throw new Error('Cloudflare: неверный Account ID.');
  if(!key)throw new Error('Cloudflare: не указан API‑токен.');
  if(!body||typeof body!=='object'||typeof body.model!=='string'||!body.model)throw new Error('Cloudflare: не выбрана модель.');
  const wait=Math.min(600000,Math.max(1000,Number(timeout)||180000)),ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),wait);
  try{
    const r=await fetch(ENDPOINT+'/'+encodeURIComponent(account)+'/ai/v1/chat/completions',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify(body)});
    return {status:r.status,text:await r.text()};
  }catch(e){
    if(e.name==='AbortError'){const er=new Error('Cloudflare: модель не ответила за '+Math.round(wait/1000)+' с');er.name='AbortError';throw er;}
    throw e;
  }finally{clearTimeout(tm);}
}

module.exports={chat};
