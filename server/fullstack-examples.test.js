const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const {lessons}=require("./fullstack");
test("JavaScript, Node, Express, and MongoDB example fragments have valid JS syntax",()=>{
 for(const id of ["javascript","nodejs","express","mongodb"]){
  for(const lesson of lessons.filter(m=>m.subjectId===id)){
   assert.doesNotThrow(()=>new vm.Script(lesson.example.code),lesson.title);
  }
 }
 const expected=[["Pass"],["1,4,9","6"],["Asha"]];
 for(const [index,lesson] of lessons.filter(m=>m.subjectId==="javascript").slice(0,3).entries()){
  const output=[];
  vm.runInNewContext(lesson.example.code,{console:{log:value=>output.push(String(value))}},{timeout:1000});
  assert.deepEqual(output,expected[index]);
 }
});
test("React lesson components compile as JSX",()=>{
 const {transformSync}=require("esbuild");
 for(const lesson of lessons.filter(m=>m.subjectId==="react")){
  assert.doesNotThrow(()=>transformSync(lesson.example.code,{loader:"jsx",format:"cjs"}),lesson.title);
 }
});
