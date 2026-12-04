import type { Notation } from "../core/notation.ts";
import type { ThemeChoice } from "./theme.ts";

const THEMES: { value: ThemeChoice; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "follows your system setting" },
  { value: "light", label: "Light", hint: "" },
  { value: "dark", label: "Dark", hint: "" },
];

const NOTATION_CHOICES: { value: Notation; label: string; hint: string }[] = [
  { value: "mcneill", label: "4b2", hint: "Jayden McNeill (ottozing)" },
  { value: "kinney", label: "B/B 1 (2QT)", hint: "Rodney Kinney's first version (Bars/Bars), abbreviated" },
];

export function Settings({ theme, onTheme, notation, onNotation }: {
  theme: ThemeChoice;
  onTheme: (t: ThemeChoice) => void;
  notation: Notation;
  onNotation: (n: Notation) => void;
}) {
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

      <fieldset className="setting">
        <legend>DR case notation</legend>
        {NOTATION_CHOICES.map((n) => (
          <label key={n.value} className="choice">
            <input type="radio" name="notation" value={n.value} checked={notation === n.value} onChange={() => onNotation(n.value)} />
            <span>{n.label}<span className="muted small"> — {n.hint}</span></span>
          </label>
        ))}
        <p className="muted small">The same case, written both ways. The <a href="#learn">Learn</a> page (sections 6 and 7) explains both and how to go from one to the other.</p>
      </fieldset>
    </section>
  );
}
