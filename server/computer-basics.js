// Lessons adapted from the user-provided Computer Introduction handbook.
const filenames = ["computer-introduction", "computer-devices", "computer-software", "computer-types", "computer-files"];
module.exports = filenames.map((name, index) => {
  const lesson = require(`./content/${name}.json`);
  return {
    ...lesson, subjectId: "computer-basics", order: index + 1,
    questions: lesson.questions.map(([topic, prompt, correct, ...wrong], questionIndex) => {
      const choices = [correct, ...wrong];
      const offset = questionIndex % choices.length;
      return { topic, prompt, options: [...choices.slice(offset), ...choices.slice(0, offset)], correctIndex: (choices.length - offset) % choices.length,
        explanation: `${correct}. ${lesson.notes.find(note => note.toLowerCase().includes(topic.toLowerCase())) || lesson.notes[0]}`, difficulty: "Easy" };
    }),
  };
});

require("./question-quality").applyQuestionCorrections(Array.isArray(module.exports)?module.exports:module.exports.lessons);
