import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { getChannel, hrefFor, type Program } from "../data";
import { addToPlaylist, likedIds, playlistIds, toggleLiked } from "../library";
import { posterLarge } from "../media";
import { previewFor } from "../previews";
import { Avatar, Poster } from "./Media";

/*
 * Cinematic view, laid out like a visionOS media app in a room panorama:
 *  - the main window shows the selected video, clean (its preview plays when there is one);
 *  - an ornament above it (back · what's selected · search);
 *  - a player ornament across its bottom edge (previous · play · next · now-playing chip);
 *  - on the right, the section tabs as a segmented ornament over a glass "watch next" panel.
 * HIG: glass, world-anchored, ornaments for controls, ≥ 60px targets on the main actions,
 * flat white text at three vibrancy levels, smooth reversible transitions.
 */

export interface CinemaTab {
  id: string;
  label: string;
  icon: ReactNode;
}

function Glyph({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** a single line that, when it doesn't fit, drifts slowly to its end and back */
function Marquee({ text }: { text: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = box?.firstElementChild as HTMLElement | null;
    if (!box || !inner) return;
    const measure = () => setShift(Math.max(0, inner.scrollWidth - box.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text]);
  return (
    <span ref={boxRef} className={shift ? "vr-marquee is-moving" : "vr-marquee"} title={text}>
      <strong style={shift ? ({ "--shift": `${-shift}px`, "--dur": `${Math.max(8, 4 + shift / 18)}s` } as CSSProperties) : undefined}>{text}</strong>
    </span>
  );
}

const TICKS = 15;

/** vertical tick controller for the environment level: click / drag on the ticks, arrows, wheel */
function AmbienceTicks({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const lit = Math.round(value * TICKS);
  const fromPointer = (y: number) => {
    const r = trackRef.current?.getBoundingClientRect();
    if (!r) return;
    onChange(Math.min(1, Math.max(0, 1 - (y - r.top) / r.height)));
  };
  return (
    <div className="vr-amb">
      <Glyph size={18}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
      </Glyph>
      <div
        ref={trackRef}
        className="vr-amb-track"
        role="slider"
        tabIndex={0}
        aria-label="Environment"
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e.clientY);
        }}
        onWheel={(e) => onChange(Math.min(1, Math.max(0, value - Math.sign(e.deltaY) / TICKS)))}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") onChange(Math.min(1, value + 1 / TICKS));
          else if (e.key === "ArrowDown" || e.key === "ArrowLeft") onChange(Math.max(0, value - 1 / TICKS));
          else return;
          e.preventDefault();
        }}
      >
        {Array.from({ length: TICKS }, (_, i) => {
          const n = TICKS - i; // top tick = highest level
          return <i key={i} className={n <= lit ? "is-lit" : undefined} />;
        })}
      </div>
      <Glyph size={18}>
        <path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.8A8.5 8.5 0 0 1 15.5 4.5z" />
      </Glyph>
    </div>
  );
}

