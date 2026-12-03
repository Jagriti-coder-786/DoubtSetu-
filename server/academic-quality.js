// Dependency-free shared guards for every academic generation path.
export const norm = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const words = s => norm(s).match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const badStem = /\b(?:according to (?:the |this |provided |given |supplied |attached )*(?:resource|source|pdf|document|material|syllabus|passage|text|excerpt|above)|(?:as|what is) (?:mentioned|described|stated|given) (?:in|above)|based on (?:the |this |provided |given |supplied |attached )*(?:above|resource|source|pdf|document|material|syllabus|passage|text|excerpt)|(?:which|what) (?:of the following )?(?:topics?|concepts?|subjects?) (?:is|are|was|were) (?:included|listed|covered|mentioned|discussed)|(?:mentioned|aforementioned) (?:concept|process|topic|property)|(?:in|under) (?:module|unit|chapter)\s+[ivx\d]+\s+(?:according|is mentioned|is included))\b/i;
// Conservative lexical guards; contextual semantic review is also required upstream.
const outlineLookup = /\b(?:which|what|name|list|identify|select|state|enumerate|mention|give|write)\b.{0,90}\b(?:topics?|concepts?|subjects?|units?|chapters?|modules?|contents?|sections?)\b.{0,75}\b(?:appear(?:s|ed)?|listed|included|covered|mentioned|discussed|studied|taught|found|present|belong|contain(?:s|ed)?|in|under|from|of)\s+(?:the\s+)?(?:syllabus|curriculum|outline|module\b|unit\b|chapter\b|pdf\b|document\b|resource\b|passage\b|material\b|section\s+\d)/iu;
const reverseLookup = /\b(?:module|unit|chapter|section)\s+(?:[ivxlcdm]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b.{0,35}\b(?:cover(?:s|ed)?|include(?:s|d)?|contain(?:s|ed)?|list(?:s|ed)?|discuss(?:es|ed)?|focus(?:es|ed)? on|comprise(?:s|d)?)\b/iu;
const contextReference = /\b(?:above|below|preceding|following|given|provided|attached|mentioned|aforementioned|previous|supplied)\s+(?:passage|paragraph|excerpt|resource|document|pdf|syllabus|material|text|section|concept|process|topic|method|algorithm|technique|property|description|example|figure|diagram|table|statement|scenario|code|equation|formula)\b/iu;
const vagueReference = /\b(?:this|that|these|those|such|the said)\s+(?:concepts?|process(?:es)?|methods?|techniques?|approach(?:es)?|topics?|properties|property|principles?|systems?|models?|mechanisms?|algorithms?|formulas?|equations?|phenomen(?:on|a)|procedure|definition|statement|scenario)\b/iu;
const trailingReference = /\b(?:described|stated|mentioned|shown|illustrated|discussed|explained|listed|given)\s+(?:above|below|earlier|previously)\b/iu;
const deicticStart = /^(?:why|how|where|when|what)\s+(?:is|are|was|were|does|do|did|can|could|would|will|should|has|have)\s+(?:it|they|this|that|these|those)\b/iu;
const multilingualLookup = /(?:सिलेबस|पाठ्यक्रम|पीडीएफ|संसाधन|दस्तावेज़)\s*(?:के\s*)?(?:अनुसार|में\s*(?:कौन|क्या)|से\s*बताइए)|(?:मॉड्यूल|यूनिट|अध्याय)\s*(?:[ivxlcdm]+|[\p{N}]+)\s*में\s*(?:कौन|क्या)|\b(?:syllabus|pdf|resource|document)\s+(?:ke\s+)?(?:anusaar|anusar|mein\s+kaun|me\s+kaun)\b/iu;
const explicitPremise = /(?:[:;]|\.\s+|\b(?:given|suppose|consider|assume|when|if)\b)/iu;
export function validateStem(stem) {
  const clean=norm(stem).replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/gu,'');
  const hasPremise=explicitPremise.test(clean)&&words(clean).length>=14;
  const outline=outlineLookup.test(clean)||reverseLookup.test(clean)||/\b(?:what|which)\s+(?:module|unit|chapter)\s+(?:number\s+)?(?:contains|includes|covers|lists)\b/iu.test(clean);
  const conciseConcept = /^(?:define|explain|describe|differentiate)\s+(?!this\b|that\b|the\b|it\b|these\b|those\b)\S+(?:\s+\S+)?[.!?]?$/iu.test(clean);
  if ((words(clean).length<4 && !conciseConcept) || badStem.test(clean)||outline||multilingualLookup.test(clean)||(!hasPremise&&(contextReference.test(clean)||vagueReference.test(clean)||trailingReference.test(clean)||deicticStart.test(clean)))) throw Error('Question must test a self-contained academic concept, not document or syllabus recall');
  return stem;
}
// Upstream semantic review must judge the literal question, not infer missing context from the PDF.
export const semanticQuestionRules = 'Evaluate the actual learner-visible question WITHOUT relying on unseen sources. Reject outline membership, document navigation, vague referents, unsupported premises, answer leakage, off-topic trivia, ambiguous questions, and distractors that are obviously unrelated or valid alternative answers. Accept a self-contained scenario even if it uses a demonstrative pronoun referring to a premise in that same question. Verify that the question evaluates a genuine academic concept, not where the concept is listed. For academic mode, judge subject correctness using established knowledge; scope citations are not evidence of the supplementary details.';
export function requireAcademicVerdict(verdict){
  if(verdict?.valid!==true || typeof verdict.reason!=='string' || !verdict.reason.trim())throw Error('Independent academic review rejected content: '+String(verdict?.reason||'missing verdict').slice(0,350));
  return verdict;
}
export function validateChoices(q, format='mcq') {
  validateStem(q.question ?? q.title);
  const options=q.options || [], a=norm(q.answer);
  if (['mcq','tf','msq'].includes(format)) {
    if(options.length!==(format==='tf'?2:4)||options.some(x=>!norm(x))||new Set(options.map(norm)).size!==options.length) throw Error('Invalid or duplicate options');
    const keys=format==='msq'?String(q.answer).split('|').map(norm).filter(Boolean):[a];
    if((format==='msq'&&(keys.length<2||keys.length>3))||new Set(keys).size!==keys.length||keys.some(k=>!options.map(norm).includes(k))) throw Error('Invalid answer key');
    if(format==='tf'&&(!options.map(norm).includes('true')||!options.map(norm).includes('false'))) throw Error('Invalid true/false options');
  }
  if(format==='numeric'&&(!a||!Number.isFinite(Number(a)))) throw Error('Invalid numeric answer');
}
function gramList(s,n=8){const w=words(s);return Array.from({length:Math.max(0,w.length-n+1)},(_,i)=>w.slice(i,i+n).join(' '))}
function grams(s,n=8){return new Set(gramList(s,n))}
// Count occurrences, not merely distinct phrases: repeated copying cannot dilute overlap.
export function copyRatio(body, context){const a=gramList(body), b=new Set(context.flatMap(c=>[...grams(c.text)]));return a.length?a.filter(x=>b.has(x)).length/a.length:0}
export function repetitionRatio(body,n=5){const a=gramList(body,n);return a.length?1-new Set(a).size/a.length:0}
function substantiveSections(body){
 const lines=body.split(/\r?\n/); const out=[]; let current=null;
 for(const line of lines){const h=line.match(/^\s*#{2,4}\s+(.+?)\s*#*\s*$/u);if(h){current={title:h[1],body:''};out.push(current)}else if(current)current.body+=line+'\n';}
 return out.filter(s=>words(s.body).length>=18);
}
function checkRepetition(body){
 const w=words(body);if(w.length<20)return;
 const sentences=body.split(/(?:[.!?。！？]+\s*|\r?\n)/u).map(s=>norm(s)).filter(s=>words(s).length>=5);
 const repeated=sentences.length?1-new Set(sentences).size/sentences.length:0;
 if(repetitionRatio(body)>.24||repeated>.22||new Set(w).size/w.length<.14)throw Error('Repeated or padded content is not meaningful academic material');
}
export function validateDepth(kind,item,context){
 const body=String(item.body||''); const wc=words(body).length;
 if(['notes','revision'].includes(kind)){
   if(copyRatio(body,context)>.45)throw Error('Excessive copy of source text; teach in original language');
   checkRepetition(body);
 }
 if(kind==='notes'){
   const sections=substantiveSections(body);
   const example=sections.some(s=>/(?:example|illustration|worked|application|उदाहरण)/iu.test(s.title)&&words(s.body).length>=25);
   if(wc<130||sections.length<3||!example||new Set(sections.map(s=>norm(s.title))).size!==sections.length)throw Error('Notes require at least three substantive sections and a developed worked or practical example');
 }
 if(kind==='revision'&&wc<45)throw Error('Revision sheet is too shallow');
 if(kind==='flashcards'){
   validateStem(item.title);if(wc<1||wc>110)throw Error('Flashcard answer must be concise and meaningful');checkRepetition(body);
 }
 if(['questions','exam'].includes(kind))validateChoices(item,item.format);
}
export function sourcePolicy(explicit, docs){return explicit || (docs.some(d=>d.materialKind==='syllabus')?'academic':'strict')}
export function scopeInstruction(policy){return policy==='academic'?'Use the source to identify the academic scope. Teach actual concepts using established academic knowledge when needed. Clearly label supplementary knowledge; citations indicate scope only when they do not support the explanation. Never invent sources.':'Use only facts supported by the supplied evidence; explain in original words, with derived examples only when justified. If insufficient, say so.'}
export const questionRules='Every question must test academic knowledge, use actual concept names and be self-contained. Never ask which topic appears in a syllabus, PDF, module or passage. Never say according to the resource or refer to unseen text. Use plausible distinct options and a substantive explanation. '+semanticQuestionRules;
export function contextualQuery(question, history=[]){const turns=history.filter(m=>m.role==='user').slice(-3).map(m=>String(m.text||'').slice(0,450));return [...turns,String(question)].join('\n').slice(-2400)}
export function selectSections(sections,count){if(count>=sections.length)return sections;return Array.from({length:count},(_,i)=>sections[Math.floor(i*sections.length/count)]);}
export function chooseTopicChunks(chunks,topic,nextPage=Infinity){const inRange=chunks.filter(c=>c.page>=topic.page&&c.page<nextPage);const terms=words(topic.name).filter(w=>w.length>2);const ranked=inRange.map(c=>({c,score:terms.filter(w=>norm(c.text).includes(w)).length}));const hit=ranked.filter(x=>x.score>0);return hit.length?[...hit.sort((a,b)=>b.score-a.score).map(x=>x.c),...inRange.filter(c=>!hit.some(x=>x.c===c))]:inRange;}
export function publicTutorResponse(response){if(!response)return response;const {practiceQuestion:p,...r}=response;return {...r,...(p?.id?{practiceQuestion:{id:p.id,question:p.question,options:p.options}}:{})};}
export function publicChat(chat){const c=typeof chat.toObject==='function'?chat.toObject():chat;return {...c,messages:(c.messages||[]).map(m=>({...m,response:publicTutorResponse(m.response)}))};}
export function gradeRecall(p,answer){if(!p?.id||!p.options?.includes(answer))throw Error('Invalid recall answer');return {correct:answer===p.answer,answer:p.answer,explanation:p.explanation};}
export function timeoutFor(stream,env=process.env){const n=Number(env[stream?'GEMINI_STREAM_TIMEOUT_MS':'GEMINI_TIMEOUT_MS']);return Number.isFinite(n)&&n>=1000&&n<=180000?n:stream?90000:60000;}
