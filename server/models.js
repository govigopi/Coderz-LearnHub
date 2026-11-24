const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], default: "Medium" },
    prompt: { type: String, required: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true },
    explanation: { type: String, required: true },
  },
  { _id: true }
);

const moduleSchema = new mongoose.Schema({
  subjectId: { type: String, required: true, index: true },
  generatedCourseId: { type: String, index: true },
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  order: { type: Number, required: true },
  duration: { type: String, required: true },
  summary: { type: String, required: true },
  sourcePages: { type: String },
  objectives: { type: [String], default: [] },
  notes: { type: [String], default: [] },
  example: {
    title: String,
    code: String,
    explanation: String,
  },
  questions: { type: [questionSchema], default: [] },
});

const attemptSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, index: true },
    moduleId: { type: mongoose.Schema.Types.ObjectId, ref: "Module", required: true },
    status: { type: String, enum: ["in_progress", "submitted"], default: "in_progress" },
    questionSnapshots: [
      {
        questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
        topic: String,
        prompt: String,
        options: [String],
        correctIndex: Number,
        explanation: String,
      },
    ],
    draftAnswers: [{ questionId: {type: mongoose.Schema.Types.ObjectId, required:true}, selectedIndex:{type:Number,required:true} }],
    checkedAnswers: [{
      questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
      selectedIndex: { type: Number, required: true },
      isCorrect: { type: Boolean, required: true },
    }],
    answers: [
      {
        questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
        selectedIndex: { type: Number, required: true },
        isCorrect: { type: Boolean, required: true },
      },
    ],
    score: Number,
    correctCount: Number,
    passed: Boolean,
    submittedAt: Date,
  },
  { timestamps: true }
);

attemptSchema.plugin(require("./snapshot-storage").snapshotPlugin);
attemptSchema.index({ studentId: 1, moduleId: 1, createdAt: -1 });

// Practice is stored separately so revision never changes assessment scores or unlocking.
const practiceSchema = new mongoose.Schema({
  studentId: { type: String, required: true },
  dayKey: { type: String, required: true },
  status: { type: String, enum: ["in_progress", "completed"], default: "in_progress" },
  questionSnapshots: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    moduleId: { type: mongoose.Schema.Types.ObjectId, required: true },
    subjectId: String, subjectTitle: String, moduleTitle: String,
    topic: String, prompt: String, options: [String], correctIndex: Number, explanation: String,
    reason: { type: String, enum: ["weak", "review", "starter"] },
  }],
  checkedAnswers: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    selectedIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
    checkedAt: { type: Date, required: true },
  }],
  correctCount: Number, score: Number, completedAt: Date,
}, { timestamps: true });
practiceSchema.plugin(require("./snapshot-storage").snapshotPlugin);
practiceSchema.index({ studentId: 1, dayKey: 1 }, { unique: true });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["admin", "student"], required: true },
  studentId: { type: String, required: true, unique: true },
  bootstrapAdmin: { type: Boolean },
  rollNo: { type: String, unique: true, sparse: true },
  encryptedDob: { type: String, select: false },
  whatsappNumber: String, whatsappOptIn: { type: Boolean, default: false },
  courseIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "EnrollmentCourse" }],
  lastLoginAt: Date, lastActiveAt: Date,

}, { timestamps: true });
userSchema.index({ bootstrapAdmin: 1 }, { unique: true, partialFilterExpression: { bootstrapAdmin: true } });
const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true }, userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  csrfToken: { type: String, required: true }, expiresAt: { type: Date, required: true },
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const generatedCourseSchema = new mongoose.Schema({
  subjectId: { type: String, unique: true, required: true }, sourceDraftId: { type: mongoose.Schema.Types.ObjectId, unique: true, required: true },
  title: String, description: String, badge: String, groupId: String, targetSubjectId: String,
  state: { type: String, enum: ["pending", "published"], required: true }, createdBy: mongoose.Schema.Types.ObjectId,
}, { timestamps: true });
const draftSchema = new mongoose.Schema({
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true }, topic: String,
  moduleCount: Number, questionCount: Number, level: String, groupId: String, targetSubjectId: String, publishTarget: String,
  status: { type: String, enum: ["generating", "ready", "failed", "publishing", "published"], required: true },
  content: mongoose.Schema.Types.Mixed, error: String, publishedSubjectId: String, model: String,
}, { timestamps: true });
draftSchema.index({ createdBy: 1 }, { name: "one_generation_per_admin", unique: true, partialFilterExpression: { status: "generating" } });
draftSchema.index({ publishTarget: 1 }, { unique: true, partialFilterExpression: { status: "publishing" } });
const settingSchema = new mongoose.Schema({ name: { type: String, unique: true }, encryptedKey: String, model: String, value: mongoose.Schema.Types.Mixed });
const enrollmentCourseSchema = new mongoose.Schema({
  name: { type: String, required: true }, nameKey: { type: String, required: true, unique: true }, seedKey: { type: String, unique: true, sparse: true }, importKey: { type: String, unique: true, sparse: true },
  sortOrder: {type:Number,default:1000,min:1,max:9999},
  description: String, subjectIds: [String],
  moduleRules: [{ _id: false, subjectId: String, moduleIds: [mongoose.Schema.Types.ObjectId] }],
  archived: { type: Boolean, default: false }, sourceUrl: String, needsMapping: { type: Boolean, default: false },
}, { timestamps: true });
const messageLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  kind: { type: String, enum: ["welcome", "reminder"], required: true },
  requestKey: { type: String, required: true, unique: true },
  status: { type: String, enum: ["prepared", "sending", "accepted", "failed", "unknown"], required: true },
  providerMessageId: String, error: String, createdBy: mongoose.Schema.Types.ObjectId,
}, { timestamps: true });

