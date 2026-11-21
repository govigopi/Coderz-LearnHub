const crypto=require("node:crypto");
﻿const {EnrollmentCourse,AppSetting}=require("./models");
const {validateCourse,nameKey}=require("./enrollment");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
async function importCourses(candidates,catalog,moduleFilter){
  if(!Array.isArray(candidates)||!candidates.length||candidates.length>100)throw fail("Choose 1–100 website courses to import.");
  const prepared=[];
  for(const c of candidates){
    if(!c||typeof c.name!=="string"||!c.name.trim()||c.name.length>160)throw fail("Every imported course needs a valid name.");
    let source;try{source=new URL(c.sourceUrl);}catch{throw fail("Every imported course needs its website source URL.");}
    if(!["https:","http:"].includes(source.protocol)||source.username||source.password)throw fail("Use valid website source URLs.");
    if(!Array.isArray(c.subjectIds))throw fail("Choose valid subject mappings.");
    const value=c.subjectIds.length?await validateCourse({...c,description:"Imported from the academy website. Review subject mapping against its syllabus."},catalog,moduleFilter):{name:c.name.trim(),nameKey:nameKey(c.name),description:"Imported from the academy website. Add lesson subjects before enrolling students.",subjectIds:[],moduleRules:[],needsMapping:true};
    const specialized=/tally|accountancy|graphic|UI\s*\/\s*UX|flutter|android|react native|scratch|coding & app development|data structures.*algorithms/i.test(value.name);
    const sourceId=typeof c.sourceId==="string"?c.sourceId:typeof c.sourceName==="string"?c.sourceName:c.name;
    if(sourceId.length>1000)throw fail("The website course identifier is too long.");
    const importKey=crypto.createHash("sha256").update(source.origin+":"+sourceId.normalize("NFKC").toLowerCase()).digest("hex");
    prepared.push({...value,sourceUrl:source.href,importKey,needsMapping:!value.subjectIds.length||specialized,archived:false});
  }
  let added=0,skipped=0,pending=0;
  for(const value of prepared){
    if(await EnrollmentCourse.exists({$or:[{nameKey:value.nameKey},{importKey:value.importKey}]})){skipped++;continue;}
    try{const result=await EnrollmentCourse.updateOne({importKey:value.importKey},{$setOnInsert:value},{upsert:true,runValidators:true});
      if(result.upsertedCount){added++;if(value.needsMapping)pending++;}else skipped++;
    }catch(error){if(error.code===11000)skipped++;else throw error;}
  }
  const websiteUrl=new URL(prepared[0].sourceUrl).origin+"/";
  await AppSetting.updateOne({name:"academy-website"},{$set:{value:{url:websiteUrl}}},{upsert:true});
  return{added,skipped,pending};
}
module.exports={importCourses};
