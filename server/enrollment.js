const moduleContent = require("./module-content");
﻿const crypto = require("node:crypto");
const {User, EnrollmentCourse, Attempt, PracticeSession} = require("./models");
const {hashPassword,encrypt,decrypt}=require("./auth");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const nameKey=value=>value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
function normalizeRoll(value){if(typeof value!=="string")throw fail("Enter a roll number.");const roll=value.trim().toUpperCase();if(!/^[A-Z0-9][A-Z0-9/_-]{0,39}$/.test(roll))throw fail("Roll number must use 1–40 letters, digits, /, - or _.");return roll;}
function normalizeDob(value,now=new Date()){
  if(typeof value!=="string")throw fail("Enter a valid date of birth.");
  let iso;
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))iso=value;
  else if(/^\d{8}$/.test(value))iso=value.slice(4)+"-"+value.slice(2,4)+"-"+value.slice(0,2);
  else throw fail("Use a date of birth in DDMMYYYY format.");
  const date=new Date(iso+"T00:00:00Z");const today=now.toISOString().slice(0,10);
  if(Number.isNaN(date.getTime())||date.toISOString().slice(0,10)!==iso||iso>today||date.getUTCFullYear()<now.getUTCFullYear()-130)throw fail("Enter a real date of birth that is not in the future.");
  return{iso,password:iso.slice(8,10)+iso.slice(5,7)+iso.slice(0,4)};
}
function normalizePhone(value){if(typeof value!=="string"||!/^\+?[\d\s()-]+$/.test(value))throw fail("Enter a WhatsApp number including its country code.");const digits=value.replace(/[^\d]/g,"");if(!/^[1-9]\d{7,14}$/.test(digits))throw fail("Include the country code and use 8–15 digits for WhatsApp.");return digits;}
async function validateCourse(body,catalog,moduleFilter){
  const name=typeof body.name==="string"?body.name.trim():"";
  if(!name || name.length>160)throw fail("Enter a course name up to 160 characters.");
  if(!Array.isArray(body.subjectIds)||!body.subjectIds.length||body.subjectIds.length>100||new Set(body.subjectIds).size!==body.subjectIds.length||body.subjectIds.some(id=>typeof id!=="string"||!Object.hasOwn(catalog,id)))throw fail("Choose at least one available subject, without duplicates.");
  const rules=body.moduleRules || [];if(!Array.isArray(rules)||rules.length>body.subjectIds.length)throw fail("Choose valid module selections.");
  const seen=new Set();const moduleRules=[];
  for(const rule of rules){
    if(!rule || !body.subjectIds.includes(rule.subjectId)||seen.has(rule.subjectId)||!Array.isArray(rule.moduleIds)||!rule.moduleIds.length||rule.moduleIds.length>100||rule.moduleIds.some(id=>typeof id!=="string"||!/^[a-f0-9]{24}$/i.test(id))||new Set(rule.moduleIds).size!==rule.moduleIds.length)throw fail("Choose at least one valid module for each customized subject.");
    seen.add(rule.subjectId);
    const count=await moduleContent.countDocuments({...moduleFilter,subjectId:rule.subjectId,_id:{$in:rule.moduleIds}});
    if(count!==rule.moduleIds.length)throw fail("A selected module does not belong to this subject or is not published.");
    moduleRules.push({subjectId:rule.subjectId,moduleIds:rule.moduleIds});
  }
  const description=typeof body.description==="string"?body.description.trim():"";if(description.length>1000)throw fail("Course description is too long.");
  if(body.sortOrder!==undefined&&(!Number.isInteger(body.sortOrder)||body.sortOrder<1||body.sortOrder>9999))throw fail("Course display order must be a whole number from 1 to 9999.");
  return{name,nameKey:nameKey(name),description,subjectIds:body.subjectIds,moduleRules,needsMapping:false,...(body.sortOrder!==undefined?{sortOrder:body.sortOrder}:{})};
}
async function saveStudent(body,existingId){
  const existing=existingId?await User.findOne({_id:existingId,role:"student"}):null;
  if(existingId && !existing)throw fail("Student not found.",404);
  const name=typeof body.name==="string"?body.name.trim():"";if(!name||name.length>80)throw fail("Enter the student name.");
  const rollNo=normalizeRoll(body.rollNo);const whatsappNumber=normalizePhone(body.whatsappNumber);
  const courseIds=body.courseIds;
  if(!Array.isArray(courseIds)||(!existing && !courseIds.length)||courseIds.length>20||courseIds.some(id=>typeof id!=="string"||!/^[a-f0-9]{24}$/i.test(id))||new Set(courseIds).size!==courseIds.length)throw fail("Choose the student's course or courses.");
  if(await EnrollmentCourse.countDocuments({_id:{$in:courseIds},archived:{$ne:true},needsMapping:{$ne:true},"subjectIds.0":{$exists:true}})!==courseIds.length)throw fail("One of the assigned courses is unavailable.");
  let dob;if(body.dob)dob=normalizeDob(body.dob);else if(!existing?.rollNo)throw fail("Enter the student's date of birth.");
  const changes={name,rollNo,whatsappNumber,whatsappOptIn:body.whatsappOptIn===true,courseIds};
  if(dob){changes.passwordHash=await hashPassword(dob.password);changes.encryptedDob=encrypt(dob.iso);}
  try{
    let user;
    if(existing){user=await User.findByIdAndUpdate(existing._id,{$set:changes},{new:true,runValidators:true});if(dob || rollNo!==existing.rollNo)await require("./models").LoginSession.deleteMany({userId:user._id});}
    else {
      const legacy=body.legacyStudentId;
      if(legacy!==undefined && (typeof legacy!=="string"||!/^student-[a-f0-9-]{36}$/.test(legacy)))throw fail("Invalid previous browser identity.");
      user=await User.create({...changes,email:`student-${crypto.randomUUID()}@students.coderz.invalid`,role:"student",studentId:legacy || "user-"+crypto.randomUUID()});
    }
    return user;
  }catch(error){if(error.code===11000)throw fail("This roll number or prior learning identity is already registered. Edit that student's enrollment instead.",409);throw error;}
}
async function seedEnrollmentExample(){
  const seedKey="advanced-python-example";
  if(await EnrollmentCourse.exists({seedKey}))return;
  const existing=await EnrollmentCourse.findOne({nameKey:nameKey("Certification in Advanced Python Programming")});
  if(existing){await EnrollmentCourse.updateOne({_id:existing._id},{$set:{seedKey}});return;}
  try{await EnrollmentCourse.updateOne({seedKey},{$setOnInsert:{name:"Certification in Advanced Python Programming",nameKey:nameKey("Certification in Advanced Python Programming"),description:"C, C++, and Python. Customize the subjects and modules for your academy.",subjectIds:["c","cpp","python"],moduleRules:[],archived:false}},{upsert:true,runValidators:true});}catch(error){if(error.code!==11000)throw error;}
}

