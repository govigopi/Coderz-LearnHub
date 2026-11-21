import ComputerLoader from "./ComputerLoader.jsx";
import React, { useEffect, useRef, useState } from "react";
import { adminGet } from "./api.js";
import PublishedQuestion from "./PublishedQuestion.jsx";
import { allowNavigation } from "./useUnsavedChanges.js";

export default function SubjectLibrary({ subjects, onAddModules }) {
  const [selected, setSelected] = useState(null), [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(false), [error, setError] = useState(""), [retry, setRetry] = useState(0);
  const heading = useRef(null);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    setLoading(true); setError(""); setCourse(null);
    adminGet(`courses/${encodeURIComponent(selected.id)}`)
      .then(data => { if (active) setCourse(data); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selected, retry]);
  useEffect(() => {
    if (selected) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    }
  }, [selected]);

  if (!selected) return <section className="admin-card">
    <h2>Subjects, lessons &amp; questions</h2>
    <p>Choose a subject to review its lessons, examples, questions and answer keys.</p>
    <div className="admin-course-list">{subjects.map(subject => <div key={subject.id}>
      <strong>{subject.title}</strong>
      <button className="button-secondary" onClick={() => setSelected(subject)}>View lessons &amp; questions<span className="sr-only"> for {subject.title}</span></button>
      <button className="button-text" onClick={() => onAddModules(subject.id)}>Add modules<span className="sr-only"> to {subject.title}</span></button>
    </div>)}</div>
    {!subjects.length && <p role="status">No subjects available yet.</p>}
  </section>;

  return <section className="admin-card subject-library-detail" aria-busy={loading}>
    <button className="back-link" onClick={() => { if(!allowNavigation())return; setSelected(null); setCourse(null); setError(""); }}>Back to subjects</button>
    <h2 ref={heading} tabIndex={-1}>{selected.title}</h2>
    {loading && <ComputerLoader label="Loading lessons and questions..."/>}
    {error && <div className="auth-error" role="alert"><p>{error}</p><button className="button-secondary" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
    {course && !loading && <div className="published-course">
      <p>{course.modules.length} modules. Expand a module to review its lesson and question bank.</p>
      {!course.modules.length && <p>No modules have been published for this subject yet.</p>}
      {course.modules.map((module, index) => <details key={module._id} open={index === 0 ? true : undefined}>
        <summary>{module.order}. {module.title} · {module.questions.length} questions</summary>
        <p>{module.summary}</p>
        <h3>Learning objectives</h3><ul>{(module.objectives || []).map((text, i) => <li key={i}>{text}</li>)}</ul>
        <h3>Lesson notes</h3>{(module.notes || []).map((text, i) => <p className="published-lesson-note" key={i}>{text}</p>)}
        {module.example && <><h3>{module.example.title || "Worked example"}</h3><pre className="question-code"><code>{module.example.code}</code></pre><p>{module.example.explanation}</p></>}
        {module.practiceTask && <><h3>Practice task</h3><p className="published-lesson-note">{module.practiceTask}</p></>}
        <h3>Questions &amp; answer keys</h3>
        {module.questions.map((question, i) => <PublishedQuestion key={question._id} question={question} index={i} moduleId={module._id} version={module.__v||0} onSaved={result=>setCourse(current=>({...current,modules:current.modules.map(item=>item._id===module._id?{...item,__v:result.version,questions:item.questions.map(q=>q._id===result.question._id?result.question:q)}:item)}))}/>)}

      </details>)}
    </div>}
  </section>;
}
