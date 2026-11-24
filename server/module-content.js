const { createHash } = require("node:crypto");
const { ObjectId } = require("mongoose").Types;
const { Module } = require("./models");
const sift = require("sift").default;

let builtins;

function stableId(key) {
  return new ObjectId(createHash("sha256").update(key).digest("hex").slice(0, 24));
}

function builtinModules() {
  if (builtins) return builtins;
  const lessons = [
    ...require("./seed").fullQuestionBank,
    ...require("./computer-basics"),
    ...require("./notepad"),
    ...require("./ms-word"),
    ...require("./ms-excel"),
    ...require("./c-programming"),
    ...require("./cpp-programming"),
    ...require("./java-programming"),
    ...require("./mysql"),
    ...require("./fullstack").lessons,
    ...require("./data-analyst").lessons,
    ...require("./data-science").lessons,
  ];
  builtins = lessons.map(lesson => {
    const key = `${lesson.subjectId}/${lesson.slug}`;
    const doc = new Module({
      ...lesson,
      _id: stableId(key),
      __v: 0,
      questions: lesson.questions.map((question, index) => ({
        ...question,
        _id: stableId(`${key}/question/${index}`),
      })),
    }).toObject();
    return { doc, matchable: forMatching(doc) };
  });
  return builtins;
}

function forMatching(value) {
  if (value instanceof ObjectId) return value.toHexString();
  if (Array.isArray(value)) return value.map(forMatching);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, forMatching(item)]));
  }
  return value;
}

function project(doc, fields) {
  if (!fields) return doc;
  const result = { _id: doc._id };
  for (const field of fields.split(/\s+/)) {
    if (field === "questions._id") {
      result.questions = doc.questions.map(question => ({ _id: question._id }));
    } else if (Object.hasOwn(doc, field)) {
      result[field] = doc[field];
    }
  }
  return result;
}

function query(filter, single = false) {
  if (process.env.BUILTIN_CONTENT !== "files") {
    return single ? Module.findOne(filter) : Module.find(filter);
  }
  let fields;
  let order;
  return {
    select(value) { fields = value; return this; },
    sort(value) { order = value; return this; },
    async lean() {
      const databaseQuery = Module.find(filter);
      const matches = sift(forMatching(databaseQuery.cast(Module)));
      const local = builtinModules().filter(entry => matches(entry.matchable)).map(entry => entry.doc);
      const overrides = local.length ? await Module.distinct("slug", { slug: { $in: local.map(doc => doc.slug) } }) : [];
      const stored = await databaseQuery.select(fields ? `${fields} slug` : undefined).lean();
      const overridden = new Set([...overrides, ...stored.map(doc => doc.slug)]);
      const rows = stored.concat(local.filter(doc => !overridden.has(doc.slug)));
      if (order) {
        const keys = Object.entries(order);
        rows.sort((left, right) => {
          for (const [key, direction] of keys) {
            if (left[key] < right[key]) return -direction;
            if (left[key] > right[key]) return direction;
          }
          return 0;
        });
      }
      return single ? (rows.length ? project(rows[0], fields) : null) : rows.map(doc => project(doc, fields));
    },
  };
}

async function ensureStored(doc) {
  if (process.env.BUILTIN_CONTENT !== "files") return;
  if (!builtinModules().some(builtin => builtin.doc._id.equals(doc._id))) return;
  try {
    await Module.updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true, setDefaultsOnInsert: false });
  } catch (error) {
    if (error.code !== 11000) throw error;
    // A concurrent editor may have inserted the same module before this request.
    if (!await Module.exists({ _id: doc._id })) throw error;
  }
}

module.exports = {
  find: filter => query(filter),
  findOne: filter => query(filter, true),
  async exists(filter) {
    if (process.env.BUILTIN_CONTENT !== "files") return Module.exists(filter);
    return !!(await query(filter, true).select("_id").lean());
  },
  async countDocuments(filter) {
    if (process.env.BUILTIN_CONTENT !== "files") return Module.countDocuments(filter);
    return (await query(filter).select("_id").lean()).length;
  },
  async distinct(field, filter = {}) {
    if (process.env.BUILTIN_CONTENT !== "files") return Module.distinct(field, filter);
    return [...new Set((await query(filter).select(field).lean()).map(doc => doc[field]))];
  },
  ensureStored,
};
