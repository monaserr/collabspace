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
const type=(sel,val)=>ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return 'noel';const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'})()`);
const click=(txt)=>ev(`(()=>{const b=[...document.querySelectorAll('button,a,[role=link]')].find(x=>x.textContent.trim()===${JSON.stringify(txt)}||x.getAttribute('aria-label')===${JSON.stringify(txt)});if(!b)return 'nobtn';b.click();return 'ok'})()`);
const realClick=async sel=>{const r=await ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);for(const ty of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type:ty,x:r[0],y:r[1],button:'left',clickCount:1});await sleep(300)};
const R=[];const rec=(n,ok,d='')=>{R.push(`${ok?'PASS':'FAIL'} ${n} ${d}`)};
const rows=()=>ev(`[...document.querySelectorAll('.pj-table tbody tr')].map(r=>r.querySelector('td')?.textContent.trim())`);
// Projects search
await go('/projects');
let a=await rows();rec('projects initial 3',a.length===3,JSON.stringify(a));
await type('.toolbar-search input','beta');await sleep(300);a=await rows();rec('projects search positive',a.length===1&&/Beta/.test(a[0]),JSON.stringify(a));
await type('.toolbar-search input','zzzz');await sleep(300);a=await rows();rec('projects search zero',a.length===0,JSON.stringify(a));
await type('.toolbar-search input','');await sleep(300);a=await rows();rec('projects clear restores',a.length===3);
// Create project
await click('Add Project');await sleep(400);
await type('input[name=name]','Zeta Launch');await type('input[name=start]','2026-12-01');await type('input[name=end]','2027-01-01');
await ev(`document.querySelector('.md-submit')?.click()`);await sleep(1500);
a=await rows();rec('created project visible after create',a.some(x=>/Zeta Launch/.test(x)),JSON.stringify(a));
// Tasks search
await go('/tasks');
const cards=()=>ev(`[...document.querySelectorAll('.kanban .task-card strong, .kanban-body strong')].map(x=>x.textContent.trim())`);
let c=await cards();rec('tasks initial',c.length>=9,String(c.length));
await type('.toolbar-search input','long title');await sleep(300);c=await cards();rec('tasks search positive',c.length===1,JSON.stringify(c));
await type('.toolbar-search input','nomatchxyz');await sleep(300);c=await cards();rec('tasks search zero',c.length===0);
await type('.toolbar-search input','');await sleep(300);c=await cards();rec('tasks clear',c.length>=9);
// Top search
await go('/dashboard');
await realClick('.nav-search input');
await type('.nav-search input','beta');await sleep(1200);
let h=await ev(`[...document.querySelectorAll('.nav-recent')].map(x=>x.textContent.trim())`);rec('global search positive',h&&h.some(x=>/Beta/.test(x)),JSON.stringify(h));
await ev(`[...document.querySelectorAll('.nav-recent')].find(x=>/Beta/.test(x.textContent))?.click()`);await sleep(800);
rec('global hit navigates',/#\/projects\/2/.test(await ev('location.hash')),await ev('location.hash'));
await realClick('.nav-search input');await type('.nav-search input','qqqqzz');await sleep(1500);
h=await ev(`document.querySelector('.nav-panel')?.textContent`);rec('global search zero',/No results/.test(h||''),String(h).slice(0,80));
// Chats
await go('/chats');
const chans=()=>ev(`[...document.querySelectorAll('.chat-list *')].filter(e=>e.children.length===0&&/Alpha|Beta|Website/.test(e.textContent)).map(e=>e.textContent.trim())`);
await click('Search channels');await sleep(300);await type('.chat-filter input','beta');await sleep(300);
let ch=await chans();rec('chat channel search positive',ch.length===1&&/Beta/.test(ch[0]),JSON.stringify(ch));
await type('.chat-filter input','nope');await sleep(300);ch=await chans();rec('chat channel search zero',ch.length===0,JSON.stringify(ch));
await type('.chat-filter input','');await sleep(300);ch=await chans();rec('chat channel clear',ch.length===3,JSON.stringify(ch));

// Task create from a column: status preset + POST body
await go('/tasks');
const callsOf=async()=>{const j=await (await fetch('http://127.0.0.1:8480/__calls')).json();return j.calls||j};
const sel=(name,val)=>ev(`(()=>{const el=document.querySelector('[name="${name}"]');const s=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;s.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('change',{bubbles:true}))})()`);
await ev(`[...document.querySelectorAll('.kanban-col')][2].querySelector('.btn-dashed').click()`);await sleep(500);
await type('input[name=name]','Review column task');await type('input[name=start]','2026-12-01');await type('input[name=end]','2026-12-09');
await ev(`document.querySelector('.md-submit').click()`);await sleep(1500);
let pc=(await callsOf()).filter(c=>c.method==='POST'&&c.path==='/tasks');
rec('task create from In Review column sends status',pc.length>0&&pc.at(-1).body.status==='In Review'&&pc.at(-1).body.name==='Review column task',JSON.stringify(pc.at(-1)?.body));
c=await cards();rec('new task shows on board',c.includes('Review column task'),String(c.length));
// Meeting create (2 steps)
await go('/meetings');
await ev(`[...document.querySelectorAll('button')].find(b=>/Add Meeting/.test(b.textContent)).click()`);await sleep(500);
await type('input[name=subject]','Phone test sync');await type('input[name=date]','2026-12-02');await type('input[name=time]','10:00');
await ev(`document.querySelector('.md-submit').click()`);await sleep(500);
await type('input[name=project]','1');await type('input[name=link]','https://meet.google.com/abc-defg-hij');await sleep(300);
await ev(`document.querySelector('.md-submit').click()`);await sleep(1500);
let mc=(await callsOf()).filter(c=>c.method==='POST'&&c.path==='/meetings');
rec('meeting create POST',mc.length>0&&mc.at(-1).body.title==='Phone test sync'&&mc.at(-1).body.project_id===1,JSON.stringify(mc.at(-1)?.body));
console.log(R.join('\n'));
console.log('violations',await (await fetch('http://127.0.0.1:8480/__violations')).text());
process.exit(0)
