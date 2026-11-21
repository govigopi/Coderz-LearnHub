import ComputerLoader from "./ComputerLoader.jsx";
import CertificatesPage from "./CertificatesPage.jsx";
import QuizPage from "./QuizPage.jsx";
import CompletionCard from "./CompletionCard.jsx";
import BrandLogo from "./BrandLogo.jsx";
import ProgressGauge from "./ProgressGauge.jsx";
import AccountProfile from "./AccountProfile.jsx";
import TestsPage,{TestReadyPage} from "./TestsPage.jsx";
import React, { useCallback, useEffect, useState, useMemo } from "react";
import AssignmentsPage from "./AssignmentsPage.jsx";
import {allowNavigation} from "./useUnsavedChanges.js";
import StudentHome from "./StudentHome.jsx";
import HelpPage from "./HelpPage.jsx";
import LearningCoach from "./LearningCoach.jsx";
import ProgressPage from "./ProgressPage.jsx";
import { markLessonOpened, getModule, getSubject, getSubjects, getGroups, getActiveAttempt, getAttempt, saveAttemptAnswers, startAttempt, submitAttempt, checkAnswer } from "./api.js";

const icon = {
  grid: "▦",
  book: "▤",
  chart: "▥",
  help: "?",
  arrow: "↗",
  lock: "⌑",
  clock: "◷",
  check: "✓",
  star: "✦",
};

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function App({ user, onLogout, onAdmin }) {
  const initials=(user?.name||"Learner").split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  const [subject, setSubject] = useState(null);
  const [courses, setCourses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(() => {
    const group = new URL(window.location.href).searchParams.get("group");
    return group && /^[a-z][a-z0-9-]{0,80}$/.test(group) ? group : "all";
  });
  const [subjectId, setSubjectId] = useState(() => {
    const id = new URL(window.location.href).searchParams.get("subject");
    return id && /^[a-z][a-z0-9-]{0,49}$/.test(id) ? id : "python";
  });
  const enrollmentCourseId = selectedGroup.match(/^enrolled-([a-f0-9]{24})$/)?.[1];
  const [selectedId, setSelectedId] = useState(null);
  const [module, setModule] = useState(null);
  const [screen, setScreenState] = useState(() => {
    const params = new URL(window.location.href).searchParams;
    return ["home","groups","subjects","dashboard","module","quiz","review","progress","coach","help","assignments","tests","test-ready","certificates"].includes(params.get("view")) ? params.get("view") : params.has("group") && !params.has("subject") ? "subjects" : "home";
  });
  const [mobileMenu,setMobileMenu]=useState(false);
  const [activeAttempt,setActiveAttempt]=useState(null);
  function setScreen(next){
    if(!allowNavigation())return false;
    setMobileMenu(false);const url=new URL(window.location.href);url.searchParams.set("view",next);
    if(!["module","quiz","review","result","test-ready"].includes(next)){url.searchParams.delete("module");url.searchParams.delete("attempt");}
    window.history.pushState({},"",url);setScreenState(next);return true;
  }
  useEffect(()=>{const back=()=>window.location.reload();window.addEventListener("popstate",back);return()=>window.removeEventListener("popstate",back);},[]);
  const [attempt, setAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [feedback, setFeedback] = useState({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(()=>{window.scrollTo({top:0,left:0,behavior:"instant"});},[screen,questionIndex]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refreshSubject = useCallback(async () => {
    const data = await getSubject(subjectId, enrollmentCourseId);
    setSubject(data);
    return data;
  }, [subjectId, enrollmentCourseId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const [available, availableGroups] = await Promise.all([getSubjects(), getGroups()]);
        if (!active) return;
        setCourses(available);
        const learningGroups = availableGroups.some(g => g.isEnrollment) ? availableGroups.filter(g => g.isEnrollment) : availableGroups;
        setGroups(learningGroups);
        if (selectedGroup !== "all" && !learningGroups.some(g => g.id === selectedGroup)) { setSelectedGroup(learningGroups[0]?.id || "all"); return; }
        const openedGroup = learningGroups.find(g => g.id === selectedGroup);
        const scoped = openedGroup?.isEnrollment ? openedGroup.subjectIds.map(id=>{const item=available.find(c=>c.id===id);return item?{...item,...openedGroup.subjectLocks?.[id]}:null;}).filter(Boolean) : available;
        const selected = scoped.some(course => course.id === subjectId&&!course.locked) ? subjectId : (scoped.find(course=>!course.locked)?.id||scoped[0]?.id);
        if (!selected) { setSubject(null); return; }
        if (selected !== subjectId) {
          setSubjectId(selected);
          const url = new URL(window.location.href); url.searchParams.set("subject", selected); window.history.replaceState({}, "", url);
          return;
        }
        const data = await getSubject(selected, enrollmentCourseId);
        if (active) setSubject(data);
      } catch (requestError) { if (active) setError(requestError.message); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [subjectId, selectedGroup, enrollmentCourseId]);

  function openOverall(next){if(!setScreen(next))return;setSelectedGroup("all");const url=new URL(window.location.href);url.searchParams.delete("group");window.history.replaceState({},"",url);}

  function changeCourse(id) {
    if (id === subjectId) { navigateHome(); return; }
    if(navigateHome()===false)return;
    setSubject(null);
    setAttempt(null);
    setAnswers({});
    setSubjectId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("subject", id);
    window.history.replaceState({}, "", url);
  }

  function openGroup(id) {
    if(navigateHome()===false)return;
    setSelectedGroup(id);
    setScreen("subjects");
    const url = new URL(window.location.href);
    if (id === "all") url.searchParams.delete("group");
    else url.searchParams.set("group", id);
    // A group deep link opens its library instead of an unrelated active course.
    url.searchParams.delete("subject");
    window.history.replaceState({}, "", url);
  }

  async function retryLoading() {
    setLoading(true); setError("");
    try {
      const [available, availableGroups] = await Promise.all([getSubjects(), getGroups()]);
      setCourses(available);
        const learningGroups = availableGroups.some(g => g.isEnrollment) ? availableGroups.filter(g => g.isEnrollment) : availableGroups;
        setGroups(learningGroups);
        if (selectedGroup !== "all" && !learningGroups.some(g => g.id === selectedGroup)) { setSelectedGroup(learningGroups[0]?.id || "all"); return; }
      const openedGroup = learningGroups.find(g => g.id === selectedGroup);
        const scoped = openedGroup?.isEnrollment ? available.filter(c => openedGroup.subjectIds.includes(c.id)) : available;
        const selected = scoped.some(course => course.id === subjectId) ? subjectId : scoped[0]?.id;
      if (selected) { setSubjectId(selected); setSubject(await getSubject(selected, enrollmentCourseId)); }
      else setSubject(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }

  useEffect(()=>{
    if(!subject)return;let active=true;const params=new URL(window.location.href).searchParams;const id=params.get("module"),attemptId=params.get("attempt");if(!id)return;
    (async()=>{try{const lesson=await getModule(id,enrollmentCourseId);const pending=await getActiveAttempt(id,enrollmentCourseId);if(!active)return;setModule(lesson);setSelectedId(id);setActiveAttempt(pending.attempt);
      if(attemptId&&["quiz","review"].includes(params.get("view"))){const saved=await getAttempt(attemptId,enrollmentCourseId);if(!active)return;if(saved.moduleId!==id)throw new Error("This assessment belongs to another module. Open its lesson to resume.");setAttempt(saved);setAnswers(saved.answers||{});setFeedback(saved.feedback||{});setQuestionIndex(Math.max(0,saved.questions.findIndex(q=>!saved.feedback?.[q.id])));}
    }catch(e){if(active){setError(e.message);setScreenState("dashboard");}}})();return()=>{active=false;};
  },[subject?.id,enrollmentCourseId]);
  async function openModule(id, nextScreen = "module") {
    setBusy(true);
    setError("");
    try {
      const data = await getModule(id, enrollmentCourseId);
      setSelectedId(id);
      setModule(data);
      const pending=await getActiveAttempt(id,enrollmentCourseId);setActiveAttempt(pending.attempt);
      const url=new URL(window.location.href);url.searchParams.set("module",id);url.searchParams.delete("attempt");window.history.replaceState({},"",url);
      setResult(null);
      setScreen(nextScreen);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function openRevisionLesson(item) {
    setBusy(true);
    setError("");
    try {
      const [course, lesson] = await Promise.all([getSubject(item.subjectId), getModule(item.moduleId)]);
      setSelectedGroup("all");
      setSubject(course);
      setSubjectId(item.subjectId);
      setSelectedId(item.moduleId);
      setModule(lesson);
      setActiveAttempt((await getActiveAttempt(item.moduleId)).attempt);
      setResult(null);
      setScreen("module");
      const url = new URL(window.location.href);
      url.searchParams.set("subject", item.subjectId);
      url.searchParams.delete("group");
      url.searchParams.set("module",item.moduleId);url.searchParams.set("view","module");url.searchParams.delete("attempt");
      window.history.replaceState({}, "", url);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function openTestFor({subjectId:targetSubject,moduleId,scopeAll=false,resumeNow=false}){
    if(busy||!allowNavigation())return;setBusy(true);setError("");
    try{const scope=scopeAll?undefined:enrollmentCourseId;const [course,lesson,pending]=await Promise.all([getSubject(targetSubject,scope),getModule(moduleId,scope),getActiveAttempt(moduleId,scope)]);if(scopeAll)setSelectedGroup("all");
      if(course.modules.find(m=>m.id===moduleId)?.status==="locked")throw new Error("Pass the previous module to unlock this test.");
      setSubject(course);setSubjectId(targetSubject);setSelectedId(moduleId);setModule(lesson);setActiveAttempt(pending.attempt);setResult(null);
      const url=new URL(window.location.href);url.searchParams.set("subject",targetSubject);url.searchParams.set("module",moduleId);url.searchParams.delete("attempt");if(scopeAll)url.searchParams.delete("group");window.history.replaceState({},"",url);if(resumeNow&&pending.attempt){const saved=pending.attempt;setAttempt(saved);setAnswers(saved.answers||{});setFeedback(saved.feedback||{});setQuestionIndex(Math.max(0,saved.questions.findIndex(q=>!saved.feedback?.[q.id])));url.searchParams.set("attempt",saved.attemptId);window.history.replaceState({},"",url);setScreen(saved.questions.every(q=>saved.feedback?.[q.id])?"review":"quiz");}else setScreen("test-ready");
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function beginTest() {
    if (!selectedId) return;
    setBusy(true);
    setError("");
    try {
      const pending=await getActiveAttempt(selectedId,enrollmentCourseId);
      const data = pending.attempt || await startAttempt(selectedId, enrollmentCourseId);
      setAttempt(data);
      setAnswers(data.answers||{});setFeedback(data.feedback||{});
      setQuestionIndex(Math.max(0,data.questions.findIndex(q=>!data.feedback?.[q.id])));
      const url=new URL(window.location.href);url.searchParams.set("module",selectedId);url.searchParams.set("attempt",data.attemptId);window.history.replaceState({},"",url);
      setScreen("quiz");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(()=>{if(!busy||!["quiz","review"].includes(screen))return;const guard=e=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",guard);return()=>window.removeEventListener("beforeunload",guard);},[busy,screen]);
  async function selectAnswers(update){
    if(busy)return;const next=typeof update==="function"?update(answers):update;
    setBusy(true);setError("");try{await saveAttemptAnswers(attempt.attemptId,Object.entries(next).map(([questionId,selectedIndex])=>({questionId,selectedIndex})),enrollmentCourseId);setAnswers(next);}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function checkCurrentAnswer() {
    const question = attempt?.questions[questionIndex];
    if (!question || answers[question.id] === undefined || feedback[question.id] || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await checkAnswer(attempt.attemptId, question.id, answers[question.id], enrollmentCourseId);
      setFeedback(current => ({ ...current, [question.id]: data }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function continueAfterCompletion(next){
    if(!allowNavigation())return;setBusy(true);setError("");
    try{const [lesson,nextSubject,available,availableGroups]=await Promise.all([getModule(next.moduleId,next.courseId),getSubject(next.subjectId,next.courseId),getSubjects(),getGroups(),markLessonOpened(next.moduleId,next.courseId)]);const url=new URL(window.location.href);url.searchParams.set("group","enrolled-"+next.courseId);url.searchParams.set("subject",next.subjectId);url.searchParams.set("module",next.moduleId);url.searchParams.set("view","module");url.searchParams.delete("attempt");window.history.replaceState({},"",url);setCourses(available);setGroups(availableGroups.some(g=>g.isEnrollment)?availableGroups.filter(g=>g.isEnrollment):availableGroups);setSubjectId(next.subjectId);setSelectedGroup("enrolled-"+next.courseId);setSubject(nextSubject);setSelectedId(next.moduleId);setModule(lesson);setAttempt(null);setActiveAttempt(null);setAnswers({});setFeedback({});setResult(null);setScreen("module");
    }catch(error){setError(error.message);}finally{setBusy(false);}
  }

  async function finishTest() {
    setBusy(true);
    setError("");
    try {
      const submittedAnswers = attempt.questions.map((question) => ({
        questionId: question.id,
        selectedIndex: answers[question.id],
      }));
      const data = await submitAttempt(attempt.attemptId, submittedAnswers, enrollmentCourseId);
      setResult(data);
      setActiveAttempt(null);
      setScreen("result");
      await refreshSubject();
      const updatedModule = await getModule(selectedId, enrollmentCourseId);
      setModule(updatedModule);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function navigateHome() {
    if(setScreen("dashboard")===false)return false;
    setSelectedId(null);
    setModule(null);
    setResult(null);
    setError("");
  }

  const currentGroup = groups.find(group => group.id === selectedGroup);
  const pickerCourses = useMemo(()=>currentGroup?.isEnrollment ? currentGroup.subjectIds.map(id=>{const item=courses.find(c=>c.id===id);return item?{...item,...currentGroup.subjectLocks?.[id]}:null;}).filter(Boolean) : courses,[courses,currentGroup]);
  const visibleSubjects = selectedGroup === "all" ? courses : (currentGroup?.subjectIds || []).map(id => {const item=courses.find(course => course.id === id);return item?{...item,...currentGroup?.subjectLocks?.[id]}:null;}).filter(Boolean);
  useEffect(()=>{if(screen!=="module"||!module?.id||module.id!==selectedId)return;markLessonOpened(module.id,enrollmentCourseId).catch(()=>{});},[screen,module?.id,selectedId,enrollmentCourseId]);

  const passedCount = subject?.passedCount || 0;
  const activeModule = subject?.modules.find((item) => item.status === "available" || item.status === "retest");
  const currentQuestion = attempt?.questions[questionIndex];

  if (loading) {
    return <ComputerLoader fullscreen label="Loading your learning space..."/>;
  }

  return (
    <div className={`app-shell ${mobileMenu?"menu-open":""} ${["home","certificates"].includes(screen)?"dashboard-landing":""}`}><a className="skip-link" href="#main-content">Skip to content</a>
      {mobileMenu&&<button className="menu-backdrop" aria-label="Close navigation" onClick={()=>setMobileMenu(false)}/>}
      <aside className="sidebar" id="learning-sidebar">
        <button className="brand" onClick={()=>setScreen("home")} disabled={busy} aria-label="Coderz LearnHub home">
          <BrandLogo/>
        </button>
        <div className="side-label">LEARNING</div>
        {[["home","Dashboard",icon.grid],["groups","My courses",icon.book],["tests","Take a test",icon.check],["assignments","Assignments",icon.book],["coach","Practice",icon.star],["progress","My progress",icon.chart],["certificates","Certificates",icon.star],["help","Help",icon.help]].filter(([id])=>id!=="certificates"||user.role==="student").map(([id,label,glyph])=><button key={id} className={`nav-item ${screen===id?"active":""}`} aria-current={screen===id?"page":undefined} disabled={busy} onClick={()=>setScreen(id)}><span className="nav-icon" aria-hidden="true">{glyph}</span>{label}</button>)}
        {onAdmin && <button className="nav-item" aria-label="Return to admin" disabled={busy} onClick={()=>{if(allowNavigation())onAdmin();}}>Admin dashboard</button>}
        <button className="nav-item" aria-label="Sign out" disabled={busy} onClick={()=>{if(allowNavigation())onLogout();}}>Sign out</button>
        <div className="side-label side-label-spaced">CURRENT SUBJECT</div>
        <label className="course-picker"><span>Choose subject</span><select aria-label="Choose subject" value={subjectId} onChange={(event) => changeCourse(event.target.value)} disabled={busy || screen === "quiz" || screen === "review"}>
          {pickerCourses.map((course) => <option key={course.id} value={course.id} disabled={course.locked}>{course.title}{course.locked?" (locked)":""}</option>)}
        </select></label>
        <button className="course-link" disabled={busy} onClick={navigateHome}>
          <span className="course-python">{subject?.badge}</span>
          <span><strong>{subject?.title}</strong><small>{passedCount} of {subject?.modules.length} modules passed</small></span>
        </button>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">{icon.help}</span><strong>Need a hand?</strong><p>Your trainer is here to help you keep moving.</p><button onClick={() => setScreen("help")}>Contact trainer </button></div>
          <AccountProfile user={user} onLogout={onLogout} busy={busy} className="student-profile"/>
        </div>
      </aside>

      <main className="main-area" id="main-content">
        <header className="topbar"><button className="mobile-menu-toggle button-secondary" aria-expanded={mobileMenu} aria-controls="learning-sidebar" onClick={()=>setMobileMenu(v=>!v)}>{mobileMenu?"Close menu":"Menu"}</button>
          {["home","certificates"].includes(screen)&&<span className="dashboard-header-label">{screen==="certificates"?"My certificates":"My dashboard"}</span>}
          <label className="mobile-course-picker"><select aria-label="Choose subject on mobile" value={subjectId} onChange={(event) => changeCourse(event.target.value)} disabled={busy || screen === "quiz" || screen === "review"}>
            {pickerCourses.map((course) => <option key={course.id} value={course.id} disabled={course.locked}>{course.title}{course.locked?" (locked)":""}</option>)}
          </select></label>
          <div className="breadcrumb"><span>My learning</span><b>/</b><strong>{screen === "tests" ? "Take a test" : screen === "test-ready" ? "Test details" : screen === "home" ? "Dashboard" : screen === "assignments" ? "Assignments" : screen === "certificates" ? "Certificates" : screen === "help" ? "Help" : screen === "progress" ? "My progress" : screen === "coach" ? "Revision & practice" : screen === "groups" ? "My courses" : screen === "subjects" ? "My subjects" : screen === "dashboard" ? "Overview" : module?.title || "Assessment"}</strong></div>
          <div className="topbar-right"><span className="cohort"><i />{subject?.title}</span><AccountProfile user={user} onLogout={onLogout} busy={busy} compact className="top-account-profile"/></div>
        </header>
        {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}

        {!subject && !["home","groups","progress","help","coach","assignments","tests","certificates"].includes(screen) && <div className="page"><h1>{courses.length ? "Your learning space could not load." : "Your courses will appear here."}</h1><p>{courses.length ? "Check that the assessment server is running, then try again." : "Your administrator needs to assign your course and subjects. If you have already enrolled, ask your administrator to check your assignment."}</p><button className="button-primary" onClick={retryLoading}>Try again</button></div>}

        {screen === "home" && <StudentHome user={user} onOpenLesson={openRevisionLesson} onProgress={()=>openOverall("progress")} onTests={()=>openOverall("tests")} onOpenTest={openTestFor} busy={busy}/>}
        {screen === "tests"&&<TestsPage subjects={pickerCourses} courseId={enrollmentCourseId} courseName={currentGroup?.title} busy={busy} onTakeTest={openTestFor}/>}
        {screen === "test-ready"&&module&&subject&&<TestReadyPage subject={subject} module={module} resumeQuestionCount={activeAttempt?.questions?.length} hasResume={!!activeAttempt} busy={busy} onStart={beginTest} onStudy={()=>setScreen("module")} onBack={()=>setScreen("tests")}/>}
        {screen === "help" && <HelpPage/>}
        {screen === "assignments" && <AssignmentsPage isAdmin={user?.role==="admin"}/>}
        {screen === "groups" && (
          <div className="page subjects-page">
            <p className="eyebrow">CHOOSE YOUR LEARNING PATH</p><h1>My courses</h1>
            <p className="page-subtitle">Open an enrolled course to explore its subjects and modules.</p>
            <div className="subjects-grid">{groups.map(group => <article className="subject-card" key={group.id}>
              <span className="subject-badge">{group.id === "generated" ? "NEW" : group.id === "data-science" ? "DS" : group.id === "data-analyst" ? "DA" : group.id === "full-stack" ? "FS" : "CL"}</span>
              <h2>{group.title}</h2><p>{group.description}</p>
              <p>{group.subjectIds.length} subjects</p>
              <button className="button-primary" onClick={() => openGroup(group.id)}>Open {group.title}</button>
            </article>)}</div>
          </div>
        )}

        {screen === "subjects" && (
          <div className="page subjects-page">
            <p className="eyebrow">YOUR LEARNING LIBRARY</p>
            <h1>{currentGroup?.title || "My subjects"}</h1>
            <p className="page-subtitle">Choose a subject to study its lessons and take module tests.</p>
            <div className="group-tabs" role="group" aria-label="Filter subjects by group">
              <button className={selectedGroup === "all" ? "selected" : ""} aria-pressed={selectedGroup === "all"} onClick={() => openGroup("all")}>All subjects</button>
              {groups.map(group => <button key={group.id} className={selectedGroup === group.id ? "selected" : ""} aria-pressed={selectedGroup === group.id} onClick={() => openGroup(group.id)}>{group.title}</button>)}
            </div>
            {selectedGroup === "full-stack" && <p className="group-note">MySQL uses your existing course, scores, and attempt history.</p>}
            {selectedGroup === "data-analyst" && <p className="group-note">Python Foundations, MS Excel, and MySQL use your existing lessons, scores, and attempt history. New analyst subjects build on those foundations.</p>}
            {selectedGroup === "data-science" && <p className="group-note">Python Foundations, MySQL, Statistics for Data Analysis, NumPy &amp; Pandas, and Data Visualization use your existing lessons, scores, and attempt history.</p>}
            <div className="subjects-grid">
              {visibleSubjects.map((course) => <article className={`subject-card ${course.locked?"subject-locked":""}`} key={course.id}>
                <span className="subject-badge">{course.badge}</span>
                <h2>{course.title}</h2>
                <p>{course.locked ? course.lockReason : course.description}</p>
                <button className="button-primary" disabled={course.locked} onClick={() => changeCourse(course.id)}>{course.locked ? "Locked" : `Open ${course.title}`}</button>
              </article>)}
            </div>
            {!visibleSubjects.length && <p>No subjects are available in this group yet.</p>}
          </div>
        )}

        {screen === "dashboard" && subject && (<><div className="context-path"><button className="button-text" onClick={()=>setScreen("groups")}>My courses</button><span>/</span><button className="button-text" onClick={()=>setScreen("subjects")}>{currentGroup?.title||"Subjects"}</button><span>/</span><strong>{subject.title}</strong></div>
          <Dashboard
            subject={subject}
            coach={<LearningCoach subjectId={subjectId} onOpenLesson={openRevisionLesson} navigationBusy={busy} />}
            activeModule={activeModule}
            onTakeTest={id=>openTestFor({subjectId,moduleId:id})}
            busy={busy}
            onOpen={(id) => openModule(id)}
            onContinue={() => activeModule && openModule(activeModule.id)}
          /></>
        )}

        {screen === "certificates" && user.role==="student" && <CertificatesPage/>}
        {screen === "progress" && <ProgressPage courseId={enrollmentCourseId} courseName={currentGroup?.isEnrollment ? currentGroup.title : null} isAdmin={user?.role === "admin"} onAdmin={onAdmin} onOpenLesson={openRevisionLesson} />}

        {screen === "coach" && <div className="page coach-page"><h1>Revision &amp; daily practice</h1><p className="page-subtitle">A personal next step, based on your latest answers across subjects.</p><LearningCoach subjectId={subjectId} onOpenLesson={openRevisionLesson} navigationBusy={busy} /></div>}

        {screen === "module" && module && subject && (
          <ModulePage
            subject={subject}
            module={module}
            progress={subject.modules.find((item) => item.id === selectedId)}
            onBack={navigateHome}
            resumeQuestionCount={activeAttempt?.questions?.length}
            hasResume={!!activeAttempt}
            onStart={beginTest}
            busy={busy}
          />
        )}

        {["quiz","review","module","test-ready"].includes(screen)&&!module&&subject&&<ComputerLoader label="Restoring your saved learning session…" className="page"/>}
        {screen === "quiz" && currentQuestion && (<><div className="assessment-save-status" role="status">{busy?<ComputerLoader inline label="Saving your answer…"/>:"Answers saved. You can leave and resume this assessment."}</div>
          <QuizPage
            subject={subject}
            attempt={attempt}
            question={currentQuestion}
            questionIndex={questionIndex}
            feedback={feedback}
            onCheck={checkCurrentAnswer}
            busy={busy}
            answers={answers}
            setAnswers={selectAnswers}
            setQuestionIndex={setQuestionIndex}
            onReview={() => setScreen("review")}
            onBack={() => setScreen("module")}
          /></>
        )}

        {screen === "review" && attempt && (
          <ReviewPage
            feedback={feedback}
            subject={subject}
            attempt={attempt}
            answers={answers}
            onBack={() => setScreen("quiz")}
            onQuestion={(index) => { setQuestionIndex(index); setScreen("quiz"); }}
            onSubmit={finishTest}
            busy={busy}
          />
        )}

        {screen === "result" && result && module && subject && (
          <ResultPage
            result={result}
            module={module}
            progress={subject.modules.find((item) => item.id === selectedId)}
            nextModule={subject.modules[subject.modules.findIndex(item=>item.id===selectedId)+1]}
            onCompletionNext={continueAfterCompletion}
            onDashboard={()=>openOverall("home")}
            onRetake={beginTest}
            onReview={() => setScreen("module")}
            onNext={(id) => openModule(id)}
            onHome={navigateHome}
            busy={busy}
          />
        )}
      </main>
    </div>
  );
}

function Dashboard({ subject, activeModule, onOpen, onContinue, onTakeTest, busy, coach }) {
  const percent = Math.round((subject.passedCount / subject.modules.length) * 100);
  const allPassed = subject.passedCount === subject.modules.length;
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).toUpperCase();
  return (
    <div className="page dashboard-page">
      <div className="welcome-row">
        <div><p className="eyebrow">{dateLabel} <span className="eyebrow-dot">·</span> YOUR LEARNING SPACE</p><h1>{subject.title}</h1><p className="page-subtitle">Study the lessons, then pass each module assessment to continue.</p></div>
        <div className="streak-chip"><span>✦</span><strong>{subject.modules.length} modules</strong><small>Learn at your pace</small></div>
      </div>

      <section className="course-hero">
        <div className="hero-art"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-python">{subject.badge}</div><span className="hero-spark spark-one">✦</span><span className="hero-spark spark-two">✳</span><span className="hero-dot dot-one" /><span className="hero-dot dot-two" /></div>
        <div className="hero-copy"><div className="hero-kicker"><span className="python-mini">{subject.badge}</span> CURRENT SUBJECT</div><h2>{subject.title}</h2><p>{subject.description}</p><div className="hero-meta"><span>{subject.modules.length} modules</span><span>{subject.modules.reduce((minutes, item) => minutes + (parseInt(item.duration, 10) || 0), 0)} min study</span><span>Beginner</span></div></div>
        <div className="hero-progress"><div className="progress-ring" style={{ "--progress": `${percent}%` }}><div><strong>{percent}%</strong><small>complete</small></div></div>        <div className="hero-progress-copy"><strong>{subject.passedCount} <span>of {subject.modules.length}</span></strong><small>modules passed</small><button onClick={()=>activeModule&&onTakeTest(activeModule.id)} disabled={busy||allPassed}>{allPassed ? "All modules passed" : activeModule?.status === "retest" ? "Retake test" : "Take test"} </button></div></div>
      </section>


      <div className="section-title-row"><div><p className="eyebrow">YOUR LEARNING PATH</p><h2>Subject modules <span className="title-count">{String(subject.modules.length).padStart(2, "0")}</span></h2></div><div className="path-legend"><span><i className="legend-dot done" /> Passed</span><span><i className="legend-dot current" /> In progress</span><span><i className="legend-dot locked" /> Locked</span></div></div>

      <div className="dashboard-grid">
        <section className="module-list">
          {subject.modules.map((item, index) => (
            <ModuleCard key={item.id} module={item} index={index} busy={busy} onTest={()=>onTakeTest(item.id)} onClick={() => item.status !== "locked" && onOpen(item.id)} />
          ))}

        </section>
        <aside className="dashboard-side">
          <section className="next-card">
            <div className="card-overline">UP NEXT <span>✦</span></div>
            {activeModule ? <><div className="next-module-number">MODULE {String(activeModule.order).padStart(2, "0")}</div><h3>{activeModule.title}</h3><p>{activeModule.status === "retest" ? "A quick review will get you ready for another try." : activeModule.summary}</p><div className="next-card-meta"><span>◷ {activeModule.duration}</span><span>▤ {activeModule.questionsPerAttempt} questions per test</span></div><button className="button-primary full-button" disabled={busy} onClick={()=>onTakeTest(activeModule.id)}>{activeModule.status === "retest" ? "Retake test" : "Take test"} </button></> : <><h3>Subject complete!</h3><p>You passed every assigned module in this subject.</p></>}
          </section>
          <section className="activity-card" id="recent-activity"><div className="activity-heading"><div><p className="eyebrow">KEEP AN EYE ON IT</p><h3>Recent activity</h3></div></div>
            {subject.recentAttempts.length ? <div className="activity-list">{subject.recentAttempts.map((attempt) => {
              const found = subject.modules.find((item) => item.id === attempt.moduleId);
              return <div className="activity-item" key={attempt.id}><div className={`activity-status ${attempt.passed ? "passed" : "retry"}`}>{attempt.passed ? "✓" : "↻"}</div><div className="activity-info"><strong>{found?.title || "Module assessment"}</strong><small>{formatDate(attempt.submittedAt)} · {attempt.passed ? "Passed" : "Retake required"}</small></div><strong className={attempt.passed ? "score-good" : "score-low"}>{attempt.score}%</strong></div>;
            })}</div> : <div className="empty-activity"><span>▤</span><strong>Your progress will show up here</strong><small>Complete your first module test to see your scores.</small></div>}
          </section>
          <div className="pass-tip"><span>✦</span><p><strong>Little tip</strong> You need <b>80%</b> to pass each module and unlock the next one.</p></div>
        </aside>
      </div>
      {coach}
    </div>
  );
}

function ModuleCard({ module, index, onClick, onTest, busy }) {
  const stateLabel = { passed: "Passed", available: "Ready to start", retest: "Retest required", locked: "Locked" }[module.status];
  const isLocked = module.status === "locked";
  return (
    <article className={`module-card ${module.status}`} aria-label={module.title}>
      <div className={`module-index ${module.status}`}>{module.status === "passed" ? "✓" : isLocked ? "⌑" : String(index + 1).padStart(2, "0")}</div>
      <div className="module-main"><div className="module-name-row"><h3>{module.title}</h3>{module.status === "retest" && <span className="retest-pill">RETAKE</span>}</div><p>{module.summary}</p><div className="module-meta"><span>◷ {module.duration}</span><span>▤ {module.questionsPerAttempt} questions per test</span>{module.attempts > 0 && <span>{module.attempts} {module.attempts === 1 ? "attempt" : "attempts"}</span>}</div></div>
      <div className="module-right">{module.latestAttempt && <div className={`module-score ${module.latestAttempt.passed ? "good" : "low"}`}>{module.latestAttempt.score}% <small>latest</small></div>}<span className={`module-status ${module.status}`}>{module.status === "passed" && <i>✓</i>}{isLocked && <i>⌑</i>}{stateLabel}</span><span className="module-chevron">{isLocked ? "⌑" : "→"}</span></div>
      <div className="module-card-actions"><button className="button-secondary" onClick={onClick} disabled={busy||isLocked}>Study lesson</button><button className="button-primary" onClick={onTest} disabled={busy||isLocked}>{isLocked?"Test locked":module.status==="passed"||module.status==="retest"?"Retake test":"Take test"}</button>{isLocked&&<small>Pass the previous module to unlock.</small>}</div>
    </article>
  );
}

function ModulePage({ subject, module, progress, onBack, onStart, busy, hasResume, resumeQuestionCount }) {
  const passed = progress?.status === "passed";
  const testQuestionCount = hasResume&&resumeQuestionCount?resumeQuestionCount:module.questionsPerAttempt;
  return (
    <div className="page content-page">
      <button className="back-link" onClick={onBack}>← <span>Back to subject</span></button>
      <div className="module-heading"><div><div className="module-kicker">MODULE {String(module.order).padStart(2, "0")} <span>·</span> {subject.title.toUpperCase()}</div><h1>{module.title}</h1><p>{module.summary}</p><div className="module-meta large-meta"><span>◷ {module.duration}</span><span>▤ {testQuestionCount} question assessment</span><span>✦ Pass mark: 80%</span></div></div><div className={`status-stamp ${progress?.status}`}>{passed ? "✓" : progress?.status === "retest" ? "↻" : "◎"} <span>{passed ? "Module passed" : progress?.status === "retest" ? "Retest required" : "Ready to learn"}</span></div></div>
      <div className="lesson-test-shortcut"><div><strong>Looking for the test?</strong><p>{testQuestionCount} questions · 80% to pass · No timer</p></div><button className="button-primary" disabled={busy} onClick={onStart}>{busy?<ComputerLoader inline label="Opening…"/>:hasResume?"Resume test":passed?"Retake test":"Take test now"}</button></div><div className="learning-layout">
        <div className="lesson-column">
          <section className="lesson-card"><div className="lesson-card-heading"><div className="lesson-icon purple">◎</div><div><p className="eyebrow">IN THIS MODULE</p><h2>What you’ll learn</h2></div></div><div className="objective-list">{module.objectives.map((objective) => <div key={objective}><span>✓</span>{objective}</div>)}</div></section>
          <section className="lesson-card notes-card" id="lesson-notes"><div className="lesson-card-heading"><div className="lesson-icon blue">▤</div><div><p className="eyebrow">THE ESSENTIALS</p><h2>Quick notes</h2></div></div><div className="notes-list">{module.notes.map((note, index) => <div className="note-row" key={note}><span>{String(index + 1).padStart(2, "0")}</span><p>{note}</p></div>)}</div></section>
          <section className="example-card"><div className="example-title"><span>⌘</span><div><p className="eyebrow">LET’S SEE IT IN ACTION</p><h2>{module.example.title}</h2></div></div><pre><code>{module.example.code}</code></pre><p className="example-caption"><span>✦</span> {module.example.explanation}</p></section>
          <div className="resource-row"><div className="resource-icon">{subject.sourcePdf ? "PDF" : "Help"}</div><div><strong>{subject.sourcePdf ? "Your Computer Introduction handbook" : subject.practiceTitle || "Ready for a little more practice?"}</strong><small>{subject.sourcePdf ? `Based on PDF pages ${module.sourcePages}. Complete the practice task in the notes.` : subject.practiceDescription || "Complete the practice task in the lesson notes."}</small></div><a href={subject.sourcePdf ? `${subject.sourcePdf}#page=${parseInt(module.sourcePages, 10) || 1}` : subject.practiceUrl || "#lesson-notes"} target={subject.sourcePdf || subject.practiceUrl ? "_blank" : undefined} rel="noreferrer">{subject.sourcePdf ? "Open source PDF" : subject.practiceLabel || "Open practice editor"}</a></div>
          {subject.references?.length > 0 && <section className="lesson-card reference-card"><h2>Official learning references</h2><p>These lessons include original practice exercises. Use these references for language details or version-specific behavior.</p><ul>{subject.references.map(reference => <li key={reference.url}><a href={reference.url} target="_blank" rel="noreferrer">{reference.title}</a></li>)}</ul></section>}
        </div>
        <aside className="assessment-panel"><div className="panel-label">YOUR CHECKPOINT</div><div className="assessment-art"><div className="assessment-orbit" /><div className="assessment-check">✓</div><span>✦</span></div><h2>Ready to check<br />what you know?</h2><p>A learning assessment with immediate feedback. Checked answers are locked; score 80% to pass.</p><div className="assessment-facts"><span>▤ {testQuestionCount} questions</span><span>◷ About 5 minutes</span><span>◎ 80% to pass</span></div>{passed && <div className="passed-note">You’ve passed this module. Retake it any time to practise.</div>}<button className="button-primary full-button" onClick={onStart} disabled={busy}>{busy ? <ComputerLoader inline label="Opening..."/> : hasResume ? "Resume assessment" : progress?.status === "retest" ? "Review & retake test" : passed ? "Retake test" : "Take module test"} </button><small className="panel-reassurance">No timer · Take it at your own pace</small></aside>
      </div>
      {module.history.length > 0 && <section className="history-section"><div><p className="eyebrow">YOUR JOURNEY</p><h2>Attempt history</h2></div><div className="history-list">{module.history.map((item, index) => <div className="history-row" key={item.id}><span className={`history-check ${item.passed ? "passed" : ""}`}>{item.passed ? "✓" : "↻"}</span><strong>Attempt {module.history.length - index}</strong><small>{formatDate(item.submittedAt)}</small><b className={item.passed ? "score-good" : "score-low"}>{item.score}%</b><span>{item.passed ? "Passed" : "Retake required"}</span></div>)}</div></section>}
    </div>
  );
}


function ReviewPage({ subject, attempt, answers, onBack, onQuestion, onSubmit, busy, feedback }) {
  const unanswered = attempt.questions.filter((question) => !feedback[question.id]).length;
  return (
    <div className="quiz-page">
      <div className="quiz-top"><button className="back-link" onClick={onBack}>← <span>Back to questions</span></button><div className="quiz-course-label"><span className="python-mini">{subject.badge}</span> {subject.title.toUpperCase()}</div><span className="no-timer">FINAL CHECK</span></div>
      <div className="review-container"><div className="quiz-heading"><p className="eyebrow">BEFORE YOU SUBMIT</p><h1>Review your answers.</h1><p>Review your checked answers, then finish the assessment to save your score.</p></div>
        <div className="review-summary"><div className="review-summary-icon">▤</div><div><strong>{attempt.questions.length} questions</strong><small>{attempt.questions.length - unanswered} answered · {unanswered} unanswered</small></div>{unanswered > 0 && <span className="unanswered-pill">Needs attention</span>}</div>
        <div className="review-question-list">{attempt.questions.map((question, index) => <button key={question.id} className="review-question" onClick={() => onQuestion(index)}><span className={`review-number ${answers[question.id] !== undefined ? "answered" : ""}`}>{String(index + 1).padStart(2, "0")}</span><span className="review-prompt">{question.prompt.split("\n")[0]}<small>{answers[question.id] !== undefined ? question.options[answers[question.id]] : "Answer not checked yet"}</small></span><span className={answers[question.id] !== undefined ? "review-edit" : "review-missing"}>{answers[question.id] !== undefined ? "View" : "Check needed"}</span></button>)}</div>
        <div className="review-actions"><button className="button-text" onClick={onBack}>Keep working</button><button className="button-primary" onClick={onSubmit} disabled={busy || unanswered > 0}>{busy ? <ComputerLoader inline label="Submitting..."/> : "Finish assessment"} </button></div>
        {unanswered > 0 && <p className="submit-hint">Answer all {unanswered} remaining {unanswered === 1 ? "question" : "questions"} before finishing.</p>}
      </div>
    </div>
  );
}


function ResultPage({ result, module, progress, nextModule, onCompletionNext, onDashboard, onRetake, onReview, onNext, onHome, busy }) {
  const failedTopics = result.topicsToReview;
  return (
    <div className="result-page">
      <button className="back-link" onClick={onHome}>← <span>Back to subject</span></button>
      {result.passed&&result.completion&&<CompletionCard completion={result.completion} score={result.score} onContinue={onCompletionNext} onDashboard={onDashboard} busy={busy}/>}
      <div hidden={Boolean(result.passed&&result.completion)} className={`result-banner ${result.passed ? "passed" : "failed"}`}><div className="result-banner-icon">{result.passed ? "✦" : "↻"}</div><div><p className="eyebrow">{result.passed ? "THAT’S A GREAT MILESTONE" : "EVERY ATTEMPT IS PROGRESS"}</p><h1>{result.passed ? "Module passed!" : "You’re getting there."}</h1><p>{result.passed ? "You’ve got the foundations. Your next module is ready when you are." : "A little review will help you feel ready for another try."}</p></div><div className="confetti-mark">✳</div></div>
      <div className="result-layout"><div className="result-main">
        <section className="score-card"><div className="score-top"><div><p className="eyebrow">YOUR RESULT</p><h2>{module.title}</h2></div><span className={`result-status ${result.passed ? "passed" : "failed"}`}>{result.passed ? "✓ PASSED" : "↻ RETEST REQUIRED"}</span></div><div className="score-value-row"><strong className={result.passed ? "score-good" : "score-low"}>{result.score}<small>%</small></strong><div><span>{result.correctCount} of {result.total} correct</span><small>Pass mark: {result.passMark}%</small></div></div><div className="score-scale"><div className="score-scale-fill" style={{ width: `${result.score}%` }} /><div className="pass-marker" style={{ left: `${result.passMark}%` }}><span>80%</span></div></div><div className="scale-labels"><span>0%</span><span className="marker-label">PASS MARK</span><span>100%</span></div></section>
        {!result.passed && <section className="review-topics"><div className="review-topic-heading"><span className="topic-icon">◎</span><div><p className="eyebrow">A GOOD PLACE TO START</p><h3>Topics to review</h3></div></div>{failedTopics.length ? <div className="topic-tags">{failedTopics.map((topic) => <span key={topic}>{topic}</span>)}</div> : <p className="all-topics-good">You answered every question correctly. Retake to improve your score.</p>}<p className="review-tip">Go back through the quick notes, then take the test again. You can do it.</p><button className="button-secondary" onClick={onReview}>Review this module </button></section>}
        <section className="answer-review"><div className="answer-review-header"><div><p className="eyebrow">ANSWER REVIEW</p><h3>Let’s learn from it</h3></div><span>{result.correctCount} correct <i>·</i> {result.total - result.correctCount} to revisit</span></div><div className="answer-review-list">{result.review.map((item, index) => <div key={`${item.prompt}-${index}`} className={`answer-review-row ${item.correct ? "correct" : "incorrect"}`}><span className="answer-mark">{item.correct ? "✓" : "×"}</span><div><strong>{item.prompt.split("\n")[0]}</strong><small>{item.correct ? "Correct" : `Your answer: ${item.selectedAnswer} · Correct: ${item.correctAnswer}`}</small>{!item.correct && <p>{item.explanation}</p>}</div><span className="answer-topic">{item.topic}</span></div>)}</div></section>
      </div><aside className="result-next">
        <div className="next-card-overline">{result.passed ? "WHAT’S NEXT" : "YOUR NEXT STEP"} <span>✦</span></div>
        {result.passed&&result.completion ? <><h3>Your result is saved</h3><p>Use the congratulations card above to continue, or review your answers here.</p><button className="button-secondary full-button" onClick={onDashboard}>Dashboard</button></> : result.passed ? nextModule ? <><div className="next-module-number">MODULE {String(nextModule.order).padStart(2, "0")}</div><h3>{nextModule.title}</h3><p>{nextModule.summary}</p><button className="button-primary full-button" onClick={() => onNext(nextModule.id)} disabled={busy}>Start next module </button><button className="quiet-link" onClick={onHome}>Back to subject overview</button></> : <><h3>All modules passed!</h3><p>You passed all assigned modules in this subject. Review your results or continue with another subject.</p><button className="button-primary full-button" onClick={onHome}>Back to subject</button></> : <><div className="retake-illustration"><span>↻</span><i>✦</i></div><h3>One more try?</h3><p>You can retake this test whenever you’re ready. Your best score will be saved.</p><button className="button-primary full-button" onClick={onRetake} disabled={busy}>{busy ? <ComputerLoader inline label="Starting..."/> : "Retake test"} </button><button className="quiet-link" onClick={onReview}>Review module notes first</button></>}
        <div className="attempt-note">◷ Your attempt is saved in your progress history.</div>
      </aside></div>
      <div className="attempt-trail"><span>YOUR JOURNEY</span>{module.history.slice(0, 3).reverse().map((item, index) => <div className="trail-attempt" key={item.id}><i className={item.passed ? "trail-passed" : ""}>{item.passed ? "✓" : index + 1}</i><span>{item.score}%</span></div>)}<b>{progress?.attempts || 0} {(progress?.attempts || 0) === 1 ? "attempt" : "attempts"} so far</b></div>
    </div>
  );
}

export default App;
