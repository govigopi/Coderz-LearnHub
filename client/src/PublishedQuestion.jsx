import ComputerLoader from "./ComputerLoader.jsx";
import React, { useState } from "react";
import { adminPost } from "./api.js";
import QuestionPrompt from "./QuestionPrompt.jsx";
import useUnsavedChanges, { allowNavigation } from "./useUnsavedChanges.js";

export default function PublishedQuestion({ question, index, moduleId, version, onSaved }) {
  const [draft, setDraft] = useState(null), [editVersion, setEditVersion] = useState(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const dirty = draft && ["topic","difficulty","prompt","explanation","correctIndex","options"].some(key=>JSON.stringify(draft[key])!==JSON.stringify(question[key]));
  useUnsavedChanges(Boolean(dirty));
  const update = (key, value) => setDraft(current => ({ ...current, [key]: value }));
  async function save(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await adminPost(`modules/${moduleId}/questions/${question._id}`, { version: editVersion, question: draft });
      onSaved(result); setDraft(null); setMessage("Question saved. New tests and practice sessions will use this version.");
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  return <article className="admin-question-review">
    <p className="eyebrow">Question {index + 1}</p>
    {draft ? <form className="published-question-editor" onSubmit={save}>
      <fieldset disabled={busy} className="recovery-fields"><legend className="sr-only">Edit question {index + 1}</legend>
        <label>Topic<input value={draft.topic} onChange={e=>update("topic",e.target.value)} required maxLength={200}/></label>
        <label>Difficulty<select value={draft.difficulty} onChange={e=>update("difficulty",e.target.value)}>{["Easy","Medium","Hard"].map(value=><option key={value}>{value}</option>)}</select></label>
        <label>Question<textarea rows={6} value={draft.prompt} onChange={e=>update("prompt",e.target.value)} required maxLength={12000}/><small>Include any example needed to answer. Use triple backticks around code blocks.</small></label>
        {draft.options.map((option,i)=><label key={i}>Option {String.fromCharCode(65+i)}<textarea rows={2} value={option} onChange={e=>update("options",draft.options.map((value,j)=>i===j?e.target.value:value))} required maxLength={2000}/></label>)}
        <label>Correct answer<select value={draft.correctIndex} onChange={e=>update("correctIndex",Number(e.target.value))}>{draft.options.map((_,i)=><option key={i} value={i}>Option {String.fromCharCode(65+i)}</option>)}</select></label>
        <label>Answer explanation<textarea rows={4} value={draft.explanation} onChange={e=>update("explanation",e.target.value)} required maxLength={8000}/></label>
        <details><summary>Preview question</summary><QuestionPrompt prompt={draft.prompt}/><ol type="A">{draft.options.map((option,i)=><li key={i}>{option}{i===draft.correctIndex&&<strong> — Correct answer</strong>}</li>)}</ol><p>{draft.explanation}</p></details>
        <ComputerLoader label="Saving updates the published question for new tests and practice. Existing attempts, scores and saved sessions keep their original questions."/>
        {error&&<div className="auth-error" role="alert">{error}</div>}
        <div className="enrollment-actions"><button className="button-primary" type="submit" disabled={!dirty}>{busy?<ComputerLoader inline label="Saving..."/>:"Save question"}</button><button className="button-secondary" type="button" onClick={()=>{if(!dirty||allowNavigation()){setDraft(null);setError("");}}}>Cancel</button></div>
      </fieldset>
    </form> : <>
      <QuestionPrompt prompt={question.prompt}/>
      <ol type="A">{question.options.map((option,i)=><li key={i}>{option}{i===question.correctIndex&&<strong> — Correct answer</strong>}</li>)}</ol>
      <p><strong>Explanation:</strong> {question.explanation}</p>
      {message&&<p className="admin-success" role="status">{message}</p>}
      <button className="button-secondary" onClick={()=>{setEditVersion(version);setDraft({topic:question.topic,difficulty:question.difficulty||"Medium",prompt:question.prompt,options:[...question.options],correctIndex:question.correctIndex,explanation:question.explanation});setError("");setMessage("");}}>Edit question<span className="sr-only"> {index+1}</span></button>
    </>}
  </article>;
}
