import test from 'node:test';import assert from 'node:assert/strict';import {requireAcademicVerdict,validateStem,validateChoices,validateDepth,copyRatio,sourcePolicy,contextualQuery,selectSections,chooseTopicChunks,publicTutorResponse,publicChat,gradeRecall,timeoutFor} from '../server/academic-quality.js';
for(const s of ['Which of the following topics is included in Module V according to the syllabus?','According to the resource, what is the purpose of normalization?','What is the mentioned process?','Based on the above text, what is reliability?'])test('reject: '+s,()=>assert.throws(()=>validateStem(s)));
test('accept real conceptual question',()=>validateStem('Which ACID property ensures all-or-nothing execution of a transaction?'));
test('accept question without literal topic label',()=>validateStem('What happens when a transaction fails before commit?'));
test('invalid MCQ choices',()=>assert.throws(()=>validateChoices({question:'What is the purpose of normalization?',options:['A','a','C','D'],answer:'A'})));
test('MSQ must have two or three correct options',()=>{for(const answer of ['A','A|B|C|D','A|A'])assert.throws(()=>validateChoices({question:'Which properties describe a database transaction?',options:['A','B','C','D'],answer},'msq'))});
test('valid MCQ',()=>validateChoices({question:'What does software reliability measure?',options:['Time','Cost','Failure-free operation','Size'],answer:'Failure-free operation'}));
test('numeric blank not zero',()=>assert.throws(()=>validateChoices({question:'What is the calculated defect density?',answer:' '},'numeric')));
test('shallow notes rejected',()=>assert.throws(()=>validateDepth('notes',{body:'Software reliability is important.'},[])));
test('copy detection',()=>{const text='A software process is a collection of activities designed to produce and maintain software products using defined engineering practices.';assert.equal(copyRatio(text,[{text}]),1)});
test('copied notes rejected',()=>{const text=Array.from({length:145},(_,i)=>'term'+i).join(' ');assert.throws(()=>validateDepth('notes',{body:'## Explanation\nExample '+text},[{text}]),/copy/)});
test('flashcards stay concise',()=>assert.throws(()=>validateDepth('flashcards',{title:'What does configuration management control?',body:'word '.repeat(120)},[])));
test('syllabus defaults academic, strict override',()=>{assert.equal(sourcePolicy(undefined,[{materialKind:'syllabus'}]),'academic');assert.equal(sourcePolicy('strict',[{materialKind:'syllabus'}]),'strict');assert.equal(sourcePolicy(undefined,[{materialKind:'study_material'}]),'strict')});
test('follow-up query retains topic',()=>assert.match(contextualQuery('Give another example',[{role:'user',text:'Explain normalization'}]),/normalization/));
test('sample requested number across topics',()=>assert.deepEqual(selectSections([0,1,2,3,4,5],3),[0,2,4]));
test('same-page topic ranking',()=>assert.equal(chooseTopicChunks([{page:1,text:'process metrics'},{page:1,text:'software reliability'}],{page:1,name:'software reliability'})[0].text,'software reliability'));
test('recall answer hidden',()=>{const p={id:'x',question:'A question',options:['A','B'],answer:'A',explanation:'secret'};assert.deepEqual(publicTutorResponse({practiceQuestion:p}).practiceQuestion,{id:'x',question:'A question',options:['A','B']});assert.equal(publicChat({messages:[{response:{practiceQuestion:p}}]}).messages[0].response.practiceQuestion.answer,undefined);assert.deepEqual(gradeRecall(p,'B'),{correct:false,answer:'A',explanation:'secret'});assert.throws(()=>gradeRecall(p,'C'))});
test('legacy unsafe recall removed',()=>assert.equal(publicTutorResponse({practiceQuestion:{answer:'A'}}).practiceQuestion,undefined));
test('configurable timeout with safe bounds',()=>{assert.equal(timeoutFor(false,{}),60000);assert.equal(timeoutFor(true,{GEMINI_STREAM_TIMEOUT_MS:'120000'}),120000);assert.equal(timeoutFor(true,{GEMINI_STREAM_TIMEOUT_MS:'0'}),90000)});

