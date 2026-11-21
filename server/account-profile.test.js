const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const app=require('./app'),{User,LoginSession,EnrollmentCourse,Batch}=require('./models'),{hashPassword}=require('./auth');
test('own account details include effective courses and fixed expiry without exposing credentials',async t=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_profile_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api';
 try{
  const direct=await EnrollmentCourse.create({name:'Direct course',nameKey:'direct',subjectIds:['c']}),inherited=await EnrollmentCourse.create({name:'Batch course',nameKey:'batch',subjectIds:['python']}),unrelated=await EnrollmentCourse.create({name:'Unrelated course',nameKey:'other',subjectIds:['java']});
  const learner=await User.create({name:'Profile learner',email:'profile@students.coderz.invalid',role:'student',studentId:'profile-learner',rollNo:'PROFILE001',whatsappNumber:'919876543210',courseIds:[direct._id],passwordHash:await hashPassword('01012000')});
  await Batch.create({name:'Learner batch',nameKey:'learner-batch',courseIds:[inherited._id],studentIds:[learner._id]});
  await User.create({name:'Other learner',email:'other-profile@fixture.example',role:'student',studentId:'other-profile',rollNo:'PROFILE002',courseIds:[unrelated._id],passwordHash:await hashPassword('01012000')});
  const r=await fetch(base+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'student',rollNo:'PROFILE001',dob:'01012000'})});const login=await r.json();const headers={Cookie:r.headers.get('set-cookie').split(';')[0],'X-CSRF-Token':login.csrfToken};
  await t.test('login expiry is seven days and current-session reads do not extend it',async()=>{
   const expiry=new Date(login.sessionExpiresAt).getTime();assert.ok(Math.abs(expiry-Date.now()-7*86400000)<10000);
   const me=await(await fetch(base+'/auth/me',{headers})).json();assert.equal(me.sessionExpiresAt,login.sessionExpiresAt);
  });
  await t.test('profile is private, own-account only, and omits password/DOB/session secrets',async()=>{
   assert.equal((await fetch(base+'/auth/profile')).status,401);
   const response=await fetch(base+'/auth/profile',{headers});assert.equal(response.headers.get('cache-control'),'no-store');const profile=await response.json();
   assert.equal(profile.name,learner.name);assert.equal(profile.rollNo,'PROFILE001');assert.equal(profile.email,null);assert.equal(profile.whatsappNumber,learner.whatsappNumber);
   assert.deepEqual(profile.courses.map(c=>c.name).sort(),['Batch course','Direct course']);assert.deepEqual(profile.batches,['Learner batch']);assert.equal(profile.sessionExpiresAt,login.sessionExpiresAt);
   for(const key of ['passwordHash','encryptedDob','csrfToken','tokenHash','dob','password'])assert.equal(profile[key],undefined);
   assert.equal((await fetch(base+'/auth/profile?studentId=other-profile',{headers})).status,403);
  });
  await t.test('expired sessions are rejected even before the MongoDB TTL cleanup runs',async()=>{
   await LoginSession.updateOne({userId:learner._id},{$set:{expiresAt:new Date(Date.now()-1000)}});
   assert.equal((await fetch(base+'/auth/profile',{headers})).status,401);assert.equal((await fetch(base+'/auth/me',{headers})).status,401);
  });
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
