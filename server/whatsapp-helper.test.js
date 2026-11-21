const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const folder=path.resolve(__dirname,'../coderz-whatsapp-helper');
function worker(){let listener;const updates=[],creates=[];const existing={id:42,windowId:7,url:'https://web.whatsapp.com/',active:true};const context=vm.createContext({URL,setTimeout,clearTimeout,chrome:{runtime:{id:'qa-extension',onMessage:{addListener:fn=>listener=fn}},tabs:{query:async()=>[existing],update:async(id,options)=>{updates.push({id,options});return existing;},create:async options=>creates.push(options)},windows:{get:async()=>({state:'normal'}),update:async()=>{}}}});context.importScripts=name=>vm.runInContext(fs.readFileSync(path.join(folder,name),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(folder,'service-worker.js'),'utf8'),context);const sender=origin=>({id:'qa-extension',frameId:0,url:origin+'/',tab:{id:1,windowId:7,url:origin+'/'}});return {context,updates,creates,send:(message,origin='http://localhost:5173')=>new Promise(resolve=>listener(message,sender(origin),resolve))};}
test('combined helper allows LearnHub and CRM, rejects other pages, and prepares drafts only',async()=>{
 const helper=worker();const url='https://web.whatsapp.com/send?phone=919876543210&text=Hello%20fixture';
 for(const origin of ['http://localhost:5173','http://127.0.0.1:5173','http://localhost:5174','https://coderz-mangement-app.vercel.app']){const result=await helper.send({type:'CODERZ_WHATSAPP_OPEN',url,direct:true},origin);assert.equal(result.ok,true);assert.equal(result.reused,true);}
 assert.equal(helper.creates.length,0);assert.ok(helper.updates.some(item=>item.options.url&&new URL(item.options.url).searchParams.get("phone")==="919876543210"&&new URL(item.options.url).searchParams.get("text")==="Hello fixture"));
 const before=helper.updates.length;assert.equal((await helper.send({type:'CODERZ_WHATSAPP_OPEN',url,direct:true},'https://untrusted.example')).ok,false);assert.equal(helper.updates.length,before);
 assert.equal((await helper.send({type:'CODERZ_WHATSAPP_OPEN',url:'https://evil.example/send?text=Hi'})).ok,false);
 assert.equal((await helper.send({type:'CODERZ_WHATSAPP_OPEN',url:'https://web.whatsapp.com/send?phone=123&text=Hi',direct:true})).ok,false);
 assert.equal((await helper.send({type:'CODERZ_WHATSAPP_SEND',url})).ok,false);
 const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));assert.deepEqual(manifest.permissions,['clipboardWrite']);assert.deepEqual(manifest.host_permissions,['https://web.whatsapp.com/*']);
});
const {DEFAULT_TEMPLATES,validateTemplate,renderTemplate}=require('./whatsapp-templates');
test('template rendering is literal, optional download text disappears and reminder passwords are rejected',()=>{
 assert.throws(()=>validateTemplate('{password}','reminderText'),/placeholder/);assert.throws(()=>validateTemplate('{oops}','welcomeText'),/placeholder/);assert.throws(()=>validateTemplate('x'.repeat(3001),'welcomeText'),/3000/);
 const output=renderTemplate('Hi {name}\n{appDownload}\n{loginUrl}',{name:'A {password}',appDownload:'',loginUrl:'https://learn.example/?a=1&b=2'});assert.match(output,/A \{password\}/);assert.ok(!output.includes('undefined'));assert.ok(!DEFAULT_TEMPLATES.reminderText.includes('{password}'));
});
