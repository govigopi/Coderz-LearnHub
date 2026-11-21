import React from "react";
export default function QuestionPrompt({prompt}){
 const parts=String(prompt||"").split(/```(?:[a-zA-Z0-9_+-]*)\r?\n([\s\S]*?)```/g);
 return <div className="question-prompt">{parts.map((part,i)=>i%2?<pre className="question-code" key={i} aria-label="Code to trace"><code>{part.replace(/\n$/,"")}</code></pre>:part.trim()?<p key={i}>{part.trim()}</p>:null)}</div>;
}
