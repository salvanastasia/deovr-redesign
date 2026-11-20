import { ProgramCard } from "../components/Cards";
import { decks, programs } from "../data";
import { useTitle } from "../hooks";

export function Live() {
  useTitle("Diretta");
  const items = programs.filter((program) => program.live);
  return (
    <div className="browse">
      <p className="kicker">
        <i className="tally" /> {String(items.length).padStart(2, "0")} segnali
      </p>
      <h1>Diretta</h1>
      <p className="standfirst">{decks.live}</p>
      <div className="cards live-grid">
        {items.map((program) => (
          <ProgramCard key={program.id} program={program} />
        ))}
      </div>
    </div>
  );
}
