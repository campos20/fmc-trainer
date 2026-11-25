import { useEffect, useState } from "react";
import { Trainer } from "./Trainer.tsx";
import { Lab } from "./Lab.tsx";

type Page = "trainer" | "lab";

export function App() {
  const [page, setPage] = useState<Page>(() => (location.hash === "#lab" ? "lab" : "trainer"));
  useEffect(() => { location.hash = page === "lab" ? "lab" : ""; }, [page]);

  return (
    <main>
      <header>
        <h1>FMC Trainer</h1>
        <nav className="toggle">
          <button className={page === "trainer" ? "on" : ""} onClick={() => setPage("trainer")}>Trainer</button>
          <button className={page === "lab" ? "on" : ""} onClick={() => setPage("lab")}>Hyper-parity lab</button>
        </nav>
      </header>
      {page === "trainer" ? <Trainer /> : <Lab />}
    </main>
  );
}
