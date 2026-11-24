const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const mongoose = require("mongoose");
const { Module } = require("./models");
const content = require("./module-content");

test("bundled content works without seeding and preserves existing module IDs", async () => {
  const previous = process.env.BUILTIN_CONTENT;
  process.env.BUILTIN_CONTENT = "files";
  try {
    const dbName = "coderz_module_content_" + randomUUID().replaceAll("-", "");
    await mongoose.connect("mongodb://127.0.0.1:27017", { dbName, serverSelectionTimeoutMS: 5000 });
    await Module.init();

    const modules = await content.find({ subjectId: "python" }).sort({ order: 1 }).lean();
    assert.equal(modules.length, 7);
    assert.equal(await Module.countDocuments(), 0);

    const [first, second] = modules;
    const filter = { $and: [{ _id: { $in: [String(first._id)] } }, { generatedCourseId: { $exists: false } }] };
    const projection = await content.findOne(filter).select("questions._id").lean();
    assert.deepEqual(Object.keys(projection.questions[0]), ["_id"]);

    await Promise.all([content.ensureStored(first), content.ensureStored(first)]);
    assert.equal(await Module.countDocuments(), 1);
    assert.deepEqual((await Module.findById(first._id).lean()).questions, first.questions);

    const legacy = await Module.create({ ...second, _id: new mongoose.Types.ObjectId() });
    assert.equal(await content.exists({ _id: second._id }), false);
    assert.equal(await content.exists({ _id: legacy._id }), true);
    assert.equal(await content.countDocuments({ subjectId: "python" }), modules.length);
  } finally {
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    if (previous === undefined) delete process.env.BUILTIN_CONTENT;
    else process.env.BUILTIN_CONTENT = previous;
  }
});
