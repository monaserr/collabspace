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
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(`/tmp/cmp/pk-${mobile?'m-':''}${n}.png`,Buffer.from(r.data,'base64'))};
await send('Page.navigate',{url:'http://127.0.0.1:5199/#/signin'});await sleep(1200);
await ev(`localStorage.setItem('collabspace.api_base','http://127.0.0.1:8480');localStorage.setItem('collabspace.token','mock-token');true`);
// audit native controls on every route
for (const r of ['dashboard','projects','tasks','chats','meetings','reports','profile','settings','ask-ai','projects/1']) {
  await go(r);
  const n=await ev(`document.querySelectorAll('select,input[type=date],input[type=time],input[type=datetime-local],input[type=month],input[type=week],input[type=color],input[type=range],datalist').length`);
  ok(`no native select/date/time on /${r}`, n===0);
}
// Projects: Add Project modal
await go('projects'); await click('button','Add Project');
ok('modal open', !!(await ev(`!!document.querySelector('.md-form')`)));
ok('modal has no native select/date', (await ev(`document.querySelectorAll('.md-form select,.md-form input[type=date],.md-form input[type=time]').length`))===0);
await click('.md-field:has(input[name=priority]) .pk-trigger');
ok('priority list opens', (await ev(`document.querySelectorAll('.pk-panel .dd-item').length`))===4);
await shot('priority');
await click('.pk-panel .dd-item','Low');
ok('priority pick sets value', (await ev(`document.querySelector('input[name=priority]').value`))==='Low');
const trig=await ev(`[...document.querySelectorAll('.md-field')].filter(f=>f.querySelector('input[name=start]')).length`);
await click('.md-field:has(input[name=start]) .pk-trigger');
ok('calendar opens', (await ev(`!!document.querySelector('.pk-cal-grid')`)));
await shot('calendar');
await click('.pk-day','15');
ok('date pick sets ISO', /^\d{4}-\d{2}-15$/.test(await ev(`document.querySelector('input[name=start]').value`)));
await click('.md-field:has(input[name=end]) .pk-trigger'); await click('.pk-nav[aria-label="Next month"]'); await click('.pk-day','20');
ok('end date next month set', /^\d{4}-\d{2}-20$/.test(await ev(`document.querySelector('input[name=end]').value`)));
await shot('modal-filled');
// Submit empty required: required validation on dates
// Meetings modal
await go('meetings'); const opened=await click('button','Add Meeting')||await click('button','New Meeting')||await click('button','Schedule');
ok('meeting modal open', !!(await ev(`!!document.querySelector('.md-form')`)));
await click('.md-field:has(input[name=time]) .pk-trigger');
const tl=await ev(`(()=>{const p=document.querySelector('.pk-panel');return {n:p.querySelectorAll('.dd-item').length,sh:p.scrollHeight,ch:p.clientHeight}})()`);
ok('time list long and scrollable', tl.n===96&&tl.sh>tl.ch);
// real wheel scroll in panel
const pr=await ev(`(()=>{const r=document.querySelector('.pk-panel').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
if(mobile){const y0=pr.y+60;await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pr.x,y:y0}]});for(let i=1;i<=8;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pr.x,y:y0-i*15}]});await sleep(16)}await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
else await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:pr.x,y:pr.y,deltaX:0,deltaY:400});
await sleep(500);
ok('time list scrolled & stays open', (await ev(`(document.querySelector('.pk-panel')||{}).scrollTop||0`))>50);
await shot('time');
await click('.pk-panel .dd-item','9:00 AM').then(async f=>{ if(!f){await ev(`[...document.querySelectorAll('.pk-panel .dd-item')].find(e=>e.textContent==='12:00 PM')?.click()`)}});
ok('time value HH:MM set', /^\d{2}:\d{2}$/.test(await ev(`document.querySelector('input[name=time]').value`)));
await click('.md-field:has(input[name=duration]) .pk-trigger'); await click('.pk-panel .dd-item','90 min');
ok('duration pick', (await ev(`document.querySelector('input[name=duration]').value`))==='90 min');
// required validation
await ev(`document.querySelector('.md-form').reportValidity()`);
ok('form requires subject/date (invalid until filled)', (await ev(`!document.querySelector('.md-form').checkValidity()`)));
await shot('meeting-modal');
// meeting: guests suggestions + step 2 project select
await ev(`(()=>{const i=document.querySelector('input[name=subject]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'Sync');i.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
await click('.md-field:has(input[name=date]) .pk-trigger'); await click('.pk-day','18');
await click('.md-guests input'); 
ok('guest suggestions custom list', (await ev(`document.querySelectorAll('.pk-panel .dd-item').length`))>=1);
await shot('guests');
await click('.pk-panel .dd-item', await ev(`document.querySelector('.pk-panel .dd-item')?.textContent||''`));
ok('guest chip added', (await ev(`document.querySelectorAll('.md-chips button').length`))>=1);
await ev(`document.querySelector('.md-form .md-submit').click()`); await sleep(1500);
ok('step 2 shows', !!(await ev(`!!document.querySelector('input[name=project]')`)));
await click('.md-field:has(input[name=project]) .pk-trigger');
ok('project list opens', (await ev(`document.querySelectorAll('.pk-panel .dd-item').length`))>=1);
await shot('meeting-project');
const first=await ev(`document.querySelector('.pk-panel .dd-item:not(.pk-empty)')?.textContent||''`);
if(first){await click('.pk-panel .dd-item',first);ok('project pick sets value', (await ev(`document.querySelector('input[name=project]').value`))!=='');}
// Tasks: Move-to control (touch layouts)
await go('tasks');
if(mobile){ ok('Move-to is custom button', (await ev(`document.querySelectorAll('.task-move button.pk-trigger').length`))>0); await click('.task-move button.pk-trigger'); ok('move list opens 4', (await ev(`document.querySelectorAll('.pk-panel .dd-item').length`))===4); await shot('move'); await click('.pk-panel .dd-item','Completed'); }
// Settings team
await go('settings');
await click('.settings-card .field .pk-trigger');
ok('settings team list opens', (await ev(`document.querySelectorAll('.pk-panel .dd-item').length`))>=1);
await shot('settings-team');
await click('.pk-panel .dd-item','None');
console.log(`pass ${pass} fail ${fail}`);process.exit(0);
