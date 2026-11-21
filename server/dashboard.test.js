const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const app=require('./app'),{Module,Attempt,EnrollmentCourse,User}=require('./models');
test('student dashboard counts unique assigned tests, scores, saved attempts and course progress',async t=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_dashboard_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
 try{
  const qs=Array.from({length:25},(_,i)=>({topic:'Fixture',prompt:'Private question '+i,options:['A','B','C','D'],correctIndex:0,explanation:'Secret explanation'}));
  const modules=await Module.create([['python',1],['python',2],['c',1],['c',2],['java',1]].map(([subjectId,order])=>({subjectId,order,slug:subjectId+'-dashboard-'+order,title:subjectId==='java'?'Hidden Java':subjectId+' module '+order,duration:'5 min',summary:'Fixture',questions:qs})));
  const headers=await require('./test-auth').authHeaders(base,'dashboard-alice');
  const primary=await EnrollmentCourse.create({name:'Python course',nameKey:'dashboard-python',subjectIds:['python']});
  const combined=await EnrollmentCourse.create({name:'Combined course',nameKey:'dashboard-combined',subjectIds:['python','c'],moduleRules:[{subjectId:'python',moduleIds:[modules[0]._id]}]});
  await User.updateOne({studentId:'dashboard-alice'},{$set:{courseIds:[primary._id,combined._id]}});
  for(const [i,score] of [80,60].entries())await Attempt.create({studentId:'dashboard-alice',moduleId:modules[0]._id,status:'submitted',passed:score>=80,score,submittedAt:new Date(Date.now()-10000+i*1000)});
  await Attempt.create({studentId:'bob',moduleId:modules[2]._id,status:'submitted',passed:true,score:100,submittedAt:new Date()});
  await Attempt.create({studentId:'dashboard-alice',moduleId:modules[4]._id,status:'submitted',passed:true,score:100,submittedAt:new Date()});
  const snapshots=module=>module.questions.map(q=>({questionId:q._id,prompt:q.prompt,topic:q.topic,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation}));
  await Attempt.create({studentId:'dashboard-alice',moduleId:modules[1]._id,questionSnapshots:snapshots(modules[1]).slice(0,10),updatedAt:new Date(Date.now()-60000)});
  await Attempt.create({studentId:'dashboard-alice',moduleId:modules[1]._id,questionSnapshots:snapshots(modules[1]),checkedAnswers:modules[1].questions.slice(0,3).map(q=>({questionId:q._id,selectedIndex:0,isCorrect:true}))});
  await Attempt.create({studentId:'dashboard-alice',moduleId:modules[4]._id,questionSnapshots:snapshots(modules[4])});
  async function get(path='/dashboard',auth=headers){const r=await fetch(base+path,{headers:auth});return{status:r.status,data:await r.json()};}
  await t.test('overlapping courses count each module once and maintain passed status after a lower retake',async()=>{
   const {status,data}=await get();assert.equal(status,200);assert.equal(data.totals.modules,4);assert.equal(data.totals.passedModules,1);assert.equal(data.totals.remainingTests,3);assert.equal(data.totals.readyTests,1);assert.equal(data.totals.inProgressTests,1);assert.equal(data.totals.lockedTests,1);assert.equal(data.totals.averageScore,70);assert.equal(data.totals.assessmentCount,2);
   const python=data.subjects.find(s=>s.id==='python');assert.equal(python.modules[0].bestScore,80);assert.equal(python.modules[0].latestScore,60);assert.equal(python.modules[0].passed,true);
   assert.deepEqual(data.recentAssessments.map(a=>a.score),[60,80]);
  });
  await t.test('latest saved attempt is resumable once and ready actions respect module locks',async()=>{
   const {data}=await get();assert.equal(data.inProgress.length,1);assert.equal(data.inProgress[0].moduleId,modules[1].id);assert.equal(data.inProgress[0].savedQuestionCount,25);assert.equal(data.inProgress[0].checkedCount,3);
   assert.deepEqual(data.readyTests.map(m=>m.moduleId),[modules[2].id]);assert.equal(data.readyTests[0].questionsPerAttempt,25);
  });
  await t.test('each course respects its explicit module selection',async()=>{
   const {data}=await get();const a=data.courses.find(c=>c.title===primary.name),b=data.courses.find(c=>c.title===combined.name);assert.equal(a.modules,2);assert.equal(a.completionPercent,50);assert.equal(b.modules,3);assert.equal(b.passedModules,1);assert.equal(b.completionPercent,33);
  });
  await t.test('dashboard protects identities, revoked content and answer keys',async()=>{
   assert.equal((await get('/dashboard',{})).status,401);assert.equal((await get('/dashboard?studentId=bob')).status,403);
   const json=JSON.stringify((await get()).data);for(const secret of ['Hidden Java','Private question','Secret explanation','correctIndex','questionSnapshots'])assert.ok(!json.includes(secret),secret);
  });
  await t.test('no assigned courses gives honest zero counts and empty lists',async()=>{
   await User.updateOne({studentId:'dashboard-alice'},{$set:{courseIds:[]}});const {data}=await get();assert.equal(data.totals.modules,0);assert.equal(data.totals.remainingTests,0);assert.equal(data.totals.averageScore,null);assert.deepEqual(data.inProgress,[]);assert.deepEqual(data.readyTests,[]);assert.deepEqual(data.courses,[]);assert.deepEqual(data.recentAssessments,[]);
  });
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
