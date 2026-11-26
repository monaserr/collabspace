import fs from 'fs';
await fetch('http://127.0.0.1:8480/__reset',{method:'POST'}).catch(()=>{});
const t=await (await fetch('http://127.0.0.1:9228/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const p=new Map();ws.onmessage=(m)=>{m=JSON.parse(m.data);if(p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}};
const send=(method,params={})=>new Promise(r=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.exceptionDetails?('ERR '+JSON.stringify(r.exceptionDetails.exception?.description)):r.result?.value};
await send('Emulation.setDeviceMetricsOverride',{width:390,height:520,deviceScaleFactor:2,mobile:true});
await send('Emulation.setTouchEmulationEnabled',{enabled:true});
await send('Page.navigate',{url:'http://127.0.0.1:5199/#/signin'});await sleep(1200);
await ev(`localStorage.setItem('collabspace.api_base','http://127.0.0.1:8480');localStorage.setItem('collabspace.token','mock-token');true`);
const go=async h=>{await ev(`location.hash='#${h}';location.reload();true`);await sleep(1800)};
const tap=async sel=>{const r=await ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})][0];if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);if(!r)return 'none';for(const ty of ['touchStart','touchEnd'])await send('Input.dispatchTouchEvent',{type:ty,touchPoints:ty==='touchStart'?[{x:r[0],y:r[1]}]:[]});await sleep(700);return 'ok'};
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`/tmp/${n}.png`,Buffer.from(r.data,'base64'))};
const R=[];const rec=(n,ok,d='')=>R.push(`${ok?'PASS':'FAIL'} ${n} ${d}`);

const open=async(path,txt)=>{await go(path);await ev(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify(txt)})).click()`);await sleep(600)};
const reach=async()=>ev(`(()=>{const b=document.querySelector('.md-modal form [type=submit]')||document.querySelector('form [type=submit]');if(!b)return 'nobtn';const sc=[b,...(function*(){let e=b.parentElement;while(e){yield e;e=e.parentElement}})()].find(e=>e!==b&&e.scrollHeight>e.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(e).overflowY));const before=b.getBoundingClientRect().bottom>innerHeight;if(sc)sc.scrollTop=sc.scrollHeight;b.scrollIntoView({block:'end'});const r=b.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return JSON.stringify({offscreenBefore:before,scrollable:!!sc,inView:r.top>=0&&r.bottom<=innerHeight,hitIsButton:hit===b||b.contains(hit)})})()`);
for(const [p,t,n] of [['/projects','Add Project','project'],['/tasks','Create Task','task'],['/meetings','Add','meeting']]){await open(p,t);const r=await reach();const j=JSON.parse(r==='nobtn'?'{}':r);rec(`${n} modal submit reachable at 520px height`,j.inView&&j.hitIsButton,r);await shot('short-'+n);}
console.log(R.join('\n'));process.exit(0)
