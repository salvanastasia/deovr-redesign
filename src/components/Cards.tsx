import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getChannel, type Program } from "../data";
import { addToPlaylist, likedIds, toggleLiked } from "../library";
import { previewFor, previewsAllowed } from "../previews";
import { formatLabel } from "../format";
import { Avatar, Poster } from "./Media";
import { PlayInVR } from "./PlayInVR";


export function ProgramCard({
  program,
  onHide,
  editorialAvatar = false,
}: {
  program: Program;
  onHide?: (id: string) => void;
  editorialAvatar?: boolean;
}) {
  const channel = getChannel(program.channel);
  const [menu, setMenu] = useState(false);
  const [saved, setSaved] = useState(false);
  const [liked, setLiked] = useState(false);
  const root = useRef<HTMLElement>(null);
  // skeleton until the poster is decoded; hover preview after a short intent delay
  const [loaded, setLoaded] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const intent = useRef(0);
  const preview = previewFor(program.id);
  const startPreview = () => {
    if (!preview || !previewsAllowed()) return;
    window.clearTimeout(intent.current);
    intent.current = window.setTimeout(() => setPreviewing(true), 220);
  };
  const stopPreview = () => {
    window.clearTimeout(intent.current);
    setPreviewing(false);
    setPlaying(false);
  };
  useEffect(() => () => window.clearTimeout(intent.current), []);

  useEffect(() => {
    setLiked(likedIds().includes(program.id));
  }, [program.id]);

  useEffect(() => {
    if (!menu) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setMenu(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [menu]);

  const is360 = program.format.projection === "360°";
  return (
    <article className={["vcard", is360 ? "is-360" : "", preview ? "has-preview" : ""].filter(Boolean).join(" ")} ref={root}>
      {/* tapping the video opens nothing: hover / focus plays its preview in place */}
      <div
        tabIndex={0}
        className={["card-media", loaded ? "is-loaded" : "", previewing ? "is-previewing" : "", playing ? "is-playing" : ""]
          .filter(Boolean)
          .join(" ")}
        aria-label={program.title}
        onPointerEnter={startPreview}
        onPointerLeave={stopPreview}
        onFocus={startPreview}
        onBlur={stopPreview}
      >
        <Poster
          program={program}
          sizes="(max-width: 720px) 100vw, (max-width: 1280px) 33vw, 25vw"
          onLoad={() => setLoaded(true)}
        />
        {previewing && preview ? (
          <>
            <video
              className="card-preview"
              src={preview.mp4}
              muted
              playsInline
              loop
              autoPlay
              preload="metadata"
              aria-hidden="true"
              onPlaying={() => setPlaying(true)}
              onError={stopPreview}
            />
            {playing ? null : <span className="card-buffer" aria-hidden="true" />}
          </>
        ) : null}
        <span className="badges">
          <em className="fmt" aria-label={`Format: ${formatLabel(program)}`}>
            {formatLabel(program)}
          </em>
          {/* format, plus one status at most: Premium outranks Top Pick */}
          {program.premium ? <em className="is-premium">Premium</em> : program.topPick ? <em>Top Pick</em> : null}
        </span>
        <span className="dur">{program.durationLabel}</span>
        {/* bottom left: straight to the headset (or the Connect VR card when none is paired) */}
        <span className="card-vr">
          <PlayInVR program={program} />
        </span>
      </div>
      <div className="vcard-body">
        <Link to={`/channel/${program.channel}`} className="avatar" aria-hidden="true" tabIndex={-1}>
          <Avatar slug={program.channel} name={channel?.name ?? program.channel} editorial={editorialAvatar} />
        </Link>
        <div className="vcard-copy">
          <h3 title={program.title}>{program.title}</h3>
          <p className="vcard-meta">
            <Link to={`/channel/${program.channel}`} className="channel">
              {channel?.name}
            </Link>
          </p>
          <p className="vcard-meta">
            {program.viewsLabel} views
            {program.when ? <> · {program.when}</> : null}
          </p>
        </div>
        <button
          type="button"
          className="more-btn"
          aria-label="More actions"
          aria-expanded={menu}
          onClick={() => setMenu((open) => !open)}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <circle cx="12" cy="5.5" r="1.6" fill="currentColor" />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
            <circle cx="12" cy="18.5" r="1.6" fill="currentColor" />
          </svg>
        </button>
        {menu ? (
          <div className="more" role="menu">
            <PlayInVR program={program} role="menuitem" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                addToPlaylist(program.id);
                setSaved(true);
                setMenu(false);
              }}
            >
              {saved ? "In Watch later" : "Watch later"}
            </button>
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={liked}
              onClick={() => setLiked(toggleLiked(program.id).includes(program.id))}
            >
              {liked ? "Liked" : "Like"} <span className="more-count">{program.likesLabel}</span>
            </button>
            {onHide ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onHide(program.id);
                  setMenu(false);
                }}
              >
                Hide video
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function ProgramRow({ program }: { program: Program }) {
  const channel = getChannel(program.channel);
  return (
    <div className="row">
      <span className="row-index">{program.index}</span>
      <Poster program={program} className="row-field" sizes="92px" />
      <span className="row-title" title={program.title}>{program.title}</span>
      <span className="hide-s">{channel?.name}</span>
      <span className="hide-s">{program.viewsLabel} views</span>
      <span className="row-time">{program.durationLabel}</span>
    </div>
  );
}
