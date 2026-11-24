const moduleContent = require("./module-content");
﻿const express=require("express");
const {Attempt,PracticeSession}=require("./models");
const router=express.Router();
const average=items=>items.length?Math.round(items.reduce((sum,item)=>sum+(item.score || 0),0)/items.length):null;
function summarize(modules,attempts,practice,catalog){
  const visible=new Set(modules.map(m=>String(m._id)));
  const assessments=attempts.filter(a=>visible.has(String(a.moduleId)));
  const sessions=practice.filter(p=>p.questionSnapshots.length && p.questionSnapshots.every(q=>visible.has(String(q.moduleId))));
  const subjects=new Map();
  const moduleById=new Map(modules.map(m=>[String(m._id),m]));
  for(const module of modules){
    const records=assessments.filter(a=>String(a.moduleId)===String(module._id));
    if(!subjects.has(module.subjectId))subjects.set(module.subjectId,{id:module.subjectId,title:catalog[module.subjectId]?.title || module.subjectId,modules:[]});
    subjects.get(module.subjectId).modules.push({id:String(module._id),title:module.title,order:module.order,attempts:records.length,passed:records.some(a=>a.passed),bestScore:records.length?Math.max(...records.map(a=>a.score || 0)):null,latestScore:records[0]?.score ?? null});
  }
  const rows=[...subjects.values()].map(subject=>{
    const ids=new Set(subject.modules.map(m=>m.id));const records=assessments.filter(a=>ids.has(String(a.moduleId)));const passedModules=subject.modules.filter(m=>m.passed).length;
    return{...subject,totalModules:subject.modules.length,passedModules,completionPercent:Math.round(100*passedModules/subject.modules.length),attemptCount:records.length,averageScore:average(records)};
  });
  const passedModules=rows.reduce((sum,s)=>sum+s.passedModules,0);
  return{
    totals:{modules:modules.length,passedModules,completionPercent:modules.length?Math.round(100*passedModules/modules.length):0,assessmentCount:assessments.length,averageScore:average(assessments),practiceSessions:sessions.length},
    subjects:rows,
    recentAssessments:assessments.slice(0,20).map(a=>{const m=moduleById.get(String(a.moduleId));return{id:String(a._id),moduleId:String(a.moduleId),moduleTitle:m.title,subjectId:m.subjectId,subjectTitle:catalog[m.subjectId]?.title || m.subjectId,score:a.score,passed:a.passed,submittedAt:a.submittedAt};}),
    recentPractice:sessions.slice(0,10).map(p=>({id:String(p._id),dayKey:p.dayKey,correctCount:p.correctCount,total:p.questionSnapshots.length,score:p.score,completedAt:p.completedAt})),
  };
}
function summarizeDashboard(modules,attempts,practice,catalog,pending,courses,lessonActivity=[],moduleLocks={},courseAccess={}){
  const progress=summarize(modules,attempts,practice,catalog);
  const byId=new Map(modules.map(m=>[String(m._id),m]));
  const pendingById=new Map();
  for(const attempt of pending){const id=String(attempt.moduleId);if(!pendingById.has(id)&&attempt.questionSnapshots?.length)pendingById.set(id,attempt);}
  const courseContains=(course,test)=>course.subjectIds.includes(test.subjectId)&&(!course.moduleRules?.some(r=>r.subjectId===test.subjectId)||course.moduleRules.find(r=>r.subjectId===test.subjectId).moduleIds.some(id=>String(id)===test.id));
  const tests=progress.subjects.flatMap(subject=>subject.modules.map((module,index)=>{
    const unlocked=Object.keys(courseAccess).length>0?!moduleLocks[module.id]:index===0||subject.modules[index-1].passed;
    const courseLocked=Boolean(moduleLocks[module.id]);
    const saved=!courseLocked&&(unlocked||module.passed)?pendingById.get(module.id):null;
    const latest=attempts.find(a=>String(a.moduleId)===module.id);
    const viewedAt=lessonActivity.find(a=>String(a.moduleId)===module.id)?.viewedAt||null;
    const test={...module,moduleId:module.id,subjectId:subject.id,subjectTitle:subject.title,status:courseLocked?"locked":module.passed?"passed":unlocked?(module.attempts?"retest":"available"):"locked",hasResume:Boolean(saved),questionsPerAttempt:Math.min(require("./assessment-policy").QUESTIONS_PER_ATTEMPT,byId.get(module.id).questions.length),savedQuestionCount:saved?.questionSnapshots.length||null,checkedCount:saved?new Set((saved.checkedAnswers||[]).map(a=>String(a.questionId))).size:0,savedAt:saved?.updatedAt||null,lessonViewedAt:viewedAt,lessonReady:Boolean(viewedAt&&(!latest||latest.passed||module.passed||new Date(viewedAt)>=new Date(latest.submittedAt))),nextModuleTitle:subject.modules[index+1]?.title||null};
    return{...test,lockReason:moduleLocks[module.id]||null,courseTitle:courses.find(course=>courseContains(course,test)&&(!courseAccess[String(course._id)]||courseAccess[String(course._id)].moduleIds.includes(test.id)))?.name||null};
  }));
  const ready=tests.filter(t=>!t.passed&&!t.hasResume&&t.status!=="locked").sort((a,b)=>Number(b.status==="retest")-Number(a.status==="retest"));
  const inProgress=tests.filter(t=>t.hasResume).sort((a,b)=>new Date(b.savedAt)-new Date(a.savedAt));
  const latest=progress.recentAssessments[0];
  const previous=latest?tests.find(t=>t.id===latest.moduleId):null;
  const sameSubjectNext=previous?.passed?ready.find(t=>t.subjectId===previous.subjectId&&t.order>previous.order):null;
  const suggested=inProgress[0]||(!previous?.passed?ready.find(t=>t.id===latest?.moduleId):null)||sameSubjectNext||ready[0];
  const recommendation=suggested?{...suggested,action:suggested.hasResume?(suggested.checkedCount===suggested.savedQuestionCount?"submit":"resume"):suggested.lessonReady?"test":"study",isRevision:!suggested.passed&&suggested.attempts>0,message:suggested.hasResume?"Your answers are saved. Continue from where you stopped.":suggested.lessonReady?"Your lesson is ready. Take the test when you feel prepared.":suggested.attempts?"Review this lesson before trying the test again.":sameSubjectNext?.id===suggested.id?(latest.passed?"Passed! Your next lesson is ready.":"Your best passing result is kept. Continue with your next lesson."):"Start with the lesson, then test what you learned."}:null;
  return{...progress,totals:{...progress.totals,remainingTests:tests.filter(t=>!t.passed).length,readyTests:ready.length,inProgressTests:inProgress.length,lockedTests:tests.filter(t=>t.status==="locked").length},inProgress,readyTests:ready,recommendation,
    courses:courses.map(course=>{const assigned=tests.filter(test=>courseContains(course,test));const passed=assigned.filter(t=>t.passed).length;return{id:"enrolled-"+String(course._id),title:course.name,subjects:new Set(assigned.map(t=>t.subjectId)).size,modules:assigned.length,passedModules:passed,completionPercent:assigned.length?Math.round(100*passed/assigned.length):0};})};
}
router.post("/modules/:moduleId/lesson-opened",async(req,res,next)=>{try{
  if(!require("mongoose").isValidObjectId(req.params.moduleId))return res.status(404).json({message:"Module not found."});
  const module=await moduleContent.findOne({...req.moduleFilter,_id:req.params.moduleId}).select("subjectId order").lean();if(!module)return res.status(404).json({message:"Module not found."});
  const visible=await moduleContent.find({...req.moduleFilter,subjectId:module.subjectId}).sort({order:1}).select("_id").lean();const index=visible.findIndex(m=>String(m._id)===String(module._id));
  if(index>0&&!await Attempt.exists({studentId:req.user.studentId,status:"submitted",passed:true,moduleId:{$in:[module._id,visible[index-1]._id]}}))return res.status(403).json({message:"Pass the previous module before opening this lesson."});
  const viewedAt=new Date(),filter={studentId:req.user.studentId,moduleId:module._id};
  try{await require("./models").LessonActivity.updateOne(filter,{$set:{viewedAt}},{upsert:true,runValidators:true});}catch(error){if(error.code!==11000)throw error;await require("./models").LessonActivity.updateOne(filter,{$set:{viewedAt}});}
  res.set("Cache-Control","no-store").json({ok:true,viewedAt});
}catch(error){next(error);}});
router.get(["/progress","/dashboard"],async(req,res,next)=>{try{
  const studentId=req.user.studentId;
  const dashboard=req.path==="/dashboard";
  const modules=await moduleContent.find(req.assignedModuleFilter||req.moduleFilter).sort({subjectId:1,order:1}).select(dashboard?"subjectId title order questions._id":"subjectId title order").lean();
  const [attempts,practice,pending,courses,lessonActivity]=await Promise.all([
    Attempt.find({studentId,status:"submitted",moduleId:{$in:modules.map(m=>m._id)}}).sort({submittedAt:-1,_id:-1}).select("moduleId score passed submittedAt").lean(),
    PracticeSession.find({studentId,status:"completed"}).sort({completedAt:-1,_id:-1}).select("questionSnapshots.moduleId correctCount score dayKey completedAt").lean(),
    dashboard?Attempt.find({studentId,status:"in_progress",moduleId:{$in:modules.map(m=>m._id)}}).sort({updatedAt:-1,_id:-1}).select("moduleId updatedAt questionSnapshots._id checkedAnswers.questionId").lean():[],
    dashboard?require("./models").EnrollmentCourse.find({_id:{$in:req.courseGroups.filter(g=>g.isEnrollment).map(g=>g.id.slice(9))}}).sort({sortOrder:1,name:1,_id:1}).lean():[],
    dashboard?require("./models").LessonActivity.find({studentId,moduleId:{$in:modules.map(m=>m._id)}}).select("moduleId viewedAt").lean():[],
  ]);
  res.set("Cache-Control","no-store").json(dashboard?summarizeDashboard(modules,attempts,practice,req.catalog,pending,courses,lessonActivity,req.moduleLocks,req.courseAccess):summarize(modules,attempts,practice,req.catalog));
}catch(error){next(error);}});
module.exports={router,summarize,summarizeDashboard};
