import ComputerLoader from "./ComputerLoader.jsx";
import BrandLogo from "./BrandLogo.jsx";
import React, { useState } from "react";
import { resetAdminPassword } from "./api.js";

export default function AdminRecovery({ initialEmail = "", onBack }) {
  const [form, setForm] = useState({ email: initialEmail, recoveryCode: "", newPassword: "", confirmPassword: "" });
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));
  async function submit(event) {
    event.preventDefault(); setError("");
    if (form.newPassword !== form.confirmPassword) { setError("The new passwords do not match."); return; }
    setBusy(true);
    try {
      const result = await resetAdminPassword(form);
      setForm({ email: "", recoveryCode: "", newPassword: "", confirmPassword: "" });
      setShowPassword(false); setSuccess(result.message);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <main className="auth-shell">
    <section className="auth-intro"><BrandLogo className="auth-brand"/><p className="eyebrow">ADMIN WORKSPACE</p><h1>Recover your<br/>admin account.</h1><p>Choose a new password using your admin email and the private recovery code supplied by the app owner.</p></section>
    <section className="auth-card"><h2>Reset admin password</h2>
      {success ? <div className="admin-success" role="status">{success}</div> : <>
        <p>No access to your recovery code? Contact the app owner. Your email alone cannot reset the password.</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <form onSubmit={submit}>
          <fieldset className="recovery-fields" disabled={busy}>
            <legend className="sr-only">Admin account recovery</legend>
            <label>Admin email<input type="email" autoComplete="username" value={form.email} onChange={e=>update("email",e.target.value)} required maxLength={200}/></label>
            <label>Recovery code<input type="password" autoComplete="off" value={form.recoveryCode} onChange={e=>update("recoveryCode",e.target.value)} required maxLength={256}/></label>
            <label>New password<input type={showPassword?"text":"password"} autoComplete="new-password" value={form.newPassword} onChange={e=>update("newPassword",e.target.value)} required minLength={10} maxLength={128}/><small>Use 10–128 characters.</small></label>
            <label>Confirm new password<input type={showPassword?"text":"password"} autoComplete="new-password" value={form.confirmPassword} onChange={e=>update("confirmPassword",e.target.value)} required minLength={10} maxLength={128}/></label>
            <label className="auth-password-toggle"><input type="checkbox" checked={showPassword} onChange={e=>setShowPassword(e.target.checked)}/>Show passwords</label>
            <button className="button-primary full-button" type="submit">{busy?<ComputerLoader inline label="Resetting password..."/>:"Reset password"}</button>
          </fieldset>
        </form>
      </>}
      <button className="button-text" disabled={busy} onClick={onBack}>Back to admin sign in</button>
    </section>
  </main>;
}
