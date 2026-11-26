import { safeHttpUrl } from '../src/api/safeUrl.js';
const bad = ['javascript:alert(1)','JaVaScRiPt:alert(1)',' javascript:alert(1)','\tjava\nscript:alert(1)','data:text/html,<script>1</script>','vbscript:x','file:///etc/passwd','blob:https://a.com/x','//evil.com','/relative','ftp://a.com','','   ',null,undefined,42,{},'https:/\\'];
const good = ['https://meet.google.com/abc-defg','http://example.com/a?b=1#c','  https://zoom.us/j/1  '];
let f=0;
for (const b of bad) { const r = safeHttpUrl(b); if (r!==null) { f++; console.log('FAIL bad accepted', JSON.stringify(b), r); } }
for (const g of good) { const r = safeHttpUrl(g); if (!r || !/^https?:/.test(r)) { f++; console.log('FAIL good rejected', g); } }
console.log(f? 'FAIL '+f : `PASS ${bad.length} rejected, ${good.length} accepted`);
process.exit(f?1:0);
