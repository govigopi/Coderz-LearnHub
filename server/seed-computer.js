require("dotenv").config();
const mongoose = require("mongoose");
const { Module } = require("./models");
const lessons = require("./computer-basics");
async function seedComputerBasics() {
  for (const lesson of lessons) {
    // Insert-only: reruns preserve question IDs and existing student progress.
    await Module.updateOne({ subjectId: lesson.subjectId, slug: lesson.slug }, { $setOnInsert: lesson }, { upsert: true, runValidators: true });
  }
}
module.exports = { seedComputerBasics };
if (require.main === module) {
  mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal")
    .then(seedComputerBasics)
    .then(() => console.log("Computer ready: 5 modules and 125 questions."))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}
