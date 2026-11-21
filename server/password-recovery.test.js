const {test}=require('node:test'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
process.env.ADMIN_RECOVERY_CODE='fixture-recovery-'+randomUUID();
const app=require('./app'),{User,LoginSession}=require('./models'),{hashPassword}=require('./auth');

test('admin recovery requires owner proof and revokes sessions',async t=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_password_recovery_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api/auth';
 try{
  const original='original-password-fixture',replacement='replacement-password-fixture';
  const admin=await User.create({name:'Admin',email:'recovery@fixture.example',role:'admin',studentId:'recovery-admin',passwordHash:await hashPassword(original)});
  const other=await User.create({name:'Other',email:'other@fixture.example',role:'admin',studentId:'recovery-other',passwordHash:await hashPassword(original)});
  await User.create({name:'Student',email:'student@fixture.example',role:'student',studentId:'recovery-student',passwordHash:await hashPassword(original)});
  const sessions=await LoginSession.create([admin,admin,other].map((u,i)=>({userId:u._id,tokenHash:String(i).repeat(64),csrfToken:'fixture-csrf',expiresAt:new Date(Date.now()+60000)})));
  const body={email:admin.email,recoveryCode:process.env.ADMIN_RECOVERY_CODE,newPassword:replacement,confirmPassword:replacement};
  async function reset(changes={},headers={}){const r=await fetch(base+'/reset-password',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({...body,...changes})});return{status:r.status,data:await r.json(),headers:r.headers};}
  async function login(password){return fetch(base+'/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:admin.email,password,role:'admin'})});}
  await t.test('untrusted origins cannot reset an account',async()=>assert.equal((await reset({}, {Origin:'https://untrusted.example'})).status,403));
  await t.test('invalid or missing owner proof leaves credentials intact',async()=>{
   for(const recoveryCode of ['wrong',''])assert.equal((await reset({recoveryCode})).status,403);
   assert.equal((await User.findById(admin._id).select('+passwordHash')).passwordHash,admin.passwordHash);
  });
  await t.test('unknown email and student accounts are rejected uniformly',async()=>{
   const missing=await reset({email:'missing@fixture.example'}),student=await reset({email:'student@fixture.example'});
   assert.equal(missing.status,403);assert.deepEqual(missing.data,student.data);assert.equal(student.status,403);
  });
  await t.test('password rules and confirmation are enforced',async()=>{
   assert.equal((await reset({newPassword:'short',confirmPassword:'short'})).status,400);
   assert.equal((await reset({confirmPassword:'does-not-match'})).status,400);
  });
  await t.test('successful reset hashes the password, revokes only target sessions, and requires sign-in',async()=>{
   const r=await reset();assert.equal(r.status,200);assert.equal(r.data.ok,true);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('set-cookie'),null);
   assert.ok(!JSON.stringify(r.data).includes(replacement));assert.ok(!JSON.stringify(r.data).includes(body.recoveryCode));
   assert.equal(await LoginSession.countDocuments({userId:admin._id}),0);assert.ok(await LoginSession.exists({_id:sessions[2]._id}));
   const saved=await User.findById(admin._id).select('+passwordHash');assert.notEqual(saved.passwordHash,replacement);assert.notEqual(saved.passwordHash,admin.passwordHash);
   assert.equal((await login(original)).status,401);assert.equal((await login(replacement)).status,200);
  });
  await t.test('recovery throttles attempts even when the email changes',async()=>{
   for(let i=0;i<3;i++)assert.equal((await reset({email:'vary'+i+'@fixture.example',recoveryCode:'wrong'})).status,403);
   assert.equal((await reset({email:'another@fixture.example'})).status,429);
  });
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
