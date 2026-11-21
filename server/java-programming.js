// Original beginner exercises with linked language references.
const filenames = ["java-start", "java-control", "java-methods-arrays", "java-strings-collections", "java-classes"];
module.exports = filenames.map((name, index) => {
  const lesson = require(`./content/${name}.json`);
  return { ...lesson, subjectId: "java", order: index + 1,
    questions: lesson.questions.map(([topic, prompt, correct, ...wrong], questionIndex) => {
      const choices = [correct, ...wrong];
      const offset = questionIndex % choices.length;
      const related = lesson.notes.find(note => note.toLowerCase().includes(topic.toLowerCase()));
      return { topic, prompt, options: [...choices.slice(offset), ...choices.slice(0, offset)], correctIndex: (choices.length - offset) % choices.length,
        explanation: related ? `${correct}. ${related}` : `${correct}. Try this operation with the sample text in the practice task and verify the result.`, difficulty: "Easy" };
    }) };
});

module.exports.push(require("./debugging-modules").find(m=>m.subjectId==="java"));

module.exports.push(require("./syntax-modules").find(m=>m.subjectId==="java"));

require("./question-quality").applyQuestionCorrections(Array.isArray(module.exports)?module.exports:module.exports.lessons);
