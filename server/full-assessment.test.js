const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const app=require('./app'),{Module,Attempt}=require('./models');
test('student tests include all 25 bank questions and preserve saved smaller attempts',async t=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_full_assessment_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
 try{
  const questions=Array.from({length:25},(_,i)=>({topic:'Values',prompt:`Question ${i}`,options:['A','B','C','D'],correctIndex:i%4,explanation:`Explanation ${i}`}));
  const modules=await Module.create([1,2].map(order=>({subjectId:'python',slug:'full-test-'+order,title:'Module '+order,order,duration:'5 min',summary:'Fixture',questions})));
  const headers=await require('./test-auth').authHeaders(base,'full-assessment-student');
  async function call(path,body,auth=headers){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...auth,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return{status:r.status,data:await r.json()};}
  const start=()=>call(`/modules/${modules[0].id}/attempts`,{});
  await t.test('module and subject metadata advertise 25 questions',async()=>{
   assert.equal((await call(`/subjects/python`)).data.modules[0].questionsPerAttempt,25);
   assert.equal((await call(`/modules/${modules[0].id}`)).data.questionsPerAttempt,25);
  });
  let first;
  await t.test('all 25 question identities appear exactly once, without answer keys',async()=>{
   const r=await start();assert.equal(r.status,201);first=r.data;
   assert.equal(first.questions.length,25);assert.deepEqual(first.questions.map(q=>q.id).sort(),modules[0].questions.map(q=>q.id).sort());
   assert.ok(first.questions.every(q=>q.correctIndex===undefined&&q.explanation===undefined));
   assert.equal((await call(`/attempts/${first.attemptId}/submit`,{answers:first.questions.slice(0,10).map(q=>({questionId:q.id,selectedIndex:0}))})).status,400);
  });
  async function submit(attempt,count){const snapshot=await Attempt.findById(attempt.attemptId);const answers=snapshot.questionSnapshots.map((q,i)=>({questionId:String(q.questionId),selectedIndex:i<count?q.correctIndex:(q.correctIndex+1)%4}));return call(`/attempts/${attempt.attemptId}/submit`,{answers});}
  await t.test('19 of 25 is 76 percent and leaves the next module locked',async()=>{
   const result=await submit(first,19);assert.equal(result.data.score,76);assert.equal(result.data.passed,false);assert.equal((await call(`/modules/${modules[1].id}/attempts`,{})).status,403);
  });
  await t.test('20 of 25 is 80 percent and unlocks the next module',async()=>{
   const second=(await start()).data;const result=await submit(second,20);assert.equal(result.data.score,80);assert.equal(result.data.passed,true);assert.equal((await call(`/modules/${modules[1].id}/attempts`,{})).status,201);
  });
  await t.test('existing ten-question saved tests retain their snapshots and resume count',async()=>{
   const legacyHeaders=await require('./test-auth').authHeaders(base,'legacy-full-student');
   const saved=await Attempt.create({studentId:'legacy-full-student',moduleId:modules[0]._id,questionSnapshots:modules[0].questions.slice(0,10).map(q=>({questionId:q._id,topic:q.topic,prompt:q.prompt,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation}))});
   const response=await call(`/modules/${modules[0].id}/active-attempt`,undefined,legacyHeaders);assert.equal(response.data.attempt.questions.length,10);assert.equal(response.data.attempt.attemptId,saved.id);
  });
  await t.test('smaller banks use every available question without duplicating any',async()=>{
   const module=await Module.create({subjectId:'c',slug:'small-bank',title:'Smaller bank',order:1,duration:'5 min',summary:'Fixture',questions:questions.slice(0,15)});
   const r=await call(`/modules/${module.id}/attempts`,{});assert.equal(r.status,201);assert.equal(r.data.questions.length,15);assert.equal(new Set(r.data.questions.map(q=>q.id)).size,15);
  });
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
