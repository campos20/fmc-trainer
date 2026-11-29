import { useEffect, useState } from "react";

// Light / dark theme. "auto" follows the system setting. index.html applies the saved
// choice before the first paint; this hook changes it and keeps <html data-theme> in sync.
export type ThemeChoice = "auto" | "light" | "dark";
const KEY = "fmc-trainer:theme";

const systemDark = () => matchMedia("(prefers-color-scheme: dark)").matches;

/** Used once, in App, so "auto" follows system changes on every page. */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(() => (localStorage.getItem(KEY) as ThemeChoice | null) ?? "auto");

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

  return [choice, setChoice] as const;
}
