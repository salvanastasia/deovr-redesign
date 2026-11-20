import { Link, useParams } from "react-router-dom";
import { Screening } from "../components/Screening";
import { getProgram, hrefFor, relatedTo, watchState, categoryLabel } from "../data";
import { useTitle } from "../hooks";
import { useSavedResume } from "../resume";
import { Missing } from "./Missing";

export function Article() {
  const { id = "" } = useParams();
  const program = getProgram(id);
  useTitle(program?.title ?? "Notizia");
  const saved = useSavedResume();

  if (!program || program.category !== "news") return <Missing />;

  const startAt = saved?.id === program.id ? saved.time : 0;
  const related = relatedTo(program, 3).filter((item) => item.category === "news");

  return (
    <article className="article">
      <p className="kicker">
        {program.dateline} — Redazione — {program.place}
      </p>
      <h1>{program.title}</h1>
      <p className="standfirst">{program.synopsis}</p>
      <Screening program={program} autoplay={false} startAt={startAt} />
      <div className="article-body">
        {(program.article ?? []).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <div className="article-more">
        <h2 className="kicker">Altre note</h2>
        {related.map((item) => (
          <Link key={item.id} to={hrefFor(item)} state={watchState(item)}>
            <small>{item.index}</small>
            <span>{item.title}</span>
            <em>{categoryLabel[item.category]}</em>
          </Link>
        ))}
      </div>
    </article>
  );
}
