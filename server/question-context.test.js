const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const {Module,Attempt,PracticeSession}=require('./models');
test('C question correction preserves identities, choices, grades, and checked answers',async()=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_question_fix_'+randomUUID().replaceAll('-',''));
 try{
 const lesson=require('./c-programming').find(m=>m.slug==='c-loops-and-repetition');const updated=lesson.questions.find(q=>q.prompt.startsWith('What is the output of the following C code?'));
 assert.equal(updated.options[updated.correctIndex],'15');assert.ok(updated.prompt.includes('for (int i = 1; i <= 5; i++)'));assert.ok(updated.explanation.includes('1, 3, 6, 10, and 15'));
 const old='What does the worked sum example print?';const m=await Module.create({...lesson,questions:[{...updated,prompt:old,explanation:'old'}]});const q=m.questions[0];const snapshot={questionId:q._id,topic:q.topic,prompt:old,options:q.options,correctIndex:q.correctIndex,explanation:'old'};
 const checked={questionId:q._id,selectedIndex:0,isCorrect:0===q.correctIndex};
 const active=await Attempt.create({studentId:'alice',moduleId:m._id,questionSnapshots:[snapshot],checkedAnswers:[checked]});const finished=await Attempt.create({studentId:'alice',moduleId:m._id,status:'submitted',questionSnapshots:[snapshot],score:100,passed:true,submittedAt:new Date()});
 const practice=await PracticeSession.create({studentId:'alice',dayKey:'2026-11-19',questionSnapshots:[{...snapshot,moduleId:m._id}]});const completed=await PracticeSession.create({studentId:'bob',dayKey:'2026-11-19',status:'completed',questionSnapshots:[{...snapshot,moduleId:m._id}],score:100,completedAt:new Date()});
 const migrate=require('./migrations/self-contained-c-loops').updateQuestions;const result=await migrate();assert.equal(result.activeAttempts,1);assert.equal(result.activePractice,1);
 const changed=await Module.findById(m._id);assert.equal(String(changed.questions[0]._id),String(q._id));assert.deepEqual(changed.questions[0].options.toObject(),q.options.toObject());assert.equal(changed.questions[0].correctIndex,q.correctIndex);
 const resumed=await Attempt.findById(active._id);assert.equal(resumed.questionSnapshots[0].prompt,updated.prompt);assert.equal(resumed.checkedAnswers[0].selectedIndex,0);assert.equal((await PracticeSession.findById(practice._id)).questionSnapshots[0].prompt,updated.prompt);
 assert.equal((await Attempt.findById(finished._id)).questionSnapshots[0].prompt,old);assert.equal((await Attempt.findById(finished._id)).score,100);assert.equal((await PracticeSession.findById(completed._id)).questionSnapshots[0].prompt,old);
 assert.deepEqual(await migrate(),{moduleQuestions:0,activeAttempts:0,activePractice:0});
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
