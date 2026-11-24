const moduleContent = require("./module-content");
﻿const builtins = require("./subjects");
const groups = require("./course-groups");
const { GeneratedCourse } = require("./models");
async function loadCatalog() {
  const generated=await GeneratedCourse.find({state:"published"}).lean();
  const subjects={...builtins};
  const courseGroups=groups.map(g=>({...g,subjectIds:[...g.subjectIds]}));
  courseGroups.push({id:"generated",title:"New Courses",description:"Courses created and published by your administrator.",subjectIds:[]});
  for(const course of generated){
    if(course.targetSubjectId)continue;
    subjects[course.subjectId]={id:course.subjectId,title:course.title,description:course.description,badge:course.badge,
      practiceTitle:"Practise this lesson",practiceDescription:"Complete the practice task in the lesson notes using the appropriate tools. Practical work is completed separately from the quiz.",practiceLabel:"Review lesson notes"};
    const group=courseGroups.find(g=>g.id===course.groupId) || courseGroups.find(g=>g.id==="generated");
    group.subjectIds.push(course.subjectId);
  }
  return {subjects,groups:courseGroups.filter(g=>g.id!=="generated" || g.subjectIds.length),moduleFilter:{$or:[{generatedCourseId:{$exists:false}},{generatedCourseId:{$in:generated.map(c=>c.subjectId)}}]}};
}
async function middleware(req,res,next){try{
  const catalog=await loadCatalog();
  if(req.user?.role==="student"){
    const batchCourses=await require("./models").Batch.distinct("courseIds",{studentIds:req.user._id,archived:{$ne:true}});
    let courses=await require("./models").EnrollmentCourse.find({_id:{$in:[...(req.user.courseIds || []),...batchCourses]},archived:{$ne:true},needsMapping:{$ne:true}}).sort({sortOrder:1,name:1,_id:1}).lean();
    const selected=req.method==="GET"?req.query.enrollmentCourseId:req.body?.enrollmentCourseId;
    if(selected!==undefined){
      if(typeof selected!=="string" || !/^[a-f0-9]{24}$/i.test(selected))return res.status(400).json({message:"Choose a valid enrolled course."});
      courses=courses.filter(c=>String(c._id)===selected);
      if(!courses.length)return res.status(403).json({message:"This course is not assigned to your account."});
    }
    const conditions=[];const allowed=new Set();
    for(const course of courses)for(const subjectId of course.subjectIds){allowed.add(subjectId);const rule=course.moduleRules?.find(r=>r.subjectId===subjectId);conditions.push(rule?{subjectId,_id:{$in:rule.moduleIds}}:{subjectId});}
    catalog.subjects=Object.fromEntries(Object.entries(catalog.subjects).filter(([id])=>allowed.has(id)));
    catalog.groups=catalog.groups.map(g=>({...g,subjectIds:g.subjectIds.filter(id=>allowed.has(id))})).filter(g=>g.subjectIds.length);
    catalog.groups.unshift(...courses.map(c=>({id:"enrolled-"+String(c._id),title:c.name,description:c.description || "Your assigned course",isEnrollment:true,subjectIds:c.subjectIds.filter(id=>Object.hasOwn(catalog.subjects,id))})).filter(c=>c.subjectIds.length));
    catalog.moduleFilter={$and:[catalog.moduleFilter,conditions.length?{$or:conditions}:{_id:{$in:[]}}]};
    req.assignedModuleFilter=catalog.moduleFilter;
    const [assigned,passed]=await Promise.all([
      moduleContent.find(catalog.moduleFilter).select("subjectId order title").lean(),
      require("./models").Attempt.distinct("moduleId",{studentId:req.user.studentId,status:"submitted",passed:true}),
    ]);
    const access=require("./course-locks").courseAccess(courses,assigned,passed,catalog.subjects);
    req.moduleLocks=access.moduleLocks;req.courseAccess=access.byCourse;
    catalog.subjects=Object.fromEntries(Object.entries(catalog.subjects).map(([id,subject])=>[id,{...subject,...access.subjectLocks[id]}]));
    catalog.groups=catalog.groups.map(group=>group.isEnrollment?{...group,subjectLocks:access.byCourse[group.id.slice(9)]?.subjectLocks||{}}:group);
    catalog.moduleFilter={$and:[catalog.moduleFilter,{_id:{$in:access.moduleIds}}]};

  }
  req.catalog=catalog.subjects;req.courseGroups=catalog.groups;req.moduleFilter=catalog.moduleFilter;const learning=req.path.match(/^\/modules\/([^/]+)(?:\/|$)/);if(learning&&req.moduleLocks?.[learning[1]])return res.status(403).json({message:req.moduleLocks[learning[1]]});next();
}catch(error){next(error);}}
module.exports={loadCatalog,middleware};
