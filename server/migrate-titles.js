require("dotenv").config();
const mongoose = require("mongoose");
const { Module } = require("./models");
async function migrateTitles() {
  const modules = await Module.find({title: /\bbasics\b/i}).select("title").lean();
  for (const module of modules) {
    const title = module.title.replace(/C Basics,/i,"C Syntax,").replace(/Pointer Basics/i,"Pointers").replace(/\s*\bbasics\b/gi,"").trim();
    await Module.updateOne({_id:module._id},{$set:{title}});
  }
  return modules.length;
}
module.exports = {migrateTitles};
if (require.main === module) {
  mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal")
    .then(migrateTitles).then(count=>console.log(`Updated ${count} module titles; IDs and progress preserved.`))
    .catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
}
