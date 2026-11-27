const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('NATIVE',{
  get:k=>ipcRenderer.sendSync('kv-get',k), set:(k,v)=>ipcRenderer.sendSync('kv-set',k,String(v)), del:k=>ipcRenderer.sendSync('kv-del',k),
  px:{ info:()=>ipcRenderer.sendSync('px-info'), status:()=>ipcRenderer.invoke('px-status'), login:()=>ipcRenderer.invoke('px-login'), restart:()=>ipcRenderer.invoke('px-restart'), log:()=>ipcRenderer.invoke('px-log') },
  cf:{chat:o=>ipcRenderer.invoke('cf-chat',o)},
  openData:()=>ipcRenderer.invoke('open-data'), stage:(p,t)=>ipcRenderer.send('stage',p,t), quit:()=>ipcRenderer.send('quit'), version:'1.1.1'
});
