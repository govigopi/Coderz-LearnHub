const {test} = require("node:test");
const assert = require("node:assert/strict");
const {randomUUID} = require("node:crypto");
const mongoose = require("mongoose");
const app = require("./app");
const {Module, Attempt, PracticeSession} = require("./models");
const {dayKey, buildContext, selectQuestions} = require("./learning-coach");

test("daily practice uses midnight in India, independently of host timezone", () => {
  assert.equal(dayKey(new Date("2026-11-18T18:29:59.999Z")), "2026-11-18");
  assert.equal(dayKey(new Date("2026-11-18T18:30:00.000Z")), "2026-11-19");
});
test("revision uses latest evidence, separates same-named topics, and ignores locked or stale questions", () => {
  const questions = [{_id:"q1",topic:"Loops",prompt:"Q1",options:["Yes","No"],correctIndex:0}, {_id:"q2",topic:"Values",prompt:"Q2",options:["Yes","No"],correctIndex:0}];
  const modules = [{_id:"m1",subjectId:"python",order:1,title:"Python 1",questions}, {_id:"m2",subjectId:"python",order:2,title:"Locked",questions:[{...questions[0],_id:"q3"}]}, {_id:"m3",subjectId:"mysql",order:1,title:"MySQL 1",questions:[{...questions[0],_id:"q4"}]}];
  const attempt = (id,m,q,selected,date) => ({_id:id,moduleId:m,status:"submitted",passed:false,submittedAt:new Date(date),questionSnapshots:[{questionId:q._id,prompt:q.prompt,options:q.options}],answers:[{questionId:q._id,selectedIndex:selected}]});
  const old=attempt("a1","m1",questions[0],1,"2026-01-01");
  const corrected=attempt("a2","m1",questions[0],0,"2026-01-02");
  const locked=attempt("a3","m2",modules[1].questions[0],1,"2026-01-02");
  const sql=attempt("a4","m3",modules[2].questions[0],1,"2026-01-02");
  const stale=attempt("a5","m1",{...questions[1],prompt:"Outdated prompt"},1,"2026-01-03");
  const context=buildContext(modules,[corrected,old,locked,sql,stale],[]);
  assert.equal(context.recommendations.length,1);
  assert.equal(context.recommendations[0].subjectId,"mysql");
  assert.equal(context.studied.has("m2"),false);
  assert.equal(context.evidence.get("m1:q1").correct,true);
  const practice={_id:"p1",updatedAt:new Date("2026-01-04"),questionSnapshots:[{questionId:"q4",moduleId:"m3",prompt:"Q1",options:["Yes","No"]}],checkedAnswers:[{questionId:"q4",selectedIndex:0,checkedAt:new Date("2026-01-04")}]};
  assert.equal(buildContext(modules,[old,corrected,sql],[practice]).recommendations.length,0);
});
test("daily selection balances weak questions and review, is repeatable, unique, and excludes locked lessons",()=>{
  const questions=Array.from({length:20},(_,i)=>({_id:`q${i}`,topic:i<6?"Loops":"Values",prompt:`Q${i}`,options:["Yes","No"],correctIndex:0}));
  const modules=[{_id:"m1",subjectId:"python",title:"First",order:1,questions},{_id:"m2",subjectId:"python",title:"Locked",order:2,questions:[{...questions[0],_id:"locked"}]}];
  const attempt={_id:"a1",moduleId:"m1",passed:false,status:"submitted",submittedAt:new Date("2026-01-01"),questionSnapshots:questions.map(q=>({...q,questionId:q._id})),answers:questions.map((q,i)=>({questionId:q._id,selectedIndex:i<6?1:0}))};
  const context=buildContext(modules,[attempt],[]);
  const first=selectQuestions(context,"python","alice:2026-01-01");
  assert.equal(first.length,5);
  assert.equal(first.filter(q=>q.reason==="weak").length,3);
  assert.equal(first.filter(q=>q.reason==="review").length,2);
  assert.equal(new Set(first.map(q=>q.questionId)).size,5);
  assert.ok(first.every(q=>q.moduleId==="m1"));
  assert.deepEqual(selectQuestions(context,"python","alice:2026-01-01"),first);
  assert.notDeepEqual(selectQuestions(context,"python","alice:2026-01-02"),first);
});

