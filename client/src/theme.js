import { useSyncExternalStore } from "react";
const key = "coderz-theme";
const listeners = new Set();
let theme = "light";
try { if (localStorage.getItem(key) === "dark") theme = "dark"; } catch {}
function apply() {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f6f8fc" : "#0b172c");
}
apply();
export function setTheme(value) {
  if (value !== "light" && value !== "dark") return;
  theme = value;
  try { localStorage.setItem(key, value); } catch {}
  apply();
  listeners.forEach(listener => listener());
}
window.addEventListener("storage", event => {
  if (event.key !== key && event.key !== null) return;
  theme = event.newValue === "dark" ? "dark" : "light";
  apply();listeners.forEach(listener => listener());
});
const subscribe = listener => { listeners.add(listener);return () => listeners.delete(listener); };
export function useTheme() { return useSyncExternalStore(subscribe, () => theme); }
