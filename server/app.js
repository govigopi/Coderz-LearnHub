const moduleContent = require("./module-content");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { Attempt } = require("./models");
const subjects = require("./subjects");
const courseGroups = require("./course-groups");

const app = express();
const PASS_MARK = 80;
const {QUESTIONS_PER_ATTEMPT} = require("./assessment-policy");

app.use(express.json({ limit: "2mb" }));
app.use(require("./auth").originGuard);
app.use(cors({
  origin: process.env.CLIENT_ORIGIN
    ? process.env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim())
    : ["http://localhost:5173", "http://127.0.0.1:5173"],
  methods: ["GET", "POST"],
  credentials: true,
  allowedHeaders: ["Content-Type", "X-CSRF-Token"],
}));

app.use("/api", (req, res, next) => {
  const studentId = req.method === "GET" ? req.query.studentId : req.body?.studentId;
  if (studentId !== undefined && (typeof studentId !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(studentId))) {
    return res.status(400).json({ message: "Student identifier must contain 1–100 letters, numbers, underscores, or hyphens." });
  }
  next();
});

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function publicQuestion(question) {
  return {
    id: String(question.questionId),
    topic: question.topic,
    prompt: question.prompt,
    options: question.options,
  };
}

function getModuleStatus(module, modules, attempts, locks) {
  const moduleAttempts = attempts.filter((attempt) => String(attempt.moduleId) === String(module._id));
  const passed = moduleAttempts.some((attempt) => attempt.passed);
  const orderIndex = modules.findIndex((item) => String(item._id) === String(module._id));
  const previousModule = modules[orderIndex - 1];
  const previousPassed = !previousModule || attempts.some(
    (attempt) => String(attempt.moduleId) === String(previousModule._id) && attempt.passed
  );

  return {
    status: locks ? (locks[String(module._id)]?"locked":passed?"passed":moduleAttempts.length?"retest":"available") : passed ? "passed" : previousPassed ? (moduleAttempts.length ? "retest" : "available") : "locked",
    attempts: moduleAttempts.length,
    bestScore: moduleAttempts.reduce((best, attempt) => Math.max(best, attempt.score || 0), 0),
    latestAttempt: moduleAttempts[0]
      ? {
          score: moduleAttempts[0].score,
          passed: moduleAttempts[0].passed,
          submittedAt: moduleAttempts[0].submittedAt,
        }
      : null,
  };
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
});

app.use("/api/auth", require("./auth").router);
app.use("/api", require("./auth").authenticate, require("./catalog").middleware);
app.use("/api/admin", require("./admin").router);

app.get("/api/groups", async (req,res,next)=>{
 try {
  const available=await moduleContent.distinct("subjectId", req.assignedModuleFilter||req.moduleFilter);
  res.json(req.courseGroups.map(group=>({...group,subjectIds:group.subjectIds.filter(id=>available.includes(id))})));
 } catch(error){next(error);}
});
app.get("/api/groups/:groupId",async(req,res,next)=>{
 try {
  const group=req.courseGroups.find(item=>item.id===req.params.groupId);
  if(!group)return res.status(404).json({message:"Course group not found."});
  const available=await moduleContent.distinct("subjectId", req.assignedModuleFilter||req.moduleFilter);
  const ids=group.subjectIds.filter(id=>available.includes(id));
  res.json({...group,subjectIds:ids,subjects:ids.map(id=>req.catalog[id])});
 }catch(error){next(error);}
});

app.get("/api/subjects", async (req, res, next) => {
  try {
    const available = await moduleContent.distinct("subjectId", req.assignedModuleFilter||req.moduleFilter);
    res.json(Object.values(req.catalog).filter((subject) => available.includes(subject.id)));
  } catch (error) { next(error); }
});

