const moduleContent = require("./module-content");
﻿const express=require("express");
const {CourseDraft,GeneratedCourse,Module,User,Attempt}=require("./models");
const {requireAdmin}=require("./auth");
const ai=require("./ai-generator");
const router=express.Router();router.use(requireAdmin);
router.use(require("./enrollment-admin").router);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const owned=(id,user)=>({_id:id,createdBy:user._id});
async function processDraft(id,generator=ai.generateContent){
  const draft=await CourseDraft.findById(id).lean();if(!draft || draft.status!=="generating")return;
  try{const result=await generator(draft);const content=ai.validateContent(result.content,draft.moduleCount,draft.questionCount);await CourseDraft.updateOne({_id:id,status:"generating"},{$set:{content,model:result.model,status:"ready",error:""},$inc:{__v:1}});}
  catch(error){await CourseDraft.updateOne({_id:id,status:"generating"},{$set:{status:"failed",error:error.status?error.message:"Generation failed. Please try again."},$inc:{__v:1}});}
}
async function publishDraft(id,user,version,catalog,insertModules=docs=>Module.insertMany(docs)){
  const draft=await CourseDraft.findOne(owned(id,user)).lean();if(!draft)throw fail("Draft not found.",404);
  if(draft.status==="published")return{subjectId:draft.publishedSubjectId};
  if(draft.status!=="ready" || draft.__v!==version)throw fail("The draft changed. Refresh before publishing.",409);
  const content=ai.validateContent(draft.content,draft.moduleCount,draft.questionCount);
  const publicationId="ai-"+String(draft._id);
  const subjectId=draft.targetSubjectId || publicationId;
  if(draft.targetSubjectId && !Object.hasOwn(catalog,subjectId))throw fail("The target subject is no longer available.",409);
  if(!draft.targetSubjectId && Object.values(catalog).some(c=>c.title.trim().toLowerCase()===content.title.trim().toLowerCase()))throw fail("A subject with this title already exists. Use a distinct title, or generate modules for the existing subject.",409);
  let locked;
  try{locked=await CourseDraft.findOneAndUpdate({...owned(id,user),status:"ready",__v:version},{$set:{status:"publishing",publishTarget:subjectId},$inc:{__v:1}},{new:true}).lean();}
  catch(error){if(error.code===11000)throw fail("Another draft is being published to this subject. Try again shortly.",409);throw error;}
  if(!locked)throw fail("This draft is already publishing or changed in another tab.",409);
  try{
    await GeneratedCourse.create({subjectId:publicationId,sourceDraftId:draft._id,title:content.title,description:content.description,badge:content.badge,groupId:draft.groupId,targetSubjectId:draft.targetSubjectId || undefined,state:"pending",createdBy:user._id});
    let offset=0;
    if(draft.targetSubjectId){const last=await moduleContent.findOne({subjectId}).sort({order:-1}).lean();offset=last?.order || 0;}
    await insertModules(content.modules.map((m,index)=>({subjectId,generatedCourseId:publicationId,slug:publicationId+"-lesson-"+(index+1),order:offset+index+1,title:m.title,summary:m.summary,duration:m.duration,objectives:m.objectives,notes:[...m.notes,"Practice: "+m.practiceTask],example:m.example,questions:m.questions})));
    // Only this final metadata flip makes all inserted modules visible to learners.
    await GeneratedCourse.updateOne({subjectId:publicationId,state:"pending"},{$set:{state:"published"}});
    await CourseDraft.updateOne({_id:id,status:"publishing"},{$set:{status:"published",publishedSubjectId:subjectId,error:""},$inc:{__v:1}});
    return{subjectId};
  }catch(error){
    const course=await GeneratedCourse.findOne({subjectId:publicationId}).lean();
    if(course?.state==="published"){
      await CourseDraft.updateOne({_id:id},{$set:{status:"published",publishedSubjectId:subjectId},$inc:{__v:1}});
      return{subjectId};
    }
    await Module.deleteMany({generatedCourseId:publicationId});await GeneratedCourse.deleteOne({subjectId:publicationId,state:"pending"});
    await CourseDraft.updateOne({_id:id,status:"publishing"},{$set:{status:"ready",error:"Publishing did not finish. Your draft is saved; try again."},$inc:{__v:1}});
    throw fail("Publishing did not finish. Your draft is saved; refresh and try again.",503);
  }
}
async function recoverInterruptedDrafts(){
  await CourseDraft.updateMany({status:"generating"},{$set:{status:"failed",error:"The server restarted before generation finished. Generate a new draft to try again."},$inc:{__v:1}});
  for(const draft of await CourseDraft.find({status:"publishing"}).lean()){
    const id="ai-"+String(draft._id);const course=await GeneratedCourse.findOne({subjectId:id}).lean();
    if(course?.state==="published")await CourseDraft.updateOne({_id:draft._id},{$set:{status:"published",publishedSubjectId:draft.targetSubjectId || id},$inc:{__v:1}});
    else{await Module.deleteMany({generatedCourseId:id});await GeneratedCourse.deleteOne({subjectId:id,state:"pending"});await CourseDraft.updateOne({_id:draft._id},{$set:{status:"ready",error:"Publishing was interrupted. Review and publish your saved draft again."},$inc:{__v:1}});}
  }
}
router.get("/overview",route(async(req,res)=>{
  const [students,attempts,drafts]=await Promise.all([User.countDocuments({role:"student"}),Attempt.countDocuments({status:"submitted"}),CourseDraft.countDocuments()]);
  res.json({students,attempts,drafts,courses:Object.keys(req.catalog).length});
}));
router.get("/courses",route(async(req,res)=>res.json({subjects:Object.values(req.catalog),groups:[...req.courseGroups,{id:"generated",title:"New Courses",subjectIds:[]}].filter((g,i,all)=>all.findIndex(x=>x.id===g.id)===i)})));
router.get("/courses/:subjectId",route(async(req,res)=>{
  if(!Object.hasOwn(req.catalog,req.params.subjectId))throw fail("Subject not found.",404);
  const modules=await moduleContent.find({...req.moduleFilter,subjectId:req.params.subjectId}).sort({order:1}).lean();
  res.json({subject:req.catalog[req.params.subjectId],modules});
}));
router.post("/modules/:moduleId/questions/:questionId",route(async(req,res)=>{
  const {isValidObjectId}=require("mongoose");
  if(!isValidObjectId(req.params.moduleId)||!isValidObjectId(req.params.questionId))throw fail("Question not found.",404);
  const {version,question}=req.body||{};
  if(!Number.isSafeInteger(version)||version<0)throw fail("Reload this subject before editing.",409);
  if(!question||typeof question!=="object"||Array.isArray(question))throw fail("Provide the question details.");
  const clean={};
  for(const [field,max] of [["topic",200],["prompt",12000],["explanation",8000]]){
    if(typeof question[field]!=="string"||!question[field].trim()||question[field].length>max)throw fail(`Enter ${field} using 1–${max} characters.`);
    clean[field]=question[field].trim();
  }
  if(!["Easy","Medium","Hard"].includes(question.difficulty))throw fail("Choose Easy, Medium or Hard difficulty.");
  clean.difficulty=question.difficulty;
  if(!Array.isArray(question.options)||question.options.length!==4||question.options.some(v=>typeof v!=="string"||!v.trim()||v.length>2000))throw fail("Enter four answer choices, each using 1–2000 characters.");
  clean.options=question.options.map(v=>v.trim());clean.correctIndex=question.correctIndex;
  const issues=require("./question-quality").questionIssues(clean);if(issues.length)throw fail(issues.join(". "));
  const module=await moduleContent.findOne({$and:[req.moduleFilter,{_id:req.params.moduleId}]}).lean();
  if(!module||!module.questions.some(q=>String(q._id)===req.params.questionId))throw fail("Question not found.",404);
  if(module.questions.some(q=>String(q._id)!==req.params.questionId&&q.prompt.trim().toLowerCase()===clean.prompt.toLowerCase()))throw fail("Another question in this module already uses that prompt.");
  const revision=version===0?{$or:[{__v:0},{__v:{$exists:false}}]}:{__v:version};
  const fields=Object.fromEntries(Object.entries(clean).map(([key,value])=>[`questions.$.${key}`,value]));
  await moduleContent.ensureStored(module);
  const saved=await Module.findOneAndUpdate({$and:[req.moduleFilter,revision,{_id:module._id,"questions._id":req.params.questionId}]},{$set:fields,$inc:{__v:1}},{new:true,runValidators:true}).lean();
  if(!saved)throw fail("This module changed in another tab. Reload the subject and try again.",409);
  // Existing assessment and practice snapshots intentionally retain their original content and grades.
  res.json({question:saved.questions.find(q=>String(q._id)===req.params.questionId),version:saved.__v});
}));
router.get("/students",route(async(req,res)=>res.json(await require("./enrollment").listStudents())));
router.get("/students/:userId",route(async(req,res)=>{
  const user=await User.findOne({_id:req.params.userId,role:"student"}).lean();if(!user)throw fail("Student not found.",404);
  const attempts=await Attempt.find({studentId:user.studentId,status:"submitted"}).sort({submittedAt:-1}).limit(200).select("moduleId score passed submittedAt").lean();
  const modules=await moduleContent.find({_id:{$in:attempts.map(a=>a.moduleId)},...req.moduleFilter}).select("title subjectId").lean();
  const practical=await require("./models").Submission.find({studentId:user.studentId}).sort({updatedAt:-1}).lean();
  const assignedWork=await require("./models").Assignment.find({_id:{$in:practical.map(s=>s.assignmentId)}}).select("title maxScore kind").lean();
  res.json({name:user.name,email:user.email,attempts:attempts.map(a=>({...a,moduleTitle:modules.find(m=>String(m._id)===String(a.moduleId))?.title || "Previous module"})),coursework:practical.map(s=>{const a=assignedWork.find(a=>String(a._id)===String(s.assignmentId)),r=s.revisions.at(-1);return{id:String(s._id),title:a?.title||"Previous assignment",kind:a?.kind,status:s.status,maxScore:a?.maxScore,score:r?.score,feedback:r?.feedback,submittedAt:r?.submittedAt,revisions:s.revisions.length};})});
}));
router.get("/ai-settings",route(async(req,res)=>{const config=await ai.configuration();res.json({configured:Boolean(config.key),model:config.model,source:config.source});}));
router.post("/ai-settings",route(async(req,res)=>{await ai.saveConfiguration(req.body);const config=await ai.configuration();res.json({configured:Boolean(config.key),model:config.model,source:config.source});}));
router.get("/drafts",route(async(req,res)=>res.json(await CourseDraft.find({createdBy:req.user._id}).sort({createdAt:-1}).limit(50).select("topic status error publishedSubjectId createdAt updatedAt moduleCount questionCount targetSubjectId").lean())));
router.post("/drafts",route(async(req,res)=>{
  const topic=typeof req.body.topic==="string"?req.body.topic.trim():"";if(!topic || topic.length>2000)throw fail("Enter a topic or subject up to 2,000 characters.");
  const {moduleCount=5,questionCount=10,level="Beginner",groupId="generated",targetSubjectId}=req.body;
  if(!Number.isInteger(moduleCount)||moduleCount<1||moduleCount>5||![10,15,25].includes(questionCount)||!["Beginner","Intermediate","Advanced"].includes(level))throw fail("Choose 1–5 modules, 10/15/25 questions per module, and a supported learning level.");
  if(!req.courseGroups.some(g=>g.id===groupId) && groupId!=="generated")throw fail("Choose an available course group.");
  if(targetSubjectId!==undefined && targetSubjectId!=="" && (typeof targetSubjectId!=="string" || !Object.hasOwn(req.catalog,targetSubjectId)))throw fail("Choose an existing target subject.");
  const config=await ai.configuration();if(!config.key)throw fail("Connect an OpenAI API key in AI settings before generating a course.",503);
  if(await CourseDraft.exists({createdBy:req.user._id,status:"generating"}))throw fail("Your previous draft is still generating. Wait for it to finish.",409);
  let draft;
  try{draft=await CourseDraft.create({createdBy:req.user._id,topic,moduleCount,questionCount,level,groupId,targetSubjectId:targetSubjectId || undefined,status:"generating"});}
  catch(error){if(error.code===11000)throw fail("A draft is already generating for this admin. Wait for it to finish.",409);throw error;}
  res.status(202).json(draft);
  const generation=processDraft(draft._id,req.app.locals.generateCourse || ai.generateContent).catch(()=>CourseDraft.updateOne({_id:draft._id,status:"generating"},{$set:{status:"failed",error:"Generation was interrupted. Try again."}}).catch(()=>{}));
  req.app.locals.waitUntil?.(generation);
}));
router.get("/drafts/:draftId",route(async(req,res)=>{const draft=await CourseDraft.findOne(owned(req.params.draftId,req.user)).lean();if(!draft)throw fail("Draft not found.",404);res.json(draft);}));
router.post("/drafts/:draftId/save",route(async(req,res)=>{
  const draft=await CourseDraft.findOne(owned(req.params.draftId,req.user)).lean();if(!draft)throw fail("Draft not found.",404);
  if(draft.status!=="ready" || !Number.isInteger(req.body.version))throw fail("Only a ready draft can be edited. Refresh to see its current state.",409);
  const content=ai.validateContent(req.body.content,draft.moduleCount,draft.questionCount);
  const saved=await CourseDraft.findOneAndUpdate({...owned(draft._id,req.user),status:"ready",__v:req.body.version},{$set:{content,error:""},$inc:{__v:1}},{new:true}).lean();
  if(!saved)throw fail("Someone changed this draft. Refresh before saving.",409);res.json(saved);
}));
router.post("/drafts/:draftId/publish",route(async(req,res)=>{
  if(!Number.isInteger(req.body.version))throw fail("Send the current draft version.");
  res.json(await publishDraft(req.params.draftId,req.user,req.body.version,req.catalog));
}));
module.exports={router,processDraft,publishDraft,recoverInterruptedDrafts};
