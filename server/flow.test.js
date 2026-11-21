const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const app = require("./app");
const { Module, Attempt } = require("./models");

test("assessment API flow against an isolated temporary database", async (t) => {
  const dbName = `coderz_test_${randomUUID().replaceAll("-", "")}`;
  await mongoose.connect("mongodb://127.0.0.1:27017", { dbName, serverSelectionTimeoutMS: 5000 });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.name === dbName && dbName.startsWith("coderz_test_")) {
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, body, headers = {}) {
    const identity = body?.studentId || new URL("http://test"+path).searchParams.get("studentId") || "demo-student";
    const sessionHeaders = await require("./test-auth").authHeaders(base, identity);
    const res = await fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...sessionHeaders, ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: res.status, headers: res.headers, data: await res.json() };
  }
  const questions = Array.from({ length: 10 }, (_, i) => ({
    topic: "Values", prompt: `Question ${i}`, options: ["Correct", "Incorrect"], correctIndex: 0, explanation: "First option is correct.",
  }));
  const modules = await Module.create([1, 2].map((order) => ({
    subjectId: "python", slug: `test-${order}`, title: `Module ${order}`, order,
    duration: "5 min", summary: "Test module", questions,
  })));
  const start = (id, studentId = "alice") => request(`/modules/${id}/attempts`, { studentId });
  const submit = (attempt, correct = 10, studentId = "alice") => request(`/attempts/${attempt.attemptId}/submit`, {
    studentId, answers: attempt.questions.map((q, i) => ({ questionId: q.id, selectedIndex: i < correct ? 0 : 1 })),
  });

  await t.test("both local browser origins are allowed", async () => {
    for (const origin of ["http://localhost:5173", "http://127.0.0.1:5173"]) {
      const res = await request("/health", undefined, { Origin: origin });
      assert.equal(res.headers.get("access-control-allow-origin"), origin);
    }
  });
  await t.test("locked modules cannot be opened or tested", async () => {
    assert.equal((await request(`/modules/${modules[1].id}?studentId=alice`)).status, 403);
    assert.equal((await start(modules[1].id)).status, 403);
  });
  const first = (await start(modules[0].id)).data;
  await t.test("attempt returns ten unique questions without correct answers", () => {
    assert.equal(first.questions.length, 10);
    assert.equal(new Set(first.questions.map(q => q.id)).size, 10);
    assert.ok(first.questions.every(q => !("correctIndex" in q) && !("explanation" in q)));
  });
  await t.test("malformed, duplicate, foreign, and out-of-range answers return 400", async () => {
    const valid = first.questions.map(q => ({ questionId: q.id, selectedIndex: 0 }));
    for (const answers of [Array(10).fill(null), Array(10).fill(valid[0]), valid.map(q => ({ ...q, selectedIndex: 9 })), valid.map(q => ({ ...q, questionId: new mongoose.Types.ObjectId().toString() }))]) {
      assert.equal((await request(`/attempts/${first.attemptId}/submit`, { studentId: "alice", answers })).status, 400);
    }
    assert.equal((await Attempt.findById(first.attemptId)).status, "in_progress");
  });
  await t.test("other students cannot submit an attempt", async () => {
    assert.equal((await submit(first, 10, "bob")).status, 404);
  });
  await t.test("70 percent requires a retake and keeps next module locked", async () => {
    const res = await submit(first, 7);
    assert.equal(res.data.score, 70);
    assert.equal(res.data.passed, false);
    assert.deepEqual(res.data.topicsToReview, ["Values"]);
    assert.equal((await start(modules[1].id)).status, 403);
  });
  await t.test("80 percent passes; concurrent submissions save only once", async () => {
    const second = (await start(modules[0].id)).data;
    const results = await Promise.all([submit(second, 8), submit(second, 8)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
    const saved = await Attempt.findById(second.attemptId);
    assert.ok(saved.passed);
    assert.equal(saved.score, 80);
    assert.equal(saved.score, results.find(r => r.status === 200).data.score);
    assert.equal((await start(modules[1].id)).status, 201);
    assert.equal((await start(modules[1].id, "bob")).status, 403);
  });
  await t.test("per-question checks reveal feedback only after locking the selected answer", async () => {
    const attempt = (await start(modules[0].id)).data;
    const q = attempt.questions[0];
    const check = (selectedIndex, studentId = "alice", questionId = q.id) => request(`/attempts/${attempt.attemptId}/check`, {studentId, questionId, selectedIndex});
    assert.equal((await check(0, "bob")).status, 404);
    assert.equal((await check(-1)).status, 400);
    assert.equal((await check("0")).status, 400);
    assert.equal((await check(0, "alice", new mongoose.Types.ObjectId().toString())).status, 400);
    assert.equal((await Attempt.findById(attempt.attemptId)).checkedAnswers.length, 0);
    const incorrect = await check(1);
    assert.equal(incorrect.status, 200);
    assert.equal(incorrect.data.correct, false);
    assert.equal(incorrect.data.correctIndex, 0);
    assert.equal(incorrect.data.correctAnswer, "Correct");
    assert.ok(incorrect.data.explanation);
    assert.equal((await check(1)).status, 200); // a retry after a lost response is safe
    assert.equal((await check(0)).status, 409);
    assert.equal((await Attempt.findById(attempt.attemptId)).checkedAnswers.length, 1);
    assert.equal((await submit(attempt, 10)).status, 409); // cannot overwrite a revealed answer
    const final = await request(`/attempts/${attempt.attemptId}/submit`, {
      studentId: "alice", answers: attempt.questions.map((item, index) => ({questionId:item.id,selectedIndex:index === 0 ? 1 : 0})),
    });
    assert.equal(final.status, 200);
    assert.equal(final.data.score, 90);
    assert.equal(final.data.review[0].correct, false);
    assert.equal((await check(1)).status, 409);
  });
  await t.test("concurrent checks cannot change or duplicate a submitted answer", async () => {
    const attempt = (await start(modules[0].id)).data;
    const questionId = attempt.questions[0].id;
    const responses = await Promise.all([0, 1].map(selectedIndex => request(`/attempts/${attempt.attemptId}/check`, {studentId:"alice",questionId,selectedIndex})));
    assert.deepEqual(responses.map(r => r.status).sort(), [200,409]);
    const saved = await Attempt.findById(attempt.attemptId);
    assert.equal(saved.checkedAnswers.length, 1);
    const winner = responses.find(r => r.status === 200).data;
    assert.equal(saved.checkedAnswers[0].selectedIndex, winner.selectedIndex);
    assert.equal(saved.checkedAnswers[0].isCorrect, winner.correct);
    const rest = attempt.questions.slice(1);
    for (const question of rest) {
      const res = await request(`/attempts/${attempt.attemptId}/check`, {studentId:"alice",questionId:question.id,selectedIndex:0});
      assert.equal(res.data.correct, true);
    }
    const finished = await request(`/attempts/${attempt.attemptId}/submit`, {studentId:"alice", answers: attempt.questions.map((q, i) => ({questionId:q.id,selectedIndex:i === 0 ? winner.selectedIndex : 0}))});
    assert.equal(finished.status, 200);
    assert.equal(finished.data.score, winner.correct ? 100 : 90);
  });
  await t.test("non-Python subjects can start assessments", async () => {
    const other = await Module.create({ subjectId: "fixture-subject", slug: "fixture-subject-test", title: "JS", order: 1, duration: "5 min", summary: "JS test", questions });
    assert.equal((await start(other.id)).status, 201);
    const subject = await request("/subjects/python?studentId=alice");
    assert.ok(subject.data.recentAttempts.every(a => modules.some(m => m.id === a.moduleId)));
  });
  await t.test("Computer catalog, PDF references, retakes and independent unlocking", async () => {
    const { seedComputerBasics } = require("./seed-computer");
    await seedComputerBasics();
    const before = await Module.find({ subjectId: "computer-basics" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedComputerBasics();
    const after = await Module.find({ subjectId: "computer-basics" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["computer-basics", "python"]);
    assert.equal(catalog.data.find(s => s.id === "computer-basics").sourcePdf, "/resources/computer-introduction.pdf");
    let course = (await request("/subjects/computer-basics?studentId=alice")).data;
    assert.equal(course.title, "Computer");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "computer-basics");
      assert.ok(lesson.data.sourcePages);
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers: snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length })) });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/computer-basics?studentId=alice")).data;
    assert.equal(course.passedCount, 5);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("Notepad catalog, references, retakes and independent unlocking", async () => {
    const { seedNotepad } = require("./seed-notepad");
    await seedNotepad();
    const before = await Module.find({ subjectId: "notepad" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedNotepad();
    const after = await Module.find({ subjectId: "notepad" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["computer-basics", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "notepad").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/notepad?studentId=alice")).data;
    assert.equal(course.title, "Notepad");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "notepad");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers: snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length })) });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/notepad?studentId=alice")).data;
    assert.equal(course.passedCount, 5);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("Word catalog, immediate feedback, retakes and independent unlocking", async () => {
    const { seedWord } = require("./seed-word");
    await seedWord();
    const before = await Module.find({ subjectId: "ms-word" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedWord();
    const after = await Module.find({ subjectId: "ms-word" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["computer-basics", "ms-word", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "ms-word").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/ms-word?studentId=alice")).data;
    assert.equal(course.title, "MS Word");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "ms-word");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [i, answer] of answers.entries()) {
          const feedback = await request(`/attempts/${started.attemptId}/check`, {studentId:"alice", ...answer});
          assert.equal(feedback.status, 200);
          assert.equal(feedback.data.correct, i < Math.floor(started.questions.length * correctCount / 10));
          assert.ok(feedback.data.correctAnswer);
          assert.ok(feedback.data.explanation);
        }
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/ms-word?studentId=alice")).data;
    assert.equal(course.passedCount, 5);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("Excel catalog, immediate feedback, retakes and independent unlocking", async () => {
    const { seedExcel } = require("./seed-excel");
    await seedExcel();
    const before = await Module.find({ subjectId: "ms-excel" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedExcel();
    const after = await Module.find({ subjectId: "ms-excel" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["computer-basics", "ms-excel", "ms-word", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "ms-excel").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/ms-excel?studentId=alice")).data;
    assert.equal(course.title, "MS Excel");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "ms-excel");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [i, answer] of answers.entries()) {
          const feedback = await request(`/attempts/${started.attemptId}/check`, {studentId:"alice", ...answer});
          assert.equal(feedback.status, 200);
          assert.equal(feedback.data.correct, i < Math.floor(started.questions.length * correctCount / 10));
          assert.ok(feedback.data.correctAnswer);
          assert.ok(feedback.data.explanation);
        }
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/ms-excel?studentId=alice")).data;
    assert.equal(course.passedCount, 5);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("C catalog, immediate feedback, retakes and independent unlocking", async () => {
    const { seedC } = require("./seed-c");
    await seedC();
    const before = await Module.find({ subjectId: "c" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedC();
    const after = await Module.find({ subjectId: "c" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["c", "computer-basics", "ms-excel", "ms-word", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "c").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/c?studentId=alice")).data;
    assert.equal(course.title, "C Programming");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "c");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [i, answer] of answers.entries()) {
          const feedback = await request(`/attempts/${started.attemptId}/check`, {studentId:"alice", ...answer});
          assert.equal(feedback.status, 200);
          assert.equal(feedback.data.correct, i < Math.floor(started.questions.length * correctCount / 10));
          assert.ok(feedback.data.correctAnswer);
          assert.ok(feedback.data.explanation);
        }
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/c?studentId=alice")).data;
    assert.equal(course.passedCount, 7);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("C++ catalog, immediate feedback, retakes and independent unlocking", async () => {
    const { seedCpp } = require("./seed-cpp");
    await seedCpp();
    const before = await Module.find({ subjectId: "cpp" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedCpp();
    const after = await Module.find({ subjectId: "cpp" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["c", "computer-basics", "cpp", "ms-excel", "ms-word", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "cpp").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/cpp?studentId=alice")).data;
    assert.equal(course.title, "C++ Programming");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "cpp");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [i, answer] of answers.entries()) {
          const feedback = await request(`/attempts/${started.attemptId}/check`, {studentId:"alice", ...answer});
          assert.equal(feedback.status, 200);
          assert.equal(feedback.data.correct, i < Math.floor(started.questions.length * correctCount / 10));
          assert.ok(feedback.data.correctAnswer);
          assert.ok(feedback.data.explanation);
        }
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/cpp?studentId=alice")).data;
    assert.equal(course.passedCount, 7);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("Java catalog, immediate feedback, retakes and independent unlocking", async () => {
    const { seedJava } = require("./seed-java");
    await seedJava();
    const before = await Module.find({ subjectId: "java" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedJava();
    const after = await Module.find({ subjectId: "java" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["c", "computer-basics", "cpp", "java", "ms-excel", "ms-word", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "java").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/java?studentId=alice")).data;
    assert.equal(course.title, "Java Programming");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "java");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [i, answer] of answers.entries()) {
          const feedback = await request(`/attempts/${started.attemptId}/check`, {studentId:"alice", ...answer});
          assert.equal(feedback.status, 200);
          assert.equal(feedback.data.correct, i < Math.floor(started.questions.length * correctCount / 10));
          assert.ok(feedback.data.correctAnswer);
          assert.ok(feedback.data.explanation);
        }
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/java?studentId=alice")).data;
    assert.equal(course.passedCount, 7);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("MySQL catalog, immediate feedback, retakes and independent unlocking", async () => {
    const { seedMysql } = require("./seed-mysql");
    await seedMysql();
    const before = await Module.find({ subjectId: "mysql" }).sort({ order: 1 }).lean();
    const attemptsBefore = await Attempt.countDocuments();
    await seedMysql();
    const after = await Module.find({ subjectId: "mysql" }).sort({ order: 1 }).lean();
    assert.deepEqual(after.map(m => String(m._id)), before.map(m => String(m._id)));
    assert.deepEqual(after.map(m => m.questions.map(q => String(q._id))), before.map(m => m.questions.map(q => String(q._id))));
    assert.equal(await Attempt.countDocuments(), attemptsBefore);
    const catalog = await request("/subjects");
    assert.deepEqual(catalog.data.map(s => s.id).sort(), ["c", "computer-basics", "cpp", "java", "ms-excel", "ms-word", "mysql", "notepad", "python"]);
    assert.ok(catalog.data.find(s => s.id === "mysql").references.every(r => /^https:\/\//.test(r.url)));
    let course = (await request("/subjects/mysql?studentId=alice")).data;
    assert.equal(course.title, "MySQL");
    assert.equal(course.passedCount, 0);
    assert.equal(course.recentAttempts.length, 0);
    assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
    for (let index = 0; index < before.length; index += 1) {
      const module = before[index];
      const lesson = await request(`/modules/${module._id}?studentId=alice`);
      assert.equal(lesson.data.subjectId, "mysql");
      assert.ok(lesson.data.notes.some(note => note.startsWith("Practice:")));
      const runAttempt = async (correctCount) => {
        const started = (await start(module._id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < Math.floor(started.questions.length * correctCount / 10) ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [i, answer] of answers.entries()) {
          const feedback = await request(`/attempts/${started.attemptId}/check`, {studentId:"alice", ...answer});
          assert.equal(feedback.status, 200);
          assert.equal(feedback.data.correct, i < Math.floor(started.questions.length * correctCount / 10));
          assert.ok(feedback.data.correctAnswer);
          assert.ok(feedback.data.explanation);
        }
        return request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
      };
      if (index === 0) {
        assert.equal((await runAttempt(7)).data.passed, false);
        assert.equal((await start(before[1]._id)).status, 403);
      }
      const result = await runAttempt(8);
      assert.equal(result.status, 200);
      assert.equal(result.data.score, 80);
      assert.equal(result.data.passed, true);
    }
    course = (await request("/subjects/mysql?studentId=alice")).data;
    assert.equal(course.passedCount, 5);
    assert.ok(course.recentAttempts.every(a => before.some(m => String(m._id) === a.moduleId)));
    assert.equal((await request("/subjects/python?studentId=alice")).data.passedCount, 1);
    assert.equal((await start(before[1]._id, "bob")).status, 403);
  });
  await t.test("Full Stack group contains ten subjects and reuses existing MySQL unchanged",async()=>{
    const {seedFullstack}=require("./seed-fullstack");
    const {subjectIds}=require("./fullstack");
    const mysqlBefore=await Module.find({subjectId:"mysql"}).sort({order:1}).lean();
    const attemptsBefore=await Attempt.countDocuments();
    await seedFullstack();
    const first=await Module.find({subjectId:{$in:subjectIds}}).sort({slug:1}).lean();
    await seedFullstack();
    const second=await Module.find({subjectId:{$in:subjectIds}}).sort({slug:1}).lean();
    assert.equal(first.length,45);
    assert.deepEqual(second.map(m=>String(m._id)),first.map(m=>String(m._id)));
    assert.deepEqual(second.map(m=>m.questions.map(q=>String(q._id))),first.map(m=>m.questions.map(q=>String(q._id))));
    assert.equal(await Attempt.countDocuments(),attemptsBefore);
    assert.deepEqual(await Module.find({subjectId:"mysql"}).sort({order:1}).lean(),mysqlBefore);
    assert.equal(await Module.countDocuments({subjectId:"mysql"}),5);
    const group=(await request("/groups/full-stack")).data;
    assert.deepEqual(group.subjectIds,["html","css","javascript","react","mysql","mongodb","springboot","express","nodejs","django"]);
    assert.equal(group.subjects.length,10);
    assert.equal(new Set(group.subjectIds).size,10);
    assert.equal(group.subjects.find(s=>s.id==="mysql").title,"MySQL");
    const groups=await request("/groups");
    assert.ok(groups.data.find(g=>g.id==="core").subjectIds.includes("mysql"));
    assert.equal((await request("/groups/missing")).status,404);
    assert.equal((await request("/subjects/mysql?studentId=alice")).data.passedCount,5);
    for(const id of subjectIds){
      let course=(await request(`/subjects/${id}?studentId=alice`)).data;
      assert.equal(course.modules.length,5,id);
      assert.deepEqual(course.modules.map(m=>m.status),["available","locked","locked","locked","locked"]);
      for(const module of course.modules){
        const lesson=await request(`/modules/${module.id}?studentId=alice`);
        assert.equal(lesson.status,200);
        const started=(await start(module.id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q=>!("correctIndex" in q)));
        const snapshot=await Attempt.findById(started.attemptId);
        const answers=snapshot.questionSnapshots.map((q,i)=>({questionId:String(q.questionId),selectedIndex:i<8?q.correctIndex:(q.correctIndex+1)%q.options.length}));
        for(const [index,answer] of answers.entries()){
          const feedback=await request(`/attempts/${started.attemptId}/check`,{studentId:"alice",...answer});
          assert.equal(feedback.status,200);
          assert.equal(feedback.data.correct,index<8);
          assert.ok(feedback.data.correctAnswer);
        }
        const result=await request(`/attempts/${started.attemptId}/submit`,{studentId:"alice",answers});
        assert.equal(result.status,200);
        assert.equal(result.data.score,80);
        assert.equal(result.data.passed,true);
      }
      course=(await request(`/subjects/${id}?studentId=alice`)).data;
      assert.equal(course.passedCount,5);
      assert.equal((await start(course.modules[1].id,"bob")).status,403);
    }
    assert.deepEqual(await Module.find({subjectId:"mysql"}).sort({order:1}).lean(),mysqlBefore);
    assert.equal((await request("/subjects/mysql?studentId=alice")).data.passedCount,5);
  });
  await t.test("Data Analyst group reuses existing courses and completes seven new assessment flows", async () => {
    const { seedDataAnalyst } = require("./seed-data-analyst");
    const { subjectIds } = require("./data-analyst");
    const existing = await Module.find({ subjectId: { $nin: subjectIds } }).sort({ slug: 1 }).lean();
    const attemptsBefore = await Attempt.find().sort({ _id: 1 }).lean();
    const shared = ["ms-excel", "mysql", "python"];
    const sharedBefore = await Promise.all(shared.map(id => request(`/subjects/${id}?studentId=alice`)));
    await seedDataAnalyst();
    const first = await Module.find({ subjectId: { $in: subjectIds } }).sort({ slug: 1 }).lean();
    await seedDataAnalyst();
    const second = await Module.find({ subjectId: { $in: subjectIds } }).sort({ slug: 1 }).lean();
    assert.equal(first.length, 35);
    assert.deepEqual(second, first, "Repeat seeding preserves all lesson and question records");
    assert.deepEqual(await Attempt.find().sort({ _id: 1 }).lean(), attemptsBefore);
    assert.deepEqual(await Module.find({ subjectId: { $nin: subjectIds } }).sort({ slug: 1 }).lean(), existing);
    const group = (await request("/groups/data-analyst")).data;
    assert.deepEqual(group.subjectIds, [...shared, ...subjectIds]);
    assert.equal(group.subjects.length, 10);
    assert.equal(new Set(group.subjectIds).size, 10);
    assert.deepEqual(group.subjects.map(s => s.id), group.subjectIds);
    assert.deepEqual((await request("/groups")).data.filter(g => !g.isEnrollment).map(g => g.id), require("./course-groups").map(g => g.id));
    assert.equal((await request("/subjects")).data.length, 25);
    for (const id of subjectIds) {
      let course = (await request(`/subjects/${id}?studentId=alice`)).data;
      assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
      const failed = (await start(course.modules[0].id)).data;
      const failedSnapshot = await Attempt.findById(failed.attemptId);
      const failedAnswers = failedSnapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < 7 ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
      const failedResult = await request(`/attempts/${failed.attemptId}/submit`, { studentId: "alice", answers: failedAnswers });
      assert.equal(failedResult.data.score, 70);
      assert.equal(failedResult.data.passed, false);
      assert.equal((await start(course.modules[1].id)).status, 403);
      for (const module of course.modules) {
        assert.equal((await request(`/modules/${module.id}?studentId=alice`)).status, 200);
        const started = (await start(module.id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q) && !("explanation" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < 8 ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [index, answer] of answers.entries()) {
          const checked = await request(`/attempts/${started.attemptId}/check`, { studentId: "alice", ...answer });
          assert.equal(checked.status, 200);
          assert.equal(checked.data.correct, index < 8);
          assert.ok(checked.data.correctAnswer && checked.data.explanation);
        }
        const result = await request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
        assert.equal(result.status, 200);
        assert.equal(result.data.score, 80);
        assert.equal(result.data.passed, true);
      }
      course = (await request(`/subjects/${id}?studentId=alice`)).data;
      assert.equal(course.passedCount, 5);
      assert.equal(course.recentAttempts.length > 0, true);
      assert.equal((await start(course.modules[1].id, "bob")).status, 403);
    }
    for (const [index, id] of shared.entries()) {
      const after = await request(`/subjects/${id}?studentId=alice`);
      assert.deepEqual(after.data, sharedBefore[index].data, `${id} progress remains shared and unchanged`);
    }
    assert.deepEqual(await Module.find({ subjectId: { $nin: subjectIds } }).sort({ slug: 1 }).lean(), existing);
    const sharedModuleIds = existing.filter(m => shared.includes(m.subjectId)).map(m => m._id);
    const sharedAttemptsBefore = attemptsBefore.filter(a => sharedModuleIds.some(id => String(id) === String(a.moduleId)));
    assert.deepEqual(await Attempt.find({ moduleId: { $in: sharedModuleIds } }).sort({ _id: 1 }).lean(), sharedAttemptsBefore);
  });
  await t.test("Data Science group reuses five foundation courses and completes all new assessment flows", async () => {
    const { seedDataScience } = require("./seed-data-science");
    const { subjectIds } = require("./data-science");
    const existing = await Module.find({ subjectId: { $nin: subjectIds } }).sort({ slug: 1 }).lean();
    const attemptsBefore = await Attempt.find().sort({ _id: 1 }).lean();
    const shared = ["python", "mysql", "statistics", "numpy-pandas", "data-visualization"];
    const sharedBefore = await Promise.all(shared.map(id => request(`/subjects/${id}?studentId=alice`)));
    await seedDataScience();
    const first = await Module.find({ subjectId: { $in: subjectIds } }).sort({ slug: 1 }).lean();
    await seedDataScience();
    const second = await Module.find({ subjectId: { $in: subjectIds } }).sort({ slug: 1 }).lean();
    assert.equal(first.length, 25);
    assert.deepEqual(second, first, "Repeat seeding preserves all lesson and question records");
    assert.deepEqual(await Attempt.find().sort({ _id: 1 }).lean(), attemptsBefore);
    assert.deepEqual(await Module.find({ subjectId: { $nin: subjectIds } }).sort({ slug: 1 }).lean(), existing);
    const group = (await request("/groups/data-science")).data;
    assert.deepEqual(group.subjectIds, [...shared, ...subjectIds]);
    assert.equal(group.subjects.length, 10);
    assert.equal(new Set(group.subjectIds).size, 10);
    assert.deepEqual(group.subjects.map(s => s.id), group.subjectIds);
    assert.deepEqual((await request("/groups")).data.filter(g => !g.isEnrollment).map(g => g.id), require("./course-groups").map(g => g.id));
    assert.equal((await request("/subjects")).data.length, 30);
    for (const id of subjectIds) {
      let course = (await request(`/subjects/${id}?studentId=alice`)).data;
      assert.deepEqual(course.modules.map(m => m.status), ["available", "locked", "locked", "locked", "locked"]);
      const failed = (await start(course.modules[0].id)).data;
      const failedSnapshot = await Attempt.findById(failed.attemptId);
      const failedAnswers = failedSnapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < 7 ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
      const failedResult = await request(`/attempts/${failed.attemptId}/submit`, { studentId: "alice", answers: failedAnswers });
      assert.equal(failedResult.data.score, 70);
      assert.equal(failedResult.data.passed, false);
      assert.equal((await start(course.modules[1].id)).status, 403);
      for (const module of course.modules) {
        assert.equal((await request(`/modules/${module.id}?studentId=alice`)).status, 200);
        const started = (await start(module.id)).data;
        assert.equal(started.questions.length, Math.min(25, (await Module.findById(module._id || module.id)).questions.length));
        assert.ok(started.questions.every(q => !("correctIndex" in q) && !("explanation" in q)));
        const snapshot = await Attempt.findById(started.attemptId);
        const answers = snapshot.questionSnapshots.map((q, i) => ({ questionId: String(q.questionId), selectedIndex: i < 8 ? q.correctIndex : (q.correctIndex + 1) % q.options.length }));
        for (const [index, answer] of answers.entries()) {
          const checked = await request(`/attempts/${started.attemptId}/check`, { studentId: "alice", ...answer });
          assert.equal(checked.status, 200);
          assert.equal(checked.data.correct, index < 8);
          assert.ok(checked.data.correctAnswer && checked.data.explanation);
        }
        const result = await request(`/attempts/${started.attemptId}/submit`, { studentId: "alice", answers });
        assert.equal(result.status, 200);
        assert.equal(result.data.score, 80);
        assert.equal(result.data.passed, true);
      }
      course = (await request(`/subjects/${id}?studentId=alice`)).data;
      assert.equal(course.passedCount, 5);
      assert.equal(course.recentAttempts.length > 0, true);
      assert.equal((await start(course.modules[1].id, "bob")).status, 403);
    }
    for (const [index, id] of shared.entries()) {
      const after = await request(`/subjects/${id}?studentId=alice`);
      assert.deepEqual(after.data, sharedBefore[index].data, `${id} progress remains shared and unchanged`);
    }
    assert.deepEqual(await Module.find({ subjectId: { $nin: subjectIds } }).sort({ slug: 1 }).lean(), existing);
    const sharedModuleIds = existing.filter(m => shared.includes(m.subjectId)).map(m => m._id);
    const sharedAttemptsBefore = attemptsBefore.filter(a => sharedModuleIds.some(id => String(id) === String(a.moduleId)));
    assert.deepEqual(await Attempt.find({ moduleId: { $in: sharedModuleIds } }).sort({ _id: 1 }).lean(), sharedAttemptsBefore);
  });
  await t.test("removing Basics from titles preserves module and question identities",async()=>{
    const legacy=await Module.create({subjectId:"legacy",slug:"legacy-title-test",title:"Legacy Basics",order:1,duration:"5 min",summary:"Title migration test",questions});
    const before=legacy.questions.map(q=>String(q._id));
    const attemptCount=await Attempt.countDocuments();
    const {migrateTitles}=require("./migrate-titles");
    await migrateTitles();
    const updated=await Module.findById(legacy._id);
    assert.equal(updated.title,"Legacy");
    assert.deepEqual(updated.questions.map(q=>String(q._id)),before);
    assert.equal(await Attempt.countDocuments(),attemptCount);
    assert.equal(await migrateTitles(),0);
  });
  await t.test("invalid student identifiers and invalid JSON return 400", async () => {
    assert.equal((await request("/subjects/python?studentId[$ne]=x")).status, 400);
    const res = await fetch(base + "/modules/x/attempts", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" });
    assert.equal(res.status, 400);
  });
});

test("seeded modules have valid question banks and practice coverage", () => {
  const { fullQuestionBank } = require("./seed");
  assert.equal(fullQuestionBank.length, 7);
  for (const module of fullQuestionBank) {
    assert.equal(module.questions.length, 25);
    assert.ok(module.notes.some(note => note.startsWith("Practice:")));
    for (const question of module.questions) {
      assert.ok(question.prompt && question.topic && question.explanation);
      assert.ok(Number.isInteger(question.correctIndex));
      assert.ok(question.correctIndex >= 0 && question.correctIndex < question.options.length);
      assert.equal(new Set(question.options).size, question.options.length);
    }
  }
  const boolean = fullQuestionBank[0].questions.find(q => q.prompt.includes("is_open"));
  assert.ok(boolean.prompt.includes("is_open = 4 > 9"));
});

test("Computer has five source-linked modules and 125 valid questions", () => {
  const lessons = require("./computer-basics");
  assert.equal(lessons.length, 5);
  assert.equal(new Set(lessons.map(m => m.slug)).size, 5);
  for (const [index, lesson] of lessons.entries()) {
    assert.equal(lesson.order, index + 1);
    assert.equal(lesson.subjectId, "computer-basics");
    assert.ok(lesson.sourcePages);
    assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
    assert.equal(lesson.questions.length, 25);
    assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 25);
    for (const question of lesson.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
      assert.ok(question.correctIndex >= 0 && question.correctIndex < 4);
      assert.ok(question.explanation);
    }
  }
});

test("Notepad has five beginner modules, references, and 125 valid questions", () => {
  const lessons = require("./notepad");
  const catalog = require("./subjects");
  assert.equal(lessons.length, 5);
  assert.equal(new Set(lessons.map(m => m.slug)).size, 5);
  assert.ok(catalog.notepad.references.length >= 3);
  for (const [index, lesson] of lessons.entries()) {
    assert.equal(lesson.order, index + 1);
    assert.equal(lesson.subjectId, "notepad");
    assert.ok(lesson.objectives.length >= 3);
    assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
    assert.ok(lesson.example.code);
    assert.equal(lesson.questions.length, 25);
    assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 25);
    for (const question of lesson.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
      assert.ok(question.correctIndex >= 0 && question.correctIndex < 4);
      assert.ok(question.explanation);
    }
  }
});

test("MS Word has five practice modules and 125 valid source-linked questions", () => {
  const lessons = require("./ms-word");
  const catalog = require("./subjects");
  assert.equal(lessons.length, 5);
  assert.equal(new Set(lessons.map(m => m.slug)).size, 5);
  assert.ok(catalog["ms-word"].references.every(ref => new URL(ref.url).hostname === "support.microsoft.com"));
  for (const [index, lesson] of lessons.entries()) {
    assert.equal(lesson.order, index + 1);
    assert.equal(lesson.subjectId, "ms-word");
    assert.ok(lesson.objectives.length >= 3);
    assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
    assert.ok(lesson.example.code);
    assert.equal(lesson.questions.length, 25);
    assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 25);
    for (const question of lesson.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
      assert.ok(Number.isInteger(question.correctIndex));
      assert.ok(question.correctIndex >= 0 && question.correctIndex < 4);
      assert.ok(question.explanation);
    }
  }
});

test("MS Excel has five practice modules and 125 valid source-linked questions", () => {
  const lessons = require("./ms-excel");
  const catalog = require("./subjects");
  assert.equal(lessons.length, 5);
  assert.equal(new Set(lessons.map(m => m.slug)).size, 5);
  assert.ok(catalog["ms-excel"].references.every(ref => new URL(ref.url).hostname === "support.microsoft.com"));
  for (const [index, lesson] of lessons.entries()) {
    assert.equal(lesson.order, index + 1);
    assert.equal(lesson.subjectId, "ms-excel");
    assert.ok(lesson.objectives.length >= 3);
    assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
    assert.ok(lesson.example.code);
    assert.equal(lesson.questions.length, 25);
    assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 25);
    for (const question of lesson.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
      assert.ok(Number.isInteger(question.correctIndex));
      assert.ok(question.correctIndex >= 0 && question.correctIndex < 4);
      assert.ok(question.explanation);
    }
  }
});

test("Excel quiz worked calculations agree with independently calculated results", () => {
  const lessons = require("./ms-excel");
  const checks = [
    [2, "What is the result of =2+3?", 2+3],
    [2, "What does =2+3*4 calculate?", 2+3*4],
    [2, "What does =(2+3)*4 calculate?", (2+3)*4],
    [2, "If B2=2 and C2=50, what does =B2*C2 return?", 2*50],
    [2, "If B3=3 and C3=10, what does =B3*C3 return?", 3*10],
    [2, "If B4=1 and C4=20, what does =B4*C4 return?", 1*20],
    [2, "If D2=100 and F1=10%, what does =D2*$F$1 return?", 100*0.1],
    [3, "For 100, 30, and 20, what is =SUM(D2:D4)?", [100,30,20].reduce((a,b)=>a+b,0)],
    [3, "For 100, 30, and 20, what is the average?", (100+30+20)/3],
    [3, "For cells containing 10, Pen, a blank, and 20, what does COUNT return?", [10,"Pen",null,20].filter(v=>typeof v === "number").length],
  ];
  for (const [index, prompt, expected] of checks) {
    const q = lessons[index].questions.find(q=>q.prompt === prompt);
    assert.ok(q, prompt);
    assert.equal(q.options[q.correctIndex], String(expected), prompt);
  }
});

test("C Programming has seven practice modules and 175 valid source-linked questions", () => {
  const lessons = require("./c-programming");
  const catalog = require("./subjects");
  assert.equal(lessons.length, 7);
  assert.equal(new Set(lessons.map(m => m.slug)).size, 7);
  assert.ok(catalog["c"].references.every(ref => ["www.gnu.org", "gcc.gnu.org", "www.open-std.org"].includes(new URL(ref.url).hostname)));
  for (const [index, lesson] of lessons.entries()) {
    assert.equal(lesson.order, index + 1);
    assert.equal(lesson.subjectId, "c");
    assert.ok(lesson.objectives.length >= 3);
    assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
    assert.ok(lesson.example.code);
    assert.equal(lesson.questions.length, 25);
    assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 25);
    for (const question of lesson.questions) {
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
      assert.ok(Number.isInteger(question.correctIndex));
      assert.ok(question.correctIndex >= 0 && question.correctIndex < 4);
      assert.ok(question.explanation);
    }
  }
});


for (const [id, filename] of [["cpp","cpp-programming"],["java","java-programming"]]) {
  test(`${id} has seven modules, practice tasks, and 175 valid questions`, () => {
    const lessons = require(`./${filename}`);
    assert.equal(lessons.length, 7);
    assert.equal(new Set(lessons.map(m=>m.slug)).size, 7);
    for (const [index, lesson] of lessons.entries()) {
      assert.equal(lesson.subjectId,id);
      assert.equal(lesson.order,index+1);
      assert.ok(!/\bbasics\b/i.test(lesson.title));
      assert.ok(lesson.objectives.length>=3);
      assert.ok(lesson.notes.some(n=>n.startsWith("Practice:")));
      assert.ok(lesson.example.code);
      assert.ok(lesson.expectedOutput);
      assert.equal(lesson.questions.length,25);
      assert.equal(new Set(lesson.questions.map(q=>q.prompt)).size,25);
      for (const q of lesson.questions) {
        assert.equal(q.options.length,4);
        assert.equal(new Set(q.options).size,4);
        assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex>=0 && q.correctIndex<4);
        assert.ok(q.explanation);
      }
    }
  });
}
test("course display titles do not contain Basics",()=>{
  const subjects=require("./subjects");
  assert.ok(Object.values(subjects).every(s=>!/\bbasics\b/i.test(s.title)));
});

test("MySQL has five complete practice modules and 125 valid questions",()=>{
 const lessons=require("./mysql");
 const subject=require("./subjects").mysql;
 assert.equal(lessons.length,5);
 assert.equal(new Set(lessons.map(m=>m.slug)).size,5);
 assert.ok(subject.references.every(ref=>new URL(ref.url).hostname === "dev.mysql.com"));
 for(const [index,lesson] of lessons.entries()) {
  assert.equal(lesson.subjectId,"mysql");
  assert.equal(lesson.order,index+1);
  assert.ok(!/\bbasics\b/i.test(lesson.title));
  assert.ok(lesson.objectives.length>=3);
  assert.ok(lesson.notes.some(n=>n.startsWith("Practice:")));
  assert.ok(lesson.example.code.includes("CREATE TEMPORARY TABLE"));
  assert.ok(lesson.expectedRows.length);
  assert.equal(lesson.questions.length,25);
  assert.equal(new Set(lesson.questions.map(q=>q.prompt)).size,25);
  for(const q of lesson.questions) {
   assert.equal(q.options.length,4);
   assert.equal(new Set(q.options).size,4);
   assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex>=0 && q.correctIndex<4);
   assert.ok(q.explanation);
  }
 }
});

test("Full Stack curriculum has nine new subjects, 45 complete modules, and 450 valid questions",()=>{
 const {subjectIds,lessons}=require("./fullstack");
 assert.equal(subjectIds.length,9);
 assert.ok(!subjectIds.includes("mysql"));
 assert.equal(lessons.length,45);
 assert.equal(new Set(lessons.map(m=>m.slug)).size,45);
 for(const id of subjectIds){
  const course=lessons.filter(m=>m.subjectId===id);
  assert.deepEqual(course.map(m=>m.order),[1,2,3,4,5]);
  for(const lesson of course){
   assert.ok(lesson.objectives.length>=3);
   assert.ok(lesson.notes.some(n=>n.startsWith("Practice:")),lesson.title);
   assert.ok(lesson.example.code && lesson.example.explanation);
   assert.equal(lesson.questions.length,10);
   assert.equal(new Set(lesson.questions.map(q=>q.prompt)).size,10);
   for(const q of lesson.questions){
    assert.equal(q.options.length,4);
    assert.equal(new Set(q.options).size,4);
    assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex>=0 && q.correctIndex<4);
    assert.ok(q.explanation);
   }
  }
 }
});


test("Data Analyst curriculum contains seven new subjects, 35 modules, and 350 explained questions", () => {
  const { subjectIds, lessons } = require("./data-analyst");
  const subjects = require("./subjects");
  assert.equal(subjectIds.length, 7);
  assert.ok(["python", "mysql", "ms-excel"].every(id => !subjectIds.includes(id)));
  assert.equal(lessons.length, 35);
  assert.equal(new Set(lessons.map(l => l.slug)).size, 35);
  for (const id of subjectIds) {
    assert.ok(subjects[id].references.length);
    const modules = lessons.filter(l => l.subjectId === id);
    assert.deepEqual(modules.map(l => l.order), [1, 2, 3, 4, 5]);
    for (const lesson of modules) {
      assert.ok(lesson.summary && lesson.duration && lesson.objectives.length >= 3);
      assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
      assert.ok(lesson.example.code && lesson.example.explanation);
      assert.equal(lesson.questions.length, 10);
      assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 10);
      for (const q of lesson.questions) {
        assert.equal(new Set(q.options).size, 4);
        assert.equal(q.options.length, 4);
        assert.ok(q.topic && q.prompt && q.explanation.length > 20);
        assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
      }
    }
  }
});

test("Data Science curriculum contains five new subjects, 25 modules, and 250 explained questions", () => {
  const { subjectIds, lessons } = require("./data-science");
  const subjects = require("./subjects");
  assert.equal(subjectIds.length, 5);
  assert.ok(["python", "mysql", "statistics", "numpy-pandas", "data-visualization"].every(id => !subjectIds.includes(id)));
  assert.equal(lessons.length, 25);
  assert.equal(new Set(lessons.map(l => l.slug)).size, 25);
  for (const id of subjectIds) {
    assert.ok(subjects[id].references.length);
    const modules = lessons.filter(l => l.subjectId === id);
    assert.deepEqual(modules.map(l => l.order), [1, 2, 3, 4, 5]);
    for (const lesson of modules) {
      assert.ok(lesson.summary && lesson.duration && lesson.objectives.length >= 3);
      assert.ok(lesson.notes.some(n => n.startsWith("Practice:")));
      assert.ok(lesson.example.code && lesson.example.explanation);
      assert.equal(lesson.questions.length, 10);
      assert.equal(new Set(lesson.questions.map(q => q.prompt)).size, 10);
      for (const q of lesson.questions) {
        assert.equal(new Set(q.options).size, 4);
        assert.equal(q.options.length, 4);
        assert.ok(q.topic && q.prompt && q.explanation.length > 20);
        assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < 4);
      }
    }
  }
});