app.get("/api/subjects/:subjectId", async (req, res, next) => {
  try {
    const modules = await moduleContent.find({ ...(req.assignedModuleFilter||req.moduleFilter), subjectId: req.params.subjectId }).sort({ order: 1 }).lean();
    if (!modules.length) return res.status(404).json({ message: "Subject not found." });

    const attempts = await Attempt.find({ studentId: req.query.studentId || "demo-student", status: "submitted", moduleId: { $in: modules.map((module) => module._id) } })
      .sort({ createdAt: -1 })
      .lean();
    const moduleProgress = modules.map((module) => ({
      id: String(module._id),
      slug: module.slug,
      title: module.title,
      order: module.order,
      duration: module.duration,
      summary: module.summary,
      questionCount: module.questions.length,
      questionsPerAttempt: Math.min(QUESTIONS_PER_ATTEMPT, module.questions.length),
      ...getModuleStatus(module, modules, attempts, req.moduleLocks),
      passed:attempts.some(a=>String(a.moduleId)===String(module._id)&&a.passed),
      ...(req.moduleLocks?.[String(module._id)]?{status:"locked",lockReason:req.moduleLocks[String(module._id)]}:{}),
    }));

    res.json({
      id: req.params.subjectId,
      ...(req.catalog[req.params.subjectId] || { title: req.params.subjectId }),
      passMark: PASS_MARK,
      modules: moduleProgress,
      passedCount: moduleProgress.filter((module) => module.passed).length,
      recentAttempts: attempts.slice(0, 5).map((attempt) => ({
        id: String(attempt._id),
        moduleId: String(attempt.moduleId),
        score: attempt.score,
        passed: attempt.passed,
        submittedAt: attempt.submittedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/modules/:moduleId", async (req, res, next) => {
  try {
    const module = await moduleContent.findOne({ ...req.moduleFilter, _id: req.params.moduleId }).lean();
    if (!module) return res.status(404).json({ message: "Module not found." });
    const studentId = req.query.studentId || "demo-student";
    const modules = await moduleContent.find({ ...req.moduleFilter, subjectId: module.subjectId }).sort({ order: 1 }).lean();
    const attempts = await Attempt.find({ studentId, status: "submitted" }).sort({ createdAt: -1 }).lean();
    if (getModuleStatus(module, modules, attempts, req.moduleLocks).status === "locked") {
      return res.status(403).json({ message: "Pass the previous module before opening this module." });
    }
    const moduleAttempts = attempts.filter((attempt) => String(attempt.moduleId) === String(module._id));

    res.json({
      id: String(module._id),
      title: module.title,
      subjectId: module.subjectId,
      sourcePages: module.sourcePages,
      order: module.order,
      duration: module.duration,
      summary: module.summary,
      objectives: module.objectives,
      notes: module.notes,
      example: module.example,
      questionCount: module.questions.length,
      questionsPerAttempt: Math.min(QUESTIONS_PER_ATTEMPT, module.questions.length),
      history: moduleAttempts.map((attempt) => ({
        id: String(attempt._id),
        score: attempt.score,
        passed: attempt.passed,
        submittedAt: attempt.submittedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/modules/:moduleId/attempts", async (req, res, next) => {
  try {
    const module = await moduleContent.findOne({ ...req.moduleFilter, _id: req.params.moduleId }).lean();
    if (!module) return res.status(404).json({ message: "Module not found." });
    const modules = await moduleContent.find({ ...req.moduleFilter, subjectId: module.subjectId }).sort({ order: 1 }).lean();

    const attempts = await Attempt.find({
      studentId: req.body?.studentId || "demo-student",
      status: "submitted",
    }).lean();
    const progress = getModuleStatus(module, modules, attempts, req.moduleLocks);
    if (progress.status === "locked") {
      return res.status(403).json({ message: "Pass the previous module before starting this test." });
    }

    const pool = shuffled(module.questions);
    const selected = pool.slice(0, Math.min(QUESTIONS_PER_ATTEMPT, pool.length));
    if (!selected.length) return res.status(409).json({ message: "This module has no assessment questions yet." });

    const attempt = await Attempt.create({
      studentId: req.body?.studentId || "demo-student",
      moduleId: module._id,
      ...require("./snapshot-storage").packQuestions(selected.map((question) => ({
        questionId: question._id,
        topic: question.topic,
        prompt: question.prompt,
        options: question.options,
        correctIndex: question.correctIndex,
        explanation: question.explanation,
      }))),
    });

    res.status(201).json({
      attemptId: String(attempt._id),
      questions: attempt.questionSnapshots.map(publicQuestion),
    });
  } catch (error) {
    next(error);
  }
});

app.post("/api/attempts/:attemptId/check", async (req, res, next) => {
  try {
    const attempt = await Attempt.findOne({ _id: req.params.attemptId, studentId: req.body?.studentId || "demo-student" });
    if (!attempt) return res.status(404).json({ message: "Assessment attempt not found." });
    if (!await moduleContent.exists({ ...req.moduleFilter, _id: attempt.moduleId })) return res.status(403).json({ message: "This module is no longer assigned to your account." });
    if (attempt.status !== "in_progress") return res.status(409).json({ message: "This assessment has already been submitted." });
    const { questionId, selectedIndex } = req.body || {};
    const question = attempt.questionSnapshots.find(q => String(q.questionId) === questionId);
    if (!question) return res.status(400).json({ message: "Choose a question from this attempt." });
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) {
      return res.status(400).json({ message: "Select an available option before checking your answer." });
    }
    const existing = attempt.checkedAnswers.find(a => String(a.questionId) === questionId);
    if (existing && existing.selectedIndex !== selectedIndex) return res.status(409).json({ message: "This answer is locked. Start a retake to try again." });
    const isCorrect = selectedIndex === question.correctIndex;
    if (!existing) {
      const saved = await Attempt.findOneAndUpdate(
        { _id: attempt._id, status: "in_progress", checkedAnswers: { $not: { $elemMatch: { questionId: question.questionId } } } },
        { $push: { checkedAnswers: { questionId: question.questionId, selectedIndex, isCorrect } }, $inc: { __v: 1 } },
        { new: true, runValidators: true }
      );
      if (!saved) return res.status(409).json({ message: "This answer was already checked or the assessment was submitted." });
    }
    res.json({ questionId, selectedIndex, correct: isCorrect, correctIndex: question.correctIndex, correctAnswer: question.options[question.correctIndex], explanation: question.explanation });
  } catch (error) { next(error); }
});

app.post("/api/attempts/:attemptId/submit", async (req, res, next) => {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      studentId: req.body?.studentId || "demo-student",
    });
    if (!attempt) return res.status(404).json({ message: "Assessment attempt not found." });
    if (!await moduleContent.exists({ ...req.moduleFilter, _id: attempt.moduleId })) return res.status(403).json({ message: "This module is no longer assigned to your account." });
    if (attempt.status === "submitted") {
      return res.status(409).json({ message: "This assessment has already been submitted." });
    }

    const submittedAnswers = req.body?.answers;
    if (!Array.isArray(submittedAnswers) || submittedAnswers.length !== attempt.questionSnapshots.length) {
      return res.status(400).json({ message: "Answer every question before submitting." });
    }

    const questionIds = new Set(attempt.questionSnapshots.map((question) => String(question.questionId)));
    const answersById = new Map();
    for (const answer of submittedAnswers) {
      if (!answer || typeof answer !== "object" || typeof answer.questionId !== "string"
        || !questionIds.has(answer.questionId) || answersById.has(answer.questionId)) {
        return res.status(400).json({ message: "Provide exactly one answer for each question in this attempt." });
      }
      answersById.set(answer.questionId, answer.selectedIndex);
    }
    const reviewedAnswers = attempt.questionSnapshots.map((question) => {
      const selectedIndex = answersById.get(String(question.questionId));
      if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) {
        throw Object.assign(new Error("Each answer must select one of the available options."), { status: 400 });
      }
      const locked = attempt.checkedAnswers.find(answer => String(answer.questionId) === String(question.questionId));
      if (locked && locked.selectedIndex !== selectedIndex) {
        throw Object.assign(new Error("A checked answer cannot be changed. Keep your original selection or start a retake."), { status: 409 });
      }
      const isCorrect = selectedIndex === question.correctIndex;
      return {
        questionId: question.questionId,
        selectedIndex,
        isCorrect,
      };
    });

    const correctCount = reviewedAnswers.filter((answer) => answer.isCorrect).length;
    const score = Math.round((correctCount / attempt.questionSnapshots.length) * 100);
    const passed = score >= PASS_MARK;
    const saved = await Attempt.findOneAndUpdate(
      { _id: attempt._id, status: "in_progress", __v: attempt.__v },
      { $inc: { __v: 1 }, $set: { answers: reviewedAnswers, correctCount, score, passed, status: "submitted", submittedAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!saved) return res.status(409).json({ message: "This assessment has already been submitted." });

    const review = attempt.questionSnapshots.map((question, index) => ({
      prompt: question.prompt,
      topic: question.topic,
      selectedAnswer: question.options[reviewedAnswers[index].selectedIndex],
      correctAnswer: question.options[question.correctIndex],
      correct: reviewedAnswers[index].isCorrect,
      explanation: question.explanation,
    }));
    const topicsToReview = [...new Set(review.filter((item) => !item.correct).map((item) => item.topic))];
    let completion=null;if(passed){try{completion=await require("./completion").loadCompletion(req,attempt.moduleId);}catch{ /* A saved grade must still be returned if next-step lookup is unavailable. */ }}

    res.json({
      attemptId: String(attempt._id),
      score,
      correctCount,
      total: attempt.questionSnapshots.length,
      passed,
      passMark: PASS_MARK,
      topicsToReview,
      completion,
      review,
    });
  } catch (error) {
    next(error);
  }
});

app.use("/api", require("./learning-coach").router);
app.use("/api", require("./progress").router);
app.use("/api", require("./assessment-resume").router);
app.use("/api", require("./certificates").router);
app.use("/api", require("./coursework").router);

app.use((error, req, res, next) => {
  if (!error.status && error.name !== "CastError") console.error(error);
  if (error.name === "CastError") return res.status(400).json({ message: "Invalid resource identifier." });
  if (error.type === "entity.parse.failed") return res.status(400).json({ message: "Request body must be valid JSON." });
  res.status(error.status || 500).json({
    message: error.status ? error.message : "The server could not complete the request.",
  });
});

module.exports = app;
