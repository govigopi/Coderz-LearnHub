require("dotenv").config();
const mongoose = require("mongoose");
const { Module } = require("./models");
const lessons = require("./java-programming");
async function seedJava() {
  for (const lesson of lessons) {
    await Module.updateOne({subjectId: lesson.subjectId, slug: lesson.slug}, {$setOnInsert: lesson}, {upsert: true, runValidators: true});
  }
}
module.exports = {seedJava};
if (require.main === module) {
  mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal")
    .then(seedJava)
    .then(() => console.log("Java Programming ready: 7 modules and 175 questions."))
    .catch(error => {console.error(error.message);process.exitCode=1;})
    .finally(() => mongoose.disconnect());
}
