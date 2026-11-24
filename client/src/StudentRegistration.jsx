import ComputerLoader from "./ComputerLoader.jsx";
import React,{useState} from "react";
export default function StudentRegistration({student,studentId,courses,subjects,busy,onChange,onSave,onClose}){
 const [step,setStep]=useState(0),[query,setQuery]=useState("");
 const selected=courses.filter(c=>student.courseIds.includes(c._id));
 const subjectTitles=new Map(subjects.map(subject=>[subject.id,subject.title]));
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const visibleCourses=courses.filter(course=>{
  const text=[course.name,...course.subjectIds.map(id=>subjectTitles.get(id)||id)].join(" ").toLowerCase();
  return terms.every(term=>text.includes(term));
 });
 function submit(e){e.preventDefault();if(step<2){setStep(step+1);return;}onSave(e);}
 return <section className="admin-card" id="student-enrollment"><div className="coach-heading"><h2>{studentId?"Edit student enrollment":"Register a student"}</h2><button type="button" className="button-text" onClick={onClose}>Close</button></div><ol className="registration-steps" aria-label="Registration steps">{["Student details","Assign courses","Review"].map((label,i)=><li key={label} aria-current={step===i?"step":undefined} className={step===i?"selected":""}>{label}</li>)}</ol><form onSubmit={submit}>
 {step===0&&<><div className="admin-form-row"><label>Student name<input value={student.name} onChange={e=>onChange("name",e.target.value)} required maxLength={80}/></label><label>Roll number<input value={student.rollNo} onChange={e=>onChange("rollNo",e.target.value)} required maxLength={40}/></label></div><div className="admin-form-row"><label>Date of birth {studentId&&"(leave blank to keep)"}<input type="date" value={student.dob} onChange={e=>onChange("dob",e.target.value)} required={!studentId}/></label><label>WhatsApp number with country code<input type="tel" value={student.whatsappNumber} onChange={e=>onChange("whatsappNumber",e.target.value)} placeholder="+91 9876543210" required/></label></div><label className="enrollment-checkbox"><input type="checkbox" checked={student.whatsappOptIn} onChange={e=>onChange("whatsappOptIn",e.target.checked)}/><span>Student has agreed to receive academy WhatsApp messages.</span></label></>}
 {step===1&&<fieldset className="enrollment-choice">
  <legend>Assigned courses</legend>
  <label className="enrollment-course-search">Find a course
   <input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search by course or subject"/>
  </label>
  <div className="enrollment-course-options">
   {visibleCourses.map(course=>{
    const checked=student.courseIds.includes(course._id);
    const unavailable=course.needsMapping||!course.subjectIds.length;
    return <label key={course._id} className="enrollment-checkbox">
     <input type="checkbox" disabled={unavailable&&!checked} checked={checked} onChange={()=>onChange("courseIds",checked?student.courseIds.filter(id=>id!==course._id):[...student.courseIds,course._id])}/>
     <span>{course.name}{unavailable&&<small>Needs subject mapping before enrollment</small>}</span>
    </label>;
   })}
   {!visibleCourses.length&&<p>{query.trim()?"No courses match your search.":"No enrollment courses are available."}</p>}
  </div>
  <small aria-live="polite">{selected.length} {selected.length===1?"course":"courses"} selected</small>
 </fieldset>}
 {step===2&&<div className="registration-review"><h3>Check before saving</h3><dl><dt>Student</dt><dd>{student.name}</dd><dt>Roll number</dt><dd>{student.rollNo}</dd><dt>Date of birth</dt><dd>{student.dob||"Keep existing date"}</dd><dt>WhatsApp</dt><dd>{student.whatsappNumber}</dd><dt>Courses</dt><dd>{selected.map(c=>c.name).join(", ")}</dd></dl>{studentId?<p>Existing learning history is preserved. Changing roll number or date of birth signs this student out of existing sessions.</p>:<p>Login ID: roll number. Initial password: date of birth as DDMMYYYY.</p>}{!studentId&&<label className="enrollment-checkbox"><input type="checkbox" disabled={!student.whatsappOptIn} checked={student.whatsappOptIn&&student.sendWelcome} onChange={e=>onChange("sendWelcome",e.target.checked)}/><span>Prepare a WhatsApp welcome message using the saved number. You can review it before sending.</span></label>}</div>}
 <div className="enrollment-actions">{step>0&&<button type="button" className="button-secondary" disabled={busy} onClick={()=>setStep(step-1)}>Back</button>}<button className="button-primary" disabled={busy||(step===1&&!selected.length)}>{busy?<ComputerLoader inline label="Saving…"/>:step<2?"Continue":studentId?"Save enrollment":"Register student"}</button></div></form></section>;
}
