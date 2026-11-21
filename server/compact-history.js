const {packQuestions,unpackQuestions}=require('./snapshot-storage');
const {BSON}=require('mongoose').mongo;
async function compactHistory(db,{apply=false}={}){
 const summary={apply,examined:0,eligible:0,updated:0,skippedConcurrent:0,beforeBytes:0,afterBytes:0};
 for(const name of ['attempts','practicesessions']){
  const collection=db.collection(name);
  for await(const doc of collection.find({snapshotEncoding:{$exists:false},'questionSnapshots.0':{$exists:true}})){
   summary.examined++;const packed=packQuestions(doc.questionSnapshots);
   if(JSON.stringify(unpackQuestions(packed))!==JSON.stringify(doc.questionSnapshots))throw Error('Snapshot verification failed; no update was made for '+String(doc._id));
   const after={...doc,...packed};delete after.questionSnapshots;
   const beforeSize=BSON.calculateObjectSize(doc),afterSize=BSON.calculateObjectSize(after);if(afterSize>=beforeSize)continue;
   summary.eligible++;summary.beforeBytes+=beforeSize;summary.afterBytes+=afterSize;
   if(apply){const result=await collection.updateOne({_id:doc._id,snapshotEncoding:{$exists:false},questionSnapshots:doc.questionSnapshots,...(doc.__v===undefined?{}:{__v:doc.__v})},{$set:packed,$unset:{questionSnapshots:''}});if(result.modifiedCount)summary.updated++;else summary.skippedConcurrent++;}
  }
 }
 summary.savedBytes=summary.beforeBytes-summary.afterBytes;return summary;
}
module.exports={compactHistory};
if(require.main===module){const path=require('path'),mongoose=require('mongoose');require('dotenv').config({path:path.resolve(__dirname,'../.env')});const args=process.argv.slice(2);if(args.some(a=>!['--apply','--dry-run'].includes(a))||args.includes('--apply')&&args.includes('--dry-run'))throw Error('Use --dry-run (default) or --apply');(async()=>{await mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/coderz_assessment_portal',{autoIndex:false,autoCreate:false});try{console.log(JSON.stringify(await compactHistory(mongoose.connection.db,{apply:args.includes('--apply')}),null,2));}finally{await mongoose.disconnect();}})().catch(error=>{console.error(error.message);process.exitCode=1;});}
