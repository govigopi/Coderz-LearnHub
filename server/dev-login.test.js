const {test}=require('node:test');const assert=require('node:assert/strict');const mongoose=require('mongoose');const {randomUUID}=require('node:crypto');const app=require('./app');
test('development login and production shutdown',async()=>{
 const oldFlag=process.env.DEV_AUTO_LOGIN,oldEnv=process.env.NODE_ENV;
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_dev_login_test_'+randomUUID().replaceAll('-',''));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port+'/api/auth';
 async function login(role){return fetch(base+'/dev-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role})});}
 try{
 process.env.NODE_ENV='development';delete process.env.DEV_AUTO_LOGIN;assert.equal((await login('admin')).status,404);
 process.env.DEV_AUTO_LOGIN='true';assert.equal((await login('invalid')).status,400);
 const admin=await login('admin');assert.equal(admin.status,200);const cookie=admin.headers.get('set-cookie').split(';')[0];const a=await admin.json();assert.equal(a.user.role,'admin');assert.ok(a.csrfToken);assert.equal(a.user.studentId,'development-preview-admin');assert.equal((await (await fetch(base+'/status')).json()).setupRequired,true);
 const student=await login('student');assert.equal(student.status,200);const s=await student.json();assert.equal(s.user.role,'student');assert.equal(s.user.courseIds.length,1);
 assert.equal((await login('student')).status,200);assert.equal(await require('./models').User.countDocuments(),2);
 process.env.NODE_ENV='production';assert.equal((await login('admin')).status,404);assert.equal((await (await fetch(base+'/status')).json()).developmentAutoLogin,false);assert.equal((await fetch(base+'/me',{headers:{Cookie:cookie}})).status,401);
 process.env.NODE_ENV='development';process.env.DEV_AUTO_LOGIN='false';assert.equal((await fetch(base+'/me',{headers:{Cookie:cookie}})).status,401);
 }finally{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();if(oldFlag===undefined)delete process.env.DEV_AUTO_LOGIN;else process.env.DEV_AUTO_LOGIN=oldFlag;if(oldEnv===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldEnv;}
});
