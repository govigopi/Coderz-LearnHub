const {Module}=require("../models");
const lessons=require("../debugging-modules");
async function addDebuggingModules(){
  const result=[];
  for(const {verificationCases,...lesson} of lessons){
    const existing=await Module.findOne({subjectId:lesson.subjectId,slug:lesson.slug});
    if(existing){if(existing.order!==6)throw new Error(`Existing debugging module has unexpected order: ${lesson.subjectId}`);result.push({subjectId:lesson.subjectId,inserted:false,id:String(existing._id)});continue;}
    if(await Module.exists({subjectId:lesson.subjectId,order:{$gte:6}}))throw new Error(`Module 6 is already occupied for ${lesson.subjectId}; review ordering before adding.`);
    const saved=await Module.findOneAndUpdate({subjectId:lesson.subjectId,slug:lesson.slug},{$setOnInsert:lesson},{upsert:true,new:true,runValidators:true});
    result.push({subjectId:lesson.subjectId,inserted:true,id:String(saved._id)});
  }
  return result;
}
module.exports={addDebuggingModules};
if(require.main===module){
  require("dotenv").config({path:require("node:path").resolve(__dirname,"../../.env")});
  const mongoose=require("mongoose");
  mongoose.connect(process.env.MONGODB_URI||"mongodb://127.0.0.1:27017/coderz_assessment_portal")
    .then(addDebuggingModules).then(result=>console.log(JSON.stringify(result)))
    .catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
}
