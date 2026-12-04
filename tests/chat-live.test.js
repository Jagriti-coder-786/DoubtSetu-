// Opt-in only: creates and deletes its own account in an isolated test database.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const enabled=process.env.RUN_CHAT_LIVE==='1'&&process.env.DS3_ISOLATED_TEST_DB==='1';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4000';
const jar=new Map();
async function call(path,method='GET',body,stream=false){
 const form=body instanceof FormData;
 const res=await fetch(base+'/api'+path,{method,headers:{...(body&&!form?{'Content-Type':'application/json'}:{}),...(stream?{Accept:'text/event-stream'}:{}),cookie:[...jar].map(([k,v])=>`${k}=${v}`).join('; ')},body:body?(form?body:JSON.stringify(body)):undefined,signal:AbortSignal.timeout(180000)});
 for(const c of res.headers.getSetCookie()){const pair=c.split(';')[0],idx=pair.indexOf('=');jar.set(pair.slice(0,idx),pair.slice(idx+1));}
 if(!stream||!res.ok)return {status:res.status,data:await res.json().catch(()=>null)};
 let result,progress=0;const raw=await res.text();
 for(const event of raw.split(/\r?\n\r?\n/)){const type=event.split(/\r?\n/).find(s=>s.startsWith('event:'))?.slice(6).trim();const line=event.split(/\r?\n/).find(s=>s.startsWith('data:'));if(!line)continue;const data=JSON.parse(line.slice(5));if(type==='error')throw Error(data.error);if(type==='progress'&&data.preview)progress++;if(type==='result')result=data;}
 assert.ok(result,'Expected completed SSE result');assert.ok(progress,'Expected actual streamed text');return {status:res.status,data:result};
}
function pdf(text){const stream=`BT /F1 12 Tf 50 720 Td (${text.replace(/[()\\]/g,'\\$&')}) Tj ET`;const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];let p='%PDF-1.4\n';const offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(p));p+=`${i+1} 0 obj\n${o}\nendobj\n`});const x=Buffer.byteLength(p);p+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;return new Blob([p],{type:'application/pdf'});}
test('live no-PDF chat, contextual follow-up, PDF chat, persistence and strict policy',{skip:!enabled,timeout:540000},async()=>{
 const password='ChatTest!'+randomUUID().slice(0,12);let registered=false;
 try{
  const reg=await call('/auth/register','POST',{name:'Isolated Chat Regression',email:`chat-${randomUUID()}@example.invalid`,password});assert.equal(reg.status,201,JSON.stringify(reg.data));registered=true;
  const hello=await call('/tutor','POST',{question:'Hello! Please greet me briefly.',sources:[],mode:'direct'},true);assert.equal(hello.status,200);assert.equal(hello.data.response.sourcePolicy,'general');assert.equal(hello.data.response.supported,true);assert.ok(hello.data.response.explanation.trim());assert.deepEqual(hello.data.response.citations,[]);
  const first=await call('/tutor','POST',{question:'For this conversation remember my fictional project codename VioletPine. Reply that you understand.',chatId:hello.data.chatId,sources:[],mode:'direct'});assert.equal(first.status,200,JSON.stringify(first.data));
  const follow=await call('/tutor','POST',{question:'What is the fictional project codename I just gave you?',chatId:hello.data.chatId,sources:[],mode:'direct'},true);assert.match(follow.data.response.explanation,/Violet\s*Pine/i);
  const stored=await call('/chats/'+hello.data.chatId);assert.equal(stored.status,200);assert.ok(stored.data.messages.length>=6);assert.deepEqual(stored.data.activeSources,[]);
  const strict=await call('/tutor','POST',{question:'What does the PDF say?',sources:[],sourcePolicy:'strict'});assert.equal(strict.status,400);
  const form=new FormData();form.append('pdf',pdf('Database Systems. Atomicity ensures a transaction completes entirely or not at all. Normalization reduces redundancy. First normal form requires atomic values.'),'chat-regression.pdf');
  const upload=await call('/documents','POST',form);assert.equal(upload.status,201,JSON.stringify(upload.data));const id=upload.data._id;
  const indexed=await call('/documents/'+id+'/process','POST',{});assert.equal(indexed.status,200,JSON.stringify(indexed.data));assert.equal(indexed.data.status,'ready');
  const grounded=await call('/tutor','POST',{question:'What does atomicity ensure?',sources:[id],sourcePolicy:'strict',mode:'direct'},true);assert.equal(grounded.data.response.supported,true);assert.match(grounded.data.response.explanation,/transaction|operation/i);assert.ok(grounded.data.response.citations.length);assert.ok(grounded.data.response.citations.every(c=>c.documentId===id&&c.page===1));
  const expanded=await call('/tutor','POST',{question:'Teach atomicity with a real-life database transaction example.',sources:[id],sourcePolicy:'academic',mode:'direct'},true);assert.equal(expanded.data.response.supported,true);assert.equal(expanded.data.response.supplementary,true);assert.ok(expanded.data.response.explanation.length>50);
 }finally{if(registered){const deleted=await call('/account','DELETE',{password,confirm:'DELETE'});assert.equal(deleted.status,200,'Test account cleanup failed');}}
});
