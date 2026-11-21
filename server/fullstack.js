// Full Stack Development reuses MySQL through group membership; it never defines MySQL modules.
const subjectIds = ["html","css","javascript","react","mongodb","springboot","express","nodejs","django"];
const lessons = subjectIds.flatMap(id => require(`./content/fullstack-${id}.json`).map(lesson => ({
 ...lesson,
 questions: lesson.questions.map(([topic,prompt,correct,...wrong],index)=>{
  const options=[correct,...wrong];
  const offset=index%options.length;
  const related=lesson.notes.find(note=>note.toLowerCase().includes(topic.toLowerCase()));
  return {topic,prompt,options:[...options.slice(offset),...options.slice(0,offset)],correctIndex:(options.length-offset)%options.length,
   explanation:correct+". "+(related || "Review the lesson notes and apply this idea to the practice task."),difficulty:"Easy"};
 })
})));
module.exports = {subjectIds,lessons};

require("./question-quality").applyQuestionCorrections(Array.isArray(module.exports)?module.exports:module.exports.lessons);
