const {Module,Attempt,PracticeSession}=require('../models');
const lesson=require('../c-programming').find(m=>m.slug==='c-loops-and-repetition');
const oldPrompts=['What does the worked sum example print?','Which values does the worked example add?'];
async function updateQuestions(){
 const module=await Module.findOne({subjectId:'c',slug:lesson.slug}).lean();if(!module)return{moduleQuestions:0,activeAttempts:0,activePractice:0};
 const result={moduleQuestions:0,activeAttempts:0,activePractice:0};
 for(let index=0;index<oldPrompts.length;index++){
  const old=oldPrompts[index],updated=lesson.questions.find(q=>q.prompt.startsWith(index===0?'What is the output of the following C code?':'Which values are added to total'));
  const question=module.questions.find(q=>q.prompt===old||q.prompt===updated.prompt);if(!question)continue;
  const moduleWrite=await Module.updateOne({_id:module._id},{$set:{'questions.$[q].prompt':updated.prompt,'questions.$[q].explanation':updated.explanation}},{arrayFilters:[{'q._id':question._id}]});result.moduleQuestions+=moduleWrite.modifiedCount;
  const attempts=await Attempt.updateMany({moduleId:module._id,status:'in_progress',questionSnapshots:{$elemMatch:{questionId:question._id,prompt:old}}},{$set:{'questionSnapshots.$[q].prompt':updated.prompt,'questionSnapshots.$[q].explanation':updated.explanation},$inc:{__v:1}},{arrayFilters:[{'q.questionId':question._id,'q.prompt':old}]});result.activeAttempts+=attempts.modifiedCount;
  const practice=await PracticeSession.updateMany({status:'in_progress',questionSnapshots:{$elemMatch:{moduleId:module._id,questionId:question._id,prompt:old}}},{$set:{'questionSnapshots.$[q].prompt':updated.prompt,'questionSnapshots.$[q].explanation':updated.explanation},$inc:{__v:1}},{arrayFilters:[{'q.moduleId':module._id,'q.questionId':question._id,'q.prompt':old}]});result.activePractice+=practice.modifiedCount;
 }
 return result;
}
module.exports={updateQuestions};
if(require.main===module){const path=require('node:path');require('dotenv').config({path:path.resolve(__dirname,'../../.env')});const mongoose=require('mongoose');mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/coderz_assessment_portal').then(updateQuestions).then(result=>console.log(JSON.stringify(result))).catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());}