// Regression cases from the actual 2.1 ZIP inspection, plus adversarial variations.
for(const stem of [
 'What is the main objective of this concept?',
 'Name two concepts studied in Unit 5.',
 'Which topic appears in Module V?',
 'What does this process achieve?',
 'Which chapter contains software reliability?',
 'List the subjects covered in module 4.',
 'What topics does Unit III cover?',
 'Which topics are present in the curriculum?',
 'Explain the method described above.',
 'What is the purpose of the given algorithm?',
 'Why is it necessary in software engineering?',
 'According to the supplied PDF, what does SQA mean?',
 'Which topic appears in MODULE V?',
 'What does this\u200b process achieve?'
])test('2.2 rejects: '+stem,()=>assert.throws(()=>validateStem(stem)));
for(const stem of [
 'Which of the following is a software reliability metric?',
 'What is the main objective of Software Quality Assurance?',
 'How does software configuration management prevent unauthorized changes?',
 'A system detects 90 defects before release and 10 afterward. What is its defect removal efficiency?',
 'Consider a transaction that writes two records before losing power. Which ACID property ensures that this process is rolled back?',
 'What is the difference between a Python module and a package?',
 'Which property of a database transaction prevents dirty reads?',
 'In modular programming, explain how encapsulation reduces coupling.',
 'A software module contains two tightly coupled functions. How could dependency injection improve testability?'
])test('2.2 accepts: '+stem,()=>validateStem(stem));
const repeated='Software reliability is an important concept that students should study. '.repeat(20);
test('reject repeated meaningless note despite word count and headings',()=>assert.throws(()=>validateDepth('notes',{body:'## Example\n'+repeated},[]),/Repeated/));
test('reject padding across three sections',()=>assert.throws(()=>validateDepth('notes',{body:['Definition','Explanation','Worked example'].map(h=>'## '+h+'\n'+repeated).join('\n')},[]),/Repeated/));
test('reject repeated revision',()=>assert.throws(()=>validateDepth('revision',{body:repeated},[]),/Repeated/));
test('accept substantive original note',()=>{
 const body=`## Definition and purpose
Software reliability describes the probability that a system will operate without failure for a specified time under stated operating conditions. Unlike maintainability, which concerns ease of repair or change, reliability focuses on continued correct behavior. Reliability measures should state their operational assumptions.
## Measurement and interpretation
Mean time to failure measures the expected operating time before a failure in a nonrepairable system. Failure rate describes how often failures occur per unit of operating time. An observed rate from a small test sample is uncertain, so compare systems under representative workloads rather than treating test outcomes as guarantees.
## Worked example
Suppose ten independent devices are each operated for one hundred hours. If two failures occur over those one thousand device-hours, the observed failure rate is two divided by one thousand, or 0.002 failures per device-hour. This estimate describes the observed sample, not a guaranteed future rate.`;
 validateDepth('notes',{body},[]);
});
test('reject missing developed example even with original prose',()=>assert.throws(()=>validateDepth('notes',{body:'## Definition\n'+Array.from({length:150},(_,i)=>'word'+i).join(' ')},[]),/sections/));

test('short meaningful definition prompt is permitted',()=>validateStem('Define polymorphism.'));
test('one-word correct flashcard term is permitted',()=>validateDepth('flashcards',{title:'Which ACID property ensures all or nothing?',body:'Atomicity'},[]));
test('vague definition prompt is rejected',()=>assert.throws(()=>validateStem('Define this concept.')));
test('independent semantic reviewer must explicitly accept',()=>{assert.equal(requireAcademicVerdict({valid:true,reason:'Conceptual, unambiguous question'}).valid,true);assert.throws(()=>requireAcademicVerdict({valid:false,reason:'Syllabus membership lookup'}));assert.throws(()=>requireAcademicVerdict({valid:true,reason:''}));assert.throws(()=>requireAcademicVerdict({valid:'true',reason:'Malformed verdict'}));});
test('Hindi syllabus lookup rejected',()=>assert.throws(()=>validateStem('मॉड्यूल 5 में कौन सा विषय शामिल है?')));
test('Hinglish syllabus lookup rejected',()=>assert.throws(()=>validateStem('Syllabus ke anusaar kaunsa topic module mein hai?')));
test('Hindi conceptual question accepted',()=>validateStem('सॉफ्टवेयर विश्वसनीयता का मुख्य उद्देश्य क्या है?'));