const batchSchema=new mongoose.Schema({
 name:{type:String,required:true,maxlength:160},nameKey:{type:String,required:true,unique:true},trainer:{type:String,maxlength:100},
 startDate:Date,endDate:Date,courseIds:[{type:mongoose.Schema.Types.ObjectId,ref:"EnrollmentCourse"}],studentIds:[{type:mongoose.Schema.Types.ObjectId,ref:"User"}],
 archived:{type:Boolean,default:false},createdBy:mongoose.Schema.Types.ObjectId
},{timestamps:true});
batchSchema.index({studentIds:1,archived:1});
const assignmentSchema=new mongoose.Schema({
 title:{type:String,required:true,maxlength:160},kind:{type:String,enum:["assignment","project"],default:"assignment"},instructions:{type:String,required:true,maxlength:20000},
 batchId:{type:mongoose.Schema.Types.ObjectId,ref:"Batch",required:true},courseId:{type:mongoose.Schema.Types.ObjectId,ref:"EnrollmentCourse",required:true},subjectId:String,moduleId:mongoose.Schema.Types.ObjectId,
 dueAt:Date,maxScore:{type:Number,required:true,min:1,max:1000},status:{type:String,enum:["draft","published","archived"],default:"draft"},createdBy:mongoose.Schema.Types.ObjectId
},{timestamps:true});
assignmentSchema.index({batchId:1,status:1});
const submissionSchema=new mongoose.Schema({
 assignmentId:{type:mongoose.Schema.Types.ObjectId,ref:"Assignment",required:true},studentId:{type:String,required:true},userId:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},
 status:{type:String,enum:["submitted","reviewed","changes_requested"],default:"submitted"},
 revisions:[{_id:false,text:String,link:String,fileId:mongoose.Schema.Types.ObjectId,fileName:String,submittedAt:Date,late:Boolean,score:Number,feedback:String,reviewedAt:Date,reviewedBy:mongoose.Schema.Types.ObjectId}]
},{timestamps:true});
submissionSchema.index({assignmentId:1,studentId:1},{unique:true});
const submissionFileSchema=new mongoose.Schema({assignmentId:{type:mongoose.Schema.Types.ObjectId,required:true},studentId:{type:String,required:true},name:{type:String,required:true},data:{type:Buffer,required:true,select:false}},{timestamps:true});

const lessonActivitySchema=new mongoose.Schema({studentId:{type:String,required:true},moduleId:{type:mongoose.Schema.Types.ObjectId,ref:"Module",required:true},viewedAt:{type:Date,required:true}},{timestamps:true});
lessonActivitySchema.index({studentId:1,moduleId:1},{unique:true});

const certificateSchema=new mongoose.Schema({
 studentId:{type:String,required:true},courseId:{type:mongoose.Schema.Types.ObjectId,required:true},certificateId:{type:String,required:true},studentName:{type:String,required:true},rollNo:String,courseTitle:{type:String,required:true},subjects:[{_id:false,subjectId:String,title:String,moduleIds:[mongoose.Schema.Types.ObjectId]}],moduleCount:{type:Number,required:true},completedAt:{type:Date,required:true},issuedAt:{type:Date,required:true},templateVersion:{type:String,default:'clh-v1'},signerName:{type:String,default:'Govindarajan J'},signerRole:{type:String,default:'Founder and Lead Trainer'}
},{autoCreate:false,autoIndex:false});
certificateSchema.index({studentId:1,courseId:1},{unique:true});
certificateSchema.index({certificateId:1},{unique:true});

module.exports = {
  Certificate:mongoose.model("Certificate",certificateSchema),
  LessonActivity:mongoose.model("LessonActivity",lessonActivitySchema),
  Batch:mongoose.model("Batch",batchSchema),
  Assignment:mongoose.model("Assignment",assignmentSchema),
  Submission:mongoose.model("Submission",submissionSchema),
  SubmissionFile:mongoose.model("SubmissionFile",submissionFileSchema),
  EnrollmentCourse: mongoose.model("EnrollmentCourse", enrollmentCourseSchema),
  MessageLog: mongoose.model("MessageLog", messageLogSchema),
  User: mongoose.model("User", userSchema),
  LoginSession: mongoose.model("LoginSession", sessionSchema),
  GeneratedCourse: mongoose.model("GeneratedCourse", generatedCourseSchema),
  CourseDraft: mongoose.model("CourseDraft", draftSchema),
  AppSetting: mongoose.model("AppSetting", settingSchema),
  PracticeSession: mongoose.model("PracticeSession", practiceSchema),
  Attempt: mongoose.model("Attempt", attemptSchema),
  Module: mongoose.model("Module", moduleSchema),
};
