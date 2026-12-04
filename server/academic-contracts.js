// Each study tool has a distinct generation contract. Normalize only after validation so
// existing saved resources, export, and browser rendering remain backwards compatible.
const FORMAT=['mcq','tf','msq','short','descriptive','numeric','fill','fill_blank','application','programming'];
const WORDS=s=>String(s??'').match(/[\p{L}\p{M}\p{N}]+/gu)||[];
const clean=s=>typeof s==='string'?s.trim():'';
const normalized=s=>clean(s).normalize('NFKC').toLowerCase().replace(/\s+/gu,' ');
function need(s,label,min=1,max=16000){const v=clean(s);if(!v||v.length>max||WORDS(v).length<min)throw Error(`${label} is missing or too shallow`);return v;}
function list(v,label,min,max){if(!Array.isArray(v)||v.length<min||v.length>max)throw Error(`${label} requires ${min}–${max} items`);return v;}
function unique(values,label){if(new Set(values.map(normalized)).size!==values.length)throw Error(`${label} contains duplicates`);return values;}
function section(title,value){return `## ${title}\n\n${value}`;}
function bullets(values){return values.map(s=>`- ${s}`).join('\n');}
function checkEvidence(raw){return list(raw.evidence,'Source evidence',1,8).map(e=>{if(!e||typeof e.chunkId!=='string'||!e.chunkId.trim()||typeof e.quote!=='string'||e.quote.trim().length<12||e.quote.length>600)throw Error('Invalid source evidence');return {chunkId:e.chunkId,quote:e.quote};});}
export function academicSchema(z,kind,count){
 if(!Number.isInteger(count)||count<1||count>30)throw Error('Invalid academic batch count');
 const text=(max=12000)=>z.string().trim().min(1).max(max);
 const evidence=z.array(z.object({chunkId:text(150),quote:z.string().min(12).max(600)})).min(1).max(8);
 const shortList=(min,max)=>z.array(text(1200)).min(min).max(max);
 const schemas={
  notes:z.object({title:text(300),overview:text(4000),concepts:text(12000),workedExample:text(6000),examFocus:text(4000),takeaways:shortList(2,8),evidence}),
  revision:z.object({title:text(300),keyConcepts:shortList(3,10),formulas:z.array(text(1500)).max(8).optional().default([]),commonMistakes:shortList(1,6),quickChecks:z.array(z.object({question:text(600),answer:text(1500)})).min(2).max(5),evidence}),
  flashcards:z.object({question:text(1000),answer:text(2000),evidence}),
  mindmap:z.object({title:text(300),relationship:text(200),explanation:text(4000),parent:text(300).optional(),evidence}),
  questions:z.object({question:text(1500),solution:text(12000),format:z.enum(FORMAT),options:z.array(text(1200)).max(4).default([]),answer:text(5000),marks:z.number().int().min(1).max(20),starterCode:text(2500).optional(),evidence}),
 };
 const selected=kind==='exam'?schemas.questions:schemas[kind];if(!selected)throw Error('Unsupported study tool');
 return z.object({items:z.array(selected).length(count)});
}
const SHAPES={
 notes:'{title,overview,concepts,workedExample,examFocus,takeaways:[string],evidence}',
 revision:'{title,keyConcepts:[string],formulas?:[string],commonMistakes:[string],quickChecks:[{question,answer}],evidence}',
 flashcards:'{question,answer,evidence}',
 mindmap:'{title,relationship,explanation,parent?,evidence}',
 questions:'{question,solution,format,options:[string],answer,marks,starterCode?,evidence}',
 exam:'{question,solution,format,options:[string],answer,marks,starterCode?,evidence}',
};
const RULES={
 notes:'Teach like an experienced university professor: write 250–500 useful words per topic section. Give a clear introduction and fundamentals in overview (at least 18 words), a developed concept explanation covering what it is, why it is needed, how it works, and key terminology in concepts (at least 45 words), a practical or real-world worked example (at least 25 words), examination focus with common mistakes (at least 18 words), and 2–8 distinct takeaways. Include formulas, code, derivations or Mermaid diagrams only when relevant. Do not output headings inside field strings; the renderer adds headings. Teach in original language, do not copy the PDF.',
 revision:'Give 3–10 high-yield concept bullets, optional formulas ONLY where relevant, at least one common misconception with a correction, and 2–5 independently understandable quick-check questions with short answers. Make the revision useful, not just a syllabus list.',
 flashcards:'Generate self-contained recall questions that name the actual concept. Answers should be concise, accurate, and at most 110 words. Avoid duplicated prompts or vague references.',
 mindmap:'Create distinct academic concept nodes with a meaningful relationship label (e.g. is a property of, depends on, reduces) and a clear explanation. Set parent only to the exact title of another node within the same topic, omit parent for top-level nodes. Avoid circular relationships and never invent evidence.',
 questions:'Write university-level academic practice questions, not guaranteed exam predictions. Adapt solution depth to marks (2-mark: direct definition + 2-3 essential points; 5-mark: intro, definition, detailed explanation, example, conclusion; 10-mark: comprehensive explanation, classification/working, practical example, advantages/limitations, applications, conclusion). Give a self-contained question, exact answer key or expected rubric, a developed worked solution and marks 1–20. Return four plausible distinct options for mcq/msq, ["True","False"] for tf, otherwise an empty options array. For msq, join exact correct options with |. For numeric, answer must be a finite numeric string. For programming, provide an optional starterCode and a rubric; code is reviewed, not executed.',
 exam:'Write timed examination questions that measure subject understanding. Include a self-contained question, independently verifiable answer key or rubric, a developed solution and marks 1–20. Return four plausible distinct options for mcq/msq, ["True","False"] for tf, otherwise an empty options array. For msq, join exact correct options with |. For numeric, answer must be a finite numeric string. Programming code is reviewed against a rubric, not executed.',
};
export function academicInstruction(kind,count){
 if(!SHAPES[kind]||!Number.isInteger(count)||count<1||count>30)throw Error('Invalid academic generation contract');
 return `${RULES[kind]} Return exactly ${count} items as JSON {items:[${SHAPES[kind]}]}. Each evidence is an array of 1–8 {chunkId,quote} entries. Each quote is at least 12 characters and must occur verbatim in its referenced chunk. Return only JSON. Avoid boilerplate and repeated questions.`;
}
export function normalizeAcademicBatch(kind,raw,count){
 if(!SHAPES[kind]||!Number.isInteger(count)||count<1||count>30)throw Error('Invalid academic batch');
 if(!raw||!Array.isArray(raw.items)||raw.items.length!==count)throw Error('Incomplete generation');
 const out=raw.items.map(item=>{
  if(!item||typeof item!=='object')throw Error('Invalid generated item');
  const evidence=checkEvidence(item);
  if(kind==='notes'){
   const title=need(item.title,'Notes title',1,300);
   const overview=need(item.overview,'Overview',18,4000),concepts=need(item.concepts,'Concept explanation',45,12000),example=need(item.workedExample,'Worked example',25,6000),exam=need(item.examFocus,'Exam focus',18,4000);
   const takeaways=unique(list(item.takeaways,'Takeaways',2,8).map(v=>need(v,'Takeaway',3,1200)),'Takeaways');
   const body=[section('Overview',overview),section('Concept explanation',concepts),section('Worked example',example),section('Exam focus',exam),section('Key takeaways',bullets(takeaways))].join('\n\n');
   // Reject generated fields that simply repeat one another.
   unique([overview,concepts,example,exam],'Notes sections');
   if(WORDS(body).length<145)throw Error('Academic notes are too shallow');
   return {title,body,evidence};
  }
  if(kind==='revision'){
   const title=need(item.title,'Revision title',1,300);
   const key=unique(list(item.keyConcepts,'Key concepts',3,10).map(v=>need(v,'Key concept',4,1200)),'Key concepts');
   const formulas=unique(list(item.formulas??[],'Formulas',0,8).map(v=>need(v,'Formula',1,1500)),'Formulas');
   const mistakes=unique(list(item.commonMistakes,'Common mistakes',1,6).map(v=>need(v,'Mistake and correction',5,1200)),'Common mistakes');
   const checks=list(item.quickChecks,'Quick checks',2,5).map(v=>({question:need(v?.question,'Quick-check question',3,600),answer:need(v?.answer,'Quick-check answer',1,1500)}));unique(checks.map(v=>v.question),'Quick checks');
   const body=[section('Key concepts',bullets(key)),...(formulas.length?[section('Formulas',bullets(formulas))]:[]),section('Common mistakes',bullets(mistakes)),section('Quick self-check',checks.map((v,i)=>`**${i+1}. ${v.question}**\n\n${v.answer}`).join('\n\n'))].join('\n\n');
   if(WORDS(body).length<45)throw Error('Revision sheet is too shallow');return {title,body,evidence};
  }
  if(kind==='flashcards')return {title:need(item.question,'Flashcard question',2,1000),body:need(item.answer,'Flashcard answer',1,2000),evidence};
  if(kind==='mindmap'){
   const title=need(item.title,'Concept title',1,300),relationship=need(item.relationship,'Concept relationship',1,200),explanation=need(item.explanation,'Concept explanation',5,4000);
   if(item.parent&&normalized(item.parent)===normalized(title))throw Error('A concept cannot be its own parent');
   return {title,body:`**Relationship:** ${relationship}\n\n${explanation}`,relationship,evidence,...(item.parent?{parent:need(item.parent,'Parent concept',1,300)}:{})};
  }
  const format=item.format;
  if(!FORMAT.includes(format)||!Number.isInteger(item.marks)||item.marks<1||item.marks>20)throw Error('Invalid question format or marks');
  const title=need(item.question,'Question',2,1500),body=need(item.solution,'Worked solution',4,12000),answer=need(item.answer,'Answer key or rubric',1,5000),options=list(item.options??[],'Options',0,4).map(v=>need(v,'Option',1,1200));
  if(normalized(body)===normalized(answer))throw Error('The solution must explain why the answer is correct');
  return {title,body,evidence,format,answer,options,marks:item.marks,...(format==='programming'&&item.starterCode?{starterCode:need(item.starterCode,'Starter code',1,2500)}:{})};
 });
 unique(out.map(i=>i.title),'Generated titles');
 // Catch cycles entirely inside a generated batch; older/different-batch parent links are checked by the graph layout.
 if(kind==='mindmap'){
  const byName=new Map(out.map(i=>[normalized(i.title),i]));
  for(const node of out){const visited=new Set([normalized(node.title)]);let parent=normalized(node.parent);while(parent&&byName.has(parent)){if(visited.has(parent))throw Error('Circular concept-map relationship');visited.add(parent);parent=normalized(byName.get(parent).parent);}}
 }
 return out;
}
