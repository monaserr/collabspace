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

const setIn=(sel,val)=>ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});const P=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(P,'value').set.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()`);
const askBody=async()=>(await calls()).filter(c=>c.method==='POST'&&c.path==='/ai/ask').at(-1)?.body;
// Ask AI: first question, then scope to a project through the + menu
await go('/ask-ai');
await setIn('.ai-inputbar input','hello there');await ev(`document.querySelector('.ai-inputbar').requestSubmit()`);await sleep(1500);
rec('first question sent without project_id',JSON.stringify(await askBody())==='{"query":"hello there"}',JSON.stringify(await askBody()));
rec('greeting bubble present',/How can i help you/.test(await txt()));
await click('.ai-plus');await sleep(900);
rec('+ menu lists projects',/Ask about a project/.test(await txt())&&/Alpha Platform/.test(await txt()));
await click('.ai-plus-menu button','Alpha Platform');await sleep(300);
rec('scope chip shows',/Asking about:\s*Alpha Platform/.test(await txt()));
await setIn('.ai-inputbar input','status?');await ev(`document.querySelector('.ai-inputbar').requestSubmit()`);await sleep(1500);
const b=await askBody();rec('scoped question sends project_id',b?.project_id===1&&b?.query==='status?',JSON.stringify(b));
await click('[aria-label="Clear project"]');await setIn('.ai-inputbar input','again');await ev(`document.querySelector('.ai-inputbar').requestSubmit()`);await sleep(1500);
rec('cleared scope sends no project_id',!('project_id' in (await askBody()||{})),JSON.stringify(await askBody()));
await setIn('.ai-inputbar input','https://example.com/page');await ev(`document.querySelector('.ai-inputbar').requestSubmit()`);await sleep(1500);
rec('URL message renders as link card',await ev(`!!document.querySelector('.ai-linkcard')&&document.querySelector('.ai-linkcard').textContent.includes('example.com')`));
// 0/0 progress bar
await go('/projects');await click('button','Add Project');await sleep(400);
await ev(`(()=>{const q=n=>document.querySelector('[name='+n+']');const set=(n,v)=>{const el=q(n);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};set('name','Empty Zero');set('start','2026-12-01');set('end','2026-12-20')})()`);
await ev(`document.querySelector('form [type=submit]').click()`);await sleep(2000);
await go('/dashboard');
const w=await ev(`(()=>{const a=[...document.querySelectorAll('.db-active')].find(x=>x.textContent.includes('Empty Zero'));if(!a)return 'missing';const i=a.querySelector('.db-bar i');return i.getBoundingClientRect().width+'/'+i.parentElement.getBoundingClientRect().width+' '+a.textContent})()`);
rec('project with 0/0 tasks shows an empty bar',/^0\//.test(w),w);
// Critical chip
await go('/tasks');
const cc=await ev(`(()=>{const c=[...document.querySelectorAll('.chip')].find(x=>x.textContent.trim()==='Critical');if(!c)return 'none';const g=getComputedStyle(c);return c.className+' '+g.backgroundColor+' '+g.color})()`);
rec('Critical chip is red, not green',/chip-critical/.test(cc)&&!/chip-green/.test(cc),cc);
console.log(R.join('\n'));console.log('violations',await (await fetch('http://127.0.0.1:8480/__violations')).text());process.exit(0)
