const moduleContent = require("./module-content");
const express=require("express");
const {Attempt}=require("./models");
const router=express.Router();
const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function publicAttempt(attempt){
 const answers=Object.fromEntries((attempt.draftAnswers||[]).map(a=>[String(a.questionId),a.selectedIndex]));
 const feedback={};
 for(const a of attempt.checkedAnswers||[]){const id=String(a.questionId),q=attempt.questionSnapshots.find(q=>String(q.questionId)===id);if(!q)continue;answers[id]=a.selectedIndex;feedback[id]={questionId:id,selectedIndex:a.selectedIndex,correct:a.isCorrect,correctIndex:q.correctIndex,correctAnswer:q.options[q.correctIndex],explanation:q.explanation};}
 return {attemptId:String(attempt._id),moduleId:String(attempt.moduleId),status:attempt.status,questions:attempt.questionSnapshots.map(q=>({id:String(q.questionId),topic:q.topic,prompt:q.prompt,options:q.options})),answers,feedback};
}
async function accessibleAttempt(req){const a=await Attempt.findOne({_id:req.params.attemptId,studentId:req.user.studentId});if(!a)throw fail("Assessment attempt not found.",404);if(!await moduleContent.exists({...req.moduleFilter,_id:a.moduleId}))throw fail("This module is no longer assigned to your account.",403);if(a.status!=="in_progress")throw fail("This assessment has already been submitted.",409);return a;}
router.get("/modules/:moduleId/active-attempt",route(async(req,res)=>{
 if(!await moduleContent.exists({...req.moduleFilter,_id:req.params.moduleId}))throw fail("Module not found.",404);
 const a=await Attempt.findOne({moduleId:req.params.moduleId,studentId:req.user.studentId,status:"in_progress"}).sort({updatedAt:-1});res.set("Cache-Control","no-store").json({attempt:a?publicAttempt(a):null});
}));
router.get("/attempts/:attemptId",route(async(req,res)=>res.set("Cache-Control","no-store").json(publicAttempt(await accessibleAttempt(req)))));
router.post("/attempts/:attemptId/save",route(async(req,res)=>{
 const a=await accessibleAttempt(req);if(!Array.isArray(req.body.answers)||req.body.answers.length>a.questionSnapshots.length)throw fail("Provide valid assessment selections.");
 const seen=new Set();const answers=req.body.answers.map(x=>{const q=a.questionSnapshots.find(q=>String(q.questionId)===x?.questionId);if(!q||seen.has(x.questionId)||!Number.isInteger(x.selectedIndex)||x.selectedIndex<0||x.selectedIndex>=q.options.length)throw fail("Provide one valid selection per question.");seen.add(x.questionId);const checked=a.checkedAnswers.find(c=>String(c.questionId)===x.questionId);if(checked&&checked.selectedIndex!==x.selectedIndex)throw fail("A checked answer cannot be changed.",409);return{questionId:q.questionId,selectedIndex:x.selectedIndex};});
 const saved=await Attempt.findOneAndUpdate({_id:a._id,status:"in_progress",__v:a.__v},{$set:{draftAnswers:answers},$inc:{__v:1}},{new:true,runValidators:true});if(!saved)throw fail("This assessment changed in another tab. Resume it again to load saved answers.",409);
 res.json(publicAttempt(saved));
}));
module.exports={router,publicAttempt};
