import { Link, useParams } from "react-router-dom";
import { ProgramRow } from "../components/Cards";
import { Field } from "../components/Field";
import {
  categoryLabel,
  decks,
  getChannel,
  hrefFor,
  kindMap,
  opticsLabel,
  programs,
  watchState,
  type Category,
} from "../data";
import { formatTime } from "../format";
import { useTitle } from "../hooks";
import { Missing } from "./Missing";

export function Browse() {
  const { kind, slug } = useParams();
  const channel = slug ? getChannel(slug) : undefined;
  const category = kind ? kindMap[kind] : undefined;
  const title = channel?.name ?? (category ? categoryLabel[category] : "Archivio");
  useTitle(title);

  if (slug && !channel) return <Missing />;
  if (kind && !category) return <Missing />;

  const items = programs.filter((program) => {
    if (channel) return program.channel === channel.slug;
    if (category) return program.category === category;
    return !program.live;
  });
  const lead = items[0];
  const deck = channel ? `${items.length} videos` : category ? decks[category as Category] : decks.short;

  return (
    <div className="browse">
      <p className="kicker">{String(items.length).padStart(2, "0")} programmi</p>
      <h1>{title}</h1>
      <p className="standfirst">{deck}</p>
      {lead ? (
        <div className="browse-lead">
          <Link to={hrefFor(lead)} state={watchState(lead)} className="browse-lead-frame">
            <Field program={lead} />
          </Link>
          <div>
            <p className="kicker">
              {lead.index} — {categoryLabel[lead.category]}
            </p>
            <h2>{lead.title}</h2>
            <p className="lead-copy">{lead.synopsis}</p>
            <p className="kicker">
              {lead.live ? "Live" : formatTime(lead.durationSec)} · {opticsLabel(lead.optics)} · {lead.place}
            </p>
            <Link className="btn fill" to={hrefFor(lead)} state={watchState(lead)}>
              Guarda
            </Link>
          </div>
        </div>
      ) : (
        <p className="empty">Nessun programma in questo canale.</p>
      )}
      <div className="rows">
        {items.map((program) => (
          <ProgramRow key={program.id} program={program} />
        ))}
      </div>
    </div>
  );
}
