const fs = require('node:fs');
const path = require('node:path');
const dir='output/051/host/';
const html = fs.readFileSync(dir+'Survey-Bounce.html','utf8')
.replace('location.protocol===`file:`?`<p>联机请使用','false?`<p>联机请使用')
.replace('<button id="create">创建房间</button>','<small>先输入房间码，再粘贴房主最新的 HTTPS 网址</small>')
.replace('new WebSocket((location.protocol===`https:`?`wss://`:`ws://`)+location.host+`/arena`)','new WebSocket(window.friendURL)')
.replace('<button id="join">加入</button>', '<input id="address" style="width:340px" placeholder="粘贴公网网址"><button id="join" disabled>加入</button>')
.replace('<head>', `<head><script>
location.hash="arena";
document.addEventListener("input",e=>{
 if(e.target.id!=="address")return;
 const b=document.getElementById("join");
 b.disabled=true;
 try {
 const u=new URL(e.target.value.trim());
 if(u.protocol==="https:" && /^[a-z0-9.-]+[.](lhr[.]life|trycloudflare[.]com)$/.test(u.hostname)){
 window.friendURL="wss://"+u.hostname+"/arena";
 b.disabled=false;
 }
 }catch{}
});
</script>`);
const file=path.resolve(dir+'Friend.html');
if (!html.includes('new WebSocket(window.friendURL)') || !html.includes('false?`<p>联机请使用') || !html.includes('id="address"') || !html.includes('先输入房间码') || !html.includes('window.friendURL="wss://')) throw Error('Unexpected client bundle. Check friend lobby substitutions.');
fs.writeFileSync(file,html);
