import React, { useId } from "react";
import { setTheme, useTheme } from "./theme.js";
export default function ThemeSettings() {
  const theme = useTheme(), label = useId();
  return <section className="theme-settings" aria-labelledby={label}>
    <h3 id={label}>Appearance</h3>
    <div className="theme-options" role="group" aria-labelledby={label}>
      {[['light','Light'],['dark','Dark']].map(([value,name]) => <button type="button" key={value} aria-pressed={theme === value} onClick={() => setTheme(value)} className={theme === value ? "is-selected" : ""}>
        <span className={`theme-swatch theme-swatch-${value}`} aria-hidden="true"><i/><i/><i/></span><span>{name}</span><span className="theme-choice-mark" aria-hidden="true">{theme === value ? '\u2713' : ''}</span>
      </button>)}
    </div>
    <p>Saved on this device. Applies to all screens.</p>
  </section>;
}
