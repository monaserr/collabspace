import fs from 'fs';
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

const setv=(sel,val)=>ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()`);
const login=async(remember)=>{await ev(`localStorage.removeItem('collabspace.token');localStorage.removeItem('collabspace.session_only');location.hash='#/signin';location.reload();true`);await sleep(1500);
 await setv('input[type=email]','pm@collabspace.com');await setv('input[type=password]','whatever');
 const cb=await ev(`document.querySelector('.auth-remember input').checked`);
 if(cb!==remember)await ev(`document.querySelector('.auth-remember input').click()`);
 await ev(`document.querySelector('.auth-submit').click()`);await sleep(1800);};
await login(true);
rec('remember checked: signed in, no session-only flag',await ev(`location.hash==='#/dashboard'&&!localStorage.getItem('collabspace.session_only')&&!!localStorage.getItem('collabspace.token')`),await ev('location.hash'));
await ev(`sessionStorage.removeItem('collabspace.alive');location.reload();true`);await sleep(1800);
rec('remember checked: survives a new browser session',await ev(`!!localStorage.getItem('collabspace.token')&&location.hash==='#/dashboard'`));
await login(false);
rec('remember unchecked: flag set',await ev(`localStorage.getItem('collabspace.session_only')==='1'&&location.hash==='#/dashboard'`));
await ev(`location.reload();true`);await sleep(1500);
rec('unchecked: still signed in on reload in same session',await ev(`!!localStorage.getItem('collabspace.token')`));
await ev(`sessionStorage.removeItem('collabspace.alive');location.reload();true`);await sleep(1800);
rec('unchecked: signed out in a new browser session',await ev(`!localStorage.getItem('collabspace.token')&&location.hash==='#/signin'`),await ev('location.hash'));
console.log(R.join('\n'));console.log('violations',await (await fetch('http://127.0.0.1:8480/__violations')).text());process.exit(0)
