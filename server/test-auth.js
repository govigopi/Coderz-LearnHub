const {User,EnrollmentCourse}=require("./models");
const {hashPassword}=require("./auth");
const pending=new Map();
async function authHeaders(base,id="demo-student"){
  if(typeof id!=="string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(id))id="demo-student";
  const key=base+":"+id;
  if(!pending.has(key))pending.set(key,(async()=>{
    const dob="01012000",rollNo=id.slice(0,40).toUpperCase();
    // Independent subject fixtures model separate one-subject courses.
    const courses=await Promise.all([...Object.keys(require("./subjects")),"fixture-subject","legacy"].map(async subjectId=>{const nameKey="test-subject-"+subjectId;try{return await EnrollmentCourse.findOneAndUpdate({nameKey},{$setOnInsert:{name:"Test "+subjectId,nameKey,subjectIds:[subjectId],moduleRules:[]}},{upsert:true,new:true});}catch(error){if(error.code!==11000)throw error;return EnrollmentCourse.findOne({nameKey});}}));
    let user=await User.findOne({studentId:id});
    if(!user)user=await User.create({name:id,email:id.toLowerCase()+"@fixture.example",passwordHash:await hashPassword(dob),role:"student",studentId:id,rollNo,courseIds:courses.map(course=>course._id)});
    const response=await fetch(base+"/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({rollNo:user.rollNo,dob,role:"student"})});
    const body=await response.json();if(!response.ok)throw new Error(body.message);
    return{Cookie:response.headers.get("set-cookie").split(";")[0],"X-CSRF-Token":body.csrfToken};
  })());
  return pending.get(key);
}
module.exports={authHeaders};
