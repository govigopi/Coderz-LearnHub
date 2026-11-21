// Existing Python, Excel, and MySQL are reused through group membership only.
const subjectIds = ["statistics", "advanced-excel", "numpy-pandas", "data-visualization", "power-bi", "sql-analytics", "analysis-projects"];
const lessons = subjectIds.flatMap(id => require(`./content/analyst-${id}.json`).map(lesson => ({
  ...lesson,
  questions: lesson.questions.map(([topic, prompt, correct, wrong1, wrong2, wrong3, explanation], index) => {
    const options = [correct, wrong1, wrong2, wrong3];
    const offset = index % options.length;
    return { topic, prompt, options: [...options.slice(offset), ...options.slice(0, offset)],
      correctIndex: (options.length - offset) % options.length, explanation, difficulty: "Easy" };
  })
})));
module.exports = { subjectIds, lessons };

require("./question-quality").applyQuestionCorrections(Array.isArray(module.exports)?module.exports:module.exports.lessons);
