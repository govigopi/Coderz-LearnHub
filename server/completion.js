const moduleContent = require("./module-content");
const {courseAccess}=require('./course-locks');
function completionFor(courses,modules,passedIds,catalog,currentId){
 const passed=new Set(passedIds.map(String)),current=modules.find(m=>String(m._id)===String(currentId));if(!current||!passed.has(String(currentId)))return null;
 const access=courseAccess(courses,modules,passedIds,catalog);
 const course=courses.find(c=>access.byCourse[String(c._id)]?.moduleIds.includes(String(currentId)))||courses.find(c=>c.subjectIds.includes(current.subjectId));
 if(!course)return null;
 const selected=id=>{const rule=course.moduleRules?.find(r=>r.subjectId===id);return modules.filter(m=>m.subjectId===id&&(!rule||rule.moduleIds.some(x=>String(x)===String(m._id)))).sort((a,b)=>a.order-b.order||String(a._id).localeCompare(String(b._id)));};
 const own=selected(current.subjectId),subjectCompleted=own.length>0&&own.every(m=>passed.has(String(m._id)));
 const courseCompleted=course.subjectIds.every(id=>selected(id).length>0&&selected(id).every(m=>passed.has(String(m._id))));
 const allowed=new Set(access.byCourse[String(course._id)]?.moduleIds||[]);
 let next=own.find(m=>!passed.has(String(m._id))&&allowed.has(String(m._id)));
 if(!next&&subjectCompleted){const index=course.subjectIds.indexOf(current.subjectId);for(const id of course.subjectIds.slice(index+1)){next=selected(id).find(m=>!passed.has(String(m._id))&&allowed.has(String(m._id)));if(next)break;}}
 return {courseId:String(course._id),kind:courseCompleted?'course':subjectCompleted?'subject':'module',subjectCompleted,courseCompleted,moduleTitle:current.title,subjectTitle:catalog[current.subjectId]?.title||current.subjectId,courseTitle:course.name,passedModules:own.filter(m=>passed.has(String(m._id))).length,totalModules:own.length,next:next?{kind:next.subjectId===current.subjectId?'module':'subject',moduleId:String(next._id),subjectId:next.subjectId,title:next.title,subjectTitle:catalog[next.subjectId]?.title||next.subjectId,courseId:String(course._id)}:null};
}
async function loadCompletion(req,moduleId){const {Attempt,EnrollmentCourse}=require('./models');const courses=await EnrollmentCourse.find({_id:{$in:(req.courseGroups||[]).filter(g=>g.isEnrollment).map(g=>g.id.slice(9))}}).sort({sortOrder:1,name:1,_id:1}).lean();const [modules,passed]=await Promise.all([moduleContent.find(req.assignedModuleFilter||req.moduleFilter).select('subjectId order title').lean(),Attempt.distinct('moduleId',{studentId:req.user.studentId,status:'submitted',passed:true})]);return completionFor(courses,modules,passed,req.catalog,moduleId);}
module.exports={completionFor,loadCompletion};
