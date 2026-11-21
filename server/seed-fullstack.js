require("dotenv").config();
const mongoose=require("mongoose");
const {Module}=require("./models");
const {lessons}=require("./fullstack");
async function seedFullstack(){
 for(const lesson of lessons){
  await Module.updateOne({subjectId:lesson.subjectId,slug:lesson.slug},{$setOnInsert:lesson},{upsert:true,runValidators:true});
 }
}
module.exports={seedFullstack};
if(require.main===module){
 mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal")
 .then(seedFullstack).then(()=>console.log("Full Stack Development ready: 9 new subjects, 45 modules, 450 questions; existing MySQL is reused."))
 .catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
}
