const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const app=require('./app'),{Module,Attempt,User,EnrollmentCourse}=require('./models');
test('course subjects and tests unlock in sequence with server-side protection',async t=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_course_locks_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
 try{
  const questions=Array.from({length:25},(_,i)=>({topic:'Fixture',prompt:'Private question '+i,options:['A','B','C','D'],correctIndex:0,explanation:'Private explanation'}));
  const modules=await Module.create([['computer-basics',1],['computer-basics',2],['notepad',1],['notepad',2],['ms-word',1],['ms-excel',1]].map(([subjectId,order])=>({subjectId,order,slug:'locks-'+subjectId+'-'+order,title:subjectId+' test '+order,duration:'5 min',summary:'Fixture',questions})));
  const headers=await require('./test-auth').authHeaders(base,'lock-alice');const course=await EnrollmentCourse.create({name:'MS Office',nameKey:'locks-office',subjectIds:['computer-basics','notepad','ms-word','ms-excel']});await User.updateOne({studentId:'lock-alice'},{$set:{courseIds:[course._id]}});
  const snapshot=m=>m.questions.map(q=>({questionId:q._id,prompt:q.prompt,topic:q.topic,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation}));
  const pending=await Attempt.create({studentId:'lock-alice',moduleId:modules[2]._id,questionSnapshots:snapshot(modules[2])});
  const futurePending=await Attempt.create({studentId:'lock-alice',moduleId:modules[3]._id,questionSnapshots:snapshot(modules[3])});
  async function call(path,body){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...headers,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return{status:r.status,data:await r.json()};}
  const pass=module=>Attempt.create({studentId:'lock-alice',moduleId:module._id,status:'submitted',score:80,passed:true,submittedAt:new Date()});
  await t.test('locked subjects stay visible with prerequisite reasons and honest overall totals',async()=>{
   const list=(await call('/subjects')).data;assert.equal(list.length,4);assert.equal(list.find(s=>s.id==='computer-basics').locked,false);for(const id of ['notepad','ms-word','ms-excel'])assert.equal(list.find(s=>s.id===id).locked,true);
   const notepad=(await call('/subjects/notepad')).data;assert.ok(notepad.modules.every(m=>m.status==='locked'));assert.match(notepad.modules[0].lockReason,/Computer/);
   const dashboard=(await call('/dashboard')).data;assert.equal(dashboard.totals.modules,6);assert.equal(dashboard.totals.remainingTests,6);assert.equal(dashboard.totals.readyTests,1);assert.equal(dashboard.inProgress.length,0);assert.equal(dashboard.recommendation.subjectId,'computer-basics');
  });
  await t.test('direct URLs, saved checks, submissions, lesson visits and practice cannot bypass a lock',async()=>{
   assert.equal((await call(`/modules/${modules[2].id}`)).status,403);assert.equal((await call(`/modules/${modules[2].id}/attempts`,{})).status,403);assert.equal((await call(`/modules/${modules[2].id}/lesson-opened`,{})).status,403);
   assert.equal((await call(`/attempts/${pending.id}`)).status,403);for(const action of ['save','check','submit'])assert.equal((await call(`/attempts/${pending.id}/${action}`,{answers:[],questionId:String(modules[2].questions[0]._id),selectedIndex:0})).status,403);
   const practice=await call('/practice/daily',{subjectId:'notepad'});if(practice.status===200)assert.ok(practice.data.questions.every(q=>q.subjectId!=='notepad'));
  });
  await t.test('passing just one Computer test or failing the second keeps Notepad locked',async()=>{
   const started=await call(`/modules/${modules[0].id}/attempts`,{});const result=await call(`/attempts/${started.data.attemptId}/submit`,{answers:started.data.questions.map(q=>({questionId:q.id,selectedIndex:0}))});assert.equal(result.data.completion.kind,'module');assert.equal(result.data.completion.next.moduleId,modules[1].id);await Attempt.create({studentId:'lock-alice',moduleId:modules[1]._id,status:'submitted',score:72,passed:false,submittedAt:new Date()});assert.equal((await call('/subjects/notepad')).data.locked,true);assert.equal((await call(`/modules/${modules[2].id}`)).status,403);
  });
  await t.test('passing every Computer test opens Notepad, while later subjects and Notepad test two stay locked',async()=>{
   const started=await call(`/modules/${modules[1].id}/attempts`,{});const result=await call(`/attempts/${started.data.attemptId}/submit`,{answers:started.data.questions.map(q=>({questionId:q.id,selectedIndex:0}))});assert.equal(result.data.completion.kind,'subject');assert.equal(result.data.completion.next.subjectId,'notepad');const list=(await call('/subjects')).data;assert.equal(list.find(s=>s.id==='notepad').locked,false);assert.equal(list.find(s=>s.id==='ms-word').locked,true);
   const notepad=(await call('/subjects/notepad')).data;assert.equal(notepad.modules[0].status,'available');assert.equal(notepad.modules[1].status,'locked');assert.equal((await call(`/attempts/${pending.id}`)).status,200);assert.equal((await call(`/attempts/${futurePending.id}`)).status,403);
   assert.match((await call('/subjects/ms-word')).data.lockReason,/Notepad/);
  });
  await t.test('Notepad completion opens Word and a later failed retake does not remove an existing pass',async()=>{
   await pass(modules[2]);await pass(modules[3]);assert.equal((await call('/subjects/ms-word')).data.locked,false);assert.equal((await call('/subjects/ms-excel')).data.locked,true);
   await Attempt.create({studentId:'lock-alice',moduleId:modules[1]._id,status:'submitted',score:20,passed:false,submittedAt:new Date()});assert.equal((await call('/subjects/notepad')).data.locked,false);
  });
  await t.test('another enrolled course grants its own independent path, but course-scoped requests stay locked',async()=>{
   const excel=await EnrollmentCourse.create({name:'Excel only',nameKey:'locks-excel-only',subjectIds:['ms-excel']});await User.updateOne({studentId:'lock-alice'},{$addToSet:{courseIds:excel._id}});
   assert.equal((await call(`/modules/${modules[5].id}`)).status,200);assert.equal((await call(`/modules/${modules[5].id}?enrollmentCourseId=${course.id}`)).status,403);
   assert.equal((await call(`/subjects/ms-excel?enrollmentCourseId=${course.id}`)).data.locked,true);
   const groups=(await call('/groups')).data;assert.equal(groups.find(g=>g.id==='enrolled-'+course.id).subjectLocks['ms-excel'].locked,true);
  });
  await t.test('explicit module selections determine prerequisites without deleting historical scores',async()=>{
   await EnrollmentCourse.updateOne({_id:course._id},{$set:{subjectIds:['computer-basics','notepad'],moduleRules:[{subjectId:'computer-basics',moduleIds:[modules[0]._id]}]}});await Attempt.deleteMany({studentId:'lock-alice',moduleId:modules[1]._id});assert.equal((await call(`/subjects/notepad?enrollmentCourseId=${course.id}`)).data.locked,false);assert.ok(await Attempt.exists({_id:pending._id}));
  });
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
