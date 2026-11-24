const moduleContent = require("./module-content");
﻿const express=require("express");
const {EnrollmentCourse,User,MessageLog,AppSetting}=require("./models");
const {requireAdmin}=require("./auth");
const enrollment=require("./enrollment"),whatsapp=require("./whatsapp");
const router=express.Router();router.use(requireAdmin,(req,res,next)=>{res.set("Cache-Control","no-store");next();});
const route=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
router.get("/enrollment-options",route(async(req,res)=>{
  const [courses,modules,website,config]=await Promise.all([EnrollmentCourse.find().sort({sortOrder:1,name:1,_id:1}).lean(),moduleContent.find(req.moduleFilter).sort({subjectId:1,order:1}).select("title subjectId order").lean(),AppSetting.findOne({name:"academy-website"}).lean(),whatsapp.configuration()]);
  res.json({subjects:Object.values(req.catalog),courses,modules,websiteUrl:website?.value?.url || "",whatsapp:whatsapp.publicConfiguration(config)});
}));
router.get("/enrollment-courses",route(async(req,res)=>res.json(await EnrollmentCourse.find({archived:{$ne:true}}).sort({sortOrder:1,name:1,_id:1}).lean())));
router.post("/enrollment-courses",route(async(req,res)=>{const value=await enrollment.validateCourse(req.body,req.catalog,req.moduleFilter);try{res.status(201).json(await EnrollmentCourse.create({...value,sourceUrl:typeof req.body.sourceUrl==="string"?req.body.sourceUrl.slice(0,2000):undefined}));}catch(error){if(error.code===11000)throw fail("A course with this name already exists. Edit that course instead.",409);throw error;}}));
router.post("/enrollment-courses/:courseId/save",route(async(req,res)=>{const value=await enrollment.validateCourse(req.body,req.catalog,req.moduleFilter);try{const course=await EnrollmentCourse.findOneAndUpdate({_id:req.params.courseId,archived:{$ne:true}},{$set:value},{new:true,runValidators:true});if(!course)throw fail("Course not found.",404);res.json(course);}catch(error){if(error.code===11000)throw fail("Another course already uses that name.",409);throw error;}}));
router.post("/enrollment-courses/:courseId/archive",route(async(req,res)=>{const course=await EnrollmentCourse.findByIdAndUpdate(req.params.courseId,{$set:{archived:true}},{new:true});if(!course)throw fail("Course not found.",404);res.json({ok:true});}));
router.post("/enrollment-courses/:courseId/restore",route(async(req,res)=>{const course=await EnrollmentCourse.findByIdAndUpdate(req.params.courseId,{$set:{archived:false}},{new:true});if(!course)throw fail("Course not found.",404);res.json({ok:true});}));
router.post("/website-courses/preview",route(async(req,res)=>{
  if(typeof req.body.url!=="string"||req.body.url.length>2000)throw fail("Enter the academy website URL.");
  const result=await require("./website-courses").previewImport(req.body.url,req.catalog,req.app.locals.fetchAcademyPage);
  await AppSetting.updateOne({name:"academy-website"},{$set:{value:{url:result.websiteUrl}}},{upsert:true});res.json(result);
}));
router.post("/website-courses/import",route(async(req,res)=>res.json(await require("./import-enrollment-courses").importCourses(req.body.courses,req.catalog,req.moduleFilter))));
router.get("/website-courses",route(async(req,res)=>res.json({url:(await AppSetting.findOne({name:"academy-website"}).lean())?.value?.url || ""})));
router.post("/enrollments",route(async(req,res)=>{
  const user=await enrollment.saveStudent(req.body);
  let welcome=null;
  if(req.body.sendWelcome!==false){try{const config=await whatsapp.configuration();welcome=await whatsapp.prepareOrSend(user._id,"welcome",req.user._id,{send:config.mode==="cloud"&&config.autoWelcome,fetcher:req.app.locals.whatsappFetch});}catch(error){welcome={status:"not_prepared",notice:error.status?error.message:"The student is registered, but the welcome message could not be prepared."};}}
  res.status(201).json({student:{id:String(user._id),name:user.name,rollNo:user.rollNo,whatsappNumber:user.whatsappNumber,courseIds:user.courseIds},welcome});
}));
router.post("/enrollments/:userId/save",route(async(req,res)=>{const user=await enrollment.saveStudent(req.body,req.params.userId);res.json({id:String(user._id),name:user.name,rollNo:user.rollNo});}));
router.get("/enrolled-students",route(async(req,res)=>{const config=await whatsapp.configuration();const days=req.query.inactiveDays===undefined?config.inactiveDays:Number(req.query.inactiveDays);if(!Number.isInteger(days)||days<1||days>365)throw fail("Choose an inactivity threshold from 1 to 365 days.");res.json({inactiveDays:days,students:await enrollment.listStudents(days)});}));
router.get("/storage-usage",route(async(req,res)=>res.json(await require("./storage-usage").storageUsage())));
router.post("/storage-compaction/preview",route(async(req,res)=>res.json(await require("./compact-history").compactHistory(require("mongoose").connection.db))));
router.post("/storage-compaction/apply",route(async(req,res)=>res.json(await require("./compact-history").compactHistory(require("mongoose").connection.db,{apply:true}))));
router.get("/whatsapp-settings",route(async(req,res)=>res.json(whatsapp.publicConfiguration(await whatsapp.configuration()))));
router.post("/whatsapp-settings",route(async(req,res)=>res.json(await whatsapp.saveConfiguration(req.body))));
router.post("/students/:userId/whatsapp",route(async(req,res)=>res.json(await whatsapp.prepareOrSend(req.params.userId,req.body.kind,req.user._id,{send:req.body.send===true,retry:req.body.retry===true,fetcher:req.app.locals.whatsappFetch}))));
router.get("/students/:userId/messages",route(async(req,res)=>res.json(await MessageLog.find({userId:req.params.userId}).sort({createdAt:-1}).limit(30).select("kind status error createdAt providerMessageId").lean())));
module.exports={router};
