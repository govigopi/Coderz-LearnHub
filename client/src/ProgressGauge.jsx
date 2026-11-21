import React from "react";

export default function ProgressGauge({ completed, total, label, caption, compact = false }) {
  const maximum = Number.isFinite(total) && total > 0 ? total : 0;
  const count = maximum && Number.isFinite(completed) ? Math.min(maximum, Math.max(0, completed)) : 0;
  const percent = maximum ? Math.round(100 * count / maximum) : 0;
  return <figure className={`progress-gauge ${compact ? "progress-gauge-compact" : ""}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}% complete. ${caption}`}>
    <svg viewBox="0 0 220 140" aria-hidden="true" focusable="false">
      <path className="gauge-track" d="M 22 112 A 88 88 0 0 1 198 112" pathLength="100"/>
      <path className="gauge-fill" d="M 22 112 A 88 88 0 0 1 198 112" pathLength="100" strokeDasharray={`${percent} 100`}/>
      {[0,25,50,75,100].map(value=>{const angle=(180+value*1.8)*Math.PI/180;return <line key={value} className="gauge-tick" x1={110+69*Math.cos(angle)} y1={112+69*Math.sin(angle)} x2={110+76*Math.cos(angle)} y2={112+76*Math.sin(angle)}/>;})}
      <text x="22" y="136" textAnchor="middle">0%</text><text x="110" y="13" textAnchor="middle">50%</text><text x="198" y="136" textAnchor="middle">100%</text>
      <g className="gauge-needle" style={{transform:`rotate(${-180+percent*1.8}deg)`}}><path d="M 110 107 L 178 112 L 110 117 Z"/></g>
      <circle className="gauge-hub" cx="110" cy="112" r="8"/>
    </svg>
    <figcaption><strong>{percent}%</strong><span>{caption}</span></figcaption>
  </figure>;
}
