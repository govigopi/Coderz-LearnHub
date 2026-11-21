const {test}=require("node:test"),assert=require("node:assert/strict"),mongoose=require("mongoose"),{randomUUID}=require("node:crypto");
process.env.ADMIN_SETUP_CODE="enrollment-test-code";process.env.APP_SECRET="enrollment-test-encryption";
const app=require("./app");const {User,EnrollmentCourse,Module,Attempt,PracticeSession,MessageLog,AppSetting}=require("./models");
const {normalizeDob,normalizeRoll,normalizePhone}=require("./enrollment");const {publicAddress,extractCourses,extractScriptCourses,previewImport,fetchPage}=require("./website-courses");

test("roll numbers, real DOBs, and international WhatsApp numbers are normalized",()=>{
  assert.equal(normalizeRoll(" ca-001 "),"CA-001");assert.equal(normalizePhone("+91 98765 43210"),"919876543210");
  assert.deepEqual(normalizeDob("2004-03-05"),{iso:"2004-03-05",password:"05032004"});assert.equal(normalizeDob("05032004").iso,"2004-03-05");
  for(const dob of ["31022004","2004-02-30","00000000","2999-01-01","010120","2000/01/01"])assert.throws(()=>normalizeDob(dob));
  assert.throws(()=>normalizePhone("someone@example.com"));assert.throws(()=>normalizeRoll({$ne:null}));
});
test("website extraction reads structured/React data without executing scripts or trusting local URLs",async()=>{
  const html='<h1>Our academy</h1><script type="application/ld+json">{"@type":"Course","name":"Python Programming"}</script>';
  assert.deepEqual(extractCourses(html,"https://academy.example/").names,["Python Programming"]);
  const code='globalThis.WEBSITE_EXECUTED=true; const courses=[{title:"C, C++ & Python Programming Course",duration:"3 Months",category:"programming",syllabus:[{title:"C, C++, Python",topics:["Loops"]}]}];';
  const courses=extractScriptCourses(code,require("./subjects"));assert.equal(courses.length,1);assert.deepEqual(new Set(courses[0].subjectIds),new Set(["c","cpp","python"]));assert.equal(globalThis.WEBSITE_EXECUTED,undefined);
  const result=await previewImport("https://academy.example/",require("./subjects"),async(url,_redirects,kind)=>({url,html:kind==="script"?code:'<script src="/static/main.js"></script>'}));assert.equal(result.courses.length,1);assert.equal(result.scriptResourcesRead,1);
  for(const ip of ["127.0.0.1","10.0.0.1","172.16.0.1","192.168.1.2","169.254.169.254","::1","::ffff:127.0.0.1","fc00::1"])assert.equal(publicAddress(ip),false,ip);
  assert.equal(publicAddress("8.8.8.8"),true);assert.equal(publicAddress("2606:4700:4700::1111"),true);
  for(const url of ["http://localhost/","http://127.0.0.1/","http://[::1]/","https://name:password@academy.example/","file:///etc/passwd"])await assert.rejects(()=>fetchPage(url));
});

