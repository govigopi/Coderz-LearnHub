const DEFAULT_TEMPLATES={
 welcomeText:'Hello {name}, welcome to Coderz Academy!\nYou are registered for {courses}.\n\nApp: {appName}\nStudent login: {loginUrl}\nLogin ID: {rollNo}\nPassword: enter your date of birth in DDMMYYYY format\n{appDownload}\nKeep your login details private. Reply to your trainer if you need help.',
 reminderText:'Hello {name}, ready to continue learning?\nCourse: {courses}\nYou have passed {passedModules} module tests.\nOpen {appName}: {loginUrl}\n{appDownload}\nReply to your trainer if you need help.'
};
const PLACEHOLDERS=['name','rollNo','courses','loginUrl','appName','appDownload','passedModules','inactiveDays'];
function renderTemplate(template,values){return template.replace(/\{([a-zA-Z]+)\}/g,(_,key)=>String(values[key]??'')).replace(/\n{3,}/g,'\n\n').trim();}
function validateTemplate(value,kind){if(typeof value!=='string'||!value.trim()||value.length>3000)throw Error('Use 1 to 3000 characters for each message template.');const allowed=new Set([...PLACEHOLDERS,...(kind==='welcomeText'?['password']:[])]);for(const match of value.matchAll(/\{([^{}]+)\}/g)){if(!allowed.has(match[1]))throw Error('Unknown or unavailable message placeholder: {'+match[1]+'}');}return value.trim();}
module.exports={DEFAULT_TEMPLATES,PLACEHOLDERS,renderTemplate,validateTemplate};
