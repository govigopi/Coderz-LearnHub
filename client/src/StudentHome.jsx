import ComputerLoader from "./ComputerLoader.jsx";
import {CertificatesPanel} from "./CertificatesPage.jsx";
import React, { useEffect, useState } from "react";
import ProgressGauge from "./ProgressGauge.jsx";
import { getDashboard } from "./api.js";

const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, {day:"numeric",month:"short"}) : "";
export default function StudentHome({ user, onProgress, onTests, onOpenTest, onOpenLesson, busy }) {
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    getDashboard().then(result => { if (active) setData(result); }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, refresh]);
  const next = data?.recommendation || data?.inProgress[0] || data?.readyTests[0];
  const otherSaved = data?.inProgress.slice(1) || [];
  const activeIds = new Set([next?.moduleId, ...(data?.inProgress || []).map(test=>test.moduleId)]);
  const results = (data?.recentAssessments || []).filter((result,index,all)=>!activeIds.has(result.moduleId)&&all.findIndex(item=>item.moduleId===result.moduleId)===index).slice(0,3);
  const lessonStep = next?.action==="study" || (!next?.action&&!next?.hasResume);
  const primaryLabel = next?.hasResume?(next.checkedCount===next.savedQuestionCount?"Review & submit":"Resume test"):lessonStep?(next?.isRevision||next?.status==="retest"?"Review lesson":"Study lesson"):next?.isRevision?"Retake test":"Take test";
  const performNext = () => lessonStep?onOpenLesson({moduleId:next.moduleId,subjectId:next.subjectId}):open(next);
  const open = test => onOpenTest({subjectId:test.subjectId,moduleId:test.moduleId,scopeAll:true,resumeNow:test.hasResume});
  return <div className="page student-home simple-dashboard">
    <header className="simple-dashboard-heading"><div><h1>Dashboard</h1><p>Hi {user.name.split(" ")[0] || "Learner"}, ready to keep learning?</p></div><button className="button-text" disabled={loading || busy} onClick={()=>setRefresh(value=>value+1)}>Refresh</button></header>
    {error && <div className="auth-error" role="alert">Your progress could not load. {error}<button className="button-text" onClick={()=>setRefresh(value=>value+1)}>Try again</button></div>}
    {loading ? <ComputerLoader label="Loading your progress..."/> : data && <>
      <section className="simple-overview" aria-labelledby="overall-progress-title">
        <div className="simple-overview-main"><div><p className="eyebrow">YOUR PROGRESS</p><h2 id="overall-progress-title">Overall course completion</h2><p>Pass each test with 80% to unlock the next.</p></div><ProgressGauge completed={data.totals.passedModules} total={data.totals.modules} label={`Overall course completion: ${data.totals.passedModules} of ${data.totals.modules} tests passed`} caption={data.totals.modules?"Complete":"No tests assigned"} compact/></div>
        <dl className="simple-progress-counts">{[["Passed",data.totals.passedModules],["Remaining",data.totals.remainingTests],["Total tests",data.totals.modules]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </section>
      <section className="simple-next-step" aria-labelledby="next-step-title">
        <p className="eyebrow">CONTINUE LEARNING</p>
        {next ? <>
          <p className="learning-context">{next.courseTitle&&<><span>{next.courseTitle}</span><span aria-hidden="true"> / </span></>}<strong>{next.subjectTitle}</strong></p><h2 id="next-step-title">{next.title}</h2>
          <ol className="learning-stepper" aria-label="Lesson, test and next module"><li className={lessonStep?"is-current":"is-done"} aria-current={lessonStep?"step":undefined}><span aria-hidden="true">{lessonStep?"1":"✓"}</span><strong>Lesson</strong><small>{lessonStep?"You are here":"Ready"}</small></li><li className={!lessonStep?"is-current":""} aria-current={!lessonStep?"step":undefined}><span aria-hidden="true">2</span><strong>Test</strong><small>{next.action==="submit"?"Ready to submit":next.hasResume?"In progress":lessonStep?"After the lesson":"You are here"}</small></li><li className={next.passed?"is-done":""}><span aria-hidden="true">3</span><strong>Next module</strong><small>{next.passed?(next.nextModuleTitle?"Already unlocked":"Subject completed"):next.nextModuleTitle?"Pass to unlock":"Finish this subject"}</small></li></ol>
          {next.hasResume ? <div className="simple-saved-progress"><label htmlFor="saved-test-progress">{next.checkedCount} of {next.savedQuestionCount} questions checked <strong>{Math.round(100*next.checkedCount/next.savedQuestionCount)}%</strong></label><progress id="saved-test-progress" max={next.savedQuestionCount} value={next.checkedCount}/><p>Your answers are saved. Continue from where you stopped.</p></div> : <div className="learning-feedback">{next.isRevision&&next.latestScore!==null&&<strong>Your latest score: {next.latestScore}%</strong>}<p>{next.message||"Start with the lesson, then test what you learned."}</p><small>{next.questionsPerAttempt} questions &middot; 80% to pass &middot; No timer</small></div>}
          {next.bestScore!==null&&(next.hasResume||next.bestScore!==next.latestScore)&&<p className="simple-best-score">Best score: <strong>{next.bestScore}%</strong></p>}
          <div className="simple-test-actions"><button className="button-primary" disabled={busy} onClick={performNext}>{primaryLabel}</button><button className="button-text" disabled={busy} onClick={onTests}>Browse all tests</button></div>
        </> : <>
          <h2 id="next-step-title">{data.totals.modules?(data.totals.remainingTests?"Your next subject is locked":"All your tests are passed!"):"Your learning starts here"}</h2><p>{data.totals.modules?(data.totals.remainingTests?"Pass the earlier tests in your course first. Ask your administrator if no test is available.":"You can review your scores or retake a test for practice."):"Your administrator will assign your courses. Your tests will appear here."}</p>
          {data.totals.modules>0&&<div className="simple-test-actions"><button className="button-primary" onClick={onProgress}>View results</button><button className="button-text" onClick={onTests}>Retake a test</button></div>}
          {user.role==="student"&&<CertificatesPanel compact/>}
    </>}
        {otherSaved.length>0&&<details className="simple-other-saved"><summary>{otherSaved.length} other saved {otherSaved.length===1?"test":"tests"}</summary>{otherSaved.map(test=><article key={test.id}><div><strong>{test.title}</strong><small>{test.subjectTitle} · {test.checkedCount} of {test.savedQuestionCount} checked</small></div><button className="button-secondary" disabled={busy} onClick={()=>open(test)}>{test.checkedCount===test.savedQuestionCount?"Review":"Resume"}</button></article>)}</details>}
      </section>
      {data.totals.modules>0&&<section className="simple-results"><div className="simple-section-heading"><h2>Latest results</h2><button className="button-text" disabled={busy} onClick={onProgress}>View all progress</button></div>
        {results.length ? results.map(result=><article key={result.id}><div><strong>{result.moduleTitle}</strong><small>{result.subjectTitle} &middot; {dateLabel(result.submittedAt)}</small><p className="result-next-hint">{result.passed?"Passed. Continue with your next lesson.":data.subjects.find(subject=>subject.id===result.subjectId)?.modules.find(module=>module.id===result.moduleId)?.passed?"Your best passing result is kept.":"Review this lesson before another try."}</p></div><span className={result.passed?"score-good":"score-low"}><strong>{result.score}%</strong><small>{result.passed?"Passed":"Below pass mark"}</small></span></article>) : <p>{data.recentAssessments.length?"View all progress to see your full score history.":"Finish a test to see your score here."}</p>}
      </section>}
    </>}
  </div>;
}
