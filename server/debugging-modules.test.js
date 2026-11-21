const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{randomUUID,createHash}=require('node:crypto');
const lessons=require('./debugging-modules');
const run=(cmd,args,env=process.env)=>{const r=spawnSync(cmd,args,{encoding:'utf8',timeout:60000,env});assert.equal(r.status,0,r.stderr||String(r.error));return r.stdout.replaceAll('\r\n','\n');};
const gcc=process.env.CC||'C:/Program Files/CodeBlocks/MinGW/bin/gcc.exe',cpp=process.env.CXX||'C:/Program Files/CodeBlocks/MinGW/bin/g++.exe';

test('four sixth modules contain complete, standalone debugging/missing-logic banks',()=>{
 assert.deepEqual(lessons.map(m=>m.subjectId),['c','cpp','python','java']);
 for(const lesson of lessons){
  assert.equal(lesson.order,6);assert.equal(lesson.questions.length,25);assert.equal(lesson.questions.filter(q=>q.topic.startsWith('Missing logic:')).length,13);
  assert.equal(lesson.questions.filter(q=>q.topic.startsWith('Debugging:')).length,12);
  for(const [i,q]of lesson.questions.entries()){
   assert.deepEqual(require('./question-quality').questionIssues(q),[]);assert.equal(new Set(q.options).size,4);
   let code=q.prompt.split(/```[^\n]*\n/)[1].split('```')[0];const answer=q.options[q.correctIndex];
   if(q.topic.startsWith('Missing logic:'))code=code.replace('__FIX__',answer);
   else{const bad=q.prompt.match(/replaces only `([^`]+)`/)[1];code=code.split('\n').map(line=>/\/\/ FIX|# FIX/.test(line)?line.replace(bad,answer).replace(/\s+(?:\/\/|#) FIX$/,''):line).join('\n');}
   assert.equal(code,lesson.verificationCases[i].code,q.topic);
  }
 }
});

for(const lesson of lessons)test(`${lesson.subjectId}: all 25 selected repairs execute with their explained output`,()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'coderz-debug-'+lesson.subjectId+'-'));
 try{
  const expected=lesson.verificationCases.map(c=>c.expectedOutput).join('');
  if(lesson.subjectId==='python'){
   const source=lesson.verificationCases.map((c,i)=>`def case_${i}():\n${c.code.trimEnd().split('\n').map(line=>'    '+line).join('\n')}\ncase_${i}()\n`).join('\n');
   const file=path.join(directory,'cases.py');fs.writeFileSync(file,source);assert.equal(run(process.env.PYTHON||'python',[file]),expected);
  }else if(lesson.subjectId==='java'){
   const definitions=lesson.verificationCases.map((c,i)=>c.code.replace(/^import[^\n]+\n/gm,'').replace('public class Main',`class Case${i}`));
   const source='import java.util.ArrayList;\n'+definitions.join('\n')+'\npublic class DebugCases { public static void main(String[] args) {\n'+lesson.verificationCases.map((_,i)=>`Case${i}.main(args);`).join('\n')+'\n}}\n';
   const file=path.join(directory,'DebugCases.java');fs.writeFileSync(file,source);run(process.env.JAVAC||'javac',['--release','17','-d',directory,file]);assert.equal(run(process.env.JAVA||'java',['-cp',directory,'DebugCases']),expected);
  }else{
   const c=lesson.subjectId==='c',compiler=c?gcc:cpp,includes=new Set();
   const definitions=lesson.verificationCases.map((item,i)=>item.code.replace(/^#include[^\n]+/gm,line=>{includes.add(line);return '';}).replace(/int main\((?:void)?\)/,`int case_${i}(void)`));
   const file=path.join(directory,c?'cases.c':'cases.cpp'),exe=path.join(directory,process.platform==='win32'?'cases.exe':'cases');
   fs.writeFileSync(file,[...includes].join('\n')+'\n'+definitions.join('\n')+'\nint main(void) {\n'+lesson.verificationCases.map((_,i)=>`if(case_${i}()!=0)return 1;`).join('\n')+'\nreturn 0;\n}\n');
   const env={...process.env,PATH:path.dirname(compiler)+path.delimiter+process.env.PATH};run(compiler,[c?'-std=c11':'-std=c++17','-Wall','-Wextra','-Werror','-pedantic',file,'-o',exe],env);assert.equal(run(exe,[],env),expected);
  }
 }finally{for(const name of fs.readdirSync(directory)){const file=path.join(directory,name);if(fs.lstatSync(file).isFile())fs.unlinkSync(file);}fs.rmdirSync(directory);}
});

test('append migration is idempotent and preserves existing IDs, admin edits, rules and results',async()=>{
 const mongoose=require('mongoose'),{Module,Attempt,EnrollmentCourse}=require('./models'),{addDebuggingModules}=require('./migrations/add-debugging-modules');
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_debug_append_'+randomUUID().replaceAll('-',''));
 try{
  const original=await Module.create({subjectId:'c',slug:'fixture-original',title:'Existing admin lesson',order:5,duration:'5 min',summary:'Keep this',questions:[{topic:'Edited',prompt:'Admin edited question',options:['A','B','C','D'],correctIndex:1,explanation:'Keep admin edits'}]});
  await Attempt.create({studentId:'existing',moduleId:original._id,status:'submitted',score:80,passed:true});
  await EnrollmentCourse.create({name:'Pinned course',nameKey:'pinned',subjectIds:['c'],moduleRules:[{subjectId:'c',moduleIds:[original._id]}]});
  const digest=async()=>createHash('sha256').update(JSON.stringify(await Promise.all([Module.findById(original._id).lean(),Attempt.find().lean(),EnrollmentCourse.find().lean()]))).digest('hex');
  const before=await digest(),first=await addDebuggingModules();assert.equal(first.filter(r=>r.inserted).length,4);assert.equal(await digest(),before);
  const newModule=await Module.findById(first[0].id);await Module.updateOne({_id:newModule._id},{$set:{'questions.0.explanation':'Admin edited sixth module'}});
  const second=await addDebuggingModules();assert.ok(second.every(r=>!r.inserted));assert.deepEqual(second.map(r=>r.id),first.map(r=>r.id));assert.equal(await Module.countDocuments(),5);
  assert.equal((await Module.findById(newModule._id)).questions[0].explanation,'Admin edited sixth module');assert.equal(await digest(),before);
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
