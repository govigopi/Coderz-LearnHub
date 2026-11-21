const API_URL = import.meta.env.VITE_API_URL || `http://${typeof window !== "undefined" ? window.location.hostname : "localhost"}:5000/api`;
let signedInUser = null;
let csrfToken = "";
const learnerId = () => signedInUser?.studentId || STUDENT_ID;
const scopeQuery = courseId => courseId ? `&enrollmentCourseId=${encodeURIComponent(courseId)}` : "";
const scopeBody = courseId => courseId ? { enrollmentCourseId: courseId } : {};
const STUDENT_KEY = "coderz_student_id";
export const STUDENT_ID = (() => {
  try {
    const stored = localStorage.getItem(STUDENT_KEY);
    if (stored && /^[a-zA-Z0-9_-]{1,100}$/.test(stored)) return stored;
    const id = `student-${crypto.randomUUID()}`;
    localStorage.setItem(STUDENT_KEY, id);
    return id;
  } catch {
    return `student-${crypto.randomUUID()}`;
  }
})();

async function performRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error("Cannot reach the assessment server. Check your connection and try again.");
  }
  const body = await response.text();
  let data;
  try {
    data = body ? JSON.parse(body) : {};
  } catch {
    throw new Error("The server returned an invalid response.");
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/") && typeof window !== "undefined") window.dispatchEvent(new Event("coderz:session-expired"));
    const error = new Error(data.message || `Request failed (${response.status}).`); error.status = response.status; throw error;
  }
  return data;
}

let loadingCount=0;const loadingSubscribers=new Set();
export const getLoadingCount=()=>loadingCount;
export function subscribeLoading(listener){loadingSubscribers.add(listener);return()=>loadingSubscribers.delete(listener);}
export function beginLoading(){let finished=false;loadingCount++;loadingSubscribers.forEach(fn=>fn());return()=>{if(finished)return;finished=true;loadingCount=Math.max(0,loadingCount-1);loadingSubscribers.forEach(fn=>fn());};}
async function request(path,options={}){const finish=beginLoading();try{return await performRequest(path,options);}finally{finish();}}

export function getSubjects() {
  return request("/subjects");
}

export function getSubject(subjectId = "python", courseId) {
  return request(`/subjects/${encodeURIComponent(subjectId)}?studentId=${learnerId()}${scopeQuery(courseId)}`);
}

export function getModule(moduleId, courseId) {
  return request(`/modules/${moduleId}?studentId=${learnerId()}${scopeQuery(courseId)}`);
}

export function startAttempt(moduleId, courseId) {
  return request(`/modules/${moduleId}/attempts`, {
    method: "POST",
    body: JSON.stringify({ studentId: learnerId(), ...scopeBody(courseId) }),
  });
}

export function submitAttempt(attemptId, answers, courseId) {
  return request(`/attempts/${attemptId}/submit`, {
    method: "POST",
    body: JSON.stringify({ studentId: learnerId(), answers, ...scopeBody(courseId) }),
  });
}

export function checkAnswer(attemptId, questionId, selectedIndex, courseId) {
  return request(`/attempts/${attemptId}/check`, {
    method: "POST",
    body: JSON.stringify({ studentId: learnerId(), questionId, selectedIndex, ...scopeBody(courseId) }),
  });
}

export function getGroups() {
  return request("/groups");
}


export function getLearningPlan(subjectId = "python") {
  return request(`/learning-plan?studentId=${learnerId()}&subjectId=${encodeURIComponent(subjectId)}`);
}
export function startDailyPractice(subjectId) {
  return request("/practice/daily", { method: "POST", body: JSON.stringify({ studentId: learnerId(), subjectId }) });
}
export function checkPracticeAnswer(sessionId, questionId, selectedIndex) {
  return request(`/practice/${sessionId}/check`, { method: "POST", body: JSON.stringify({ studentId: learnerId(), questionId, selectedIndex }) });
}
export function finishPractice(sessionId) {
  return request(`/practice/${sessionId}/finish`, { method: "POST", body: JSON.stringify({ studentId: learnerId() }) });
}

export function authStatus() { return request("/auth/status"); }
export function clearSession(){signedInUser=null;csrfToken="";}
function acceptSession(data) { signedInUser = {...data.user,sessionExpiresAt:data.sessionExpiresAt}; csrfToken = data.csrfToken; return signedInUser; }
export function currentUser() { return request("/auth/me").then(acceptSession); }
export function loginAccount(body) { return request("/auth/login", {method:"POST",body:JSON.stringify(body)}).then(acceptSession); }
export function registerAccount(body) { return request("/auth/register", {method:"POST",body:JSON.stringify(body)}).then(acceptSession); }
export function setupAdmin(body) { return request("/auth/setup", {method:"POST",body:JSON.stringify(body)}).then(acceptSession); }
export async function logoutAccount() { await request("/auth/logout", {method:"POST",body:"{}"}); signedInUser = null; csrfToken = ""; }
export function adminGet(path) { return request(`/admin/${path}`); }
export function adminPost(path, body) { return request(`/admin/${path}`, {method:"POST",body:JSON.stringify(body)}); }

export function getProgress(courseId) {
  return request(`/progress?studentId=${learnerId()}${scopeQuery(courseId)}`);
}

export function developmentLogin(role) { return request("/auth/dev-login", {method:"POST",body:JSON.stringify({role})}).then(acceptSession); }

export function getActiveAttempt(moduleId, courseId) { return request(`/modules/${moduleId}/active-attempt?studentId=${learnerId()}${scopeQuery(courseId)}`); }
export function getAttempt(attemptId, courseId) { return request(`/attempts/${attemptId}?studentId=${learnerId()}${scopeQuery(courseId)}`); }
export function saveAttemptAnswers(attemptId, answers, courseId) { return request(`/attempts/${attemptId}/save`, {method:"POST",body:JSON.stringify({studentId:learnerId(),answers,...scopeBody(courseId)})}); }

export function getAssignments(){return request("/assignments");}
export function submitAssignment(id,body){return request(`/assignments/${id}/submit`,{method:"POST",body:JSON.stringify(body)});}
export function assignmentFileUrl(id){return `${API_URL}/assignment-files/${encodeURIComponent(id)}`;}
export function changePassword(body){return request("/auth/change-password",{method:"POST",body:JSON.stringify(body)});}
export function resetAdminPassword(body){return request("/auth/reset-password",{method:"POST",body:JSON.stringify(body)});}

export function getAccountProfile(){return request("/auth/profile");}

export function getDashboard(){return request(`/dashboard?studentId=${learnerId()}`);}

export function markLessonOpened(moduleId,courseId){return request(`/modules/${moduleId}/lesson-opened`,{method:"POST",body:JSON.stringify({studentId:learnerId(),...scopeBody(courseId)})});}

export function getCertificates(){return request("/certificates");}
export function issueCertificate(courseId){return request(`/certificates/${encodeURIComponent(courseId)}/issue`,{method:"POST",body:JSON.stringify({})});}
