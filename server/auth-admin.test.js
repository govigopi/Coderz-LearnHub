const {test}=require("node:test");const assert=require("node:assert/strict");const {randomUUID}=require("node:crypto");const mongoose=require("mongoose");
delete process.env.OPENAI_API_KEY;
process.env.ADMIN_SETUP_CODE="local-test-setup-code";process.env.APP_SECRET="test-only-encryption-secret";
const app=require("./app");const {User,LoginSession,Module,Attempt,PracticeSession,CourseDraft,GeneratedCourse,AppSetting,EnrollmentCourse}=require("./models");
const {validateContent,contentSchema,generateContent}=require("./ai-generator");const {publishDraft,recoverInterruptedDrafts}=require("./admin");
const source=require("./data-science").lessons;
function content(count=1){return{title:"Generated learning course",description:"Original teaching material for testing.",badge:"AI",modules:source.slice(0,count).map(m=>({title:m.title,summary:m.summary,duration:m.duration,objectives:m.objectives,notes:m.notes.slice(0,5),practiceTask:"Complete the example and explain its result.",example:m.example,questions:m.questions}))};}

test("AI draft validation rejects malformed answer keys, duplicates, missing teaching sections, and wrong counts",()=>{
  assert.equal(validateContent(content(),1,10).modules[0].questions.length,10);
  const cases=[raw=>raw.modules[0].questions[0].correctIndex=9,raw=>raw.modules[0].questions[0].options[1]=raw.modules[0].questions[0].options[0],raw=>raw.modules[0].questions[1].prompt=raw.modules[0].questions[0].prompt,raw=>raw.modules[0].objectives=[],raw=>raw.modules[0].practiceTask="",raw=>raw.modules[0].questions.pop(),raw=>raw.modules[0].example.code=""];
  for(const change of cases){const raw=structuredClone(content());change(raw);assert.throws(()=>validateContent(raw,1,10));}
  assert.equal(contentSchema(2,15).properties.modules.minItems,2);
});

