import type { AxisEOStats } from "../core/edges.ts";

export function StatsPanel({ title, stats, bare }: { title: string; stats: AxisEOStats[]; bare?: boolean }) {
  return (
    <section className={bare ? "stats-bare" : "card"}>
      <h2>{title}</h2>
      <table className="stats">
        <thead>
          <tr>
            <th>Axis</th>
            <th>Bad</th>
            <th>Layers</th>
            <th colSpan={3}>Where</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.axis}>
              <td className="axis">{s.axis}</td>
              <td className="total">{s.total}</td>
              <td className="sig">{s.signature}</td>
              {s.layers.map((l) => (
                <td key={l.name} className={l.count ? "layer" : "layer empty"}>
                  <div className="layer-head">
                    <span className="layer-name">{l.name}</span>
                    <span className="layer-count">{l.count}</span>
                  </div>
                  <div className="edges">
                    {l.edges.length ? l.edges.map((e) => <span key={e} className="edge">{e}</span>) : "—"}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
