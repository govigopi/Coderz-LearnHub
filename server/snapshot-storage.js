const {gzipSync,gunzipSync}=require('node:zlib');
const {ObjectId}=require('mongoose').Types;
const LIMIT=16*1024*1024;
function packQuestions(questions){const plain=JSON.stringify(questions);return{snapshotEncoding:'gzip-json-v1',snapshotData:gzipSync(Buffer.from(plain),{level:9}),snapshotCount:questions.length};}
function unpackQuestions(value){if(value.snapshotEncoding!=='gzip-json-v1')return value.questionSnapshots||[];const data=value.snapshotData;if(!data)throw Error('Stored assessment questions are unavailable.');const buffer=Buffer.isBuffer(data)?data:Buffer.from(data.buffer||data);const questions=JSON.parse(gunzipSync(buffer,{maxOutputLength:LIMIT}).toString('utf8'),(key,value)=>['_id','questionId','moduleId'].includes(key)&&typeof value==='string'&&/^[a-f0-9]{24}$/i.test(value)?new ObjectId(value):value);if(!Array.isArray(questions)||questions.length!==value.snapshotCount)throw Error('Stored assessment question count does not match.');return questions;}
function hydrate(value){if(!value||!value.snapshotEncoding)return value;const questions=unpackQuestions(value);if(typeof value.set==='function'){value.set('questionSnapshots',questions);value.unmarkModified('questionSnapshots');}else value.questionSnapshots=questions;return value;}
function snapshotPlugin(schema){
 schema.add({snapshotEncoding:{type:String,enum:['gzip-json-v1']},snapshotData:Buffer,snapshotCount:Number});
 schema.pre(/^find/,function(){const fields=this.projection();if(fields&&Object.entries(fields).some(([key,value])=>value===1&&(key==='questionSnapshots'||key.startsWith('questionSnapshots.')))){this.select('snapshotEncoding snapshotData snapshotCount');}});
 schema.post(/^find/,function(result){if(Array.isArray(result))result.forEach(hydrate);else hydrate(result);});
 schema.post('save',function(doc){hydrate(doc);});
 // A hydrated snapshot is read-only history; never accidentally write it alongside the packed data.
 schema.pre('save',function(){if(this.snapshotEncoding){this.set('questionSnapshots',[]);}});
}
module.exports={packQuestions,unpackQuestions,hydrate,snapshotPlugin};
