import ComputerLoader from "./ComputerLoader.jsx";
import QuestionPrompt from "./QuestionPrompt.jsx";
import React, { useEffect, useState } from "react";
import { getLearningPlan, startDailyPractice, checkPracticeAnswer, finishPractice } from "./api.js";

export default function LearningCoach({ subjectId, onOpenLesson, navigationBusy }) {
  const [plan, setPlan] = useState(null);
  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  function restore(next) {
    setSession(next);
    setAnswers(Object.fromEntries((next?.questions || []).filter(q => q.feedback).map(q => [q.id, q.feedback.selectedIndex])));
    const firstUnchecked = next?.questions.findIndex(q => !q.feedback) ?? 0;
    setIndex(Math.max(0, firstUnchecked));
  }
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getLearningPlan(subjectId).then(data => {
      if (active) { setPlan(data); restore(data.daily.session); setExpanded(false); }
    }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [subjectId]);

  async function refresh() {
    setBusy(true); setError("");
    try { const data = await getLearningPlan(subjectId); setPlan(data); restore(data.daily.session); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function start() {
    setBusy(true); setError("");
    try { const data = await startDailyPractice(subjectId); restore(data); setExpanded(true); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function check() {
    const question = session.questions[index];
    if (answers[question.id] === undefined || question.feedback) return;
    setBusy(true); setError("");
    try { setSession(await checkPracticeAnswer(session.id, question.id, answers[question.id])); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function finish() {
    setBusy(true); setError("");
    try {
      setSession(await finishPractice(session.id));
      const data = await getLearningPlan(subjectId);
      setPlan(data);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const disabled = busy || navigationBusy;
  const question = session?.questions[index];
  const feedback = question?.feedback;
  const completed = session?.status === "completed";

  return <section className="learning-coach" aria-label="Personal revision and daily practice">
    <div className="coach-heading"><div><p className="eyebrow">YOUR PERSONAL NEXT STEP</p><h2>Keep learning, a little every day</h2></div><button className="button-text" onClick={refresh} disabled={loading || disabled}>{busy ? <ComputerLoader inline label="Saving..."/> : "Refresh plan"}</button></div>
    {error && <div className="coach-error" role="alert">{error}<button className="button-text" onClick={refresh} disabled={disabled}>Try again</button></div>}
    {loading ? <ComputerLoader label="Finding your next step..."/> : plan && <>
      <div className="coach-grid">
        <div className="revision-panel"><h3>Your revision plan</h3>
          <p className="coach-description">Across your subjects, using your latest answer to each question. Correcting a missed question updates your plan.</p>
          {plan.recommendations.length ? <>
            <ol className="revision-list">{plan.recommendations.map(item => <li key={item.id}>
              <div><strong>{item.topic}</strong><small>{item.subjectTitle} / {item.moduleTitle}</small><p>{item.reason} {item.action}</p></div>
              <button className="button-secondary" disabled={disabled} onClick={() => onOpenLesson(item)}>Review lesson</button>
            </li>)}</ol>
            {plan.totalTopics > plan.recommendations.length && <small>Showing {plan.recommendations.length} of {plan.totalTopics} topics, starting with those needing the most attention.</small>}
          </> : <div className="coach-empty"><strong>{plan.studiedModules ? "No missed questions currently need revision." : "Your plan starts with your first answers."}</strong><p>{plan.studiedModules ? "Keep earlier lessons fresh with a short practice session." : "Study a lesson or try starter practice. Your checked practice answers and finished assessments will shape this plan."}</p>
            {plan.nextLesson && <button className="button-secondary" disabled={disabled} onClick={() => onOpenLesson(plan.nextLesson)}>Open {plan.nextLesson.moduleTitle}</button>}
          </div>}
        </div>
        <div className="daily-panel"><span className="practice-kicker">A SHORT DAILY HABIT</span><h3>Daily practice</h3>
          <p>{session ? `${session.total} questions for ${session.dayKey}` : "Five questions from missed topics and material you have studied. New learners start with an unlocked lesson."}</p>
          <p className="coach-description">A new set each day at midnight, India time. Practice builds understanding; module tests determine course scores and unlocks.</p>
          {completed ? <><div className="practice-score" role="status">{session.correctCount}<small> / {session.total} correct</small></div><p>Today's practice is complete. Revisit the explanations, then follow your updated revision plan.</p><button className="button-secondary" disabled={disabled} onClick={() => setExpanded(!expanded)}>{expanded ? "Hide answer review" : "Review practice answers"}</button></> : <><button className="button-primary" disabled={disabled} onClick={start}>{busy ? <ComputerLoader inline label="Loading..."/> : session ? `Resume practice (${session.checkedCount}/${session.total} checked)` : "Start daily practice"}</button>{session && <small>Your checked answers are saved to your account.</small>}</>}
        </div>
      </div>
      {expanded && question && <div className="practice-workspace">
        <div className="practice-question-heading"><div><p className="eyebrow">{completed ? "ANSWER REVIEW" : "DAILY PRACTICE"} / {index + 1} OF {session.total}</p><small>{question.subjectTitle} / {question.moduleTitle}</small></div><span className="practice-reason">{question.reason === "weak" ? "Revisit a missed question" : question.reason === "review" ? "Refresh earlier learning" : "Starter practice"}</span></div>
        <h3>{question.topic}</h3><QuestionPrompt prompt={question.prompt}/>
        <fieldset className="practice-options" disabled={disabled || Boolean(feedback) || completed}><legend className="sr-only">Choose your answer</legend>{question.options.map((option, optionIndex) => <label key={optionIndex} className={`practice-option ${feedback && optionIndex === feedback.correctIndex ? "is-correct" : feedback && optionIndex === feedback.selectedIndex && !feedback.correct ? "is-incorrect" : ""}`}>
          <input type="radio" name={`practice-${session.id}-${question.id}`} checked={(feedback?.selectedIndex ?? answers[question.id]) === optionIndex} onChange={() => setAnswers(current => ({ ...current, [question.id]: optionIndex }))} /><span>{option}</span>
        </label>)}</fieldset>
        {feedback ? <div className={`question-feedback ${feedback.correct ? "" : "incorrect"}`} role="status"><strong>{feedback.correct ? "Correct!" : "Let's revisit this."}</strong><p>Correct answer: {feedback.correctAnswer}</p><p>{feedback.explanation}</p><small>Your checked answer is saved and locked.</small></div> : <button className="button-primary" onClick={check} disabled={disabled || answers[question.id] === undefined}>{busy ? <ComputerLoader inline label="Checking..."/> : "Check answer"}</button>}
        <div className="practice-navigation"><button className="button-secondary" disabled={disabled || index === 0} onClick={() => setIndex(index - 1)}>Previous</button><span>{session.checkedCount} of {session.total} checked</span><button className="button-secondary" disabled={disabled || index === session.total - 1} onClick={() => setIndex(index + 1)}>Next question</button></div>
        {!completed && <button className="button-primary" disabled={disabled || session.checkedCount !== session.total} onClick={finish}>{busy ? <ComputerLoader inline label="Saving..."/> : "Finish daily practice"}</button>}
      </div>}
    </>}
  </section>;
}
