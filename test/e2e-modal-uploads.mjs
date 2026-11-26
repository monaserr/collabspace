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

const nT=()=>0;
const setIn=(name,val)=>ev(`(()=>{const el=document.querySelector('.md-modal [name=${name}], [name=${name}]');const P=el.tagName==='SELECT'?HTMLSelectElement.prototype:el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(P,'value').set.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));return 'ok'})()`);
// Task with file
await go('/tasks');
await click('button','Create Task');await sleep(500);
await setIn('name','Task with attachment');await setIn('start','2026-12-01');await setIn('end','2026-12-08');
rec('task modal file set',await setFile('.md-modal input[type=file], input[name=files]')==='ok');await sleep(300);
rec('dropzone shows filename',/up\.pdf/.test(await txt()));
await ev(`(document.querySelector('form [type=submit]')||[...document.querySelectorAll('button')].find(b=>/Create|Save|Add/.test(b.textContent)&&b.closest('form'))).click()`);await sleep(2000);
const tp=await lastCall(/^\/tasks$/,'POST');rec('task POST',!!tp,JSON.stringify(tp?.body||''));
const up=await lastCall(/^\/files$/,'POST');rec('file POST carries task_id',!!up&&!!up.body?.task_id,JSON.stringify(up?.body||''));
rec('modal closed',!(await ev(`!!document.querySelector('.md-modal')`)));
// Project with file
await go('/projects');
await click('button','Add Project');await sleep(500);
await setIn('name','Upload project');await setIn('start','2026-12-01');await setIn('end','2026-12-20');
rec('project modal file set',await setFile('input[name=files]')==='ok');await sleep(300);
await ev(`(document.querySelector('form [type=submit]')||[...document.querySelectorAll('button')].find(b=>/Create|Save|Add/.test(b.textContent)&&b.closest('form'))).click()`);await sleep(2500);
const pp=await lastCall(/^\/projects$/,'POST');rec('project POST',!!pp,JSON.stringify(pp?.body||'').slice(0,200));
const pu=await lastCall(/^\/files$/,'POST');rec('file POST carries project_id',!!pu&&!!pu.body?.project_id,JSON.stringify(pu?.body||''));
rec('project listed',/Upload project/.test(await txt()));
// Upload fails after create: modal must not invite a duplicate
await go('/tasks');
const ct0=(await calls()).filter(c=>c.method==='POST'&&c.path==='/tasks').length;
await click('button','Create Task');await sleep(500);
await setIn('name','Fail upload task');await setIn('start','2026-12-01');await setIn('end','2026-12-08');
await setFile('input[name=files]',0,'/tmp/fail.pdf');await sleep(300);
const sub=`(document.querySelector('form [type=submit]')).click()`;
await ev(sub);await sleep(2000);
const t1=await txt();
rec('partial failure message says do not add again',/do not add it again/.test(t1)&&/did not upload/.test(t1));
rec('submit now reads Close',await ev(`document.querySelector('form [type=submit]')?.textContent.trim()==='Close'`));
await ev(sub);await sleep(1200);
rec('second submit creates no duplicate task',(await calls()).filter(c=>c.method==='POST'&&c.path==='/tasks').length===ct0+1);
rec('modal closed after Close',!(await ev(`!!document.querySelector('.md-modal')`)));
console.log(R.join('\n'));console.log('violations',await (await fetch('http://127.0.0.1:8480/__violations')).text());process.exit(0)
