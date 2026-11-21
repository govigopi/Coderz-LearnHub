import ComputerLoader from "./ComputerLoader.jsx";
import LearningPreferences from "./LearningPreferences.jsx";
import React, { useEffect, useId, useRef, useState } from "react";
import ThemeSettings from "./ThemeSettings.jsx";
import { getAccountProfile } from "./api.js";
import { allowNavigation } from "./useUnsavedChanges.js";

export default function AccountProfile({ user, onLogout, compact = false, className = "", busy = false }) {
  const [open, setOpen] = useState(false), [profile, setProfile] = useState(null), [error, setError] = useState("");
  const [loading, setLoading] = useState(false), [retry, setRetry] = useState(0);
  const dialog = useRef(null), trigger = useRef(null), titleId = useId();
  useEffect(() => {
    if (!open) return;
    let active = true;setLoading(true);setError("");setProfile(null);
    getAccountProfile().then(data=>{if(active)setProfile(data);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  }, [open, retry]);
  useEffect(()=>{
    if(!open)return;
    const element=dialog.current; element.showModal();
    const position=()=>{const anchor=trigger.current?.getBoundingClientRect();if(!anchor)return;const width=Math.min(340,window.innerWidth-24);element.style.width=width+'px';const height=element.getBoundingClientRect().height;const below=window.innerHeight-anchor.bottom-12;const top=below>=height?anchor.bottom+8:Math.max(12,anchor.top-height-8);element.style.left=Math.max(12,Math.min(anchor.right-width,window.innerWidth-width-12))+'px';element.style.top=Math.min(top,Math.max(12,window.innerHeight-height-12))+'px';};
    position();window.addEventListener('resize',position);
    const observer=new ResizeObserver(position);observer.observe(element);
    const close=()=>{setOpen(false);trigger.current?.focus();};
    element.addEventListener("close",close);
    return()=>{element.removeEventListener("close",close);window.removeEventListener("resize",position);observer.disconnect();if(element.open)element.close();};
  },[open]);
  const initials=(user.name||"User").split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase();
  return <>
    <button ref={trigger} type="button" className={`account-profile-trigger ${className}`} aria-label={`View account details for ${user.name}`} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}>
      <span className="avatar" aria-hidden="true">{initials}</span>{!compact&&<span><strong>{user.name}</strong></span>}
    </button>
    {open&&<dialog className="account-profile-dialog" ref={dialog} aria-labelledby={titleId} onClick={event=>{if(event.target===event.currentTarget){const r=event.currentTarget.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)event.currentTarget.close();}}}>
      <div className="account-profile-heading"><div className="account-menu-identity"><span className="avatar" aria-hidden="true">{initials}</span><h2 id={titleId}>{user.name}</h2></div><button className="button-text" onClick={()=>dialog.current.close()} aria-label="Close account details">Close</button></div>
      <div className="account-appearance"><h3>Settings</h3><ThemeSettings />{user.role==="student"&&<LearningPreferences/>}</div>
      {loading&&<ComputerLoader label="Loading your details..."/>}
      {error&&<div className="auth-error" role="alert">{error}<button className="button-text" onClick={()=>setRetry(value=>value+1)}>Try again</button></div>}
      {profile&&<><dl className="account-profile-details">
        {profile.email&&<><dt>Email</dt><dd>{profile.email}</dd></>}
        {profile.whatsappNumber&&<><dt>WhatsApp number</dt><dd>{profile.whatsappNumber}</dd></>}
      </dl>
      {profile.role==="student"&&<><h3>Enrolled courses</h3>{profile.courses.length?<ul>{profile.courses.map(course=><li key={course.id}>{course.name}</li>)}</ul>:<p>No active courses assigned.</p>}{profile.batches.length>0&&<><h3>Batches</h3><ul>{profile.batches.map((name,i)=><li key={i}>{name}</li>)}</ul></>}</>}</>}
      <button className="button-primary full-button" disabled={busy} onClick={()=>{if(allowNavigation()){dialog.current.close();onLogout();}}}>Log out</button>
    </dialog>}
  </>;
}
