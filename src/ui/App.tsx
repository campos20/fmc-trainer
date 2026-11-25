import { useEffect, useState } from "react";
import { Trainer } from "./Trainer.tsx";
import { Lab } from "./Lab.tsx";
import { DrillPanel } from "./DrillPanel.tsx";

type Page = "trainer" | "drill" | "lab";
const PAGES: Page[] = ["trainer", "drill", "lab"];

export function App() {
  const [page, setPage] = useState<Page>(() => PAGES.find((p) => location.hash === `#${p}`) ?? "trainer");
  useEffect(() => { location.hash = page === "trainer" ? "" : page; }, [page]);

  function openInTrainer(scramble: string, solution: string) {
    // the trainer reads these on mount
    localStorage.setItem("fmc-trainer:scramble", scramble);
    localStorage.setItem("fmc-trainer:solution", solution);
    setPage("trainer");
  }

  return (
    <main>
      <header>
        <h1>FMC Trainer</h1>
        <nav className="toggle">
          <button className={page === "trainer" ? "on" : ""} onClick={() => setPage("trainer")}>Trainer</button>
          <button className={page === "drill" ? "on" : ""} onClick={() => setPage("drill")}>DR drill</button>
          <button className={page === "lab" ? "on" : ""} onClick={() => setPage("lab")}>Hyper-parity lab</button>
        </nav>
      </header>
      {page === "trainer" ? <Trainer /> : page === "drill" ? <DrillPanel onOpen={openInTrainer} /> : <Lab />}
    </main>
  );
}