test("revision and daily practice API against an isolated database", async t=>{
  const dbName=`coderz_coach_test_${randomUUID().replaceAll("-","")}`;
  await mongoose.connect("mongodb://127.0.0.1:27017",{dbName,serverSelectionTimeoutMS:5000});
  await PracticeSession.init();
  const server=app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));if(mongoose.connection.name===dbName && dbName.startsWith("coderz_coach_test_")) await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  const base=`http://127.0.0.1:${server.address().port}/api`;
  async function request(path,body){const identity=body?.studentId || new URL("http://test"+path).searchParams.get("studentId") || "demo-student";const sessionHeaders=await require("./test-auth").authHeaders(base,identity);const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...sessionHeaders},...(body===undefined?{}:{body:JSON.stringify(body)})});return{status:response.status,data:await response.json()};}
  const questions=Array.from({length:10},(_,i)=>({topic:i<2?"Loops":"Values",prompt:`Question ${i}`,options:["Correct","Incorrect","Other","Unsure"],correctIndex:0,explanation:`Explanation for ${i}.`}));
  const modules=await Module.create([1,2,3].map(order=>({subjectId:"python",slug:`coach-python-${order}`,title:`Python ${order}`,order,duration:"5 min",summary:"Lesson",questions})));
  await Module.create({subjectId:"mysql",slug:"coach-mysql",title:"SQL",order:1,duration:"5 min",summary:"Lesson",questions});
  const first=modules[0];
  await Attempt.create({studentId:"alice",moduleId:first._id,status:"submitted",passed:true,score:80,correctCount:8,submittedAt:new Date(Date.now()-60000),questionSnapshots:first.questions.map(q=>({questionId:q._id,topic:q.topic,prompt:q.prompt,options:q.options,correctIndex:q.correctIndex,explanation:q.explanation})),answers:first.questions.map((q,i)=>({questionId:q._id,selectedIndex:i<2?1:0,isCorrect:i>=2}))});
  const beforeModules=await Module.find().sort({_id:1}).lean();
  const beforeAttempts=await Attempt.find().sort({_id:1}).lean();
  let session;
  await t.test("plans are personal, contain lesson links and no answer keys, and do not create sessions",async()=>{
    const alice=await request("/learning-plan?studentId=alice&subjectId=python");
    assert.equal(alice.status,200);assert.equal(alice.data.totalTopics,1);
    assert.equal(alice.data.recommendations[0].topic,"Loops");assert.equal(alice.data.recommendations[0].missed,2);
    assert.equal(alice.data.recommendations[0].moduleId,String(first._id));
    assert.ok(!JSON.stringify(alice.data).includes("correctIndex"));
    const bob=await request("/learning-plan?studentId=bob&subjectId=python");assert.equal(bob.data.totalTopics,0);assert.equal(bob.data.nextLesson.moduleId,String(first._id));
    assert.equal(await PracticeSession.countDocuments(),0);
    assert.equal((await request("/learning-plan?studentId[$ne]=x")).status,400);
    assert.equal((await request("/learning-plan?studentId=alice&subjectId=missing")).status,400);
  });
  await t.test("concurrent daily starts save one five-question set without exposing unchecked answers",async()=>{
    const results=await Promise.all(Array.from({length:4},()=>request("/practice/daily",{studentId:"alice",subjectId:"python"})));
    assert.ok(results.every(r=>r.status===200));
    assert.equal(new Set(results.map(r=>r.data.id)).size,1);
    session=results[0].data;
    assert.equal(session.questions.length,5);assert.equal(new Set(session.questions.map(q=>q.id)).size,5);
    assert.equal(session.checkedCount,0);
    assert.ok(session.questions.every(q=>!q.feedback && !("correctIndex" in q) && !("explanation" in q)));
    assert.equal(session.questions.filter(q=>q.reason==="weak").length,2);
    assert.ok(session.questions.every(q=>q.moduleId!==String(modules[2]._id)));
    assert.equal(await PracticeSession.countDocuments({studentId:"alice"}),1);
  });
  await t.test("other learners cannot read, check, or finish a session",async()=>{
    assert.equal((await request(`/practice/${session.id}?studentId=bob`)).status,404);
    assert.equal((await request(`/practice/${session.id}/check`,{studentId:"bob",questionId:session.questions[0].id,selectedIndex:0})).status,404);
    assert.equal((await request(`/practice/${session.id}/finish`,{studentId:"bob"})).status,404);
    assert.equal((await request("/practice/not-an-id?studentId=alice")).status,400);
  });
  await t.test("invalid or incomplete answers are rejected",async()=>{
    assert.equal((await request(`/practice/${session.id}/finish`,{studentId:"alice"})).status,400);
    for(const selectedIndex of [-1,4,"0",null]) assert.equal((await request(`/practice/${session.id}/check`,{studentId:"alice",questionId:session.questions[0].id,selectedIndex})).status,400);
    assert.equal((await request(`/practice/${session.id}/check`,{studentId:"alice",questionId:String(new mongoose.Types.ObjectId()),selectedIndex:0})).status,400);
  });
  await t.test("checking locks an answer, returns feedback, updates revision evidence, and persists across resumes",async()=>{
    const q=session.questions[0];assert.equal(q.reason,"weak");
    const results=await Promise.all([0,0].map(selectedIndex=>request(`/practice/${session.id}/check`,{studentId:"alice",questionId:q.id,selectedIndex})));
    assert.ok(results.some(r=>r.status===200));assert.ok(results.every(r=>[200,409].includes(r.status)));
    const resumed=await request("/practice/daily",{studentId:"alice",subjectId:"mysql"});
    assert.equal(resumed.data.id,session.id);assert.equal(resumed.data.checkedCount,1);
    assert.equal(resumed.data.questions[0].feedback.correct,true);assert.ok(resumed.data.questions[0].feedback.explanation);
    assert.ok(!resumed.data.questions[1].feedback);
    assert.equal((await request(`/practice/${session.id}/check`,{studentId:"alice",questionId:q.id,selectedIndex:1})).status,409);
    assert.equal((await request(`/practice/${session.id}/check`,{studentId:"alice",questionId:q.id,selectedIndex:0})).status,200);
    const plan=await request("/learning-plan?studentId=alice");
    assert.equal(plan.data.daily.session.checkedCount,1);assert.equal(plan.data.recommendations[0].missed,1);
  });
  await t.test("completion scores practice once and never changes assessments or module unlocking",async()=>{
    for(const [index,q] of session.questions.entries()){
      if(index===0)continue;
      const checked=await request(`/practice/${session.id}/check`,{studentId:"alice",questionId:q.id,selectedIndex:index===4?1:0});
      assert.equal(checked.status,200);assert.equal(checked.data.questions[index].feedback.correct,index!==4);
    }
    const results=await Promise.all([1,2].map(()=>request(`/practice/${session.id}/finish`,{studentId:"alice"})));
    assert.ok(results.some(r=>r.status===200));assert.ok(results.every(r=>[200,409].includes(r.status)));
    const done=await request(`/practice/${session.id}?studentId=alice`);
    assert.equal(done.data.status,"completed");assert.equal(done.data.correctCount,4);assert.equal(done.data.score,80);
    const again=await request(`/practice/${session.id}/finish`,{studentId:"alice"});assert.equal(again.data.completedAt,done.data.completedAt);
    assert.equal((await request("/practice/daily",{studentId:"alice",subjectId:"python"})).data.id,session.id);
    assert.deepEqual(await Module.find().sort({_id:1}).lean(),beforeModules);
    assert.deepEqual(await Attempt.find().sort({_id:1}).lean(),beforeAttempts);
    const progress=(await request("/subjects/python?studentId=alice")).data;
    assert.deepEqual(progress.modules.map(m=>m.status),["passed","available","locked"]);
  });
  await t.test("a new learner receives only unlocked starter questions and practice cannot pass their first module",async()=>{
    const started=await request("/practice/daily",{studentId:"bob",subjectId:"python"});assert.equal(started.data.total,5);
    assert.ok(started.data.questions.every(q=>q.reason==="starter" && q.moduleId===String(first._id)));
    for(const q of started.data.questions)assert.equal((await request(`/practice/${started.data.id}/check`,{studentId:"bob",questionId:q.id,selectedIndex:0})).status,200);
    assert.equal((await request(`/practice/${started.data.id}/finish`,{studentId:"bob"})).data.score,100);
    const progress=(await request("/subjects/python?studentId=bob")).data;
    assert.deepEqual(progress.modules.map(m=>m.status),["available","locked","locked"]);
    assert.equal((await request(`/modules/${modules[1].id}/attempts`,{studentId:"bob"})).status,403);
  });
  await t.test("historical practice does not replace a new day's set; sparse banks are reported honestly",async()=>{
    await PracticeSession.create({studentId:"past",dayKey:"2000-01-01",questionSnapshots:[],checkedAnswers:[]});
    const started=await request("/practice/daily",{studentId:"past",subjectId:"python"});assert.equal(started.data.dayKey,dayKey());assert.equal(await PracticeSession.countDocuments({studentId:"past"}),2);
    await Module.create({subjectId:"c",slug:"coach-sparse",title:"One question",order:1,duration:"1 min",summary:"Small pool",questions:questions.slice(0,1)});
    const sparse=await request("/practice/daily",{studentId:"sparse",subjectId:"c"});assert.equal(sparse.data.total,1);
  });
});
