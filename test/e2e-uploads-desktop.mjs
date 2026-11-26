import fs from 'fs';
// Fixture files used by the upload steps (created here so the test is self-contained).
fs.writeFileSync('/tmp/up.pdf','hi\n');fs.writeFileSync('/tmp/fail.pdf','no');
fs.writeFileSync('/tmp/up.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64'));
await fetch('http://127.0.0.1:8480/__reset',{method:'POST'}).catch(()=>{});
const t=await (await fetch('http://127.0.0.1:9228/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const p=new Map();ws.onmessage=(m)=>{m=JSON.parse(m.data);if(p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}};
const send=(method,params={})=>new Promise(r=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.exceptionDetails?('ERR '+JSON.stringify(r.exceptionDetails.exception?.description)):r.result?.value};
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1024,deviceScaleFactor:1,mobile:false});
await send('Page.navigate',{url:'http://127.0.0.1:5199/#/signin'});await sleep(1200);
await ev(`localStorage.setItem('collabspace.api_base','http://127.0.0.1:8480');localStorage.setItem('collabspace.token','mock-token');true`);
const go=async h=>{await ev(`location.hash='#${h}';location.reload();true`);await sleep(1800)};
const tap=async sel=>{const r=await ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})][0];if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);if(!r)return 'none';for(const ty of ['touchStart','touchEnd'])await send('Input.dispatchTouchEvent',{type:ty,touchPoints:ty==='touchStart'?[{x:r[0],y:r[1]}]:[]});await sleep(700);return 'ok'};
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`/tmp/${n}.png`,Buffer.from(r.data,'base64'))};
const R=[];const rec=(n,ok,d='')=>R.push(`${ok?'PASS':'FAIL'} ${n} ${d}`);

const click=async(sel,txt)=>ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>!${JSON.stringify(txt||'')}||x.textContent.includes(${JSON.stringify(txt||'')}));if(!e)return 'none';e.click();return 'ok'})()`);
const txt=()=>ev('document.body.innerText');
const calls=async()=>{const c=await (await fetch('http://127.0.0.1:8480/__calls')).json();return c.calls||c};

await send('DOM.enable');
const setFile=async(sel,idx=0,file='/tmp/up.pdf')=>{const d=await send('DOM.getDocument',{depth:-1});const q=await send('DOM.querySelectorAll',{nodeId:d.root.nodeId,selector:sel});if(!q.nodeIds[idx])return 'none';await send('DOM.setFileInputFiles',{nodeId:q.nodeIds[idx],files:[file]});return 'ok'};
const lastCall=async(re,m)=>(await calls()).filter(c=>re.test(c.path)&&(!m||c.method===m)).at(-1);
// Settings photo
await go('/settings');
const np0=(await calls()).filter(c=>c.path==='/auth/profile'&&c.method==='POST').length;
rec('PDF as photo input set',await setFile('input[type=file]',0,'/tmp/up.pdf')==='ok');await sleep(800);
rec('PDF photo rejected, no request sent',/choose a PNG, JPG/.test(await txt())&&(await calls()).filter(c=>c.path==='/auth/profile'&&c.method==='POST').length===np0);
rec('PNG as photo input set',await setFile('input[type=file]',0,'/tmp/up.png')==='ok');await sleep(1500);
const a=await lastCall(/^\/auth\/profile$/,'POST');rec('photo POST /auth/profile',!!a,JSON.stringify(a?.body||a||'').slice(0,160));
rec('photo message',/Photo updated/.test(await txt()));
// Project files upload
await go('/projects/1');
await ev(`[...document.querySelectorAll('button,a,[role=tab]')].find(x=>x.textContent.trim()==='Files')?.click()`);await sleep(800);
const n0=(await calls()).filter(c=>c.method==='POST'&&c.path==='/files').length;
rec('project file input set',await setFile('input[type=file]')==='ok');await sleep(1500);
const f=await lastCall(/^\/files$/,'POST');rec('project upload POST /files',(await calls()).filter(c=>c.method==='POST'&&c.path==='/files').length===n0+1,JSON.stringify(f?.body||'').slice(0,160));
rec('uploaded file listed',/up\.pdf/.test(await txt()));
// Chat attachment
await go('/chats');await click('.chat-item');await sleep(600);
rec('chat file input set',await setFile('input[type=file]')==='ok');await sleep(500);
await ev(`(()=>{const el=document.querySelector('[placeholder="Write a message"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'with file');el.dispatchEvent(new Event('input',{bubbles:true}));el.closest('form')?.requestSubmit()})()`);await sleep(1500);
const cm=await lastCall(/messages$/,'POST');rec('chat message carries file_attachment_id',!!cm?.body?.file_attachment_id,JSON.stringify(cm?.body||''));
rec('chat attachment shown',/up\.pdf/.test(await txt()));
console.log(R.join('\n'));console.log('violations',await (await fetch('http://127.0.0.1:8480/__violations')).text());process.exit(0)
