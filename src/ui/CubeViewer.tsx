import { useEffect, useRef } from "react";
import { TwistyPlayer } from "cubing/twisty";

/** Shows the cube state after `alg`, using cubing.js. */
export function CubeViewer({ alg, visualization }: { alg: string; visualization: "3D" | "2D" }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<TwistyPlayer | null>(null);

  useEffect(() => {
    const p = new TwistyPlayer({
      puzzle: "3x3x3",
      background: "none",
      controlPanel: "none",
      hintFacelets: "none",
    });
    p.style.width = "100%";
    p.style.height = "260px";
    host.current!.appendChild(p);
    player.current = p;
    return () => p.remove();
  }, []);

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    p.experimentalSetupAlg = alg;
    p.alg = "";
    p.visualization = visualization;
  }, [alg, visualization]);

  return <div ref={host} />;
}
