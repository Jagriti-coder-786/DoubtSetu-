const clean=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const key=t=>`${clean(t.chapter)}|${clean(t.name)}`;
export function stableTopics(found,previous=[]){
 const existing=new Map(previous.map(t=>[key(t),t]));const seen=new Set();const out=[];
 for(const t of found){const k=key(t);if(!clean(t.name)||seen.has(k))continue;seen.add(k);const old=existing.get(k);out.push({...t,...(old?{_id:old._id}:{})});}return out;
}
export function topicAffinity(text,topic){
 const content=clean(text),name=clean(topic.name);if(!name)return 0;if((' '+content+' ').includes(' '+name+' '))return 100;
 const terms=[...new Set(name.split(' ').filter(w=>w.length>2&&!['the','and','for','with','from','into','of','in'].includes(w)))];
 return terms.length?terms.filter(w=>(' '+content+' ').includes(' '+w+' ')).length/terms.length:0;
}
export function mapTopicChunks(chunks,topics){
 const sorted=[...topics].sort((a,b)=>a.page-b.page);const pages=[...new Set(sorted.map(t=>t.page))];return chunks.map(c=>{
 const start=pages.filter(p=>p<=c.page).at(-1);const candidates=sorted.filter(t=>t.page===start);const scores=candidates.map(t=>({t,score:topicAffinity(c.text,t)}));const matches=scores.filter(s=>s.score>=.6).sort((a,b)=>b.score-a.score);
 return {...c,topicIds:(matches.length?matches.map(m=>m.t):candidates.length===1?candidates:[]).map(t=>String(t._id))};});
}
export function rankedTopicChunks(chunks,topic,end=Infinity){
 const range=chunks.filter(c=>c.page>=topic.page&&c.page<end);const ranked=range.map(c=>({c,score:topicAffinity(c.text,topic)+(c.topicIds||[]).map(String).includes(String(topic._id))*200}));
 const direct=ranked.filter(x=>x.score>=.6).sort((a,b)=>b.score-a.score);return direct.length?[...direct.map(x=>x.c),...range.filter(c=>!direct.some(x=>x.c===c))]:range;
}
