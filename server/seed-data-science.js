require("dotenv").config();
const mongoose = require("mongoose");
const { Module } = require("./models");
const { lessons } = require("./data-science");
async function seedDataScience() {
  for (const lesson of lessons) {
    await Module.updateOne({ subjectId: lesson.subjectId, slug: lesson.slug },
      { $setOnInsert: lesson }, { upsert: true, runValidators: true });
  }
}
module.exports = { seedDataScience };
if (require.main === module) {
  mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal")
    .then(seedDataScience)
    .then(() => console.log("Data Science ready: 5 new subjects, 25 modules, 250 questions; five existing foundation courses reused."))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}
