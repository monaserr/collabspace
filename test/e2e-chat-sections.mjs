import fs from 'fs';
const mobile = process.argv[2]==='m';
const W=mobile?390:1440,H=mobile?844:1024;
const t=await (await fetch('http://127.0.0.1:9228/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const p=new Map();
ws.onmessage=m=>{m=JSON.parse(m.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}};
const send=(method,params={})=>new Promise(r=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true})).result?.value;
await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile});
if(mobile) await send('Emulation.setTouchEmulationEnabled',{enabled:true});
let pass=0,fail=0;const ok=(n,c)=>{console.log(c?'PASS':'FAIL',n);c?pass++:fail++};
const go=async h=>{await ev(`location.hash='#/${h}';true`);await sleep(1800)};
const rect=sel=>ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetParent!==null||e.getClientRects().length).pop();if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
const click=async(sel,txt)=>{
  const s = txt? `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.textContent.trim()===${JSON.stringify(txt)}||e.textContent.trim().startsWith(${JSON.stringify(txt)}));if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()` : null;
  const r = txt? await ev(s): await rect(sel);
  if(!r) return false;
  if(mobile){await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x,y:r.y}]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  else {await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:r.x,y:r.y});
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:r.x,y:r.y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:r.x,y:r.y,button:'left',clickCount:1});}
  await sleep(500);return true};
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`/tmp/cmp/sec-${mobile?'m-':''}${n}.png`,Buffer.from(r.data,'base64'))};
await send('Page.navigate',{url:'http://127.0.0.1:5199/#/signin'});await sleep(1200);
await ev(`localStorage.setItem('collabspace.api_base','http://127.0.0.1:8480');localStorage.setItem('collabspace.token','mock-token');true`);

const typeReal=async(text)=>{for(const ch of text){await send('Input.dispatchKeyEvent',{type:'keyDown',text:ch,key:ch});await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch});}await sleep(300)};
const clear=async()=>{await ev(`document.activeElement&&document.activeElement.select&&document.activeElement.select()`);await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await sleep(300)};
const names=()=>ev(`[...document.querySelectorAll('.chat-item strong')].map(e=>e.textContent)`);
const bubbles=()=>ev(`[...document.querySelectorAll('.bubble')].map(e=>e.textContent)`);

await go('chats');
const nm=()=>ev(`[...document.querySelectorAll('.chat-item strong')].map(e=>e.textContent)`);
const n0=(await nm()).length; ok('channels shown initially', n0>=3);
await click('.chat-section-btn','inbox');
ok('inbox click expands note', await ev(`document.body.innerText.includes('Direct messages are not available')`) && (await ev(`document.querySelector('.chat-section-btn').getAttribute('aria-expanded')`))==='true');
ok('inbox shows no fake rows', (await nm()).length===n0);
await shot('inbox');
await click('.chat-section-btn','inbox');
ok('inbox click again collapses note', !(await ev(`document.body.innerText.includes('Direct messages are not available')`)));
await click('.chat-section-btn','Project Chats');
ok('Project Chats click collapses list', (await nm()).length===0 && !(await ev(`!!document.querySelector('.chat-recent')`)));
await shot('collapsed');
await click('.chat-section-btn','Project Chats');
ok('Project Chats click expands list again', (await nm()).length===n0);
await ev(`document.querySelectorAll('.chat-section-btn')[1].focus()`);
await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await sleep(300);
ok('Enter key toggles Project Chats', (await nm()).length===0);
await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await sleep(300);
ok('channel still opens after toggles', await click('.chat-item strong','Alpha Platform') && (await ev(`!!document.querySelector('.chat-thread')`)));
console.log(`pass ${pass} fail ${fail}`);process.exit(0);