async function seedBuiltInEnrollmentCourses() {
  const available = new Set(await moduleContent.distinct("subjectId"));
  const subjects = Object.values(require("./subjects")).map(subject => ({
    seedKey: `builtin-subject-${subject.id}`,
    name: subject.title,
    description: subject.description,
    subjectIds: [subject.id],
  }));
  const tracks = require("./course-groups").filter(group => group.id !== "core").map(group => ({
    seedKey: `builtin-track-${group.id}`,
    name: group.title,
    description: group.description,
    subjectIds: group.subjectIds,
  }));
  const courses = [...subjects, ...tracks].filter(course => course.subjectIds.every(id => available.has(id)));
  const keys = courses.map(course => course.seedKey);
  const names = courses.map(course => nameKey(course.name));
  const existing = await EnrollmentCourse.find({
    $or: [{ seedKey: { $in: keys } }, { nameKey: { $in: names } }],
  }).select("seedKey nameKey").lean();

  for (const course of courses) {
    if (existing.some(saved => saved.seedKey === course.seedKey)) continue;
    const normalizedName = nameKey(course.name);
    const matching = existing.find(saved => saved.nameKey === normalizedName);
    try {
      if (matching) {
        if (!matching.seedKey) {
          await EnrollmentCourse.updateOne({ _id: matching._id, seedKey: { $exists: false } },
            { $set: { seedKey: course.seedKey } }, { timestamps: false });
        }
      } else {
        await EnrollmentCourse.updateOne({ seedKey: course.seedKey }, {
          $setOnInsert: { ...course, nameKey: normalizedName, moduleRules: [], archived: false },
        }, { upsert: true, runValidators: true });
      }
    } catch (error) {
      // Another instance or admin may have created the course after the catalog read.
      if (error.code !== 11000) throw error;
    }
  }
}

async function listStudents(days=7){
  const users=await User.find({role:"student"}).sort({createdAt:-1}).limit(200).lean();
  const ids=users.map(u=>u.studentId);
  const [stats,practice,courses,batches]=await Promise.all([
    Attempt.aggregate([{$match:{studentId:{$in:ids},status:"submitted"}},{$group:{_id:"$studentId",attempts:{$sum:1},passedModules:{$addToSet:{$cond:["$passed","$moduleId",null]}},lastActivity:{$max:"$submittedAt"}}}]),
    PracticeSession.aggregate([{$match:{studentId:{$in:ids}}},{$group:{_id:"$studentId",completed:{$sum:{$cond:[{$eq:["$status","completed"]},1,0]}},lastPractice:{$max:"$updatedAt"}}}]),EnrollmentCourse.find().sort({sortOrder:1,name:1,_id:1}).lean(),require("./models").Batch.find({studentIds:{$in:users.map(u=>u._id)},archived:{$ne:true}}).lean()
  ]);
  return users.map(u=>{const memberships=batches.filter(b=>b.studentIds.some(id=>String(id)===String(u._id)));const effectiveCourseIds=[...new Set([...(u.courseIds||[]).map(String),...memberships.flatMap(b=>b.courseIds.map(String))])];const info=stats.find(s=>s._id===u.studentId),pr=practice.find(s=>s._id===u.studentId);const dates=[u.lastActiveAt,u.lastLoginAt,info?.lastActivity,pr?.lastPractice].filter(Boolean).map(d=>new Date(d).getTime());const last=dates.length?new Date(Math.max(...dates)):null;const inactiveDays=Math.max(0,Math.floor((Date.now()-new Date(last || u.createdAt).getTime())/86400000));return{id:String(u._id),name:u.name,email:u.email.endsWith("@students.coderz.invalid")?null:u.email,rollNo:u.rollNo || "",whatsappNumber:u.whatsappNumber || "",whatsappOptIn:u.whatsappOptIn===true,courseIds:(u.courseIds || []).map(String),batchNames:memberships.map(b=>b.name),effectiveCourseIds,courseNames:courses.filter(c=>effectiveCourseIds.includes(String(c._id))).map(c=>c.name+(c.archived?" (archived)":c.needsMapping?" (needs subject mapping)":"")),attempts:info?.attempts||0,passedModules:info?.passedModules.filter(Boolean).length||0,practiceDays:pr?.completed||0,lastActivity:last,inactiveDays,inactive:inactiveDays>=days,enrolled:Boolean(u.rollNo)};});
}
module.exports={normalizeRoll,normalizeDob,normalizePhone,validateCourse,saveStudent,seedEnrollmentExample,seedBuiltInEnrollmentCourses,listStudents,nameKey};
