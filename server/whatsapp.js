const crypto=require("node:crypto");
const {AppSetting,User,EnrollmentCourse,MessageLog}=require("./models");
const {encrypt,decrypt}=require("./auth");
const {normalizeDob}=require("./enrollment");
const {DEFAULT_TEMPLATES,PLACEHOLDERS,renderTemplate,validateTemplate}=require("./whatsapp-templates");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
async function configuration(){const setting=await AppSetting.findOne({name:"whatsapp"}).lean();let token="";try{if(setting?.encryptedKey)token=decrypt(setting.encryptedKey);}catch{}return{mode:"link",loginUrl:process.env.PUBLIC_APP_URL || "http://127.0.0.1:5173/",inactiveDays:7,autoWelcome:false,appName:"Coderz LearnHub",playStoreUrl:"",...DEFAULT_TEMPLATES,...setting?.value,token};}
function publicConfiguration(config){const {token,...rest}=config;return{...rest,templateDefaults:DEFAULT_TEMPLATES,placeholders:PLACEHOLDERS,configured:config.mode==="link" || Boolean(token && config.phoneNumberId && config.apiVersion && config.welcomeTemplate && config.reminderTemplate)};}
async function saveConfiguration(body){
  const mode=body.mode || "link";if(!["link","cloud"].includes(mode))throw fail("Choose prepared messages or WhatsApp Business API.");
  let url;try{url=new URL(body.loginUrl);}catch{throw fail("Enter the student login page URL.");}if(!["http:","https:"].includes(url.protocol)||url.username||url.password)throw fail("Enter a valid HTTP/HTTPS student login URL.");
  const inactiveDays=Number(body.inactiveDays);if(!Number.isInteger(inactiveDays)||inactiveDays<1||inactiveDays>365)throw fail("Choose an inactivity threshold from 1 to 365 days.");
  const previous=await configuration();
  const value={mode,loginUrl:url.href,inactiveDays,autoWelcome:mode==="cloud"&&body.autoWelcome===true};
  const appName=body.appName??previous.appName;if(typeof appName!=="string"||!appName.trim()||appName.length>100)throw fail("Enter an app name of up to 100 characters.");value.appName=appName.trim();
  const playStoreUrl=body.playStoreUrl??previous.playStoreUrl;if(typeof playStoreUrl!=="string"||playStoreUrl.length>2000)throw fail("Enter a valid Play Store link.");value.playStoreUrl="";
  if(playStoreUrl.trim()){let store;try{store=new URL(playStoreUrl);}catch{throw fail("Enter a valid Play Store link.");}if(store.protocol!=="https:"||store.hostname!=="play.google.com"||store.pathname!=="/store/apps/details"||!store.searchParams.get("id")||store.username||store.password)throw fail("Use an HTTPS Play Store app listing link, or leave it blank until published.");value.playStoreUrl=store.href;}
  try{for(const key of Object.keys(DEFAULT_TEMPLATES))value[key]=validateTemplate(body[key]??previous[key],key);}catch(error){throw fail(error.message);}
  if(mode==="cloud"){
    if(!/^v\d{1,2}\.\d$/.test(body.apiVersion || "")||!/^\d{5,30}$/.test(body.phoneNumberId || "")||![body.welcomeTemplate,body.reminderTemplate].every(n=>typeof n==="string"&&/^[a-z0-9_]{1,100}$/.test(n))||!/^\w{2,3}(?:_\w{2,4})?$/.test(body.language || ""))throw fail("Enter your API version, phone number ID, approved template names, and language code.");
    Object.assign(value,{apiVersion:body.apiVersion,phoneNumberId:body.phoneNumberId,welcomeTemplate:body.welcomeTemplate,reminderTemplate:body.reminderTemplate,language:body.language});
  }
  const update={value};if(body.accessToken){if(typeof body.accessToken!=="string"||body.accessToken.length<20||body.accessToken.length>4000)throw fail("Enter a valid WhatsApp access token.");update.encryptedKey=encrypt(body.accessToken.trim());}
  await AppSetting.updateOne({name:"whatsapp"},{$set:update},{upsert:true});
  return publicConfiguration(await configuration());
}
async function messageData(userId,kind,config){
  if(!["welcome","reminder"].includes(kind))throw fail("Choose an enrollment message or inactivity reminder.");
  const user=await User.findOne({_id:userId,role:"student"}).select("+encryptedDob").lean();if(!user?.rollNo)throw fail("Register this student's roll number and date of birth first.");
  if(!user.whatsappNumber || !user.whatsappOptIn)throw fail("A WhatsApp number and the student's messaging consent are required.");
  const batchCourses=await require("./models").Batch.distinct("courseIds",{studentIds:user._id,archived:{$ne:true}});
  const courses=await EnrollmentCourse.find({_id:{$in:[...(user.courseIds || []),...batchCourses]},archived:{$ne:true}}).lean();const courseNames=courses.map(c=>c.name).join(", ")||"your assigned courses";
  let password="";if(kind==="welcome"){try{password=normalizeDob(decrypt(user.encryptedDob)).password;}catch{throw fail("The saved date of birth cannot be read. Update this student's enrollment before sending login details.");}}
  const {Attempt,PracticeSession}=require("./models");
  const [passed,lastAttempt,lastPractice]=await Promise.all([Attempt.distinct("moduleId",{studentId:user.studentId,status:"submitted",passed:true}),Attempt.findOne({studentId:user.studentId,status:"submitted"}).sort({submittedAt:-1}).select("submittedAt").lean(),PracticeSession.findOne({studentId:user.studentId,status:"completed"}).sort({completedAt:-1}).select("completedAt").lean()]);
  const dates=[user.lastActiveAt,user.lastLoginAt,lastAttempt?.submittedAt,lastPractice?.completedAt,user.createdAt].filter(Boolean).map(d=>new Date(d).getTime());
  const inactiveDays=Math.max(0,Math.floor((Date.now()-Math.max(...dates))/86400000));
  const text=renderTemplate(config[kind==="welcome"?"welcomeText":"reminderText"],{name:user.name,rollNo:user.rollNo,password,courses:courseNames,loginUrl:config.loginUrl,appName:config.appName,appDownload:config.playStoreUrl?'Download '+config.appName+': '+config.playStoreUrl:'',passedModules:passed.length,inactiveDays});
  if(text.length>6000)throw fail("The personalized message exceeds 6000 characters. Shorten the template.");
  return{user,text,parameters:kind==="welcome"?[user.name,user.rollNo,password,config.loginUrl,courseNames]:[user.name,courseNames,config.loginUrl]};
}
async function prepareOrSend(userId,kind,adminId,{send=false,retry=false,fetcher=fetch}={}){
  const config=await configuration();const data=await messageData(userId,kind,config);
  const version=kind==="welcome"?crypto.createHash("sha256").update(data.user.encryptedDob).digest("hex").slice(0,16):require("./learning-coach").dayKey();
  const requestKey=`${kind}:${userId}:${version}`;
  let log=await MessageLog.findOne({requestKey});
  const link=`https://wa.me/${data.user.whatsappNumber}?text=${encodeURIComponent(data.text)}`;
  if(!send || config.mode==="link"){
    if(!log)try{log=await MessageLog.create({userId,kind,requestKey,status:"prepared",createdBy:adminId});}catch(error){if(error.code!==11000)throw error;log=await MessageLog.findOne({requestKey});}
    return{status:"prepared",previousStatus:log.status,messageId:String(log._id),text:data.text,phone:data.user.whatsappNumber,url:link,webUrl:`https://web.whatsapp.com/send?phone=${data.user.whatsappNumber}&text=${encodeURIComponent(data.text)}`,mode:config.mode,notice:"Prepared message only. It is sent when you open WhatsApp and press Send."};
  }
  if(!publicConfiguration(config).configured)throw fail("Complete the WhatsApp Business connection and approved template settings first.",503);
  if(log && ["accepted","sending","unknown"].includes(log.status))return{status:log.status,messageId:String(log._id),notice:log.status==="accepted"?"WhatsApp already accepted this message. Delivery is not confirmed.":"A prior send is pending or uncertain. Check WhatsApp Manager before retrying."};
  if(log?.status==="failed"&&!retry)return{status:"failed",messageId:String(log._id),notice:log.error};
  if(!log){try{log=await MessageLog.create({userId,kind,requestKey,status:"sending",createdBy:adminId});}catch(error){if(error.code!==11000)throw error;return{status:"sending",notice:"This message is already being processed."};}}
  else{const changed=await MessageLog.findOneAndUpdate({_id:log._id,status:{$in:["prepared","failed"]}},{$set:{status:"sending",error:""}},{new:true});if(!changed)return{status:"sending",notice:"This message is already being processed."};log=changed;}
  let response;
  try{response=await fetcher(`https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`,{method:"POST",headers:{Authorization:`Bearer ${config.token}`,"Content-Type":"application/json"},signal:AbortSignal.timeout(20000),body:JSON.stringify({messaging_product:"whatsapp",recipient_type:"individual",to:data.user.whatsappNumber,type:"template",template:{name:kind==="welcome"?config.welcomeTemplate:config.reminderTemplate,language:{code:config.language},components:[{type:"body",parameters:data.parameters.map(text=>({type:"text",text}))}]}})});}catch{await MessageLog.updateOne({_id:log._id},{$set:{status:"unknown",error:"The connection ended before acceptance could be confirmed. Check WhatsApp Manager before sending again."}});return{status:"unknown",notice:"Send outcome is uncertain. Check WhatsApp Manager before sending again."};}
  let payload;try{payload=await response.json();}catch{}
  const id=payload?.messages?.[0]?.id;
  if(!response.ok){const error="WhatsApp rejected the message. Check the connection, recipient, and approved template parameters.";await MessageLog.updateOne({_id:log._id},{$set:{status:"failed",error}});return{status:"failed",notice:error};}
  if(!id){await MessageLog.updateOne({_id:log._id},{$set:{status:"unknown",error:"The provider returned no message identifier."}});return{status:"unknown",notice:"Acceptance could not be confirmed. Check WhatsApp Manager."};}
  await MessageLog.updateOne({_id:log._id},{$set:{status:"accepted",providerMessageId:id,error:""}});return{status:"accepted",messageId:String(log._id),notice:"Accepted by WhatsApp. Delivery has not been confirmed."};
}
module.exports={configuration,publicConfiguration,saveConfiguration,messageData,prepareOrSend};
