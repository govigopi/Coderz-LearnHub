import React,{useEffect,useState} from "react";
export function useWhatsAppHelper(){
 const [ready,setReady]=useState(()=>document.documentElement.dataset.coderzWhatsappHelper==='ready');
 useEffect(()=>{const update=()=>setReady(document.documentElement.dataset.coderzWhatsappHelper==='ready');const observer=new MutationObserver(update);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-coderz-whatsapp-helper']});update();return()=>observer.disconnect();},[]);return ready;
}
export default function WhatsAppMessage({message,onClose,busy,cloud,onCloud}){
 const [text,setText]=useState(message.text||''),[notice,setNotice]=useState('');const helper=useWhatsAppHelper();
 useEffect(()=>{setText(message.text||'');setNotice('');document.querySelector('.whatsapp-composer')?.scrollIntoView({block:'start'});},[message]);
 const mobileDevice=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
 const valid=text.trim().length>0&&text.length<=6000&&/^[1-9][0-9]{6,14}$/.test(message.phone||'');
 const query=new URLSearchParams({phone:message.phone||'',text});const web='https://web.whatsapp.com/send?'+query;const mobile='https://wa.me/'+message.phone+'?'+new URLSearchParams({text});
 return <section className="admin-card message-preview whatsapp-composer" aria-label="WhatsApp message preview"><div className="coach-heading"><div><p className="eyebrow">REVIEW BEFORE SENDING</p><h2>{message.kind==='welcome'?'Login details':'Learning reminder'}: {message.studentName}</h2></div><button className="button-text" onClick={onClose}>Close</button></div>
 <p><strong>{message.status==='prepared'?'Prepared only - not sent':message.status==='accepted'?'Accepted by WhatsApp; delivery unconfirmed':message.status==='not_prepared'?'Welcome message unavailable':message.status}</strong></p><p>{message.notice}</p>
 {message.text&&<><p>To: <strong>+{message.phone}</strong></p><label className="whatsapp-field">Edit this message<textarea rows={10} value={text} maxLength={6000} onChange={e=>{setText(e.target.value);setNotice('');}}/></label><small>{text.length} / 6000 characters. Edits apply to this draft only.</small><p className="admin-caption">{helper?'Helper connected: reuses your WhatsApp Web tab.':'Helper not detected: the Web button opens a normal WhatsApp link. Install or reload the helper to reuse its tab.'} Finish any unsent draft before opening another chat.</p>
 <div className="enrollment-actions">{valid&&<><a className="button-primary" href={mobileDevice?mobile:web} data-coderz-whatsapp={mobileDevice?undefined:"true"} data-coderz-whatsapp-direct={mobileDevice?undefined:"true"} target="_blank" rel="noreferrer">Open WhatsApp</a></>}<button type="button" className="button-secondary" disabled={!text.trim()} onClick={async()=>{try{await navigator.clipboard.writeText(text);setNotice('Message copied.');}catch{setNotice('Copy unavailable. Select and copy the message above.');}}}>Copy message</button><button type="button" className="button-text" onClick={()=>setText(message.text)}>Reset draft</button></div><p>Review the recipient and message in WhatsApp, then press Send. This app cannot confirm manual delivery.</p></>}
 {notice&&<p role="status">{notice}</p>}
 {cloud&&!['accepted','unknown','sending','not_prepared'].includes(message.status)&&<details><summary>Existing Business API action</summary><p>API sending uses your approved provider template, not edits in this draft.</p><button className="button-secondary" disabled={busy} onClick={onCloud}>Send approved API template</button></details>}
 </section>;
}
