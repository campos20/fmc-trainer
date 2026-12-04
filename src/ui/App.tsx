import { useEffect, useState } from "react";
import { Trainer } from "./Trainer.tsx";
import { Lab } from "./Lab.tsx";
import { DrillPanel } from "./DrillPanel.tsx";
import { Learn } from "./Learn.tsx";
import { About, SPONSOR } from "./About.tsx";
import { Settings } from "./Settings.tsx";
import { NotationContext, useNotationSetting } from "./notation.ts";
import { useTheme } from "./theme.ts";

type Page = "trainer" | "drill" | "lab" | "learn" | "about" | "settings";
const MENU: { page: Page; label: string }[] = [
  { page: "trainer", label: "Trainer" },
  { page: "drill", label: "DR drill" },
  { page: "lab", label: "Hyper-parity lab" },
  { page: "learn", label: "Learn" },
  { page: "about", label: "About" },
  { page: "settings", label: "Settings" },
];

// The page lives in the URL hash (#drill, #learn, …; no hash is the trainer), so menu items
// are plain links: back/forward, opening in a new tab and sharing a link all work.
const pageFromHash = (): Page => MENU.find((m) => m.page !== "trainer" && location.hash === `#${m.page}`)?.page ?? "trainer";
const hrefOf = (p: Page) => (p === "trainer" ? "#" : `#${p}`);

export function App() {
  const [page, setPage] = useState<Page>(pageFromHash);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const [notation, setNotation] = useNotationSetting();

  useEffect(() => {
    const onHash = () => { setPage(pageFromHash()); setMenuOpen(false); window.scrollTo(0, 0); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("hashchange", onHash); window.removeEventListener("keydown", onKey); };
  }, []);

  function go(p: Page) {
    location.hash = p === "trainer" ? "" : p;
    setPage(p);
    setMenuOpen(false);
  }

  function openInTrainer(scramble: string, solution: string) {
    // the trainer reads these on mount
    localStorage.setItem("fmc-trainer:scramble", scramble);
    localStorage.setItem("fmc-trainer:solution", solution);
    go("trainer");
  }

  return (
    <NotationContext.Provider value={notation}>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#" onClick={() => setMenuOpen(false)}>FMC Trainer</a>
          <button className="menu-button" aria-expanded={menuOpen} aria-controls="main-menu" aria-label="Menu" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? "✕" : "☰"}
          </button>
          <nav id="main-menu" className={`menu ${menuOpen ? "open" : ""}`} aria-label="Main">
            {MENU.map((m) => (
              <a key={m.page} href={hrefOf(m.page)} aria-current={page === m.page ? "page" : undefined} onClick={() => setMenuOpen(false)}>
                {m.label}
              </a>
            ))}
            <a className="sponsor-link" href={SPONSOR} target="_blank" rel="noreferrer" title="Support FMC Trainer on GitHub Sponsors">♥ Sponsor</a>
          </nav>
        </div>
      </header>
      <main>
        {page === "trainer" ? <Trainer />
          : page === "drill" ? <DrillPanel onOpen={openInTrainer} />
          : page === "learn" ? <Learn onOpen={openInTrainer} />
          : page === "about" ? <About />
          : page === "settings" ? <Settings theme={theme} onTheme={setTheme} notation={notation} onNotation={setNotation} />
          : <Lab />}
      </main>
    </NotationContext.Provider>
  );
}
