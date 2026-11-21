// Course order is subjectIds order. A subject opens after every assigned test
// in preceding subjects is passed. Independent enrolled courses grant access independently.
function courseAccess(courses,modules,passedIds,catalog){
  const passed=new Set(passedIds.map(String)),allowed=new Set(),reasons={},byCourse={};
  for(const course of courses){
    let blocker=null;const permitted=[],subjectLocks={};
    for(const subjectId of course.subjectIds){
      const rule=course.moduleRules?.find(r=>r.subjectId===subjectId);
      const selected=modules.filter(m=>m.subjectId===subjectId&&(!rule||rule.moduleIds.some(id=>String(id)===String(m._id)))).sort((a,b)=>a.order-b.order||String(a._id).localeCompare(String(b._id)));
      const reason=blocker?`Pass all assigned tests in ${catalog[blocker]?.title||blocker} to unlock ${catalog[subjectId]?.title||subjectId}.`:null;
      subjectLocks[subjectId]={locked:Boolean(blocker),lockReason:reason};
      for(const [index,module] of selected.entries()){const id=String(module._id),moduleReady=index===0||passed.has(id)||passed.has(String(selected[index-1]._id));if(!blocker&&moduleReady){allowed.add(id);permitted.push(id);}else if(!blocker)reasons[id]=`Pass ${selected[index-1].title||"the previous module"} to unlock this test.`;else if(!reasons[id])reasons[id]=reason;}
      if(!blocker&&(!selected.length||!selected.every(m=>passed.has(String(m._id)))))blocker=subjectId;
    }
    byCourse[String(course._id)]={moduleIds:permitted,subjectLocks};
  }
  const moduleLocks=Object.fromEntries(modules.filter(m=>!allowed.has(String(m._id))).map(m=>[String(m._id),reasons[String(m._id)]||"Pass the preceding course tests to unlock this subject."]));
  const subjectLocks={};
  for(const subjectId of new Set(modules.map(m=>m.subjectId))){const list=modules.filter(m=>m.subjectId===subjectId);const locked=list.every(m=>moduleLocks[String(m._id)]);subjectLocks[subjectId]={locked,lockReason:locked?moduleLocks[String(list[0]._id)]:null};}
  return{moduleIds:[...allowed],moduleLocks,subjectLocks,byCourse};
}
module.exports={courseAccess};