test("admin enrollment, scoped learning, course import, and WhatsApp preparation",async t=>{
  const dbName="coderz_enrollment_test_"+randomUUID().replaceAll("-","");let server;
  t.after(async()=>{delete app.locals.fetchAcademyPage;delete app.locals.whatsappFetch;if(server)await new Promise(resolve=>server.close(resolve));if(mongoose.connection.name===dbName&&dbName.startsWith("coderz_enrollment_test_"))await mongoose.connection.dropDatabase();await mongoose.disconnect();});
  await mongoose.connect("mongodb://127.0.0.1:27017",{dbName,serverSelectionTimeoutMS:5000});await Promise.all([User.init(),EnrollmentCourse.init(),MessageLog.init(),AppSetting.init()]);
  server=app.listen(0,"127.0.0.1");await new Promise(resolve=>server.once("listening",resolve));const base=`http://127.0.0.1:${server.address().port}/api`;
  async function req(path,body,session){const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(session?{Cookie:session.cookie,"X-CSRF-Token":session.csrf}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return{status:response.status,data:await response.json(),cookie:response.headers.get("set-cookie")};}
  const session=result=>({cookie:result.cookie.split(";")[0],csrf:result.data.csrfToken,user:result.data.user});
  const admin=session(await req("/auth/setup",{name:"Owner",email:"owner@academy.example",password:"Admin-test-password-123",setupCode:process.env.ADMIN_SETUP_CODE}));
  const q=Array.from({length:10},(_,i)=>({topic:"Concepts",difficulty:"Easy",prompt:`Question ${i}`,options:["Correct","Wrong","Other","None"],correctIndex:0,explanation:"The first answer is correct."}));
  const modules=await Module.create([...[1,2].map(order=>({subjectId:"python",slug:`enroll-python-${order}`,title:`Python ${order}`,order,duration:"10 min",summary:"Lesson",objectives:[],notes:[],example:{title:"Example",code:"print(1)",explanation:"One"},questions:q})),...['c','cpp','java'].map(id=>({subjectId:id,slug:`enroll-${id}`,title:id,order:1,duration:"10 min",summary:"Lesson",questions:q}))]);
  const [py1,py2]=modules;let course,student,studentId,attempt,practice;
  await t.test("admin customizes a course using existing banks and explicit module selections",async()=>{
    const created=await req("/admin/enrollment-courses",{name:"Certification in Advanced Python Programming",subjectIds:["c","cpp","python"],moduleRules:[{subjectId:"python",moduleIds:[String(py2._id)]}]},admin);assert.equal(created.status,201);course=created.data;
    assert.equal((await req("/admin/enrollment-courses",{name:"Bad subject",subjectIds:["missing"]},admin)).status,400);
    assert.equal((await req("/admin/enrollment-courses",{name:"Bad rule",subjectIds:["python"],moduleRules:[{subjectId:"python",moduleIds:[String(modules[2]._id)]}]},admin)).status,400);
  });
  await t.test("admin registration creates DOB credentials and prepares a welcome without sending it",async()=>{
    let externalCalls=0;app.locals.whatsappFetch=async()=>{externalCalls++;throw Error("Must not be called in prepared mode");};
    const result=await req("/admin/enrollments",{name:"Asha",rollNo:" ca-001 ",dob:"2004-03-05",whatsappNumber:"+91 9876543210",whatsappOptIn:true,courseIds:[course._id],sendWelcome:true,role:"admin"},admin);assert.equal(result.status,201);studentId=result.data.student.id;
    assert.equal(result.data.student.rollNo,"CA-001");assert.equal(result.data.welcome.status,"prepared");assert.match(result.data.welcome.text,/05032004/);assert.match(result.data.welcome.url,/^https:\/\/wa.me\/919876543210\?text=/);assert.equal(externalCalls,0);
    const stored=await User.findById(studentId).select("+passwordHash +encryptedDob").lean();assert.equal(stored.role,"student");assert.ok(!stored.passwordHash.includes("05032004"));assert.ok(!stored.encryptedDob.includes("2004-03-05"));
    const logs=JSON.stringify(await MessageLog.find().lean());assert.ok(!logs.includes("05032004"));assert.ok(!logs.includes("2004-03-05"));
    assert.equal((await req("/auth/register",{name:"Self register"})).status,403);
    assert.equal((await req("/auth/login",{rollNo:"CA-001",dob:"06032004"})).status,401);
    const login=await req("/auth/login",{rollNo:"ca-001",dob:"05032004",role:"student"});assert.equal(login.status,200);student=session(login);
    assert.equal((await req("/admin/enrollments",{name:"Not allowed"},student)).status,403);
  });
  await t.test("only assigned subjects and selected modules are discoverable and direct hidden URLs are denied",async()=>{
    assert.deepEqual(new Set((await req("/subjects",undefined,student)).data.map(s=>s.id)),new Set(["c","cpp","python"]));
    const groups=(await req("/groups",undefined,student)).data;assert.ok(groups.some(g=>g.isEnrollment&&g.title===course.name));
    assert.equal((await req("/subjects/java",undefined,student)).status,404);
    assert.equal((await req("/subjects/python",undefined,student)).data.locked,true);
    await Attempt.create(modules.filter(m=>["c","cpp"].includes(m.subjectId)).map(m=>({studentId:student.user.studentId,moduleId:m._id,status:"submitted",score:100,passed:true,submittedAt:new Date()})));
    const python=(await req("/subjects/python",undefined,student)).data;assert.equal(python.modules.length,1);assert.equal(python.modules[0].id,String(py2._id));assert.equal(python.modules[0].status,"available");
    assert.equal((await req(`/modules/${py1._id}`,undefined,student)).status,404);
    assert.equal((await req(`/modules/${py1._id}/attempts`,{},student)).status,404);
    attempt=(await req(`/modules/${py2._id}/attempts`,{},student)).data;
    practice=(await req("/practice/daily",{subjectId:"python"},student)).data;assert.ok(practice.questions.every(q=>q.moduleId!==String(py1._id)));
  });
  await t.test("removing a subject blocks old attempts and practice snapshots; adding Java changes visibility immediately",async()=>{
    const saved=await req(`/admin/enrollment-courses/${course._id}/save`,{name:course.name,subjectIds:["c","cpp","java"],moduleRules:[]},admin);assert.equal(saved.status,200);
    assert.equal((await req(`/modules/${py2._id}`,undefined,student)).status,404);
    assert.equal((await req(`/attempts/${attempt.attemptId}/check`,{questionId:attempt.questions[0].id,selectedIndex:0},student)).status,403);
    assert.equal((await req(`/attempts/${attempt.attemptId}/submit`,{answers:[]},student)).status,403);
    assert.equal((await req(`/practice/${practice.id}`,undefined,student)).status,403);
    assert.equal((await req(`/practice/${practice.id}/check`,{questionId:practice.questions[0].id,selectedIndex:0},student)).status,403);
    assert.equal((await req(`/practice/${practice.id}/finish`,{},student)).status,403);
    assert.equal((await req("/practice/daily",{subjectId:"c"},student)).status,409);
    const plan=(await req("/learning-plan?subjectId=c",undefined,student)).data;assert.equal(plan.daily.session,null);assert.equal(plan.daily.unavailable,true);
    assert.deepEqual(new Set((await req("/subjects",undefined,student)).data.map(s=>s.id)),new Set(["c","cpp","java"]));
    assert.equal(await Attempt.countDocuments({_id:attempt.attemptId}),1);assert.equal(await PracticeSession.countDocuments({_id:practice.id}),1);
    await req(`/admin/enrollment-courses/${course._id}/save`,{name:course.name,subjectIds:["c","cpp","python","java"],moduleRules:[]},admin);
  });
  await t.test("activity and inactivity use login/learning, and admin messages do not mark a student active",async()=>{
    const active=await User.findById(studentId).lean();assert.ok(active.lastActiveAt);
    const past=new Date(Date.now()-12*86400000);await Attempt.updateMany({studentId:student.user.studentId,status:"submitted"},{$set:{submittedAt:past}},{timestamps:false});await User.updateOne({_id:studentId},{$set:{lastActiveAt:past,lastLoginAt:past}});await PracticeSession.updateOne({_id:practice.id},{$set:{updatedAt:past}},{timestamps:false});
    const list=await req("/admin/enrolled-students?inactiveDays=7",undefined,admin);assert.equal(list.data.students.find(s=>s.id===studentId).inactive,true);
    const reminder=await req(`/admin/students/${studentId}/whatsapp`,{kind:"reminder"},admin);assert.equal(reminder.data.status,"prepared");assert.ok(!reminder.data.text.includes("05032004"));
    assert.equal((await User.findById(studentId)).lastActiveAt.getTime(),past.getTime());
    assert.equal((await req("/admin/enrolled-students?inactiveDays=0",undefined,admin)).status,400);
  });
  await t.test("enrollment edits keep account history, reset sessions after a DOB change, and reject duplicate rolls",async()=>{
    const form={name:"Asha Updated",rollNo:"CA-001",dob:"2004-03-06",whatsappNumber:"+919876543210",whatsappOptIn:true,courseIds:[course._id]};
    assert.equal((await req(`/admin/enrollments/${studentId}/save`,form,admin)).status,200);assert.equal((await req("/subjects",undefined,student)).status,401);
    assert.equal((await req("/auth/login",{rollNo:"CA-001",dob:"05032004"})).status,401);student=session(await req("/auth/login",{rollNo:"CA-001",dob:"06032004"}));
    assert.equal(await Attempt.countDocuments({_id:attempt.attemptId,studentId:student.user.studentId}),1);
    assert.equal((await req("/admin/enrollments",{...form,name:"Duplicate"},admin)).status,409);
    assert.equal((await req("/admin/enrollments",{...form,rollNo:"OTHER",courseIds:[],sendWelcome:false},admin)).status,400);
  });
  await t.test("archiving hides a course without deleting grades; restoring reinstates access",async()=>{
    assert.equal((await req(`/admin/enrollment-courses/${course._id}/archive`,{},admin)).status,200);assert.equal((await req("/subjects",undefined,student)).data.length,0);
    assert.equal((await req(`/admin/enrollment-courses/${course._id}/restore`,{},admin)).status,200);assert.equal((await req("/subjects",undefined,student)).data.length,4);assert.equal(await Attempt.countDocuments({_id:attempt.attemptId}),1);
  });
  await t.test("website import is admin-only, insert-only, and keeps unmapped programs unavailable for enrollment",async()=>{
    app.locals.fetchAcademyPage=async(url)=>({url,html:'<script type="application/ld+json">{"@graph":[{"@type":"Course","name":"Python Course"},{"@type":"Course","name":"Graphic Design"}]}</script>'});
    assert.equal((await req("/admin/website-courses/preview",{url:"https://academy.example/"},student)).status,403);
    const preview=await req("/admin/website-courses/preview",{url:"https://academy.example/"},admin);assert.equal(preview.data.courses.length,2);
    const imported=await req("/admin/website-courses/import",{courses:preview.data.courses},admin);assert.equal(imported.status,200);assert.equal(imported.data.added,2);assert.equal(imported.data.pending,1);
    assert.equal((await req("/admin/website-courses/import",{courses:preview.data.courses},admin)).data.skipped,2);
    const pythonImported=await EnrollmentCourse.findOne({name:"Python Course"});
    await req(`/admin/enrollment-courses/${pythonImported._id}/save`,{name:"Renamed Python Path",subjectIds:["python"],moduleRules:[]},admin);
    assert.equal((await req("/admin/website-courses/import",{courses:preview.data.courses},admin)).data.skipped,2);
    assert.equal(await EnrollmentCourse.countDocuments({importKey:pythonImported.importKey}),1);
    const pending=await EnrollmentCourse.findOne({name:"Graphic Design"});assert.equal(pending.needsMapping,true);
    assert.equal((await req("/admin/enrollments",{name:"No bank",rollNo:"UNMAPPED",dob:"2000-01-01",whatsappNumber:"+919876543210",courseIds:[String(pending._id)],sendWelcome:false},admin)).status,400);
    assert.equal((await req("/admin/enrollment-options",undefined,student)).status,403);
  });
  await t.test("editable manual templates support optional app links and never call the provider",async()=>{
    let calls=0;app.locals.whatsappFetch=async()=>{calls++;throw Error("No network in helper mode");};
    const form={mode:"link",loginUrl:"https://learn.academy.example/",inactiveDays:5,appName:"Coderz LearnHub",playStoreUrl:"",welcomeText:"Hi {name} / {courses}\n{rollNo} / {password}\n{appName}: {loginUrl}\n{appDownload}",reminderText:"Hi {name}, {passedModules} passed, {inactiveDays} days. {loginUrl}\n{appDownload}"};
    assert.equal((await req("/admin/whatsapp-settings",{...form,reminderText:"{password}"},admin)).status,400);
    assert.equal((await req("/admin/whatsapp-settings",{...form,welcomeText:"{unknown}"},admin)).status,400);
    assert.equal((await req("/admin/whatsapp-settings",{...form,playStoreUrl:"javascript:alert(1)"},admin)).status,400);
    assert.equal((await req("/admin/whatsapp-settings",form,student)).status,403);
    const saved=await req("/admin/whatsapp-settings",form,admin);assert.equal(saved.status,200);assert.equal(saved.data.welcomeText,form.welcomeText);
    const welcome=await req(`/admin/students/${studentId}/whatsapp`,{kind:"welcome",send:true},admin);assert.equal(welcome.data.status,"prepared");assert.match(welcome.data.text,/CA-001/);assert.match(welcome.data.text,/06032004/);assert.ok(!welcome.data.text.includes("Download"));assert.equal(welcome.data.phone,"919876543210");const web=new URL(welcome.data.webUrl);assert.equal(web.origin,"https://web.whatsapp.com");assert.equal(web.searchParams.get("phone"),welcome.data.phone);assert.equal(web.searchParams.get("text"),welcome.data.text);
    await req("/admin/whatsapp-settings",{...form,playStoreUrl:"https://play.google.com/store/apps/details?id=example.fixture"},admin);
    const reminder=await req(`/admin/students/${studentId}/whatsapp`,{kind:"reminder"},admin);assert.equal(reminder.status,200);assert.match(reminder.data.text,/Download Coderz LearnHub/);assert.ok(!reminder.data.text.includes("06032004"));assert.equal(calls,0);
    const logs=await MessageLog.find({userId:studentId}).lean();assert.ok(!JSON.stringify(logs).includes("06032004"));
  });
  await t.test("optional provider sends require consent, hide tokens, and are idempotent; no real messages are sent in tests",async()=>{
    const token="test-whatsapp-access-token-not-real";const config=await req("/admin/whatsapp-settings",{mode:"cloud",loginUrl:"https://learn.academy.example/",inactiveDays:7,apiVersion:"v23.0",phoneNumberId:"123456789",welcomeTemplate:"student_enrollment",reminderTemplate:"study_reminder",language:"en_US",accessToken:token,autoWelcome:false},admin);assert.equal(config.status,200);assert.ok(!JSON.stringify(config.data).includes(token));
    let calls=0;app.locals.whatsappFetch=async(url,options)=>{calls++;assert.match(url,/^https:\/\/graph.facebook.com\//);const data=JSON.parse(options.body);assert.equal(data.type,"template");assert.equal(data.template.components[0].parameters.length,5);return{ok:true,json:async()=>({messages:[{id:"wamid.fixture"}]})};};
    const sent=await req(`/admin/students/${studentId}/whatsapp`,{kind:"welcome",send:true},admin);assert.equal(sent.data.status,"accepted");assert.match(sent.data.notice,/not been confirmed/);
    assert.equal((await req(`/admin/students/${studentId}/whatsapp`,{kind:"welcome",send:true},admin)).data.status,"accepted");assert.equal(calls,1);
    await User.updateOne({_id:studentId},{$set:{whatsappOptIn:false}});assert.equal((await req(`/admin/students/${studentId}/whatsapp`,{kind:"welcome",send:true},admin)).status,400);assert.equal(calls,1);
    assert.equal((await req(`/admin/students/${studentId}/messages`,undefined,student)).status,403);
    const settings=await AppSetting.findOne({name:"whatsapp"}).lean();assert.ok(!settings.encryptedKey.includes(token));
  });
  await t.test("opening a specific enrollment keeps its module selection separate from another enrolled course",async()=>{
    const first=await EnrollmentCourse.create({name:"Python option A",nameKey:"python-option-a",subjectIds:["python"],moduleRules:[{subjectId:"python",moduleIds:[py1._id]}]});
    const second=await EnrollmentCourse.create({name:"Python option B",nameKey:"python-option-b",subjectIds:["python"],moduleRules:[{subjectId:"python",moduleIds:[py2._id]}]});
    await User.updateOne({_id:studentId},{$set:{courseIds:[first._id,second._id]}});
    const a=(await req(`/subjects/python?enrollmentCourseId=${first._id}`,undefined,student)).data;
    const b=(await req(`/subjects/python?enrollmentCourseId=${second._id}`,undefined,student)).data;
    assert.deepEqual(a.modules.map(m=>m.id),[String(py1._id)]);assert.deepEqual(b.modules.map(m=>m.id),[String(py2._id)]);
    assert.equal((await req(`/modules/${py2._id}?enrollmentCourseId=${first._id}`,undefined,student)).status,404);
    assert.equal((await req(`/modules/${py2._id}/attempts`,{enrollmentCourseId:String(first._id)},student)).status,404);
    assert.equal((await req(`/subjects/python?enrollmentCourseId=${new mongoose.Types.ObjectId()}`,undefined,student)).status,403);
    assert.equal((await req("/subjects/python?enrollmentCourseId=invalid",undefined,student)).status,400);
  });
  await t.test("the example course seed preserves customization, renaming, and archiving",async()=>{
    const {seedEnrollmentExample}=require("./enrollment");await seedEnrollmentExample();
    const example=await EnrollmentCourse.findOne({seedKey:"advanced-python-example"});assert.ok(example);
    await req(`/admin/enrollment-courses/${example._id}/save`,{name:"Our customized programming course",subjectIds:["python","java"],moduleRules:[]},admin);
    await req(`/admin/enrollment-courses/${example._id}/archive`,{},admin);
    await seedEnrollmentExample();
    const saved=await EnrollmentCourse.findById(example._id);assert.equal(saved.name,"Our customized programming course");assert.equal(saved.archived,true);assert.deepEqual([...saved.subjectIds],["python","java"]);assert.equal(await EnrollmentCourse.countDocuments({seedKey:"advanced-python-example"}),1);
  });
});
