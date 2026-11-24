const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

process.env.BUILTIN_CONTENT ||= "files";

const mongoose = require("mongoose");
const app = require("./app");

const port = process.env.PORT || 5000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal";

Promise.resolve()
  .then(()=>require("./local-mongo").ensureLocalMongo(mongoUri))
  .then(()=>mongoose.connect(mongoUri))
  .then(async () => {
    const { Module, User, LoginSession, CourseDraft, GeneratedCourse, EnrollmentCourse, MessageLog } = require("./models");
    await Promise.all([Module.init(), User.init(), LoginSession.init(), CourseDraft.init(), GeneratedCourse.init(), EnrollmentCourse.init(), MessageLog.init()]);
    await Promise.all(["Batch","Assignment","Submission","SubmissionFile","LessonActivity"].map(name=>require("./models")[name].init()));
    await require("./enrollment").seedEnrollmentExample();
    require("./auth").setupCode();
    require("./auth").recoveryCode();
    await require("./admin").recoverInterruptedDrafts();
    app.listen(port, () => {
      console.log(`Assessment API listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error("Could not connect to MongoDB:", error.message);
    process.exitCode = 1;
  });
