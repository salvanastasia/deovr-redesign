import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Screening } from "../components/Screening";
import { getChannel, getProgram, hrefFor, relatedTo, watchState } from "../data";
import { PlayInVR } from "../components/PlayInVR";
import { formatCount } from "../format";
import { useTitle } from "../hooks";
import { useSavedResume } from "../resume";
import { Missing } from "./Missing";

export function Watch({ mode }: { mode: "work" | "live" }) {
  const { id = "" } = useParams();
  const location = useLocation();
  const program = getProgram(id);
  useTitle(program?.title ?? "Programma");
  const saved = useSavedResume();
  const [viewers, setViewers] = useState(program?.viewers ?? 0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setViewers(program?.viewers ?? 0);
    if (!program?.live) return;
    const timer = window.setInterval(() => {
      setViewers((value) => Math.max(24, value + Math.round(Math.sin(Date.now() / 900) * 4)));
    }, 3200);
    return () => window.clearInterval(timer);
  }, [id, program?.live, program?.viewers]);

  if (!program) return <Missing />;
  if (mode === "work" && program.category === "news") return <Navigate to={`/notizie/${program.id}`} replace />;
  if (mode === "work" && program.live) return <Navigate to={`/diretta/${program.id}`} replace />;
  if (mode === "live" && !program.live) return <Navigate to={hrefFor(program)} replace />;

  const navState = location.state as { autoplay?: boolean; resume?: boolean; mode?: "desktop" | "vr"; at?: number } | null;
  // an explicit start (e.g. a moment picked on the /vr timeline) wins over the saved resume point
  const startAt = navState?.at ? navState.at : saved?.id === program.id && (navState?.resume || !navState?.autoplay) ? saved.time : 0;
  const autoplay = Boolean(program.live || navState?.autoplay);
  const channel = getChannel(program.channel);
  const related = relatedTo(program);

  async function share() {
    const url = `${window.location.origin}${hrefFor(program!)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: program!.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* dismissed */
    }
  }

  return (
    <div className="watch">
      <div className="watch-main">
        <Screening
          key={program.id}
          program={program}
          autoplay={autoplay}
          startAt={startAt}
          initialMode={navState?.mode ?? "desktop"}
        />
        <h1>{program.title}</h1>
        <p className="watch-by">
          <Link to={`/channel/${program.channel}`}>{channel?.name}</Link>
          <span>{program.viewsLabel} views</span>
          {program.when ? <span>{program.when}</span> : null}
        </p>
        {program.premium || program.topPick || program.featured ? (
          <p className="kicker watch-kicker">{program.synopsis}</p>
        ) : null}
        {program.live ? (
          <ol className="log">
            <li>
              <span>00:00:01</span>Aggancio segnale
            </li>
            <li>
              <span>00:00:04</span>Sincro quadro
            </li>
            <li>
              <span>00:00:09</span>Bitrate 18.4 Mb/s
            </li>
            <li>
              <span>Sala</span>
              {formatCount(viewers)} in sala
            </li>
          </ol>
        ) : null}
      </div>
      <aside className="specs">
        <dl>
          <div>
            <dt>Channel</dt>
            <dd>
              <Link to={`/channel/${program.channel}`}>{channel?.name}</Link>
            </dd>
          </div>
          <div>
            <dt>Duration</dt>
            <dd>{program.live ? "Open" : program.durationLabel}</dd>
          </div>
          <div>
            <dt>Projection</dt>
            <dd>{program.format.projection}</dd>
          </div>
          <div>
            <dt>Stereo</dt>
            <dd>{program.format.stereo ? "3D" : "2D"}</dd>
          </div>
          {program.format.resolution ? (
            <div>
              <dt>Resolution</dt>
              <dd>{program.format.resolution}</dd>
            </div>
          ) : null}
          {program.format.fps ? (
            <div>
              <dt>Frame rate</dt>
              <dd>{program.format.fps} fps</dd>
            </div>
          ) : null}
          <div>
            <dt>Views</dt>
            <dd>{program.viewsLabel}</dd>
          </div>
          <div>
            <dt>Likes</dt>
            <dd>{program.likesLabel}</dd>
          </div>
          {program.commentsLabel ? (
            <div>
              <dt>Comments</dt>
              <dd>{program.commentsLabel}</dd>
            </div>
          ) : null}
          {program.live ? (
            <div>
              <dt>Watching</dt>
              <dd>{formatCount(viewers)}</dd>
            </div>
          ) : null}
        </dl>
        <div className="watch-actions">
          <PlayInVR program={program} className="is-solid" />
          <button type="button" className="btn" onClick={() => void share()}>
            {copied ? "Copied" : "Share"}
          </button>
        </div>
        <p className="hint">Space play · F fullscreen · V headset · M audio</p>
        <h2 className="kicker">Related</h2>
        <div className="related-list">
          {related.map((item) => (
            <Link key={item.id} to={hrefFor(item)} state={watchState(item)} className="related">
              <small>{item.index}</small>
              <strong>{item.title}</strong>
            </Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
