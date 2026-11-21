// Original beginner exercises with linked MySQL references.
const filenames = ["mysql-databases-tables", "mysql-data-changes", "mysql-select-filter-sort", "mysql-aggregates-grouping", "mysql-joins-null"];
module.exports = filenames.map((name, index) => {
  const lesson = require(`./content/${name}.json`);
  return { ...lesson, subjectId: "mysql", order: index + 1,
    questions: lesson.questions.map(([topic, prompt, correct, ...wrong], questionIndex) => {
      const choices = [correct, ...wrong];
      const offset = questionIndex % choices.length;
      const related = lesson.notes.find(note => note.toLowerCase().includes(topic.toLowerCase()));
      return { topic, prompt, options: [...choices.slice(offset), ...choices.slice(0, offset)], correctIndex: (choices.length - offset) % choices.length,
        explanation: related ? `${correct}. ${related}` : `${correct}. Try this operation with the sample text in the practice task and verify the result.`, difficulty: "Easy" };
    }) };
});

require("./question-quality").applyQuestionCorrections(Array.isArray(module.exports)?module.exports:module.exports.lessons);
