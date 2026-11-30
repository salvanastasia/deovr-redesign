import { useEffect } from "react";
import { Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { getChannel, getProgram } from "../data";
import { formatLabel } from "../format";
import { useSavedResume } from "../resume";
import { VrStatus } from "./VrStatus";
import { Screening } from "./Screening";

/*
 * Videos play where you are: any link to a video carries `?play=<id>` (see hrefFor), and this
 * overlay opens the player on top of the current page — the site or /vr — instead of a separate
 * detail page. Closing it (✕, Esc, the backdrop) just drops the parameter.
 */

export function PlayerOverlay() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const id = params.get("play");
  const program = id ? getProgram(id) : undefined;
  const saved = useSavedResume();

  const close = () => {
    const next = new URLSearchParams(params);
    next.delete("play");
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (!program) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.documentElement.style.overflow = prev;
    };
    // close only depends on params, which re-runs this when it changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program?.id]);

  if (!program) return null;
  const nav = location.state as { at?: number; resume?: boolean; mode?: "desktop" | "vr" } | null;
  // a start picked on the /vr timeline wins over the saved resume point
  const startAt = nav?.at ? nav.at : saved?.id === program.id ? saved.time : 0;
  const channel = getChannel(program.channel);

  return (
    <div className="player-overlay" role="dialog" aria-modal="true" aria-label={program.title}>
      <div className="player-backdrop" onClick={close} aria-hidden="true" />
      <div className="player-sheet">
        <header className="player-head">
          <span className="player-title">
            {/* the title, then the video's format on the same line (the title gives way first) */}
            <span className="player-title-row">
              <strong title={program.title}>{program.title}</strong>
              {/* the video's type (180° · 3D · 8K, 360°…), the same label as on its card */}
              <span className="pl-format" title="Video format">
                {/* the 360° mark (a globe with an arrow going round it) */}
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <ellipse cx="12" cy="12" rx="9" ry="4" />
                  <path d="M12 3a9 9 0 0 1 0 18 9 9 0 0 1 0-18" />
                  <path d="m17 8.5 2.5-.5-.5 2.5" />
                </svg>
                {formatLabel(program)}
              </span>
            </span>
            <small>
              {channel?.name} · {program.viewsLabel} views{program.when ? ` · ${program.when}` : ""}
            </small>
          </span>
          {/* the headset: connected (name, battery) or a way to connect one */}
          <VrStatus programId={program.id} />
          <button type="button" className="player-close" aria-label="Close player" onClick={close}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <Screening key={program.id} program={program} autoplay startAt={startAt} initialMode={nav?.mode} />
      </div>
    </div>
  );
}

/** old detail-page URLs (/watch/:id) now open the player on the home page */
export function PlayRedirect() {
  const { id = "" } = useParams();
  return <Navigate to={`/?play=${encodeURIComponent(id)}`} replace />;
}
