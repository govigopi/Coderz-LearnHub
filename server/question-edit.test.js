const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const app=require('./app'),{Module,User,Attempt,PracticeSession}=require('./models'),{hashPassword}=require('./auth');

test('published question edits are admin-only, versioned and preserve assessment history',async t=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_question_edit_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
 try{
  const module=await Module.create({subjectId:'python',slug:'edit-fixture',title:'Fixture',summary:'Fixture',duration:'5 min',order:1,questions:Array.from({length:10},(_,i)=>({topic:'Addition',difficulty:'Easy',prompt:`What is ${i} + 1?`,options:[String(i+1),'First alternative','Second alternative','Third alternative'],correctIndex:0,explanation:'Add one.'}))});
  const q=module.questions[0],original=module.toObject();
  const snapshot={questionId:q._id,topic:q.topic,prompt:q.prompt,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation};
  const active=await Attempt.create({studentId:'historical-student',moduleId:module._id,questionSnapshots:[snapshot]});
  const done=await Attempt.create({studentId:'historical-student',moduleId:module._id,status:'submitted',questionSnapshots:[snapshot],score:100,passed:true});
  const practice=await PracticeSession.create({studentId:'historical-student',dayKey:'2026-11-20',questionSnapshots:[{...snapshot,moduleId:module._id}]});
  const before=JSON.stringify(await Promise.all([Attempt.findById(active._id).lean(),Attempt.findById(done._id).lean(),PracticeSession.findById(practice._id).lean()]));
  const password='question-edit-fixture-password',email='question-admin@fixture.example';await User.create({name:'Admin',email,role:'admin',studentId:'question-edit-admin',passwordHash:await hashPassword(password)});
  const login=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'admin',email,password})});const account=await login.json();
  const headers={Cookie:login.headers.get('set-cookie').split(';')[0],'X-CSRF-Token':account.csrfToken};
  const student=await require('./test-auth').authHeaders(base,'question-edit-student');
  const question={topic:'Arithmetic',difficulty:'Medium',prompt:'What is 2 + 3?',options:['1','3','5','7'],correctIndex:2,explanation:'Two plus three is five.'};
  const endpoint=`/admin/modules/${module.id}/questions/${q.id}`;
  async function edit(body={version:0,question},auth=headers,path=endpoint){const r=await fetch(base+path,{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify(body)});return{status:r.status,data:await r.json()};}
  await t.test('anonymous callers, students, missing CSRF and foreign origins cannot edit',async()=>{
   assert.equal((await edit(undefined,{})).status,401);assert.equal((await edit(undefined,student)).status,403);assert.equal((await edit(undefined,{Cookie:headers.Cookie})).status,403);assert.equal((await edit(undefined,{...headers,Origin:'https://untrusted.example'})).status,403);
  });
  await t.test('invalid question content and keys are rejected without writing',async()=>{
   for(const changes of [{options:['a','a','c','d']},{options:['a','b']},{correctIndex:5},{correctIndex:'2'},{prompt:''},{explanation:''},{difficulty:'Impossible'},{prompt:'What does the worked example print?'},{prompt:'Trace this code: ```\nprint(1)'}])assert.equal((await edit({version:0,question:{...question,...changes}})).status,400);
   assert.equal((await edit({question})).status,409);assert.equal((await Module.findById(module._id)).__v,0);
  });
  await t.test('malformed or missing IDs and duplicate prompts are rejected',async()=>{
   assert.equal((await edit(undefined,headers,'/admin/modules/bad/questions/bad')).status,404);
   assert.equal((await edit(undefined,headers,`/admin/modules/${module.id}/questions/${new mongoose.Types.ObjectId()}`)).status,404);
   assert.equal((await edit({version:0,question:{...question,prompt:module.questions[1].prompt}})).status,400);
  });
  await t.test('save retains IDs and unrelated questions, and history remains byte-for-byte unchanged',async()=>{
   const result=await edit();assert.equal(result.status,200);assert.equal(result.data.version,1);assert.equal(result.data.question._id,q.id);assert.equal(result.data.question.correctIndex,2);
   const saved=await Module.findById(module._id).lean();assert.deepEqual(saved.questions.slice(1),original.questions.slice(1));assert.equal(saved.questions[0].prompt,question.prompt);assert.equal(String(saved._id),module.id);
   assert.equal(JSON.stringify(await Promise.all([Attempt.findById(active._id).lean(),Attempt.findById(done._id).lean(),PracticeSession.findById(practice._id).lean()])),before);
  });
  await t.test('new student assessments use the edited question without exposing answer keys',async()=>{
   const r=await fetch(base+`/modules/${module.id}/attempts`,{method:'POST',headers:{...student,'Content-Type':'application/json'},body:'{}'});const data=await r.json();assert.equal(r.status,201);
   const presented=data.questions.find(item=>item.id===q.id);assert.equal(presented.prompt,question.prompt);assert.equal(presented.correctIndex,undefined);
   const saved=await Attempt.findById(data.attemptId);assert.equal(saved.questionSnapshots.find(item=>String(item.questionId)===q.id).correctIndex,2);
  });
  await t.test('concurrent writes cannot overwrite each other',async()=>{
   const results=await Promise.all([edit({version:1,question:{...question,explanation:'First competing edit.'}}),edit({version:1,question:{...question,explanation:'Second competing edit.'}})]);
   assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await edit()).status,409);
  });
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
