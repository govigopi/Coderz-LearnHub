const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{randomUUID,createHash}=require('node:crypto');
const lessons=require('./syntax-modules');
const run=(command,args,env=process.env)=>{const r=spawnSync(command,args,{encoding:'utf8',timeout:60000,env});assert.equal(r.status,0,r.stderr||String(r.error));return r.stdout.replaceAll('\r\n','\n');};
test('four syntax modules have 25 standalone questions with matching selected repairs',()=>{
 assert.deepEqual(lessons.map(m=>m.subjectId),['c','cpp','python','java']);
 for(const m of lessons){assert.equal(m.order,7);assert.equal(m.questions.length,25);assert.equal(new Set(m.questions.map(q=>q.prompt)).size,25);
  for(const [i,q]of m.questions.entries()){assert.deepEqual(require('./question-quality').questionIssues(q),[]);assert.equal(new Set(q.options).size,4);assert.ok(q.topic.startsWith('Syntax: '));const source=q.prompt.split(/```[^\n]*\n/)[1].split('```')[0];assert.equal(source.split('__SYNTAX__').length,2);assert.equal(source.replace('__SYNTAX__',q.options[q.correctIndex]),m.verificationCases[i].code);}
 }
});
for(const m of lessons)test(`${m.subjectId}: all 25 selected syntax completions run with their stated output`,()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'coderz-syntax-'+m.subjectId+'-'));
 try{
  const expected=m.verificationCases.map(c=>c.expectedOutput).join('');
  if(m.subjectId==='python'){
   const file=path.join(folder,'cases.py');fs.writeFileSync(file,m.verificationCases.map((c,i)=>`def case_${i}():\n${c.code.trimEnd().split('\n').map(line=>'    '+line).join('\n')}\ncase_${i}()\n`).join('\n'));assert.equal(run(process.env.PYTHON||'python',[file]),expected);
  }else if(m.subjectId==='java'){
   const file=path.join(folder,'SyntaxCases.java');const cases=m.verificationCases.map((c,i)=>c.code.replace(/^import[^\n]+\n/gm,'').replace('public class Main',`class Case${i}`));
   fs.writeFileSync(file,'import java.util.ArrayList;\n'+cases.join('\n')+'\npublic class SyntaxCases { public static void main(String[] args) {\n'+cases.map((_,i)=>`Case${i}.main(args);`).join('\n')+'\n}}');run(process.env.JAVAC||'javac',['--release','17','-Xlint:all','-Werror','-d',folder,file]);assert.equal(run(process.env.JAVA||'java',['-cp',folder,'SyntaxCases']),expected);
  }else{
   const c=m.subjectId==='c',compiler=(c?process.env.CC:process.env.CXX)||`C:/Program Files/CodeBlocks/MinGW/bin/${c?'gcc':'g++'}.exe`,includes=new Set();
   const cases=m.verificationCases.map((item,i)=>item.code.replace(/^#include[^\n]+/gm,line=>{includes.add(line);return '';}).replace(/\bBox\b/g,'Box'+i).replace(/\badd\b/g,'add_'+i).replace(/int main\((?:void)?\)/,`int case_${i}(void)`));
   const file=path.join(folder,c?'cases.c':'cases.cpp'),exe=path.join(folder,process.platform==='win32'?'cases.exe':'cases');fs.writeFileSync(file,[...includes].join('\n')+'\n'+cases.join('\n')+'\nint main(void) {\n'+cases.map((_,i)=>`if(case_${i}()!=0)return 1;`).join('\n')+'\nreturn 0;\n}');const env={...process.env,PATH:path.dirname(compiler)+path.delimiter+process.env.PATH};run(compiler,[c?'-std=c11':'-std=c++17','-Wall','-Wextra','-Werror','-pedantic',file,'-o',exe],env);assert.equal(run(exe,[],env),expected);
  }
 }finally{for(const name of fs.readdirSync(folder)){const file=path.join(folder,name);if(fs.lstatSync(file).isFile())fs.unlinkSync(file);}fs.rmdirSync(folder);}
});
test('syntax migration preserves module six, results, admin edits and pinned course rules',async()=>{
 const mongoose=require('mongoose'),{Module,Attempt,EnrollmentCourse}=require('./models'),{addSyntaxModules}=require('./migrations/add-syntax-modules');
 await mongoose.connect('mongodb://127.0.0.1:27017/coderz_syntax_append_'+randomUUID().replaceAll('-',''));
 try{
  const old=await Module.create(['c','cpp','python','java'].map(subjectId=>({subjectId,slug:subjectId+'-existing-six',title:'Existing module six',order:6,duration:'5 min',summary:'Admin content',questions:[{topic:'Edited',prompt:'Keep my edited question',options:['A','B','C','D'],correctIndex:0,explanation:'Keep my edited explanation'}]})));
  await Attempt.create({studentId:'existing',moduleId:old[0]._id,status:'submitted',score:100,passed:true,questionSnapshots:[{questionId:old[0].questions[0]._id,prompt:old[0].questions[0].prompt,options:old[0].questions[0].options,correctIndex:0,explanation:'Historical explanation'}]});
  await EnrollmentCourse.create({name:'Pinned course',nameKey:'pinned',subjectIds:['c'],moduleRules:[{subjectId:'c',moduleIds:[old[0]._id]}]});
  const occupied=await Module.create({subjectId:'java',slug:'custom-seven',title:'Custom existing seven',order:7,duration:'5 min',summary:'Preserve'});
  await assert.rejects(addSyntaxModules,/already occupied/);assert.equal(await Module.countDocuments(),5);await Module.deleteOne({_id:occupied._id});
  const digest=async()=>createHash('sha256').update(JSON.stringify(await Promise.all([Module.find({_id:{$in:old.map(m=>m._id)}}).sort({_id:1}).lean(),Attempt.find().lean(),EnrollmentCourse.find().lean()]))).digest('hex');
  const before=await digest(),first=await addSyntaxModules();assert.equal(first.filter(r=>r.inserted).length,4);assert.equal(await digest(),before);
  await Module.updateOne({_id:first[0].id},{$set:{'questions.0.explanation':'Admin edit after migration'}});
  const second=await addSyntaxModules();assert.ok(second.every(r=>!r.inserted));assert.deepEqual(second.map(r=>r.id),first.map(r=>r.id));assert.equal(await digest(),before);assert.equal((await Module.findById(first[0].id)).questions[0].explanation,'Admin edit after migration');assert.equal(await Module.countDocuments(),8);
 }finally{await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
