const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

process.env.BUILTIN_CONTENT ||= "files";

const { initializeDatabase } = require("./database");
const app = require("./app");

const port = process.env.PORT || 5000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal";

Promise.resolve()
  .then(()=>require("./local-mongo").ensureLocalMongo(mongoUri))
  .then(() => initializeDatabase(mongoUri))
  .then(async () => {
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
