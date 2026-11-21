// Shared foundation courses are reused through group membership, never duplicated here.
const subjectIds = ["science-math", "feature-engineering", "machine-learning", "model-evaluation", "science-projects"];
const lessons = subjectIds.flatMap(id => require(`./content/science-${id}.json`).map(lesson => ({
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