test("accounts, admin generation, publishing, and authenticated learning",async t=>{
  const dbName=`coderz_auth_test_${randomUUID().replaceAll("-","")}`;
  let server;
  t.after(async()=>{delete app.locals.generateCourse;if(server)await new Promise(resolve=>server.close(resolve));if(mongoose.connection.name===dbName && dbName.startsWith("coderz_auth_test_"))await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  await mongoose.connect("mongodb://127.0.0.1:27017",{dbName,serverSelectionTimeoutMS:5000});
  await Promise.all([User.init(),LoginSession.init(),CourseDraft.init(),GeneratedCourse.init(),AppSetting.init()]);
  server=app.listen(0,"127.0.0.1");await new Promise(resolve=>server.once("listening",resolve));
  const base=`http://127.0.0.1:${server.address().port}/api`;
  async function req(path,body,session,headers={}){const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(session?{Cookie:session.cookie,"X-CSRF-Token":session.csrf}:{}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});return{status:response.status,data:await response.json(),cookie:response.headers.get("set-cookie")};}
  const session=result=>({cookie:result.cookie.split(";")[0],csrf:result.data.csrfToken,user:result.data.user});
  const password="Strong-test-password-123";let admin,student,other,legacy,assignedCourse;
  const lesson=await Module.create({subjectId:"python",slug:"auth-python-1",title:"Python first lesson",order:1,duration:"10 min",summary:"Teaching",objectives:["Learn"],notes:["Practice: try an example."],example:{title:"Example",code:"print(1)",explanation:"One"},questions:source[0].questions});
  const before=await Module.find().sort({_id:1}).lean();
  await t.test("only setup and sign-in are public; setup requires the local code and creates one admin",async()=>{
    assert.equal((await req("/subjects")).status,401);assert.equal((await req("/admin/overview")).status,401);assert.equal((await req("/health")).status,200);
    assert.equal((await req("/auth/status")).data.setupRequired,true);
    assert.equal((await req("/auth/setup",{name:"Owner",email:"owner@example.com",password,setupCode:"wrong"})).status,403);
    assert.equal((await req("/auth/setup",{name:"Owner",email:"owner@example.com",password,setupCode:"漢".repeat(21)})).status,403);
    const results=await Promise.all([1,2].map(()=>req("/auth/setup",{name:"Owner",email:"owner@example.com",password,setupCode:process.env.ADMIN_SETUP_CODE})));
    assert.equal(results.filter(r=>r.status===201).length,1);assert.ok(results.every(r=>[201,409].includes(r.status)));
    const created=results.find(r=>r.status===201);admin=session(created);assert.equal(admin.user.role,"admin");
    assert.ok(/HttpOnly/i.test(created.cookie));assert.ok(/SameSite=Lax/i.test(created.cookie));assert.ok(!JSON.stringify(created.data).includes("passwordHash"));
    assert.equal((await req("/auth/status")).data.setupRequired,false);
    const saved=await User.findOne({email:"owner@example.com"}).select("+passwordHash").lean();assert.notEqual(saved.passwordHash,password);assert.ok(saved.passwordHash.includes(":"));
  });
  await t.test("public registration is closed; admins enroll students and may preserve a prior learning identity",async()=>{
    assert.equal((await req("/auth/register",{name:"Public",email:"public@example.com",password,role:"admin"})).status,403);
    assignedCourse=await EnrollmentCourse.create({name:"Test enrollment",nameKey:"test-enrollment",subjectIds:["python"],moduleRules:[]});
    const create=async(name,rollNo,extra={})=>req("/admin/enrollments",{name,rollNo,dob:"2000-01-01",whatsappNumber:"+919876543210",whatsappOptIn:false,courseIds:[String(assignedCourse._id)],sendWelcome:false,...extra},admin);
    assert.equal((await create("Learner","ROLL1",{role:"admin"})).status,201);
    student=session(await req("/auth/login",{rollNo:"ROLL1",dob:"01012000",role:"student"}));assert.equal(student.user.role,"student");
    assert.equal((await create("Other","ROLL2")).status,201);other=session(await req("/auth/login",{rollNo:"ROLL2",dob:"01012000"}));
    const legacyId="student-"+randomUUID();await Attempt.create({studentId:legacyId,moduleId:lesson._id,status:"submitted",passed:true,score:100,correctCount:10,submittedAt:new Date(),questionSnapshots:[],answers:[]});
    assert.equal((await create("Returning learner","ROLL3",{legacyStudentId:legacyId})).status,201);legacy=session(await req("/auth/login",{rollNo:"ROLL3",dob:"01012000"}));assert.equal(legacy.user.studentId,legacyId);
    assert.equal((await req("/subjects/python",undefined,legacy)).data.passedCount,1);
    assert.equal((await create("Steal","ROLL4",{legacyStudentId:legacyId})).status,409);
    assert.equal((await create("Bad","ROLL5",{legacyStudentId:"alice"})).status,400);
  });
  await t.test("credentials, roles, CSRF, origins, and principal binding are enforced",async()=>{
    assert.equal((await req("/auth/login",{rollNo:"ROLL1",dob:"02012000"})).status,401);
    assert.equal((await req("/admin/enrollments",{name:"Escalate",rollNo:"ADMIN",dob:"2000-01-01",courseIds:[String(assignedCourse._id)]},student)).status,403);
    assert.equal((await req("/auth/login",{rollNo:"ROLL1",dob:"01012000"},undefined,{Origin:"https://foreign.example"})).status,403);
    assert.equal((await req("/admin/overview",undefined,student)).status,403);
    assert.equal((await req("/admin/ai-settings",{apiKey:"sk-no-privilege-at-all",model:"gpt-4.1-mini"},student)).status,403);
    assert.equal((await req("/subjects/python?studentId="+other.user.studentId,undefined,student)).status,403);
    assert.equal((await req(`/modules/${lesson._id}/attempts`,{},student,{"X-CSRF-Token":"wrong"})).status,403);
    assert.equal((await req(`/modules/${lesson._id}/attempts`,{studentId:other.user.studentId},student)).status,403);
    assert.equal((await req("/auth/me",undefined,student)).data.user.id,student.user.id);
  });
  let started;
  await t.test("learning is bound to the account and another login on another device sees the same progress",async()=>{
    const result=await req(`/modules/${lesson._id}/attempts`,{},student);assert.equal(result.status,201);started=result.data;
    const stored=await Attempt.findById(started.attemptId);assert.equal(stored.studentId,student.user.studentId);
    assert.equal((await req(`/attempts/${started.attemptId}/submit`,{answers:stored.questionSnapshots.map(q=>({questionId:String(q.questionId),selectedIndex:q.correctIndex}))},other)).status,404);
    const submitted=await req(`/attempts/${started.attemptId}/submit`,{answers:stored.questionSnapshots.map(q=>({questionId:String(q.questionId),selectedIndex:q.correctIndex}))},student);assert.equal(submitted.data.passed,true);
    const second=session(await req("/auth/login",{rollNo:"ROLL1",dob:"01012000"}));assert.equal((await req("/subjects/python",undefined,second)).data.passedCount,1);
    assert.equal((await req("/subjects/python",undefined,other)).data.passedCount,0);
    assert.equal((await req("/learning-plan?subjectId=python",undefined,student)).status,200);
  });
  let draft;
  await t.test("AI settings never return API secrets; missing keys do not generate placeholder content",async()=>{
    assert.equal((await req("/admin/drafts",{topic:"Example",moduleCount:1,questionCount:10},admin)).status,503);
    assert.equal(await CourseDraft.countDocuments(),0);
    const key="sk-unit-test-key-not-a-real-api-key";
    const saved=await req("/admin/ai-settings",{apiKey:key,model:"gpt-4.1-mini"},admin);assert.equal(saved.status,200);assert.equal(saved.data.configured,true);assert.ok(!JSON.stringify(saved.data).includes(key));
    const setting=await AppSetting.findOne({name:"openai"}).lean();assert.ok(setting.encryptedKey && !setting.encryptedKey.includes(key));
    const settings=await req("/admin/ai-settings",undefined,admin);assert.ok(!JSON.stringify(settings.data).includes("encryptedKey"));
    let sent;const result=await generateContent({topic:"Vectors",level:"Beginner",moduleCount:1,questionCount:10},async(url,options)=>{assert.equal(url,"https://api.openai.com/v1/responses");sent=JSON.parse(options.body);return{ok:true,json:async()=>({status:"completed",output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(content())}]}]})};});
    assert.equal(result.content.modules.length,1);assert.equal(sent.store,false);assert.equal(sent.text.format.type,"json_schema");assert.ok(!JSON.stringify(sent).includes(key));
    await assert.rejects(()=>generateContent({topic:"Vectors",moduleCount:1,questionCount:10},async()=>({ok:false,status:429})),/quota|rate limit/);
    await assert.rejects(()=>generateContent({topic:"Vectors",moduleCount:1,questionCount:10},async()=>({ok:true,json:async()=>({status:"incomplete"})})),/did not finish/);
  });
  await t.test("generation saves an editable private draft; students cannot see drafts or answer keys",async()=>{
    app.locals.generateCourse=async()=>({content:content(),model:"fixture-model"});
    const created=await req("/admin/drafts",{topic:"Numeric learning",moduleCount:1,questionCount:10,groupId:"data-science",level:"Beginner"},admin);assert.equal(created.status,202);draft=created.data;
    for(let i=0;i<30;i++){const item=await req(`/admin/drafts/${draft._id}`,undefined,admin);draft=item.data;if(draft.status!=="generating")break;await new Promise(resolve=>setTimeout(resolve,25));}
    assert.equal(draft.status,"ready");assert.equal(draft.content.modules[0].questions.length,10);
    assert.equal((await req(`/admin/drafts/${draft._id}`,undefined,student)).status,403);
    assert.equal((await req("/subjects",undefined,student)).data.length,1);
    const edited=structuredClone(draft.content);edited.title="New numerical reasoning";
    const invalid=structuredClone(edited);invalid.modules[0].questions[0].correctIndex=9;
    assert.equal((await req(`/admin/drafts/${draft._id}/save`,{version:draft.__v,content:invalid},admin)).status,400);
    const saved=await req(`/admin/drafts/${draft._id}/save`,{version:draft.__v,content:edited},admin);assert.equal(saved.status,200);
    assert.equal((await req(`/admin/drafts/${draft._id}/save`,{version:draft.__v,content:edited},admin)).status,409);draft=saved.data;
  });
  let newSubject;
  await t.test("publication is idempotent, visible in its group, and usable through learning and practice",async()=>{
    const prior=await Attempt.find().sort({_id:1}).lean();
    const results=await Promise.all([1,2].map(()=>req(`/admin/drafts/${draft._id}/publish`,{version:draft.__v},admin)));assert.ok(results.some(r=>r.status===200));assert.ok(results.every(r=>[200,409].includes(r.status)));
    newSubject=results.find(r=>r.status===200).data.subjectId;
    assert.ok(!(await req("/subjects",undefined,student)).data.some(s=>s.id===newSubject));
    await EnrollmentCourse.updateOne({_id:assignedCourse._id},{$addToSet:{subjectIds:newSubject}});
    assert.equal((await req(`/admin/drafts/${draft._id}/publish`,{version:draft.__v},admin)).data.subjectId,newSubject);
    const catalog=(await req("/subjects",undefined,student)).data;assert.ok(catalog.some(s=>s.id===newSubject && s.title==="New numerical reasoning"));
    assert.ok((await req("/groups/data-science",undefined,student)).data.subjectIds.includes(newSubject));
    const course=(await req(`/subjects/${newSubject}`,undefined,student)).data;assert.equal(course.modules.length,1);assert.equal(course.modules[0].status,"available");
    assert.equal((await req(`/modules/${course.modules[0].id}`,undefined,student)).status,200);
    const independent=await EnrollmentCourse.create({name:"Generated practice",nameKey:"generated-practice",subjectIds:[newSubject]});await User.updateOne({_id:other.user.id},{$addToSet:{courseIds:independent._id}});
    const practice=await req("/practice/daily",{subjectId:newSubject},other);assert.equal(practice.status,200);assert.ok(practice.data.questions.every(q=>q.subjectId===newSubject));
    assert.deepEqual(await Module.find({generatedCourseId:{$exists:false}}).sort({_id:1}).lean(),before);
    assert.deepEqual(await Attempt.find().sort({_id:1}).lean(),prior);
  });
  await t.test("new modules append to an existing subject without replacing its bank or passed results",async()=>{
    const append=await CourseDraft.create({createdBy:admin.user.id,topic:"More Python",moduleCount:1,questionCount:10,groupId:"generated",targetSubjectId:"python",status:"ready",content:content()});
    const result=await req(`/admin/drafts/${append._id}/publish`,{version:append.__v},admin);assert.equal(result.status,200);assert.equal(result.data.subjectId,"python");
    const course=(await req("/subjects/python",undefined,student)).data;assert.deepEqual(course.modules.map(m=>m.status),["passed","available"]);
    assert.deepEqual(await Module.findById(lesson._id).lean(),before[0]);
    assert.equal((await req("/subjects",undefined,student)).data.length,2);
  });
  await t.test("partial publication stays hidden and rollback preserves the original course",async()=>{
    const partial=await CourseDraft.create({createdBy:admin.user.id,topic:"Rollback",moduleCount:1,questionCount:10,status:"ready",content:{...content(),title:"Rollback example"},groupId:"generated"});
    await assert.rejects(()=>publishDraft(partial._id,{_id:admin.user.id},partial.__v,{python:{title:"Python"}},async docs=>{await Module.create(docs[0]);assert.equal((await req("/subjects/ai-"+partial._id,undefined,student)).status,404);assert.equal((await req("/subjects",undefined,student)).data.length,2);throw new Error("Simulated insertion failure");}),/Publishing did not finish/);
    assert.equal(await Module.countDocuments({generatedCourseId:"ai-"+partial._id}),0);assert.equal(await GeneratedCourse.countDocuments({subjectId:"ai-"+partial._id}),0);assert.equal((await CourseDraft.findById(partial._id)).status,"ready");
    assert.deepEqual(await Module.findById(lesson._id).lean(),before[0]);
  });
  await t.test("admins see registered student progress; students cannot list learners",async()=>{
    assert.equal((await req("/admin/students",undefined,student)).status,403);
    const students=(await req("/admin/students",undefined,admin)).data;assert.equal(students.find(u=>u.id===student.user.id).passedModules,1);assert.ok(!JSON.stringify(students).includes("password"));
    const details=(await req(`/admin/students/${student.user.id}`,undefined,admin)).data;assert.equal(details.attempts[0].score,100);
  });
  await t.test("generation jobs reject overlapping starts and retain provider failures as unpublished drafts",async()=>{
    let release;
    app.locals.generateCourse=()=>new Promise(resolve=>{release=()=>resolve({content:content(),model:"fixture-model"});});
    const first=await req("/admin/drafts",{topic:"Queued example",moduleCount:1,questionCount:10},admin);assert.equal(first.status,202);
    assert.equal((await req("/admin/drafts",{topic:"Overlapping",moduleCount:1,questionCount:10},admin)).status,409);
    for(let i=0;i<20 && !release;i++)await new Promise(resolve=>setTimeout(resolve,10));release();
    for(let i=0;i<30;i++){const data=(await req(`/admin/drafts/${first.data._id}`,undefined,admin)).data;if(data.status!=="generating")break;await new Promise(resolve=>setTimeout(resolve,20));}
    assert.equal((await CourseDraft.findById(first.data._id)).status,"ready");
    app.locals.generateCourse=async()=>{throw Object.assign(new Error("The AI service quota was reached."),{status:502});};
    const failed=await req("/admin/drafts",{topic:"Provider failure",moduleCount:1,questionCount:10},admin);assert.equal(failed.status,202);
    for(let i=0;i<30;i++){const data=(await req(`/admin/drafts/${failed.data._id}`,undefined,admin)).data;if(data.status!=="generating")break;await new Promise(resolve=>setTimeout(resolve,20));}
    const stored=await CourseDraft.findById(failed.data._id);assert.equal(stored.status,"failed");assert.match(stored.error,/quota/);
    assert.equal((await req("/subjects",undefined,student)).data.length,2);
  });
  await t.test("interrupted draft jobs recover without exposing partial courses or deleting published content",async()=>{
    const interrupted=await CourseDraft.create({createdBy:admin.user.id,topic:"Interrupted generation",moduleCount:1,questionCount:10,status:"generating"});
    const pending=await CourseDraft.create({createdBy:admin.user.id,topic:"Interrupted publication",moduleCount:1,questionCount:10,status:"publishing",publishTarget:"recovery-target",content:content()});
    const pendingId="ai-"+pending._id;
    await GeneratedCourse.create({subjectId:pendingId,sourceDraftId:pending._id,state:"pending"});
    await Module.create({subjectId:pendingId,generatedCourseId:pendingId,slug:"recovery-only-module",order:1,title:"Partial",duration:"5 min",summary:"Not visible",questions:source[0].questions});
    const publishedBefore=await Module.find({subjectId:newSubject}).lean();
    await recoverInterruptedDrafts();
    assert.equal((await CourseDraft.findById(interrupted._id)).status,"failed");assert.equal((await CourseDraft.findById(pending._id)).status,"ready");
    assert.equal(await Module.countDocuments({generatedCourseId:pendingId}),0);assert.equal(await GeneratedCourse.countDocuments({subjectId:pendingId}),0);
    assert.deepEqual(await Module.find({subjectId:newSubject}).lean(),publishedBefore);
  });
  await t.test("logout and expiry invalidate sessions",async()=>{
    assert.equal((await req("/auth/logout",{},other)).status,200);assert.equal((await req("/subjects",undefined,other)).status,401);
    await LoginSession.updateMany({userId:student.user.id},{$set:{expiresAt:new Date(Date.now()-1000)}});assert.equal((await req("/auth/me",undefined,student)).status,401);
  });
});
