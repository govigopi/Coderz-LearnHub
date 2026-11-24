const moduleContent = require("./module-content");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { promisify } = require("node:util");
const express = require("express");
const { User, LoginSession } = require("./models");
const scrypt = promisify(crypto.scrypt);
const router = express.Router();
const COOKIE = "coderz_session";
const TTL = 7 * 24 * 60 * 60 * 1000;
const asyncRoute = fn => (req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const failure = (message,status=400)=>Object.assign(new Error(message),{status});
function privateValue(filename, bytes=32) {
  const folder=path.resolve(__dirname,"../.local"); fs.mkdirSync(folder,{recursive:true});
  const target=path.join(folder,filename);
  try { fs.writeFileSync(target,crypto.randomBytes(bytes).toString("hex"),{flag:"wx",mode:0o600}); } catch(error) { if(error.code!=="EEXIST") throw error; }
  return fs.readFileSync(target,"utf8").trim();
}
const setupCode=()=>process.env.ADMIN_SETUP_CODE || privateValue("admin-setup-code.txt",24);
const recoveryCode=()=>process.env.ADMIN_RECOVERY_CODE || privateValue("admin-recovery-code.txt",32);
const credentialKey=()=>crypto.createHash("sha256").update(process.env.APP_SECRET || privateValue("credential-key.txt")).digest();
function encrypt(value) {
  const iv=crypto.randomBytes(12); const cipher=crypto.createCipheriv("aes-256-gcm",credentialKey(),iv);
  const data=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);
  return [iv.toString("hex"),cipher.getAuthTag().toString("hex"),data.toString("hex")].join(":");
}
function decrypt(value) {
  const [iv,tag,data]=value.split(":");const cipher=crypto.createDecipheriv("aes-256-gcm",credentialKey(),Buffer.from(iv,"hex"));cipher.setAuthTag(Buffer.from(tag,"hex"));
  return Buffer.concat([cipher.update(Buffer.from(data,"hex")),cipher.final()]).toString("utf8");
}
async function hashPassword(password) {const salt=crypto.randomBytes(16).toString("hex");const hash=await scrypt(password,salt,64);return salt+":"+hash.toString("hex");}
async function verifyPassword(password,encoded) {try{const [salt,expected]=encoded.split(":"); const actual=await scrypt(password,salt,64); const hash=Buffer.from(expected,"hex"); return actual.length===hash.length && crypto.timingSafeEqual(actual,hash);}catch{return false;}}
function publicUser(user) {return{id:String(user._id),name:user.name,email:user.email,role:user.role,studentId:user.studentId,rollNo:user.rollNo || null,courseIds:(user.courseIds || []).map(String)};}
function allowedOrigins() {return (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173").split(",").map(s=>s.trim());}
function originGuard(req,res,next) {if(!["GET","HEAD","OPTIONS"].includes(req.method) && req.headers.origin && !allowedOrigins().includes(req.headers.origin))return res.status(403).json({message:"This request origin is not allowed."});next();}
function cookieToken(req) {const entry=(req.headers.cookie || "").split(";").map(v=>v.trim()).find(v=>v.startsWith(COOKIE+"="));return entry?.slice(COOKIE.length+1);}
const tokenHash=token=>crypto.createHash("sha256").update(token).digest("hex");
function setCookie(res,token,maxAge=TTL) {res.cookie(COOKIE,token,{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge,path:"/api"});}
async function createSession(res,user) {const token=crypto.randomBytes(32).toString("hex");const session=await LoginSession.create({tokenHash:tokenHash(token),userId:user._id,csrfToken:crypto.randomBytes(24).toString("hex"),expiresAt:new Date(Date.now()+TTL)});setCookie(res,token);return{user:publicUser(user),csrfToken:session.csrfToken,sessionExpiresAt:session.expiresAt};}
async function readSession(req) {const token=cookieToken(req);if(!token || !/^[a-f0-9]{64}$/.test(token))return null;const session=await LoginSession.findOne({tokenHash:tokenHash(token),expiresAt:{$gt:new Date()}}).populate("userId");if(session?.userId?.studentId?.startsWith("development-preview-") && !developmentLoginEnabled(req))return null;return session;}
async function authenticate(req,res,next) {
  try {
    const session=await readSession(req);if(!session?.userId)return res.status(401).json({message:"Please sign in to continue."});
    req.user=session.userId;req.loginSession=session;
    if(!["GET","HEAD","OPTIONS"].includes(req.method) && req.headers["x-csrf-token"]!==session.csrfToken)return res.status(403).json({message:"Your session changed. Refresh and try again."});
    if(!["GET","HEAD","OPTIONS"].includes(req.method)) {
      if(req.body===undefined)req.body={};
      if(!req.body || typeof req.body!=="object" || Array.isArray(req.body))return res.status(400).json({message:"Provide a JSON object."});
    }
    const supplied=req.method==="GET"?req.query.studentId:req.body?.studentId;
    if(supplied!==undefined && supplied!==req.user.studentId)return res.status(403).json({message:"You can only access your own learning progress."});
    if(req.method==="GET")req.query.studentId=req.user.studentId;
    else if(req.body && typeof req.body==="object" && !Array.isArray(req.body))req.body.studentId=req.user.studentId;
    if(req.user.role==="student" && /^\/(subjects|modules|attempts|practice|learning-plan|assignments|assignment-files)(\/|$)/.test(req.path)) {
      const cutoff=new Date(Date.now()-5*60*1000);
      await User.updateOne({_id:req.user._id,$or:[{lastActiveAt:{$lt:cutoff}},{lastActiveAt:{$exists:false}}]},{$set:{lastActiveAt:new Date()}});
    }
    next();
  } catch(error){next(error);}
}
function requireAdmin(req,res,next) {if(req.user?.role!=="admin")return res.status(403).json({message:"Administrator access is required."});next();}
const attempts=new Map();
function authLimit(req,res,next) {
  const now=Date.now();for(const [key,value] of attempts)if(value.until<=now)attempts.delete(key);
  const account=req.user?String(req.user._id):typeof req.body?.rollNo==="string"?req.body.rollNo.trim().toUpperCase():typeof req.body?.email==="string"?req.body.email.trim().toLowerCase():"setup";
  const key=req.ip+":"+(req.path==="/reset-password"?"admin-recovery":account.slice(0,200));const item=attempts.get(key)||{count:0,until:now+15*60*1000};
  if(item.count>=10)return res.status(429).json({message:"Too many sign-in attempts. Try again in 15 minutes."});
  if(attempts.size>10000)attempts.delete(attempts.keys().next().value);
  item.count++;attempts.set(key,item);next();
}
function credentials(body) {
  const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";
  const password=body?.password;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>200 || typeof password!=="string" || password.length<10 || password.length>128)throw failure("Enter a valid email and a password of 10–128 characters.");
  return{email,password};
}
function developmentLoginEnabled(req) {
  return process.env.NODE_ENV !== "production" && process.env.DEV_AUTO_LOGIN === "true" &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
}
router.post("/dev-login",asyncRoute(async(req,res)=>{
  if(!developmentLoginEnabled(req)) return res.status(404).json({message:"Not found."});
  const role=req.body?.role;
  if(!["admin","student"].includes(role))throw failure("Choose admin or student.");
  const {EnrollmentCourse}=require("./models");
  let course;
  if(role==="student") {
    course=await EnrollmentCourse.findOneAndUpdate({nameKey:"development-preview-all-subjects"},{$set:{name:"Development preview ? all subjects",subjectIds:await moduleContent.distinct("subjectId"),moduleRules:[],archived:false,needsMapping:false}},{upsert:true,new:true});
  }
  const studentId="development-preview-"+role;
  let user=await User.findOne({studentId});
  if(!user)user=await User.create({name:"Development "+role,email:studentId+"@development.invalid",passwordHash:await hashPassword(crypto.randomBytes(32).toString("hex")),role,studentId,courseIds:course?[course._id]:[]});
  if(course){user.courseIds=[course._id];await user.save();}
  if(user.role!==role)throw failure("Development account role mismatch.",409);
  const oldSession=await readSession(req);if(oldSession)await LoginSession.deleteOne({_id:oldSession._id});
  res.set("Cache-Control","no-store").json(await createSession(res,user));
}));
router.get("/status",asyncRoute(async(req,res)=>res.json({developmentAutoLogin:developmentLoginEnabled(req),setupRequired:!(await User.exists({role:"admin",studentId:{$ne:"development-preview-admin"}}))})));
router.get("/me",asyncRoute(async(req,res)=>{const session=await readSession(req);if(!session?.userId)return res.status(401).json({message:"Please sign in to continue."});res.set("Cache-Control","no-store").json({user:publicUser(session.userId),csrfToken:session.csrfToken,sessionExpiresAt:session.expiresAt});}));
router.get("/profile",authenticate,asyncRoute(async(req,res)=>{
  const {Batch,EnrollmentCourse}=require("./models");
  const batches=req.user.role==="student"?await Batch.find({studentIds:req.user._id,archived:{$ne:true}}).select("name courseIds").lean():[];
  const ids=[...(req.user.courseIds||[]),...batches.flatMap(b=>b.courseIds)];
  const courses=req.user.role==="student"?await EnrollmentCourse.find({_id:{$in:ids},archived:{$ne:true},needsMapping:{$ne:true}}).sort({sortOrder:1,name:1,_id:1}).select("name").lean():[];
  res.set("Cache-Control","no-store").json({...publicUser(req.user),email:req.user.email.endsWith("@students.coderz.invalid")?null:req.user.email,whatsappNumber:req.user.whatsappNumber||null,courses:courses.map(c=>({id:String(c._id),name:c.name})),batches:batches.map(b=>b.name),lastLoginAt:req.user.lastLoginAt||null,sessionExpiresAt:req.loginSession.expiresAt});
}));
router.post("/setup",authLimit,asyncRoute(async(req,res)=>{
  if(await User.exists({role:"admin",studentId:{$ne:"development-preview-admin"}}))throw failure("The administrator account has already been set up.",409);
  const supplied=typeof req.body?.setupCode==="string"?req.body.setupCode.trim():"";
  const expected=setupCode();
  if(!crypto.timingSafeEqual(crypto.createHash("sha256").update(supplied).digest(),crypto.createHash("sha256").update(expected).digest()))throw failure("Enter the local administrator setup code.",403);
  const {email,password}=credentials(req.body);const name=typeof req.body.name==="string"?req.body.name.trim():"";
  if(!name || name.length>80)throw failure("Enter a name up to 80 characters.");
  try{const user=await User.create({name,email,passwordHash:await hashPassword(password),role:"admin",studentId:"admin-"+crypto.randomUUID(),bootstrapAdmin:true});res.status(201).json(await createSession(res,user));}
  catch(error){if(error.code===11000)throw failure("An administrator or account with this email already exists.",409);throw error;}
}));
router.post("/register",(req,res)=>res.status(403).json({message:"Student accounts are registered by your administrator. Sign in with your roll number and date of birth."}));
router.post("/login",authLimit,asyncRoute(async(req,res)=>{
  let user,password;
  if(req.body?.role==="admin" || (req.body?.email && !req.body?.rollNo)){
    const credentialsBody=credentials(req.body);password=credentialsBody.password;
    user=await User.findOne({email:credentialsBody.email}).select("+passwordHash");
    const dummy="0123456789abcdef0123456789abcdef:"+"0".repeat(128);
    if(!await verifyPassword(password,user?.passwordHash || dummy) || !user)throw failure("Email or password is incorrect.",401);
    if(user.role!=="admin")throw failure("Students must sign in with roll number and date of birth.",403);
  } else {
    if(req.body?.role && req.body.role!=="student")throw failure("Choose a valid sign-in page.");
    const {normalizeRoll,normalizeDob}=require("./enrollment");
    const rollNo=normalizeRoll(req.body?.rollNo);password=normalizeDob(req.body?.dob).password;
    user=await User.findOne({rollNo,role:"student"}).select("+passwordHash");
    const dummy="0123456789abcdef0123456789abcdef:"+"0".repeat(128);
    if(!await verifyPassword(password,user?.passwordHash || dummy) || !user)throw failure("Roll number or date of birth is incorrect.",401);
  }
  await User.updateOne({_id:user._id},{$set:{lastLoginAt:new Date(),lastActiveAt:new Date()}});
  res.json(await createSession(res,user));
}));
router.post("/reset-password",authLimit,asyncRoute(async(req,res)=>{
  res.set("Cache-Control","no-store");
  const {email,password}=credentials({email:req.body?.email,password:req.body?.newPassword});
  if(req.body?.confirmPassword!==password)throw failure("The new passwords do not match.");
  const supplied=typeof req.body?.recoveryCode==="string"?req.body.recoveryCode.trim():"";
  if(supplied.length>256)throw failure("Email or recovery code is incorrect.",403);
  const valid=crypto.timingSafeEqual(crypto.createHash("sha256").update(supplied).digest(),crypto.createHash("sha256").update(recoveryCode()).digest());
  if(!valid)throw failure("Email or recovery code is incorrect.",403);
  const user=await User.findOne({email,role:"admin"}).select("+passwordHash");
  if(!user)throw failure("Email or recovery code is incorrect.",403);
  const passwordHash=await hashPassword(password);
  const saved=await User.updateOne({_id:user._id,role:"admin",passwordHash:user.passwordHash},{$set:{passwordHash}});
  if(saved.modifiedCount!==1)throw failure("The password changed in another request. Please try again.",409);
  await LoginSession.deleteMany({userId:user._id});
  res.json({ok:true,message:"Password reset. Sign in with your new password. All previous sessions have been signed out."});
}));
router.post("/change-password",authenticate,requireAdmin,authLimit,asyncRoute(async(req,res)=>{
  const {currentPassword,newPassword,confirmPassword}=req.body||{};
  if(typeof currentPassword!=="string"||!currentPassword||currentPassword.length>128)throw failure("Enter your current password.");
  if(typeof newPassword!=="string"||newPassword.length<10||newPassword.length>128)throw failure("Choose a new password of 10–128 characters.");
  if(typeof confirmPassword!=="string"||newPassword!==confirmPassword)throw failure("The new passwords do not match.");
  if(currentPassword===newPassword)throw failure("Choose a password different from your current password.");
  const user=await User.findOne({_id:req.user._id,role:"admin"}).select("+passwordHash");
  if(!user||!await verifyPassword(currentPassword,user.passwordHash))throw failure("Your current password is incorrect.",400);
  const passwordHash=await hashPassword(newPassword);
  const saved=await User.updateOne({_id:user._id,role:"admin",passwordHash:user.passwordHash},{$set:{passwordHash}});
  if(saved.modifiedCount!==1)throw failure("Your password changed in another session. Sign in again before retrying.",409);
  await LoginSession.deleteMany({userId:user._id,_id:{$ne:req.loginSession._id}});
  res.set("Cache-Control","no-store").json({ok:true,message:"Password changed. Your other admin sessions have been signed out."});
}));
router.post("/logout",authenticate,asyncRoute(async(req,res)=>{await LoginSession.deleteOne({_id:req.loginSession._id});setCookie(res,"",0);res.json({ok:true});}));
module.exports={router,authenticate,requireAdmin,originGuard,hashPassword,publicUser,encrypt,decrypt,setupCode,recoveryCode,privateValue};
