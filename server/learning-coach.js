const moduleContent = require("./module-content");
﻿const express = require("express");
const { createHash } = require("node:crypto");
const { Attempt, PracticeSession } = require("./models");
const subjects = require("./subjects");
const router = express.Router();
const TIME_ZONE = "Asia/Kolkata";
function dayKey(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = type => parts.find(p => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
const key = (moduleId, questionId) => `${moduleId}:${questionId}`;
const student = req => (req.method === "GET" ? req.query.studentId : req.body?.studentId) || "demo-student";
const route = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);

// Latest evidence per question avoids permanently penalizing old mistakes or repeated retakes.
function buildContext(modules, attempts, practices, permitted) {
  const passed = new Set(attempts.filter(a => a.passed).map(a => String(a.moduleId)));
  const available = new Set();
  const bySubject = new Map();
  for (const module of modules) {
    if (!bySubject.has(module.subjectId)) bySubject.set(module.subjectId, []);
    bySubject.get(module.subjectId).push(module);
  }
  for (const list of bySubject.values()) {
    list.sort((a, b) => a.order - b.order || String(a._id).localeCompare(String(b._id)));
    list.forEach((m, index) => {
      if (permitted?.has(String(m._id)) || passed.has(String(m._id)) || index === 0 || passed.has(String(list[index - 1]._id))) available.add(String(m._id));
    });
  }
  const byId = new Map(modules.map(m => [String(m._id), m]));
  const evidence = new Map();
  const studied = new Set();
  const record = (moduleId, questionId, selectedIndex, when, sourceId) => {
    const m = byId.get(String(moduleId));
    const q = m?.questions.find(q => String(q._id) === String(questionId));
    if (!q || !available.has(String(moduleId)) || !Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= q.options.length) return;
    const entry = { module: m, question: q, correct: selectedIndex === q.correctIndex, when: new Date(when || 0).getTime(), sourceId: String(sourceId) };
    const id = key(moduleId, questionId);
    const previous = evidence.get(id);
    if (!previous || entry.when > previous.when || (entry.when === previous.when && entry.sourceId > previous.sourceId)) evidence.set(id, entry);
    studied.add(String(moduleId));
  };
  for (const attempt of attempts) {
    if (attempt.status !== "submitted") continue;
    // A snapshot must still match the current bank to be useful for revision.
    for (const answer of attempt.answers || []) {
      const snapshot = attempt.questionSnapshots.find(q => String(q.questionId) === String(answer.questionId));
      const m = byId.get(String(attempt.moduleId));
      const current = m?.questions.find(q => String(q._id) === String(answer.questionId));
      if (!snapshot || !current || snapshot.prompt !== current.prompt || JSON.stringify(snapshot.options) !== JSON.stringify(current.options)) continue;
      record(attempt.moduleId, answer.questionId, answer.selectedIndex, attempt.submittedAt || attempt.createdAt, attempt._id);
    }
  }
  for (const session of practices) {
    for (const answer of session.checkedAnswers || []) {
      const q = session.questionSnapshots.find(q => String(q.questionId) === String(answer.questionId));
      const current = byId.get(String(q?.moduleId))?.questions.find(item => String(item._id) === String(q?.questionId));
      if (!q || !current || q.prompt !== current.prompt || JSON.stringify(q.options) !== JSON.stringify(current.options)) continue;
      record(q.moduleId, q.questionId, answer.selectedIndex, answer.checkedAt || session.updatedAt, session._id);
    }
  }
  const topics = new Map();
  for (const e of evidence.values()) {
    const id = `${e.module._id}:${(e.question.topic || "Module review").trim().toLowerCase()}`;
    if (!topics.has(id)) topics.set(id, { id, moduleId: String(e.module._id), subjectId: e.module.subjectId,
      subjectTitle: subjects[e.module.subjectId]?.title || e.module.subjectId, moduleTitle: e.module.title,
      topic: e.question.topic || "Module review", missed: 0, reviewed: 0, lastSeen: 0 });
    const topic = topics.get(id);
    topic.reviewed++;
    if (!e.correct) topic.missed++;
    topic.lastSeen = Math.max(topic.lastSeen, e.when);
  }
  const recommendations = [...topics.values()].filter(t => t.missed > 0)
    .sort((a, b) => b.missed / b.reviewed - a.missed / a.reviewed || b.missed - a.missed || a.lastSeen - b.lastSeen || a.id.localeCompare(b.id))
    .map(t => ({ ...t, reason: `${t.missed} of ${t.reviewed} latest question answers need another look.`, action: "Revisit the lesson notes, then practise this topic." }));
  return { modules, available, evidence, studied, recommendations };
}
async function loadContext(studentId, req) {
  const [modules, attempts, practices] = await Promise.all([
    moduleContent.find(req.moduleFilter).sort({ subjectId: 1, order: 1 }).lean(),
    Attempt.find({ studentId, status: "submitted" }).lean(),
    PracticeSession.find({ studentId }).lean(),
  ]);
  const context = buildContext(modules, attempts, practices,req.moduleLocks?new Set(modules.map(m=>String(m._id))):undefined);
  context.recommendations = context.recommendations.map(r => ({...r, subjectTitle: req.catalog[r.subjectId]?.title || r.subjectTitle}));
  context.catalog = req.catalog;
  return context;
}
function selectQuestions(context, subjectId, seed) {
  const studied = context.modules.filter(m => context.available.has(String(m._id)) && context.studied.has(String(m._id)));
  const starters = context.modules.filter(m => m.subjectId === subjectId && context.available.has(String(m._id)));
  const pool = [...new Map([...studied, ...starters].map(m => [String(m._id), m])).values()].flatMap(m => m.questions.map(q => ({ m, q })));
  const hash = entry => createHash("sha256").update(`${seed}:${entry.m._id}:${entry.q._id}`).digest("hex");
  const priority = new Map(context.recommendations.map((r, index) => [r.id, index]));
  const weak = pool.filter(({ m, q }) => context.evidence.get(key(m._id, q._id))?.correct === false)
    .sort((a, b) => (priority.get(`${a.m._id}:${a.q.topic.trim().toLowerCase()}`) ?? 999) - (priority.get(`${b.m._id}:${b.q.topic.trim().toLowerCase()}`) ?? 999) || hash(a).localeCompare(hash(b)));
  const weakIds = new Set(weak.map(({ m, q }) => key(m._id, q._id)));
  // Include older studied material as well as mistakes; fill with accessible course questions for new learners.
  const review = pool.filter(({ m, q }) => !weakIds.has(key(m._id, q._id)))
    .sort((a, b) => Number(context.studied.has(String(b.m._id))) - Number(context.studied.has(String(a.m._id))) || hash(a).localeCompare(hash(b)));
  const chosen = [];
  const used = new Set();
  for (const entry of [...weak.slice(0, 3), ...review, ...weak.slice(3)]) {
    const id = key(entry.m._id, entry.q._id);
    if (used.has(id)) continue;
    used.add(id); chosen.push(entry);
    if (chosen.length === 5) break;
  }
  return chosen.map(({ m, q }) => ({ questionId: q._id, moduleId: m._id, subjectId: m.subjectId,
    subjectTitle: (context.catalog || subjects)[m.subjectId]?.title || m.subjectId, moduleTitle: m.title,
    topic: q.topic, prompt: q.prompt, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation,
    reason: weakIds.has(key(m._id, q._id)) ? "weak" : context.studied.has(String(m._id)) ? "review" : "starter" }));
}
function publicSession(session) {
  if (!session) return null;
  return { id: String(session._id), dayKey: session.dayKey, timeZone: TIME_ZONE, status: session.status,
    total: session.questionSnapshots.length, checkedCount: session.checkedAnswers.length,
    ...(session.status === "completed" ? { correctCount: session.correctCount, score: session.score, completedAt: session.completedAt } : {}),
    questions: session.questionSnapshots.map(q => {
      const checked = session.checkedAnswers.find(a => String(a.questionId) === String(q.questionId));
      return { id: String(q.questionId), moduleId: String(q.moduleId), subjectId: q.subjectId, subjectTitle: q.subjectTitle, moduleTitle: q.moduleTitle,
        topic: q.topic, prompt: q.prompt, options: q.options, reason: q.reason,
        ...(checked ? { feedback: { selectedIndex: checked.selectedIndex, correct: checked.isCorrect, correctIndex: q.correctIndex,
          correctAnswer: q.options[q.correctIndex], explanation: q.explanation } } : {}) };
    }) };
}
function selectedSubject(req) {
  const id = (req.method === "GET" ? req.query.subjectId : req.body?.subjectId) ?? "python";
  if (typeof id !== "string" || !Object.hasOwn(req.catalog, id)) throw Object.assign(new Error("Choose an available subject."), { status: 400 });
  return id;
}
async function canViewSession(req,session){
  const ids=[...new Set(session.questionSnapshots.map(q=>String(q.moduleId)))];
  if(!ids.length)return true;
  return await moduleContent.countDocuments({...req.moduleFilter,_id:{$in:ids}})===ids.length;
}
router.get("/learning-plan", route(async (req, res) => {
  const subjectId = selectedSubject(req);
  const studentId = student(req);
  const context = await loadContext(studentId, req);
  const today = dayKey();
  let session = await PracticeSession.findOne({ studentId, dayKey: today }).lean();
  const practiceUnavailable = session && !await canViewSession(req,session);
  if(practiceUnavailable)session=null;
  const nextModule = context.modules.find(m => m.subjectId === subjectId && context.available.has(String(m._id)) && !context.studied.has(String(m._id)));
  res.json({ totalTopics: context.recommendations.length, recommendations: context.recommendations.slice(0, 6), studiedModules: context.studied.size,
    nextLesson: nextModule ? { moduleId: String(nextModule._id), subjectId, moduleTitle: nextModule.title } : null,
    daily: { dayKey: today, timeZone: TIME_ZONE, session: publicSession(session), unavailable: Boolean(practiceUnavailable) } });
}));
router.post("/practice/daily", route(async (req, res) => {
  const subjectId = selectedSubject(req);
  const studentId = student(req);
  const today = dayKey();
  let session = await PracticeSession.findOne({ studentId, dayKey: today }).lean();
  if (!session) {
    const context = await loadContext(studentId, req);
    const questions = selectQuestions(context, subjectId, `${studentId}:${today}`);
    if (!questions.length) return res.status(409).json({ message: "No unlocked practice questions are available. Open a course first." });
    try {
      session = await PracticeSession.findOneAndUpdate({ studentId, dayKey: today },
        { $setOnInsert: { studentId, dayKey: today, ...require("./snapshot-storage").packQuestions(questions), status: "in_progress", checkedAnswers: [] } },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }).lean();
    } catch (error) {
      if (error.code !== 11000) throw error;
      session = await PracticeSession.findOne({ studentId, dayKey: today }).lean();
    }
  }
  if(!await canViewSession(req,session))return res.status(409).json({message:"Your assigned subjects changed. A fresh daily practice set will be available tomorrow; continue your assigned lessons today."});
  res.json(publicSession(session));
}));
router.get("/practice/:sessionId", route(async (req, res) => {
  const session = await PracticeSession.findOne({ _id: req.params.sessionId, studentId: student(req) }).lean();
  if (!session) return res.status(404).json({ message: "Practice session not found." });
  if(!await canViewSession(req,session))return res.status(403).json({message:"This practice contains material no longer assigned to your account."});
  res.json(publicSession(session));
}));
router.post("/practice/:sessionId/check", route(async (req, res) => {
  const studentId = student(req);
  const session = await PracticeSession.findOne({ _id: req.params.sessionId, studentId }).lean();
  if (!session) return res.status(404).json({ message: "Practice session not found." });
  if(!await canViewSession(req,session))return res.status(403).json({message:"This practice contains material no longer assigned to your account."});
  const { questionId, selectedIndex } = req.body || {};
  const question = session.questionSnapshots.find(q => String(q.questionId) === questionId);
  if (!question || !Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) return res.status(400).json({ message: "Select an available answer for a question in this practice." });
  const existing = session.checkedAnswers.find(a => String(a.questionId) === questionId);
  if (existing) {
    if (existing.selectedIndex !== selectedIndex) return res.status(409).json({ message: "This checked answer is locked." });
    return res.json(publicSession(session));
  }
  if (session.status !== "in_progress") return res.status(409).json({ message: "This practice is already complete." });
  const saved = await PracticeSession.findOneAndUpdate({ _id: session._id, studentId, status: "in_progress", checkedAnswers: { $not: { $elemMatch: { questionId: question.questionId } } } },
    { $push: { checkedAnswers: { questionId: question.questionId, selectedIndex, isCorrect: selectedIndex === question.correctIndex, checkedAt: new Date() } }, $inc: { __v: 1 } }, { new: true, runValidators: true }).lean();
  if (!saved) return res.status(409).json({ message: "This answer changed in another tab. Refresh your practice." });
  res.json(publicSession(saved));
}));
router.post("/practice/:sessionId/finish", route(async (req, res) => {
  const studentId = student(req);
  const session = await PracticeSession.findOne({ _id: req.params.sessionId, studentId }).lean();
  if (!session) return res.status(404).json({ message: "Practice session not found." });
  if(!await canViewSession(req,session))return res.status(403).json({message:"This practice contains material no longer assigned to your account."});
  if (session.status === "completed") return res.json(publicSession(session));
  if (!session.questionSnapshots.length || session.checkedAnswers.length !== session.questionSnapshots.length) return res.status(400).json({ message: "Check every answer before finishing practice." });
  const correctCount = session.checkedAnswers.filter(a => a.isCorrect).length;
  const saved = await PracticeSession.findOneAndUpdate({ _id: session._id, studentId, status: "in_progress", __v: session.__v },
    { $set: { status: "completed", completedAt: new Date(), correctCount, score: Math.round(100 * correctCount / session.questionSnapshots.length) }, $inc: { __v: 1 } }, { new: true, runValidators: true }).lean();
  if (!saved) return res.status(409).json({ message: "Practice changed in another tab. Refresh to see the latest result." });
  res.json(publicSession(saved));
}));
module.exports = { router, dayKey, buildContext, selectQuestions, publicSession };