export function VRCinema({
  open,
  items,
  index,
  onIndex,
  onOpen,
  onClose,
  onSearch,
  tabs,
  tab,
  onTab,
  playLabel,
  ambience,
  onAmbience,
}: {
  open: boolean;
  items: Program[];
  index: number;
  onIndex: (index: number) => void;
  onOpen: (program: Program) => void;
  onClose: () => void;
  onSearch: () => void;
  tabs: CinemaTab[];
  tab: string;
  onTab: (id: string) => void;
  playLabel: string;
  ambience: number;
  onAmbience: (v: number) => void;
}) {
  const current = items[index];
  const listRef = useRef<HTMLDivElement>(null);
  // sliding pill under the active section tab
  const segRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ x: 0, w: 0 });
  useLayoutEffect(() => {
    const seg = segRef.current;
    const btn = seg?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
    if (!seg || !btn) return;
    const measure = () => setPill({ x: btn.offsetLeft, w: btn.offsetWidth });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(seg);
    return () => ro.disconnect();
  }, [tab]);
  const [nowOpen, setNowOpen] = useState(false);
  const [liked, setLiked] = useState<string[]>(likedIds);
  const [saved, setSaved] = useState<string[]>(playlistIds);
  const clipRef = useRef<HTMLVideoElement | null>(null);
  const seek = (d: number) => {
    const v = clipRef.current;
    if (!v || !Number.isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + d), Math.max(0, v.duration - 0.1));
  };
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.7);
  // crossfade: the previous picture stays underneath while the new one fades in
  const [layers, setLayers] = useState<{ id: string; src: string }[]>(() => (current ? [{ id: current.id, src: posterLarge(current.id) }] : []));
  const [shown, setShown] = useState(current?.id);
  if (current && current.id !== shown) {
    setShown(current.id);
    setLayers((list) => [...list.slice(-1), { id: current.id, src: posterLarge(current.id) }]);
  }

  // the list follows the selection (hand swipe, arrows, clicks), scrolling only itself
  useEffect(() => {
    const list = listRef.current;
    const card = list?.children[index] as HTMLElement | undefined;
    if (!list || !card) return;
    list.scrollTo({ top: card.offsetTop - list.clientHeight / 2 + card.clientHeight / 2, behavior: open ? "smooth" : "auto" });
  }, [index, open]);

  const n = items.length;
  const go = (d: number) => n && onIndex((index + d + n) % n);
  const title = tabs.find((t) => t.id === tab)?.label ?? "Home";
  const clip = open && current ? previewFor(current.id) : undefined;
  const channel = current ? getChannel(current.channel) : undefined;

  return (
    <section className={open ? "vr-cinema is-open" : "vr-cinema"} aria-label="Cinematic view" aria-hidden={!open} inert={!open}>
      <picture className="vr-room" aria-hidden="true">
        <source type="image/webp" srcSet="/env/pano-1400.webp 1400w, /env/pano-2000.webp 2000w" sizes="272vh" />
        <img src="/env/pano-2000.jpg" alt="" decoding="async" />
      </picture>

      <div className="vr-win-wrap">
        <div className="vr-stage">
          {/* ornament above the window */}
          <header className="vr-orn vr-orn-top">
            <button type="button" className="vr-orn-btn" aria-label="Back to reel" onClick={onClose}>
              <Glyph>
                <path d="m14.5 6-6 6 6 6" />
              </Glyph>
            </button>
            <span className="vr-orn-title" key={current?.id}>
              {current ? (
                <>
                  <span className="vr-orn-avatar">
                    <Avatar slug={current.channel} name={channel?.name ?? current.channel} />
                  </span>
                  {channel?.name} · {current.optics}°
                </>
              ) : (
                "No videos in this view yet"
              )}
            </span>
            <button type="button" className="vr-orn-btn" aria-label="Search" onClick={onSearch}>
              <Glyph size={19}>
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-4.2-4.2" />
              </Glyph>
            </button>
          </header>

          {/* left of the window: environment level, a vertical tick controller */}
          <AmbienceTicks value={ambience} onChange={onAmbience} />

          {/* the window: the selected video, clean */}
          <button type="button" className="vr-win" aria-label={current ? `${playLabel}: ${current.title}` : playLabel} onClick={() => current && onOpen(current)}>
            {layers.map((layer) => (
              <img key={layer.id} src={layer.src} alt="" />
            ))}
            {clip ? (
              <video
                key={current?.id}
                className="vr-win-clip"
                src={clip.mp4}
                muted={muted}
                loop
                autoPlay
                playsInline
                aria-hidden="true"
                ref={(v) => {
                  clipRef.current = v;
                  if (v) v.volume = volume;
                }}
              />
            ) : null}
          </button>
          {/* Get Premium, pinned to the window's top-left corner */}
          <Link className="vr-win-premium" to="/join" aria-label="Get Premium" title="Get Premium">
            <Glyph size={20}>
              <path d="M6 4h12l3 5-9 11L3 9z M3 9h18 M9 4l3 16 3-16" />
            </Glyph>
          </Link>

          {/* player ornament across the window's bottom edge */}
          <div className="vr-orn vr-orn-player">
            {/* −10 s / +10 s within the clip playing in the window */}
            <button type="button" className="vr-orn-btn vr-seek" aria-label="Back 10 seconds" disabled={!clip} onClick={() => seek(-10)}>
              <Glyph size={24}>
                <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />
              </Glyph>
              <span>10</span>
            </button>
            <button type="button" className="vr-orn-play" aria-label={playLabel} onClick={() => current && onOpen(current)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
              </svg>
            </button>
            <button type="button" className="vr-orn-btn vr-seek" aria-label="Forward 10 seconds" disabled={!clip} onClick={() => seek(10)}>
              <Glyph size={24}>
                <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5" />
              </Glyph>
              <span>10</span>
            </button>
            {current ? (
              <span className="vr-now-wrap">
                <button type="button" className={nowOpen ? "vr-now is-open" : "vr-now"} key={current.id} aria-expanded={nowOpen} aria-label={`Details: ${current.title}`} onClick={() => setNowOpen((o) => !o)}>
                  <span className="vr-now-thumb">
                    <Poster program={current} sizes="64px" />
                  </span>
                  <span className="vr-now-text">
                    {/* long titles drift slowly left and right so they can be read in full */}
                    <Marquee text={current.title} />
                    <small>
                      {channel?.name} · {current.durationLabel}
                    </small>
                  </span>
                </button>
                {nowOpen ? (
                  <span className="vr-now-pop" role="dialog" aria-label="Video details">
                    <span className="vr-now-pop-meta">
                      {current.viewsLabel} views · {current.when} · {current.format.projection}
                      {current.format.stereo ? " · 3D" : ""}
                      {current.format.resolution ? ` · ${current.format.resolution}` : ""}
                    </span>
                    <span className="vr-now-pop-actions">
                      <button
                        type="button"
                        className={liked.includes(current.id) ? "vr-pill is-on" : "vr-pill"}
                        aria-pressed={liked.includes(current.id)}
                        onClick={() => {
                          toggleLiked(current.id);
                          setLiked(likedIds());
                        }}
                      >
                        <Glyph size={18}>
                          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={liked.includes(current.id) ? "currentColor" : "none"} />
                        </Glyph>
                        {current.likesLabel}
                      </button>
                      <Link className="vr-pill" to={hrefFor(current)} aria-label="Comments">
                        <Glyph size={18}>
                          <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
                        </Glyph>
                        {current.commentsLabel ?? "0"}
                      </Link>
                      <button
                        type="button"
                        className={saved.includes(current.id) ? "vr-pill is-round is-on" : "vr-pill is-round"}
                        aria-pressed={saved.includes(current.id)}
                        aria-label={saved.includes(current.id) ? "In Watch later" : "Add to Watch later"}
                        onClick={() => {
                          addToPlaylist(current.id);
                          setSaved(playlistIds());
                        }}
                      >
                        <Glyph size={20}>
                          <path d="M4 7h11M4 12h11M4 17h7M18 13v8M14 17h8" />
                        </Glyph>
                      </button>
                    </span>
                  </span>
                ) : null}
              </span>
            ) : null}
            {/* volume for the preview playing in the window (starts muted) */}
            <span className="vr-vol">
              <button type="button" className="vr-orn-btn" aria-label={muted || volume === 0 ? "Unmute" : "Mute"} aria-pressed={!muted} onClick={() => setMuted((m) => !m)}>
                <Glyph size={19}>
                  <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
                  {muted || volume === 0 ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />}
                </Glyph>
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                style={{ "--v": `${(muted ? 0 : volume) * 100}%` } as CSSProperties}
                onChange={(e) => {
                  setVolume(Number(e.target.value));
                  setMuted(Number(e.target.value) === 0);
                }}
                aria-label="Volume"
              />
            </span>
          </div>

          {/* previous / next video, left and right under the player */}
          <div className="vr-adjacent">
            {([
              [-1, "Previous video"],
              [1, "Next video"],
            ] as const).map(([d, label]) => {
              const p = n ? items[(index + d + n) % n] : undefined;
              return p && n > 1 ? (
                <button key={d} type="button" className={d < 0 ? "vr-orn vr-adj is-prev" : "vr-orn vr-adj is-next"} onClick={() => go(d)} aria-label={`${label}: ${p.title}`}>
                  <span className="vr-adj-thumb">
                    <Poster program={p} sizes="96px" />
                  </span>
                  <span className="vr-adj-text">
                    <small>{label}</small>
                    <strong>{p.title}</strong>
                  </span>
                </button>
              ) : (
                <span key={d} />
              );
            })}
          </div>
        </div>

        <aside className="vr-side" aria-label={`${title} videos`}>
          {/* sections as a segmented ornament */}
          <div className="vr-orn vr-seg-tabs" role="tablist" aria-label="Sections" ref={segRef}>
            {/* the active pill slides between tabs instead of jumping */}
            <span className="vr-seg-pill" aria-hidden="true" style={{ transform: `translateX(${pill.x}px)`, width: pill.w, opacity: pill.w ? 1 : 0 }} />
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} data-tab={t.id} className={t.id === tab ? "vr-seg-tab is-on" : "vr-seg-tab"} onClick={() => onTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          <div className="vr-shelf">
            <div ref={listRef} className="vr-win-row" role="listbox" aria-label={`${title} videos`}>
              {items.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={i === index}
                  className={i === index ? "vr-win-card is-on" : "vr-win-card"}
                  style={{ "--i": Math.min(i, 8) } as CSSProperties}
                  onClick={() => (i === index ? onOpen(p) : onIndex(i))}
                >
                  <span className="vr-win-thumb">
                    <Poster program={p} sizes="140px" />
                    <span className="vr-win-dur">{p.durationLabel}</span>
                  </span>
                  <span className="vr-win-card-text">
                    <span className="vr-win-card-meta">
                      {p.viewsLabel} views · {p.when}
                    </span>
                    <span className="vr-win-card-title">{p.title}</span>
                    <span className="vr-win-card-meta">{getChannel(p.channel)?.name}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
