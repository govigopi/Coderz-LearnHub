const {test}=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
const app=require("./app");const {Module,Attempt,PracticeSession,User,EnrollmentCourse}=require("./models");const {summarize}=require("./progress");
test("empty progress has honest zero totals and no invented scores",()=>{const data=summarize([],[],[],{});assert.equal(data.totals.modules,0);assert.equal(data.totals.completionPercent,0);assert.equal(data.totals.averageScore,null);assert.deepEqual(data.subjects,[]);});
test("progress counts submitted attempts, passed modules, and permitted practice for the signed-in learner",async t=>{
  const dbName="coderz_progress_test_"+randomUUID().replaceAll("-","");let server;
  t.after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));if(mongoose.connection.name===dbName && dbName.startsWith("coderz_progress_test_"))await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  await mongoose.connect("mongodb://127.0.0.1:27017",{dbName,serverSelectionTimeoutMS:5000});
  server=app.listen(0,"127.0.0.1");await new Promise(resolve=>server.once("listening",resolve));const base=`http://127.0.0.1:${server.address().port}/api`;
  const headers=await require("./test-auth").authHeaders(base,"alice");
  const modules=await Module.create([{subjectId:"python",slug:"progress-1",title:"Python first",order:1},{subjectId:"python",slug:"progress-2",title:"Python second",order:2},{subjectId:"java",slug:"progress-secret",title:"Hidden Java lesson",order:1}].map(m=>({...m,duration:"5 min",summary:"Example",questions:[]})));
  const course=await EnrollmentCourse.create({name:"Only Python",nameKey:"only-python",subjectIds:["python"],moduleRules:[]});await User.updateOne({studentId:"alice"},{$set:{courseIds:[course._id]}});
  const now=Date.now();
  await Attempt.create([...[60,80,50].map((score,i)=>({studentId:"alice",moduleId:modules[0]._id,status:"submitted",score,passed:score>=80,submittedAt:new Date(now-3000+i*1000)})),{studentId:"alice",moduleId:modules[1]._id,status:"in_progress"},{studentId:"alice",moduleId:modules[2]._id,status:"submitted",score:100,passed:true,submittedAt:new Date(now)},{studentId:"bob",moduleId:modules[0]._id,status:"submitted",score:100,passed:true,submittedAt:new Date(now)}]);
  const q=moduleId=>({questionId:new mongoose.Types.ObjectId(),moduleId,prompt:"Private question",options:["Secret answer"],correctIndex:0});
  await PracticeSession.create([{studentId:"alice",dayKey:"2026-11-17",status:"completed",questionSnapshots:Array.from({length:5},()=>q(modules[0]._id)),correctCount:4,score:80,completedAt:new Date(now)},{studentId:"alice",dayKey:"2026-11-16",status:"completed",questionSnapshots:[q(modules[0]._id),q(modules[2]._id)],correctCount:2,score:100,completedAt:new Date(now-5000)},{studentId:"alice",dayKey:"2026-11-18",status:"in_progress",questionSnapshots:[q(modules[0]._id)]}]);
  async function request(path,withAuth=true){const res=await fetch(base+path,{headers:withAuth?headers:{}});return{status:res.status,data:await res.json()};}
  await t.test("totals use current assignments and preserve a pass after a later failed retake",async()=>{
    const result=await request("/progress");assert.equal(result.status,200);const data=result.data;
    assert.deepEqual(data.totals,{modules:2,passedModules:1,completionPercent:50,assessmentCount:3,averageScore:63,practiceSessions:1});
    assert.equal(data.subjects.length,1);assert.equal(data.subjects[0].title,"Python Foundations");assert.equal(data.subjects[0].modules[0].bestScore,80);assert.equal(data.subjects[0].modules[0].latestScore,50);assert.equal(data.subjects[0].modules[0].passed,true);assert.equal(data.subjects[0].modules[1].bestScore,null);
    assert.deepEqual(data.recentAssessments.map(a=>a.score),[50,80,60]);assert.equal(data.recentPractice[0].correctCount,4);assert.equal(data.recentPractice[0].total,5);
    const json=JSON.stringify(data);for(const hidden of ["Hidden Java lesson","Private question","Secret answer","correctIndex"])assert.ok(!json.includes(hidden));
  });
  await t.test("a specific enrollment limits progress to that enrollment's modules",async()=>{
    await EnrollmentCourse.updateOne({_id:course._id},{$set:{moduleRules:[{subjectId:"python",moduleIds:[modules[1]._id]}]}});
    const data=(await request(`/progress?enrollmentCourseId=${course._id}`)).data;assert.equal(data.totals.modules,1);assert.equal(data.totals.assessmentCount,0);assert.equal(data.totals.practiceSessions,0);
  });
  await t.test("progress requires login and cannot be queried for another learner",async()=>{assert.equal((await request("/progress",false)).status,401);assert.equal((await request("/progress?studentId=bob")).status,403);});
  await t.test("a learner with no assigned material receives a clear empty summary",async()=>{await User.updateOne({studentId:"alice"},{$set:{courseIds:[]}});const data=(await request("/progress")).data;assert.equal(data.totals.modules,0);assert.equal(data.totals.averageScore,null);assert.equal(data.recentAssessments.length,0);});
});
