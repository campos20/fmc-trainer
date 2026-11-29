import type { ThemeChoice } from "./theme.ts";

const THEMES: { value: ThemeChoice; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "follows your system setting" },
  { value: "light", label: "Light", hint: "" },
  { value: "dark", label: "Dark", hint: "" },
];

export function Settings({ theme, onTheme }: { theme: ThemeChoice; onTheme: (t: ThemeChoice) => void }) {
  return (
    <section className="card learn">
      <h2>Settings</h2>
      <p className="muted small">Settings are saved in this browser.</p>

      <fieldset className="setting">
        <legend>Theme</legend>
        {THEMES.map((t) => (
          <label key={t.value} className="choice">
            <input type="radio" name="theme" value={t.value} checked={theme === t.value} onChange={() => onTheme(t.value)} />
            {t.label}{t.hint && <span className="muted small"> — {t.hint}</span>}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
