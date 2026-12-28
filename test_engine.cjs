const assert=require('node:assert/strict'),E=require('./ExamTrainerWeb/engine.js');
for(const header of ['Question: 1','QUESTION NO. 1','Question #1','Question 1 of 75','Q1.','Q-1','1.','1)','(1)','[1]']){
 const r=E.parse(`${header}\nWhich value is correct?\nA. One\nB. Two\nAnswer: B\nExplanation:\nTwo is correct.`);
 assert.equal(r.questions.length,1,header);assert.deepEqual(r.questions[0].correct,['B']);
}
for(const key of ['Answer: A, C','Correct Answers: A and C','Correct Answer(s): AC','Answer: A / C','Answer: A; C','Website answer: A, C']){
 const r=E.parse(`Question: 1\nChoose two.\nA. One\nB. Two\nC. Three\n${key}`);
 assert.equal(r.questions.length,1,key);assert.deepEqual(r.questions[0].correct,['A','C'],key);
}
assert.equal(E.parse('Question: 1\nChoose two.\nA. First\nB. Second\nAnswer: A').issues.length,1);
const q={text:'Example',correct:['B'],options:[{id:'A',text:'Configure the management network using DHCP.'},{id:'B',text:'Configure the management network using Static IP.'}]};
assert.deepEqual(E.differences(q,q.options[1]).map(i=>E.tokens(q.options[1].text)[i]),['Static','IP.']);
assert.equal(E.differences(q,q.options[0]).length,0);
const qs=Array.from({length:201},(_,i)=>({id:String(i),correct:['A']})),answers={};for(let i=0;i<140;i++)answers[i]=['A'];
assert.equal(E.score(qs,answers,70).passed,false,'Do not round 69.65% up to a pass');
console.log('PASS: 10 heading formats, 6 answer-key formats, selection count validation, differentiation, unrounded pass threshold.');
assert.equal(E.isCorrect({type:'hotspot',correct:['r1','r2']},['r2']),true,'Either accepted image area is correct');
assert.equal(E.isCorrect({type:'hotspot',correct:['r1','r2']},['outside']),false);
assert.equal(E.isCorrect({type:'order',correct:['A','B']},['B','A']),false);
assert.equal(E.isCorrect({type:'text',correct:['Server']},['  SERVER  ']),true);
assert.equal(E.isCorrect({type:'matching',correct:['A:t1','B:t2']},['A:t2','B:t1']),false);
const clues=E.suggestClues({text:'An administrator needs to deploy a fleet in an environment that does not have Internet access. Which two binaries must be uploaded before deployment?',options:[],correct:[],explanation:'An air-gapped deployment requires local binaries because Internet access is unavailable.'});
assert.ok(clues.question.length>0&&clues.question.length<=3);
assert.throws(()=>E.validateQuestion({type:'choice',text:'Example',options:[{id:'A',text:'Yes'}],correct:['A'],image:'x" onerror="alert(1)'}));
console.log('PASS: interactive scoring, question-specific clue spans and embedded-image validation.');
