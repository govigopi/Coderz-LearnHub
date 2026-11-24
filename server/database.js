const mongoose = require("mongoose");

async function initializeDatabase(uri, options) {
  await mongoose.connect(uri, options);
  const models = require("./models");
  const indexedModels = [
    "Module", "User", "LoginSession", "CourseDraft", "GeneratedCourse",
    "EnrollmentCourse", "MessageLog", "Batch", "Assignment", "Submission",
    "SubmissionFile", "LessonActivity",
  ];
  await Promise.all(indexedModels.map(name => models[name].init()));
  const enrollment = require("./enrollment");
  await enrollment.seedEnrollmentExample();
  await enrollment.seedBuiltInEnrollmentCourses();
}

module.exports = { initializeDatabase };
