const corrections=require('./question-corrections.json');
const bySlug=new Map();for(const patch of corrections){if(!bySlug.has(patch.slug))bySlug.set(patch.slug,[]);bySlug.get(patch.slug).push(patch);}
function applyQuestionCorrections(modules){for(const m of modules)for(const q of m.questions||[]){const patch=bySlug.get(m.slug)?.find(p=>q.prompt===p.oldPrompt);if(!patch)continue;if(JSON.stringify(q.options)!==JSON.stringify(patch.expectedOptions)||q.correctIndex!==patch.expectedCorrectIndex)throw new Error(`Question choices changed before correction: ${m.slug}`);q.prompt=patch.prompt;q.explanation=patch.explanation;}return modules;}
function questionIssues(q){
 const issues=[];if(typeof q.prompt!=='string'||!q.prompt.trim())issues.push('Missing question prompt');
 if(!Array.isArray(q.options)||q.options.length!==4||q.options.some(v=>typeof v!=='string'||!v.trim()))issues.push('Expected four nonempty options');else if(new Set(q.options.map(v=>v.trim())).size!==4)issues.push('Duplicate answer options');
 if(!Number.isInteger(q.correctIndex)||q.correctIndex<0||q.correctIndex>=q.options?.length)issues.push('Invalid answer index');
 if(typeof q.explanation!=='string'||!q.explanation.trim())issues.push('Missing answer explanation');
 const reference=/\b(worked (?:sum |add )?example|same example|(?:the|this) example (?:print|use|add|return)|in the example|by the example|the sample (?:total|array sum|repeat-customer rate)|that (?:array|definition|derivative)|sample (?:promise|path|view|form field)|shown (?:router|projection)|practice (?:CSV|plan)|register exercise)\b/i;
 if(reference.test(q.prompt||'')&&!/\n/.test(q.prompt||''))issues.push('Missing inline example or context');
 if(((q.prompt||'').match(/```/g)||[]).length%2)issues.push('Unclosed code block');
 return issues;
}
module.exports={applyQuestionCorrections,questionIssues,corrections};
