// Regression test: long-list dropdown scroll (wheel + touch), task filter click, mobile Chats scroll, Ask AI sparkle, Settings country/availability pickers.
// Run against a FRESH mock started with MOCK_MANY=1 (adds 22 projects): cd ../mock && MOCK_MANY=1 node contract-mock.mjs ; Chrome on 9228, vite on 5199. Usage: node test/e2e-dropdowns-mobile-settings.mjs <label> (screenshots go to /tmp/fx/<label>).
// Local mock only. Saves a profile change to the MOCK, never the real backend.
import fs from 'fs';
const PH=process.argv[2];const OUT=`/tmp/fx/${PH}`;fs.mkdirSync(OUT,{recursive:true});
const t=await (await fetch('http://127.0.0.1:9228/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const p=new Map();const errs=[];
ws.onmessage=m=>{m=JSON.parse(m.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}else if(m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'))errs.push(JSON.stringify(m.params).slice(0,200))};
const send=(method,params={})=>new Promise(r=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.exceptionDetails?'ERR '+r.exceptionDetails.exception?.description:r.result?.value};
const R=[];const rec=(n,ok,d='')=>{R.push(`${ok?'PASS':'FAIL'} ${n} ${d}`);console.log(R.at(-1))};
const shot=async(n,clip)=>{const r=await send('Page.captureScreenshot',{format:'png',...(clip?{clip:{...clip,scale:1}}:{})});fs.writeFileSync(`${OUT}/${n}.png`,Buffer.from(r.data,'base64'))};
let mobile=false;
const view=async(w,h,m)=>{mobile=m;await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:m});await send('Emulation.setTouchEmulationEnabled',{enabled:m})};
const go=async(h)=>{await ev(`location.hash='#/${h}';location.reload();true`);await sleep(2000)};
const rectOf=sel=>ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,l:r.left,t:r.top,w:r.width,h:r.height}})()`);
const tap=async(x,y)=>{if(mobile){await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else{await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1})}await sleep(500)};
const tapSel=async sel=>{const r=await rectOf(sel);if(!r)return false;await tap(r.x,r.y);return true};
const tapText=async(scope,text)=>{const r=await ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(scope)})].find(x=>x.textContent.trim().startsWith(${JSON.stringify(text)}));if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);if(!r)return false;await tap(r.x,r.y);return true};
const scrollBy=async(x,y,dy)=>{if(mobile){let cy=y;await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:cy}]});const steps=20,tot=Math.min(Math.abs(dy),y-60);for(let i=0;i<steps;i++){cy-=tot/steps;await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:cy}]});await sleep(16)}await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else{for(let i=0;i<5;i++){await send('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY:dy/5});await sleep(80)}}await sleep(500)};
await send('Runtime.enable');await send('Page.enable');
await send('Page.navigate',{url:'http://127.0.0.1:5199/#/signin'});await sleep(1200);
await ev(`localStorage.setItem('collabspace.api_base','http://127.0.0.1:8480');localStorage.setItem('collabspace.token','mock-token');true`);
// ===== DESKTOP Tasks
await view(1280,720,false);await go('tasks');
await shot('d1-tasks');
await tapSel('.toolbar .dd:first-child button, .tasks-page .toolbar .dd button');
const pan=async()=>ev(`(()=>{const e=document.querySelector('.dd-panel');return e?{sh:e.scrollHeight,ch:e.clientHeight,st:e.scrollTop,n:e.children.length}:null})()`);
let pn=await pan();rec('desktop project dropdown opens',!!pn,JSON.stringify(pn));
if(pn){await shot('d2-dropdown-open');const r=await rectOf('.dd-panel');await scrollBy(r.x,r.y,300);const a=await pan();rec('desktop wheel scrolls project list',a.st>0&&a.sh>a.ch,JSON.stringify(a));await shot('d3-dropdown-scrolled');
 const lastTxt=await ev(`document.querySelector('.dd-panel').lastElementChild.textContent`);
 const ok=await tapText('.dd-panel .dd-item','Extra project 20');await sleep(1200);
 const lab=await ev(`document.querySelector('.tasks-page .toolbar .dd button').textContent`);rec('picking a project from scrolled list selects it',ok&&/Extra project 20/.test(lab),lab);}
await go('tasks');
const cnt=()=>ev(`document.querySelectorAll('.task-card').length`);
const all=await cnt();
await tapText('.tasks-page .toolbar .dd button','All Tasks');
const o2=await ev(`!!document.querySelector('.dd-panel')`);rec('task filter opens',o2);
const okMy=await tapText('.dd-panel .dd-item','My Tasks');await sleep(900);
const lab2=await ev(`[...document.querySelectorAll('.tasks-page .toolbar .dd button')].map(b=>b.textContent).join('|')`);
const mine=await cnt();rec('My Tasks click applies filter',okMy&&/My Tasks/.test(lab2),`label=${lab2} cards all=${all} mine=${mine}`);
await shot('d4-mytasks');
// corners
await go('tasks');const kh=await rectOf('.kanban-col');await shot('d5-corners',{x:kh.l-6,y:kh.t-4,width:Math.min(kh.w+12,420),height:150});
// ===== Ask AI sparkle
await go('ask-ai');await tapSel('.ai-spark');rec('Ask AI sparkle click focuses message box',await ev(`document.activeElement?.closest('.ai-inputbar')?document.activeElement.tagName:false`)==='INPUT');await shot('d6-askai');
// ===== Settings
await go('settings');
const ph0=await ev(`document.querySelector('.field-ico .settings-flag')?1:0`);
await shot('d7-settings');
const flagOpen=await tapSel('.settings-flag');await sleep(300);const fo=await ev(`!!document.querySelector('.dd-panel')`);rec('flag/chevron opens country list',flagOpen&&fo);await shot('d8-country-open');
const phone0=await ev(`[...document.querySelectorAll('.settings-grid input')].find(i=>/^\\+/.test(i.value))?.value`);
await tapText('.dd-panel .dd-item','Saudi Arabia');await sleep(400);
const phone1=await ev(`[...document.querySelectorAll('.settings-grid input')].find(i=>/^\\+/.test(i.value))?.value`);
rec('country pick swaps only dial code',!!phone1&&phone1.startsWith('+966')&&phone1.replace(/\D/g,'').slice(3)===String(phone0).replace(/\D/g,'').slice(2),`${phone0} -> ${phone1}`);
await tapText('.dd-panel .dd-item','x');await shot('d9-after-country');
await tapSel('.settings-select');const av=await ev(`[...document.querySelectorAll('.dd-panel .dd-item')].map(x=>x.textContent).join(',')`);rec('availability custom menu items',av==='Available,Busy,Away,Offline',av);await shot('d10-avail-open');
await tapText('.dd-panel .dd-item','Busy');const avl=await ev(`document.querySelector('.settings-select')?.textContent`);rec('availability pick shows Busy',avl==='Busy',avl);
await shot('d11-avail-busy');
await ev(`window.__puts=[];const f=window.fetch;window.fetch=function(u,o){if(o&&o.method&&o.method!=='GET')window.__puts.push({u:String(u),m:o.method,b:String(o.body)});return f.apply(this,arguments)};true`);
await tapText('button','Save');await sleep(1200);
const puts=await ev(`JSON.stringify(window.__puts)`);rec('save sends availability + phone to the LOCAL MOCK',/busy/.test(puts)&&/966/.test(puts),puts);
await go('settings');const persisted=await ev(`document.querySelector('.settings-select')?.textContent`);rec('selection persisted after reload (mock)',persisted==='Busy',persisted);
// ===== MOBILE
await view(390,800,true);
await go('tasks');await tapText('.tasks-page .toolbar .dd button','Alpha')||await tapSel('.tasks-page .toolbar .dd button');await sleep(300);
pn=await pan();rec('mobile project dropdown opens',!!pn,JSON.stringify(pn));
if(pn){await shot('m1-dropdown');const r=await rectOf('.dd-panel');await scrollBy(r.x,r.y,300);const a=await pan();rec('mobile touch scroll in project list',a.st>0&&a.sh>a.ch,JSON.stringify(a));await shot('m2-dropdown-scrolled');
 const ok=await tapText('.dd-panel .dd-item','Extra project 18');await sleep(1200);const lab=await ev(`document.querySelector('.tasks-page .toolbar .dd button').textContent`);rec('mobile tap picks project from scrolled list',ok&&/Extra project 18/.test(lab),lab)}
await go('chats');await shot('m3-chats');
const before=await ev(`(()=>{const p=document.querySelector('.chats-page');return {st:p.scrollTop,sh:p.scrollHeight,ch:p.clientHeight,items:document.querySelectorAll('.chat-item').length}})()`);
await scrollBy(195,500,600);
const after=await ev(`(()=>{const p=document.querySelector('.chats-page');const last=[...document.querySelectorAll('.chat-item')].pop();const r=last.getBoundingClientRect();return {st:p.scrollTop,lastBottom:r.bottom,vh:innerHeight}})()`);
rec('mobile chats list touch-scrolls',after.st>0,JSON.stringify({before,after}));await shot('m4-chats-scrolled');
for(let i=0;i<8;i++)await scrollBy(195,700,600);const end=await ev(`(()=>{const last=[...document.querySelectorAll('.chat-item')].pop();const r=last.getBoundingClientRect();return {lastBottom:r.bottom,vh:innerHeight}})()`);rec('mobile chats: last channel reachable',end.lastBottom<=end.vh+1,JSON.stringify(end));await shot('m5-chats-end');
await go('settings');await tapSel('.settings-flag');await sleep(300);await shot('m6-settings-country');rec('mobile flag opens list',await ev(`!!document.querySelector('.dd-panel')`));
console.log('CONSOLE ERRORS',errs.length,errs.slice(0,3));
process.exit(0)
