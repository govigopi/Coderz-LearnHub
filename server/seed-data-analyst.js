require("dotenv").config();
const mongoose = require("mongoose");
const { Module } = require("./models");
const { lessons } = require("./data-analyst");
async function seedDataAnalyst() {
  for (const lesson of lessons) {
    await Module.updateOne({ subjectId: lesson.subjectId, slug: lesson.slug },
      { $setOnInsert: lesson }, { upsert: true, runValidators: true });
  }
}
module.exports = { seedDataAnalyst };
if (require.main === module) {
  mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal")
    .then(seedDataAnalyst)
    .then(() => console.log("Data Analyst ready: 7 new subjects, 35 modules, 350 questions; existing Python, Excel, and MySQL reused."))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}
