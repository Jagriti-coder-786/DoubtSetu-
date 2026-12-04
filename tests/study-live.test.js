// Opt-in only: creates and deletes its own account in an isolated test database.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const enabled=process.env.RUN_STUDY_LIVE==='1' && process.env.DS3_ISOLATED_TEST_DB==='1';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4000';
const jar=new Map();
async function call(path,method='GET',body,stream=false){
 const form=body instanceof FormData;
 const res=await fetch(base+'/api'+path,{method,headers:{...(body&&!form?{'Content-Type':'application/json'}:{}),...(stream?{Accept:'text/event-stream'}:{}),cookie:[...jar].map(([k,v])=>`${k}=${v}`).join('; ')},body:body?(form?body:JSON.stringify(body)):undefined,signal:AbortSignal.timeout(900000)});
 for(const c of res.headers.getSetCookie()){const pair=c.split(';')[0],idx=pair.indexOf('=');jar.set(pair.slice(0,idx),pair.slice(idx+1));}
 if(!stream||!res.ok)return {status:res.status,data:await res.json().catch(()=>null)};
 let result,progress=0;const raw=await res.text();
 for(const event of raw.split(/\r?\n\r?\n/)){const type=event.split(/\r?\n/).find(s=>s.startsWith('event:'))?.slice(6).trim();const line=event.split(/\r?\n/).find(s=>s.startsWith('data:'));if(!line)continue;const data=JSON.parse(line.slice(5));if(type==='error')throw Error(data.error);if(type==='progress'&&data.preview)progress++;if(type==='result')result=data;}
 assert.ok(result,'Expected completed SSE result');assert.ok(progress,'Expected actual streamed text');return {status:res.status,data:result};
}
function pdf(text){const stream=`BT /F1 12 Tf 50 720 Td (${text.replace(/[()\\]/g,'\\$&')}) Tj ET`;const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];let p='%PDF-1.4\n';const offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(p));p+=`${i+1} 0 obj\n${o}\nendobj\n`});const x=Buffer.byteLength(p);p+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;return new Blob([p],{type:'application/pdf'});}

test('live study tools, durable resource identity, assessment, mastery and plan',{skip:!enabled,timeout:1800000},async()=>{
 const password='StudyTest!'+randomUUID().slice(0,12);let registered=false;
 try{
  const reg=await call('/auth/register','POST',{name:'Isolated Study Regression',email:`study-${randomUUID()}@example.invalid`,password});assert.equal(reg.status,201,JSON.stringify(reg.data));registered=true;
  const form=new FormData();form.append('pdf',pdf('Database Systems. Atomicity is a transaction property. All operations of a transaction succeed together or all are rolled back. A transfer debits one account and credits another. If the credit fails, rollback restores the debit. Atomicity prevents partial transfers. Isolation controls concurrent transactions. Durability preserves committed changes.'),'study-v3.pdf');
  const upload=await call('/documents','POST',form);assert.equal(upload.status,201,JSON.stringify(upload.data));const id=upload.data._id;
  const indexed=await call('/documents/'+id+'/process','POST',{});assert.equal(indexed.status,200,JSON.stringify(indexed.data));const t=indexed.data.topics.find(x=>/atomicity/i.test(x.name))||indexed.data.topics[0];assert.ok(t);
  const conf={documentId:id,topicId:t._id,sourcePolicy:'academic',count:3,format:'mcq',level:'medium',minutes:20};
  const run=async(kind,jobId=randomUUID())=>{const r=await call('/academic/generate','POST',{...conf,kind,jobId});assert.equal(r.status,201,JSON.stringify(r.data));return r.data;};
  const jobId=randomUUID(),first=await run('notes',jobId);assert.ok(first.resource.items.length);assert.ok(first.resource.items.every(i=>i.body.length>300&&i.citations?.length));
  const replay=await call('/academic/generate','POST',{...conf,kind:'notes',jobId});assert.equal(replay.status,200,JSON.stringify(replay.data));assert.equal(replay.data.resource._id,first.resource._id);
  const changed=await call('/academic/generate','POST',{...conf,kind:'notes',jobId,count:4});assert.equal(changed.status,409);
  for(const kind of ['revision','mindmap','questions']){const r=await run(kind);assert.ok(r.resource.items.length);assert.equal((await call('/resources/'+r.resource._id)).status,200);}
  const cards=await run('flashcards');assert.equal(cards.resource.items.length,3);assert.equal((await call('/resources/'+cards.resource._id+'/review','POST',{index:0,rating:'missed'})).status,200);
  const quiz=await call('/quizzes','POST',{documentId:id,topicId:t._id,count:1,format:'mcq',level:2,adaptive:false});assert.equal(quiz.status,201,JSON.stringify(quiz.data));assert.equal(quiz.data.question.options.length,4);assert.ok(!('answer' in quiz.data.question));assert.doesNotMatch(quiz.data.question.question,/according to (?:the |provided )*(?:resource|syllabus|pdf)|which topic is included/i);
  const graded=await call('/quizzes/'+quiz.data.id+'/answer','POST',{index:0,answer:quiz.data.question.options[0]});assert.equal(graded.status,200,JSON.stringify(graded.data));assert.equal(graded.data.status,'complete');
  const mastery=await call('/mastery');assert.equal(mastery.data.topics.find(x=>x.id===t._id).count,1);
  const plan=await call('/plan','POST',{minutes:90,days:7,goal:'balanced'});assert.equal(plan.status,200,JSON.stringify(plan.data));assert.ok(plan.data.tasks.some(x=>x.kind==='flashcards'&&x.resourceId===cards.resource._id));
  const exam=await run('exam');assert.equal(exam.exam.items.length,3);assert.ok(exam.exam.items.every(x=>!('answer' in x)&&!('body' in x)));
  assert.equal((await call('/exams/'+exam.exam.id+'/answer','PATCH',{index:0,answer:exam.exam.items[0].options[0]})).status,200);
  const stored=await call('/exams/'+exam.exam.id);assert.ok(stored.data.answers[0]);const result=await call('/exams/'+exam.exam.id+'/submit','POST',{});assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.status,'complete');
 }finally{if(registered){const deleted=await call('/account','DELETE',{password,confirm:'DELETE'});assert.equal(deleted.status,200,'Test account cleanup failed');}}
});
