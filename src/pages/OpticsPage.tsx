import { useState } from "react";
import { Field } from "../components/Field";
import { Screening } from "../components/Screening";
import { getProgram, opticsLabel, programs } from "../data";
import { useTitle } from "../hooks";

export function OpticsPage() {
  useTitle("Ottica");
  const [id, setId] = useState(programs[0]?.id ?? "");
  const program = getProgram(id) ?? programs[0];
  const immersive = programs.filter((item) => item.optics !== "flat");

  return (
    <div className="optics-page">
      <header className="optics-intro">
        <p className="kicker">Ottica — due sistemi</p>
        <h1>
          Desktop per la precisione.
          <br />
          <em>Visore per la presenza.</em>
        </h1>
        <p className="standfirst">«La distanza è una scelta ottica.»</p>
        <p className="hint">
          Trascina per orientare lo sguardo. I due oculari sono l'anteprima desktop. Entra nel visore se è collegato.
          Proiezione nativa di questo programma: {opticsLabel(program.optics)}.
        </p>
      </header>
      <Screening key={program.id} program={program} autoplay initialMode="vr" />
      <div className="switcher">
        {immersive.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === program.id ? "switch is-on" : "switch"}
            onClick={() => setId(item.id)}
          >
            <Field program={item} />
            <span>{item.title}</span>
            <small>
              {opticsLabel(item.optics)}
              {item.live ? " · Live" : ""}
            </small>
          </button>
        ))}
      </div>
    </div>
  );
}
