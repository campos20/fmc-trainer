import { createContext, useContext, useEffect, useState } from "react";
import { NOTATIONS, type Notation } from "../core/notation.ts";

// The notation DR cases are written in, on every page. Saved in this browser.
const KEY = "fmc-trainer:notation";

export const NotationContext = createContext<Notation>("mcneill");
export const useNotation = () => useContext(NotationContext);

/** Used once, in App, which provides it through NotationContext. */
export function useNotationSetting() {
  const [notation, setNotation] = useState<Notation>(() => {
    const saved = localStorage.getItem(KEY) as Notation | null;
    return saved && NOTATIONS.includes(saved) ? saved : "mcneill";
  });
  useEffect(() => localStorage.setItem(KEY, notation), [notation]);
  return [notation, setNotation] as const;
}
