// Production build (CSP active) driven in Chrome. The real API origin is intercepted at the
// browser (CDP Fetch) and answered by the LOCAL MOCK, so nothing leaves the machine.
import fs from 'fs';
fs.writeFileSync('/tmp/up.pdf','hi\n');
await fetch('http://127.0.0.1:8480/__reset',{method:'POST'}).catch(()=>{});
const t=await (await fetch('http://127.0.0.1:9228/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const p=new Map();const listeners=[];
ws.onmessage=(m)=>{m=JSON.parse(m.data);if(m.id&&p.has(m.id)){p.get(m.id)(m.result);p.delete(m.id)}else if(m.method)listeners.forEach(l=>l(m))};
const send=(method,params={})=>new Promise(r=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.exceptionDetails?('ERR '+JSON.stringify(r.exceptionDetails).slice(0,200)):r.result.value};
const R=[];const rec=(n,ok,d='')=>R.push(`${ok?'PASS':'FAIL'} ${n} ${d}`);
const API='https://collabspace.huma-volve.com/api/v1';const seen=[];
const CORS={'Access-Control-Allow-Origin':'http://localhost:5198','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
listeners.push(async m=>{
  if(m.method!=='Fetch.requestPaused')return;
  const {requestId,request}=m.params;const u=new URL(request.url);
  const hdr=Object.entries(CORS).map(([name,value])=>({name,value}));
  if(u.hostname==='other-img.example'){
    const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    seen.push('IMG '+u.hostname);
    return send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/png'}],body:png});}
  if(request.method==='OPTIONS')return send('Fetch.fulfillRequest',{requestId,responseCode:204,responseHeaders:hdr});
  const path=u.pathname.replace('/api/v1','')+u.search;seen.push(request.method+' '+path);
  try{
    const init={method:request.method,headers:{...request.headers}};delete init.headers.Origin;delete init.headers.Referer;
    if(request.postData&&request.method!=='GET')init.body=request.postData;
    const r=await fetch('http://127.0.0.1:8480'+path,init);const b=Buffer.from(await r.arrayBuffer());
    send('Fetch.fulfillRequest',{requestId,responseCode:r.status,responseHeaders:[...hdr,{name:'Content-Type',value:r.headers.get('content-type')||'application/json'}],body:b.toString('base64')});
  }catch(e){send('Fetch.failRequest',{requestId,errorReason:'Failed'})}
});
await send('Page.enable');await send('Runtime.enable');await send('DOM.enable');
await send('Fetch.enable',{patterns:[{urlPattern:'https://collabspace.huma-volve.com/*'},{urlPattern:'https://other-img.example/*'}]});
await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__v=[];document.addEventListener('securitypolicyviolation',e=>window.__v.push(e.violatedDirective+' '+e.blockedURI));`});
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1024,deviceScaleFactor:1,mobile:false});
const nav=async h=>{await send('Page.navigate',{url:'http://localhost:5198/#'+h});await sleep(400);await send('Page.reload');await sleep(2200)};
await nav('/signin');
await ev(`localStorage.setItem('collabspace.token','mock-token');true`);
const meta=await ev(`document.querySelector('meta[http-equiv=Content-Security-Policy]')?.content||''`);
rec('CSP meta present in prod build',/default-src 'self'/.test(meta));
for(const h of ['/dashboard','/projects','/tasks','/chats','/meetings','/reports','/settings','/profile','/ask-ai']){
  await nav(h);const body=await ev('document.body.innerText.length');rec('renders '+h,body>40,'text='+body);}
rec('API calls reached backend origin via CSP connect-src',seen.some(s=>s.startsWith('GET /')),seen.length+' calls');
// chat upload
await nav('/chats');
await ev(`(()=>{const e=[...document.querySelectorAll('button')].find(x=>x.className.includes('chat-item'));e&&e.click();return !!e})()`);await sleep(1000);
const d=await send('DOM.getDocument',{depth:-1});const q=await send('DOM.querySelectorAll',{nodeId:d.root.nodeId,selector:'.chat-attach input[type=file]'});
if(q.nodeIds.length){await send('DOM.setFileInputFiles',{nodeId:q.nodeIds[0],files:['/tmp/up.pdf']});await sleep(300);
  await ev(`(()=>{const i=document.querySelector('.chat-composer input:not([type=file])');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'csp test');i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.chat-send').click();return true})()`);await sleep(1500);}
rec('multipart upload POST allowed',seen.some(s=>/^POST \/.*(files|messages)/.test(s)),seen.filter(s=>s.startsWith('POST')).join(', ').slice(0,120));
// download via blob (fetch + createObjectURL + anchor click)
const dl=await ev(`(async()=>{try{const r=await fetch('${API}/files/1/download',{headers:{Authorization:'Bearer mock-token'}});const b=await r.blob();const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download='x.pdf';document.body.appendChild(a);a.click();a.remove();return 'ok '+r.status}catch(e){return 'err '+e.message}})()`);
rec('authenticated download (fetch + blob URL) allowed',/^ok/.test(dl),dl);
// external https image
const img=await ev(`new Promise(r=>{const i=new Image();i.onload=()=>r('loaded');i.onerror=()=>r('blocked');i.src='https://other-img.example/a.png';})`);
rec('external https image allowed (avatars)',img==='loaded',img);
// negatives: CSP must actually be enforcing
const inl=await ev(`(()=>{window.__x=0;const s=document.createElement('script');s.textContent='window.__x=1';document.head.appendChild(s);return window.__x})()`);
rec('inline script blocked',inl===0,'x='+inl);
// (eval is not asserted: Runtime.evaluate runs outside page CSP, so it would prove nothing.)
const ex=await ev(`fetch('https://evil.example/x').then(()=>'sent').catch(()=>'blocked')`);
rec('request to other origin blocked (connect-src)',ex==='blocked',ex);
const viol=await ev('window.__v');
const unexpected=(viol||[]).filter(v=>!/^(script-src|connect-src) /.test(v)&&!/inline|eval|evil/.test(v));
rec('no unexpected violations during normal use',unexpected.length===0,JSON.stringify(unexpected).slice(0,200));
console.log(R.join('\n'));process.exit(0)
