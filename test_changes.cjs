const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const E=require('./ExamTrainerWeb/engine.js');
const mkq=(text='Select two answers.')=>({id:'q1',number:1,type:'choice',text,options:['A','B','C'].map(id=>({id,text:'Choice '+id})),correct:['A','B'],explanation:''});
assert.throws(()=>E.validateQuestion({...mkq(),requiredCount:3}),/must match/);
assert.throws(()=>E.validateQuestion({...mkq('Choose three answers.'),requiredCount:2}),/requests 3/);
assert.equal(E.validateQuestion({...mkq(),requiredCount:2}),true);
const bank=JSON.parse(fs.readFileSync('ExamTrainerWeb/2V0-17.25.json','utf8'));assert.equal(bank.questions.length,75);for(const q of bank.questions)E.validateQuestion(q);
class Element{constructor(id){this.id=id;this.value='';this.checked=false;this.disabled=false;this.style={};this.dataset={};this.events={};this.classList={add(){},remove(){},toggle(){}};this.open=false;}addEventListener(k,f){this.events[k]=f;}click(){this.onclick?.();}showModal(){this.open=true;}close(){this.open=false;}append(){}select(){}remove(){}}
const elements={},get=id=>elements[id]??=(new Element(id));let answerInputs=[],lastCreated;
const document={querySelector:s=>get(s),querySelectorAll:s=>s==='input[name=answer]'?answerInputs:s==='input[name=answer]:checked'?answerInputs.filter(x=>x.checked):[],createElement:tag=>(lastCreated=new Element(tag)),body:new Element('body'),styleSheets:[],execCommand:()=>true};
let spoken=[];const speech={getVoices:()=>[],speak:u=>{spoken.push(u);},cancel(){},pause(){},resume(){},addEventListener(){}};
const ctx=vm.createContext({document,console,crypto,TrainerEngine:E,URL,Blob,structuredClone,setTimeout,clearTimeout,setInterval,clearInterval,confirm:()=>true,navigator:{},getSelection:()=>({isCollapsed:true}),SpeechSynthesisUtterance:class {constructor(text){this.text=text;}},window:{speechSynthesis:speech,addEventListener(){}}});ctx.window.window=ctx.window;
for(const name of ['search-presets.js','app.js','player.js','designer.js','extras.js'])vm.runInContext(fs.readFileSync('ExamTrainerWeb/'+name,'utf8'),ctx,{filename:name});
vm.runInContext(`
state.banks=[{id:'b1',name:'Test',revision:0,properties:{minutes:90,threshold:70},questions:[${JSON.stringify(mkq())}]}];
bank=state.banks[0];selectedBankId='b1';state.config.voicePause=0;
session={bankId:'b1',mode:'Practice',questions:clone(bank.questions),index:0,answers:{},checked:{},revealed:{},marked:{},points:{},finished:false,paused:false,deadline:Date.now()+500000,threshold:70};
`,ctx);
answerInputs=['A','B','C'].map(x=>{let e=new Element(x);e.value=x;return e;});vm.runInContext('render()',ctx);
answerInputs[0].checked=true;answerInputs[0].onchange();answerInputs[1].checked=true;answerInputs[1].onchange();answerInputs[2].checked=true;answerInputs[2].onchange();
assert.equal(answerInputs[2].checked,false);assert.deepEqual(Array.from(vm.runInContext("session.answers.q1",ctx)),['A','B']);
assert.ok(get('#app').innerHTML.includes('min="20" max="200"'));assert.ok(get('#app').innerHTML.includes('id="editquestion"'));
vm.runInContext("state.config.voiceOtherModes=false",ctx);get('#check').events.click();assert.equal(spoken.length,0,'Non-study check is silent when disabled');
vm.runInContext("session.checked={};state.config.voiceOtherModes=true;render()",ctx);get('#check').events.click();assert.equal(spoken.length,1,'Non-study check speaks when enabled');assert.match(spoken[0].text,/Select two answers/);vm.runInContext('stopVoice()',ctx);
let downloaded;ctx.capture=(name,text)=>{downloaded=JSON.parse(text)};vm.runInContext('download=capture;exportAll()',ctx);assert.equal(downloaded.type,'ExamTrainerFullBackup');assert.equal(downloaded.state.banks.length,1);assert.ok(downloaded.state.config.searchEngines.length===3);assert.deepEqual(Array.from(downloaded.state.savedSession?.answers?.q1||[]),['A','B']);
vm.runInContext("state.config.voiceOtherModes=false;session.mode='Study';session.revealed.q1=false;render();readQuestion(session.questions[0],true)",ctx);const utter=spoken.at(-1);utter.onend();
setTimeout(()=>{try{assert.equal(spoken.at(-1),utter,'Hidden Study answer is not spoken');vm.runInContext('stopVoice()',ctx);console.log('PASS: 75 supplied questions, selection validation and ceiling, zoom and edit controls, non-study voice opt-in, hidden answer protection, full backup content.');}catch(e){console.error(e);process.exitCode=1;}},20);
(async()=>{
 // Exercise restoration from a portable backup with a stubbed successful IndexedDB transaction.
 vm.runInContext(`db={transaction:()=>{const tx={objectStore:()=>({put:()=>{setTimeout(()=>tx.oncomplete(),0)}})};return tx}};state.banks=[];state.config.zoom=20;`,ctx);
 ctx.backupText=JSON.stringify(downloaded);vm.runInContext('restoreAll()',ctx);lastCreated.files=[{text:async()=>ctx.backupText}];await lastCreated.onchange();
 assert.equal(vm.runInContext('state.banks.length',ctx),1);assert.equal(vm.runInContext('state.config.zoom',ctx),100);assert.deepEqual(Array.from(vm.runInContext('state.savedSession.answers.q1',ctx)),['A','B']);
 ctx.badBackupText=JSON.stringify({...downloaded,state:{...downloaded.state,banks:[{...downloaded.state.banks[0],questions:[{...downloaded.state.banks[0].questions[0],requiredCount:3}]}]}});
 vm.runInContext('restoreAll()',ctx);lastCreated.files=[{text:async()=>ctx.badBackupText}];await lastCreated.onchange();assert.equal(vm.runInContext('state.banks[0].questions[0].requiredCount',ctx),undefined);
 console.log('PASS: full backup restores bank, configuration and saved answers; invalid backup leaves data unchanged.'); 
 // Open the actual Designer code against a DOM stub and save one edited question mid-exam.
 const popupElements={};const popGet=id=>popupElements[id]??=(new Element(id));const listeners={};
 const popupDoc={querySelector:popGet,querySelectorAll:()=>[],body:new Element('popupbody'),open(){},write(){},close(){}};
 const popup={document:popupDoc,closed:false,focus(){},confirm:()=>true,addEventListener:(name,fn)=>{listeners[name]=fn;},close(){this.closed=true;listeners.pagehide?.();}};
 ctx.window.open=()=>popup;ctx.fixture=mkq();
 vm.runInContext(`state.banks=[{id:'b2',name:'Edit bank',revision:0,properties:{minutes:90,threshold:70},questions:[clone(fixture),{...clone(fixture),id:'q2',number:2}]}];bank=state.banks[0];session={bankId:'b2',mode:'Exam',questions:clone(bank.questions),index:0,answers:{q1:['A'],q2:['B']},checked:{},revealed:{},marked:{},points:{},finished:false,paused:false,deadline:Date.now()+120000,threshold:70};state.config.pauseWhileEditing=true;editCurrentQuestion(session.questions[0]);`,ctx);
 assert.equal(vm.runInContext('session.paused',ctx),true);popGet('#dtext').oninput({target:{value:'Select two answers. Revised wording.'}});await popGet('#dsave').onclick();
 assert.equal(vm.runInContext('state.banks[0].questions[0].text',ctx),'Select two answers. Revised wording.');assert.equal(vm.runInContext('session.questions[0].text',ctx),'Select two answers. Revised wording.');assert.equal(vm.runInContext('session.answers.q1',ctx),undefined);assert.deepEqual(Array.from(vm.runInContext('session.answers.q2',ctx)),['B']);assert.equal(vm.runInContext('session.paused',ctx),false);
 console.log('PASS: single-question edit updates bank and session, resets only edited answer, and resumes paused exam timer.');

})().catch(e=>{console.error(e);process.exitCode=1});
