import { useEffect, useState } from "react";

// Light / dark theme. "auto" follows the system setting. index.html applies the saved
// choice before the first paint; this button changes it and keeps <html data-theme> in sync.
type Choice = "auto" | "light" | "dark";
const KEY = "fmc-trainer:theme";
const NEXT: Record<Choice, Choice> = { auto: "light", light: "dark", dark: "auto" };
const ICON: Record<Choice, string> = { auto: "◐", light: "☀", dark: "☾" };
const LABEL: Record<Choice, string> = { auto: "Theme: auto (follows your system)", light: "Theme: light", dark: "Theme: dark" };

const systemDark = () => matchMedia("(prefers-color-scheme: dark)").matches;

export function ThemeToggle() {
  const [choice, setChoice] = useState<Choice>(() => (localStorage.getItem(KEY) as Choice | null) ?? "auto");

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = choice === "auto" ? (systemDark() ? "dark" : "light") : choice;
    };
    apply();
    if (choice === "auto") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
    if (choice !== "auto") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [choice]);

  return (
    <button className="theme" onClick={() => setChoice(NEXT[choice])} title={`${LABEL[choice]}. Click to change.`} aria-label={LABEL[choice]}>
      {ICON[choice]}
    </button>
  );
}
