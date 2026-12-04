// Flashcard schedules are self-reported review tasks, never mastery evidence.
const DAY=86400000;
const day=n=>new Date(n).toISOString().slice(0,10);
export function planWithCards(makePlan,topics,settings,now,completed,decks){
 const budget=Math.max(15,Math.min(180,Number(settings.minutes)||45));
 const horizon=Math.max(1,Math.min(30,Number(settings.days)||7));
 const today=day(now),dates=Array.from({length:horizon},(_,i)=>day(Date.parse(today)+i*DAY)).filter(d=>!settings.examDate||d<=settings.examDate);
 const tasks=completed.map(t=>({...t}));const topicMap=new Map(topics.map(t=>[String(t.id),t]));
 const work=[];
 for(const deck of decks){const grouped=new Map();for(const [i,item] of (deck.items||[]).entries()){
 const t=topicMap.get(String(item.topicId));if(!t||String(t.documentId)!==String(deck.documentId))continue;
 const time=deck.reviews?.[i]?.due?+new Date(deck.reviews[i].due):now;if(!Number.isFinite(time))continue;
 const due=day(time);if(!dates.length||due>dates.at(-1))continue;const date=due<today?today:due;const key=String(t.id)+":"+date;const v=grouped.get(key)||{topic:t,count:0,due:date};v.count++;grouped.set(key,v);
 }for(const v of grouped.values())work.push({...v,deckId:String(deck._id)});}
 work.sort((a,b)=>a.due.localeCompare(b.due)||(a.topic.score??50)-(b.topic.score??50)||a.deckId.localeCompare(b.deckId));
 for(const v of work){if(!dates.length)break;const min=Math.min(15,Math.max(5,Math.ceil(v.count/5)*5));
 const date=dates.find(d=>d>=v.due&&!tasks.some(t=>t.kind==='flashcards'&&String(t.resourceId)===v.deckId&&String(t.topicId)===String(v.topic.id)&&t.date===d)&&tasks.filter(t=>t.date===d).reduce((n,t)=>n+t.minutes,0)+min<=budget);
 if(date)tasks.push({topicId:v.topic.id,documentId:v.topic.documentId,resourceId:v.deckId,title:v.topic.name,kind:'flashcards',minutes:min,date,done:false,reason:`${v.count} card(s) due or unreviewed in this deck; self-reported review is separate from mastery.`});}
 return makePlan(topics,settings,now,tasks);
}
