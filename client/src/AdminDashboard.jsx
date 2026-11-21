import ComputerLoader from "./ComputerLoader.jsx";
import BrandLogo from "./BrandLogo.jsx";
import AccountProfile from "./AccountProfile.jsx";
import SubjectLibrary from "./SubjectLibrary.jsx";
import AccountSettings from "./AccountSettings.jsx";
import React, { useEffect, useState } from "react";
import BatchManager from "./BatchManager.jsx";
import CourseworkAdmin from "./CourseworkAdmin.jsx";
import AdminOverview from "./AdminOverview.jsx";
import useUnsavedChanges,{allowNavigation} from "./useUnsavedChanges.js";
import EnrollmentManager from "./EnrollmentManager.jsx";
import { adminGet, adminPost } from "./api.js";

export default function AdminDashboard({user,onLogout,onPreview}) {
  const [tab,setTab]=useState(()=>["overview","students","batches","coursework","programs","builder","courses","whatsapp","settings","account"].includes(new URL(window.location.href).searchParams.get("tab"))?new URL(window.location.href).searchParams.get("tab"):"overview"),[overview,setOverview]=useState({}),[catalog,setCatalog]=useState({subjects:[],groups:[]});
  const [drafts,setDrafts]=useState([]),[current,setCurrent]=useState(null),[dirty,setDirty]=useState(false),[settings,setSettings]=useState(null);
  const [apiKey,setApiKey]=useState(""),[model,setModel]=useState("gpt-4.1-mini"),[students,setStudents]=useState([]),[detail,setDetail]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  const [form,setForm]=useState({topic:"",targetSubjectId:"",moduleCount:5,questionCount:10,level:"Beginner",groupId:"generated"});
  useUnsavedChanges(dirty&&tab==="builder");
  async function refresh(){const [counts,courses,list,config]=await Promise.all([adminGet("overview"),adminGet("courses"),adminGet("drafts"),adminGet("ai-settings")]);setOverview(counts);setCatalog(courses);setDrafts(list);setSettings(config);setModel(config.model);}
  useEffect(()=>{refresh().catch(e=>setError(e.message));},[]);
  useEffect(()=>{
    if(current?.status!=="generating")return;
    let active=true;const id=current._id;
    const timer=setInterval(async()=>{try{const data=await adminGet(`drafts/${id}`);if(active){setCurrent(prev=>prev?._id===id?data:prev);if(data.status!=="generating"){setDrafts(await adminGet("drafts"));}}}catch(e){if(active)setError(e.message);}},2500);
    return()=>{active=false;clearInterval(timer);};
  },[current?._id,current?.status]);
  const update=(field,value)=>setForm(f=>({...f,[field]:value}));
  async function generate(event){event.preventDefault();if(!allowNavigation())return;setBusy(true);setError("");setMessage("");try{const draft=await adminPost("drafts",form);setCurrent(draft);setDirty(false);setDrafts(await adminGet("drafts"));}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function openDraft(id){if(!allowNavigation())return;setBusy(true);setError("");try{setCurrent(await adminGet(`drafts/${id}`));setDirty(false);}catch(e){setError(e.message);}finally{setBusy(false);}}
  function edit(path,value){setCurrent(d=>{const next=structuredClone(d);let at=next.content;for(const segment of path.slice(0,-1))at=at[segment];at[path.at(-1)]=value;return next;});setDirty(true);}
  async function persist(){if(!dirty)return current;const saved=await adminPost(`drafts/${current._id}/save`,{version:current.__v,content:current.content});setCurrent(saved);setDirty(false);return saved;}
  async function save(){setBusy(true);setError("");try{await persist();setMessage("Draft saved.");}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function publish(){setBusy(true);setError("");setMessage("");try{const saved=await persist();const result=await adminPost(`drafts/${saved._id}/publish`,{version:saved.__v});setCurrent(await adminGet(`drafts/${saved._id}`));await refresh();setMessage(`Published ${catalog.subjects.find(s=>s.id===result.subjectId)?.title || saved.content.title}. Check enrollment course mappings to choose which students receive this subject.`);}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function saveSettings(event){event.preventDefault();setBusy(true);setError("");try{const result=await adminPost("ai-settings",{model,...(apiKey?{apiKey}:{})});setSettings(result);setApiKey("");setMessage("AI settings saved. Generate a draft to use this connection.");}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function navigate(next){if(!allowNavigation())return;if(dirty&&tab==="builder"){setCurrent(null);setDirty(false);}const url=new URL(window.location.href);url.searchParams.set("tab",next);window.history.pushState({},"",url);setTab(next);setError("");setMessage("");try{}catch(e){setError(e.message);}}
  useEffect(()=>{const back=()=>{if(allowNavigation())window.location.reload();};window.addEventListener("popstate",back);return()=>window.removeEventListener("popstate",back);},[]);
  return <div className="admin-shell"><header className="admin-header"><div><BrandLogo className="auth-brand"/><small>ADMIN WORKSPACE</small></div><div><AccountProfile user={user} onLogout={onLogout} busy={busy}/><button className="button-secondary" disabled={busy} onClick={()=>{if(allowNavigation())onPreview();}}>Preview learning</button><button className="button-text" disabled={busy} onClick={()=>{if(allowNavigation())onLogout();}}>Sign out</button></div></header>
    <main className="admin-main"><div className="admin-title"><div><p className="eyebrow">ACADEMY WORKSPACE</p><h1>{({batches:"Batch management",coursework:"Assignments & projects",overview:"Academy overview",students:"Student directory",programs:"Enrollment courses",builder:"Content studio",courses:"Subjects & questions",whatsapp:"WhatsApp",account:"Account settings",settings:"AI connection"})[tab]||"Academy workspace"}</h1><p>{tab==="overview"?"A clear view of your students, courses, and daily tasks.":"Manage learning and support your students."}</p></div></div>
      <nav className="admin-tabs" aria-label="Admin sections">{[["overview","Overview"],["students","Students"],["batches","Batches"],["coursework","Assignments & projects"],["programs","Enrollment courses"],["builder","Content studio"],["courses","Subjects & questions"],["whatsapp","WhatsApp"],["settings","AI connection"],["account","Account settings"]].map(([id,label])=><button key={id} aria-current={tab===id?"page":undefined} className={tab===id?"selected":""} disabled={busy} onClick={()=>navigate(id)}>{label}</button>)}</nav>
      {error && <div className="auth-error" role="alert">{error}</div>}{message && <div className="admin-success" role="status">{message}</div>}
      {tab==="account"&&<AccountSettings user={user}/>}
      {tab==="overview"&&<AdminOverview onNavigate={navigate}/>}
      {tab==="batches"&&<BatchManager/>}
      {tab==="coursework"&&<CourseworkAdmin/>}
      {tab==="builder" && <div className="admin-builder"><aside><section className="admin-card"><h2>What would you like to teach?</h2><p>Creates objectives, notes, a worked example, a practice task, and explained multiple-choice questions for every module.</p><form onSubmit={generate}>
        <label>Subject or topic<textarea value={form.topic} onChange={e=>update("topic",e.target.value)} placeholder="For example: Python list comprehensions, from simple filters to nested lists, with beginner-friendly examples." required maxLength={2000} rows={5}/></label>
        <label>Where should it go?<select value={form.targetSubjectId} onChange={e=>update("targetSubjectId",e.target.value)}><option value="">Create a new subject</option>{catalog.subjects.map(s=><option key={s.id} value={s.id}>Add modules to {s.title}</option>)}</select></label>
        {!form.targetSubjectId && <label>Course group<select value={form.groupId} onChange={e=>update("groupId",e.target.value)}>{catalog.groups.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label>}
        <div className="admin-form-row"><label>Modules<select value={form.moduleCount} onChange={e=>update("moduleCount",Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label><label>Questions / module<select value={form.questionCount} onChange={e=>update("questionCount",Number(e.target.value))}>{[10,15,25].map(n=><option key={n}>{n}</option>)}</select></label></div>
        <label>Learning level<select value={form.level} onChange={e=>update("level",e.target.value)}>{["Beginner","Intermediate","Advanced"].map(level=><option key={level}>{level}</option>)}</select></label>
        <p className="admin-caption">Uses your connected OpenAI API account. Generated content stays private until you publish it.</p>
        <button className="button-primary full-button" disabled={busy || !settings?.configured || current?.status==="generating"}>{current?.status==="generating"?<ComputerLoader inline label="Generating your draft..."/>:busy?<ComputerLoader inline label="Please wait..."/>:"Generate subject draft"}</button>
        {!settings?.configured && <button type="button" className="quiet-link" onClick={()=>navigate("settings")}>Connect your AI account to begin</button>}
      </form></section><section className="admin-card"><h2>Saved drafts</h2>{drafts.length?<div className="draft-list">{drafts.map(d=><button key={d._id} disabled={busy} onClick={()=>openDraft(d._id)} className={current?._id===d._id?"selected":""}><strong>{d.topic}</strong><small>{d.moduleCount} modules · {d.questionCount} questions each</small><span>{d.status}</span></button>)}</div>:<p>Your generated drafts will appear here.</p>}</section></aside>
      <section className="admin-card draft-preview">{!current?<div className="admin-empty"><span>✦</span><h2>A complete learning path, from one idea</h2><p>Enter a topic to get started. Review the lesson content and answer keys here before students see it.</p></div>:<>
        <div className="draft-heading"><div><p className="eyebrow">{current.status.toUpperCase()}</p><h2>{current.content?.title || current.topic}</h2></div>{dirty && <span>Unsaved changes</span>}</div>
        {current.status==="generating" && <div className="admin-empty" role="status"><div className="loader"/><h3>Building lessons and questions...</h3><p>This can take a few minutes. The draft is saved; you can return to it from Saved drafts.</p></div>}
        {current.error && <div className="auth-error">{current.error}</div>}
        {current.status==="failed" && <p>Adjust the request if needed, then generate a new draft. No content was published.</p>}
        {current.content && <DraftEditor content={current.content} disabled={busy || current.status!=="ready"} onEdit={edit}/>}
        {current.status==="ready" && <div className="draft-actions"><p>Check accuracy, answer keys, and examples before publishing. Examples are not automatically executed.</p><button className="button-secondary" onClick={save} disabled={busy || !dirty}>Save draft</button><button className="button-primary" onClick={publish} disabled={busy}>{busy?<ComputerLoader inline label="Saving..."/>:"Publish subject"}</button></div>}
        {current.status==="published" && <div className="admin-success">This subject is published. <button className="button-secondary" onClick={()=>navigate("programs")}>Assign to enrollment courses</button> <button className="button-text" onClick={()=>onPreview(current.publishedSubjectId)}>Open learning preview</button></div>}
      </>}</section></div>}
      {tab==="settings" && <section className="admin-card settings-card"><h2>Connect the AI course builder</h2><p>Add your OpenAI API key. It is encrypted on the server and is never returned to the browser after saving.</p><p><strong>{settings?.configured?"Connection configured":"No AI connection yet"}</strong>{settings?.source==="environment"?" · The server environment key is active.":""}</p><form onSubmit={saveSettings}><label>OpenAI API key<input type="password" value={apiKey} onChange={e=>setApiKey(e.target.value)} autoComplete="off" placeholder={settings?.configured?"Leave blank to keep the saved key":"Enter your API key"}/></label><label>Model ID<input value={model} onChange={e=>setModel(e.target.value)} required maxLength={100}/></label><p className="admin-caption">API usage is billed to the connected API account. Only the topic and generation settings are sent for course creation; student records and passwords are not included.</p><button className="button-primary" disabled={busy}>Save AI connection</button></form></section>}
      {tab==="courses" && <SubjectLibrary subjects={catalog.subjects} onAddModules={id=>{update("targetSubjectId",id);navigate("builder");}}/>}
      {["students","programs","whatsapp"].includes(tab) && <EnrollmentManager key={tab} view={tab} onChanged={refresh} />}

    </main></div>;
}

function DraftEditor({content,disabled,onEdit}) {
  const [selected,setSelected]=useState(0);
  useEffect(()=>setSelected(0),[content.modules.length]);
  const module=content.modules[selected] || content.modules[0];const index=content.modules[selected]?selected:0;
  const text=(label,path,value,rows=2)=><label>{label}<textarea rows={rows} value={value} disabled={disabled} onChange={e=>onEdit(path,e.target.value)}/></label>;
  return <div className="draft-editor"><label>Subject title<input value={content.title} disabled={disabled} onChange={e=>onEdit(["title"],e.target.value)}/></label>{text("Subject description",["description"],content.description)}<label>Badge<input value={content.badge} maxLength={6} disabled={disabled} onChange={e=>onEdit(["badge"],e.target.value)}/></label>
    <label>Review module<select value={index} onChange={e=>setSelected(Number(e.target.value))}>{content.modules.map((m,i)=><option key={i} value={i}>{i+1}. {m.title}</option>)}</select></label>
    {text("Module title",["modules",index,"title"],module.title,1)}{text("Summary",["modules",index,"summary"],module.summary)}{text("Duration",["modules",index,"duration"],module.duration,1)}
    <label>Objectives (one per line)<textarea rows={4} disabled={disabled} value={module.objectives.join("\n")} onChange={e=>onEdit(["modules",index,"objectives"],e.target.value.split("\n"))}/></label>
    <label>Study notes (one per line)<textarea rows={7} disabled={disabled} value={module.notes.join("\n")} onChange={e=>onEdit(["modules",index,"notes"],e.target.value.split("\n"))}/></label>
    {text("Example title",["modules",index,"example","title"],module.example.title,1)}{text("Worked example",["modules",index,"example","code"],module.example.code,7)}{text("Example explanation",["modules",index,"example","explanation"],module.example.explanation,3)}{text("Practice task",["modules",index,"practiceTask"],module.practiceTask,3)}
    <h3>Questions &amp; answer keys</h3>{module.questions.map((q,i)=><details className="draft-question" key={i}><summary>{i+1}. {q.prompt}</summary>{text("Topic",["modules",index,"questions",i,"topic"],q.topic,1)}<label>Difficulty<select value={q.difficulty} disabled={disabled} onChange={e=>onEdit(["modules",index,"questions",i,"difficulty"],e.target.value)}>{["Easy","Medium","Hard"].map(d=><option key={d}>{d}</option>)}</select></label>{text("Question",["modules",index,"questions",i,"prompt"],q.prompt,3)}<p className="admin-caption">Select the one correct option.</p>{q.options.map((option,j)=><div className="draft-option" key={j}><input aria-label={`Option ${j+1} is correct for question ${i+1}`} type="radio" name={`correct-${index}-${i}`} disabled={disabled} checked={q.correctIndex===j} onChange={()=>onEdit(["modules",index,"questions",i,"correctIndex"],j)}/><input aria-label={`Question ${i+1} option ${j+1}`} value={option} disabled={disabled} onChange={e=>onEdit(["modules",index,"questions",i,"options",j],e.target.value)}/></div>)}{text("Answer explanation",["modules",index,"questions",i,"explanation"],q.explanation,3)}</details>)}
  </div>;
}
