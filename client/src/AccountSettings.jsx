import ComputerLoader from "./ComputerLoader.jsx";
import StorageUsage from "./StorageUsage.jsx";
import React,{useState} from "react";
import ThemeSettings from "./ThemeSettings.jsx";
import {changePassword} from "./api.js";
import useUnsavedChanges from "./useUnsavedChanges.js";
const blank=()=>({currentPassword:"",newPassword:"",confirmPassword:""});
export default function AccountSettings({user}){
 const [form,setForm]=useState(blank),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 useUnsavedChanges(busy||Object.values(form).some(Boolean));
 const update=(key,value)=>{setForm(f=>({...f,[key]:value}));setMessage("");};
 async function save(e){e.preventDefault();setError("");setMessage("");if(form.newPassword!==form.confirmPassword){setError("The new passwords do not match.");return;}if(form.currentPassword===form.newPassword){setError("Choose a password different from your current password.");return;}setBusy(true);try{const result=await changePassword(form);setForm(blank());setShow(false);setMessage(result.message);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <><StorageUsage/><section className="admin-card settings-card"><h2>Display settings</h2><ThemeSettings /></section><section className="admin-card settings-card"><p className="eyebrow">YOUR ADMIN ACCOUNT</p><h2>Change password</h2><p>Signed in as <strong>{user.email}</strong></p><p>Choose your own password. Other sessions using this admin account will be signed out; you can keep working here.</p>{error&&<div className="auth-error" role="alert">{error}</div>}{message&&<div className="admin-success" role="status">{message}</div>}<form onSubmit={save}><input type="text" name="username" value={user.email} autoComplete="username" readOnly hidden/>
 <label>Current password<input type={show?"text":"password"} name="currentPassword" value={form.currentPassword} onChange={e=>update("currentPassword",e.target.value)} autoComplete="current-password" required maxLength={128} disabled={busy}/></label>
 <label>New password<input type={show?"text":"password"} name="newPassword" value={form.newPassword} onChange={e=>update("newPassword",e.target.value)} autoComplete="new-password" required minLength={10} maxLength={128} disabled={busy} aria-describedby="password-length"/><small id="password-length">Use 10–128 characters. A long, unique passphrase is a good choice.</small></label>
 <label>Confirm new password<input type={show?"text":"password"} name="confirmPassword" value={form.confirmPassword} onChange={e=>update("confirmPassword",e.target.value)} autoComplete="new-password" required minLength={10} maxLength={128} disabled={busy}/></label>
 <label className="enrollment-checkbox"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)} disabled={busy}/>Show passwords</label><div className="enrollment-actions"><button className="button-primary" disabled={busy}>{busy?<ComputerLoader inline label="Changing password…"/>:"Change password"}</button><button type="button" className="button-text" disabled={busy} onClick={()=>{setForm(blank());setShow(false);setError("");setMessage("");}}>Clear form</button></div></form></section></>;
}
