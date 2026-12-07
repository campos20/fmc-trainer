const REPO = "https://github.com/campos20/fmc-trainer";
const SITE = "https://campos20.github.io/fmc-trainer/";
export const SPONSOR = "https://github.com/sponsors/campos20";

export function About() {
  return (
    <section className="card learn">
      <h2>About</h2>
      <p>
        FMC Trainer helps you learn and practice Fewest Moves (FMC) solutions with the EO → DR → HTR method,
        with NISS. It shows the bad edges and the DR case of any state, finds many solutions to compare with
        your own, drills DR finding, and collects HTR hyper-parity cases.
      </p>

      <p>
        Online at <a href={SITE}>{SITE.replace("https://", "")}</a>, deployed with GitHub Pages from the{" "}
        <code>main</code> branch.
      </p>

      <h3>Developer</h3>
      <p>
        Developed by <b>Alexandre Henrique Afonso Campos</b>
        {" "}(<a href="https://github.com/campos20" target="_blank" rel="noreferrer">@campos20</a> on GitHub).
      </p>

      <h3>Source code</h3>
      <p>
        The project is open source: <a href={REPO} target="_blank" rel="noreferrer">{REPO.replace("https://", "")}</a>.
        Bug reports, ideas and pull requests are welcome on{" "}
        <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">GitHub issues</a>.
        It is released under the{" "}
        <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer">MIT license</a>.
      </p>

      <h3>Fair play</h3>
      <p>
        This trainer is for practice and for studying solutions after the fact. Using it, or any other solver,
        on a competition's scrambles before that competition is over is cheating.
      </p>

      <h3>Sponsor</h3>
      <p>
        FMC Trainer is free and has no ads. If it helps your solving, you can support its development on{" "}
        <a href={SPONSOR} target="_blank" rel="noreferrer">GitHub Sponsors</a>.
      </p>
      <p><a className="sponsor" href={SPONSOR} target="_blank" rel="noreferrer">♥ Sponsor</a></p>

      <h3>How it works</h3>
      <p>
        Everything runs in your browser: there is no server, and your scrambles, drill history and lab records
        stay in your browser's storage. The solver builds exact lookup tables for each step the first time it
        runs (about half a second), in a background worker.
      </p>

      <h3>Credits</h3>
      <ul>
        <li>Rodney Kinney, <i>Hyper-Parity</i> (2020), for the classification of DR cases and the original notation (Solved/One Face, Bars/One Bar…).</li>
        <li>Chong Wen, for the 4a1, 2c3… notation (<a href="https://docs.google.com/spreadsheets/d/1ZhulzHeNgv2Hiy4x9R1MzsMRlPlI-E8DRiHFJlPlboM/edit" target="_blank" rel="noreferrer"><i>HTR better smh</i></a>).</li>
        <li>Jayden McNeill (ottozing), for the way to find a DR that the trainer follows: EO, then moves to a trigger case (4C4E, 4C2E, 3C2E), then the trigger (<a href="https://www.speedsolving.com/threads/fmc-a-guide-for-finding-drs-domino-reduction-guide.87402/" target="_blank" rel="noreferrer"><i>A guide for finding DR's</i></a>, 2022).</li>
        <li><a href="https://js.cubing.net/cubing/" target="_blank" rel="noreferrer">cubing.js</a>, for random-state scrambles and the cube viewer.</li>
      </ul>
    </section>
  );
}
