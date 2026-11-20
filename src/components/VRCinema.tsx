import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { getChannel, type Program } from "../data";
import { posterLarge } from "../media";
import { Poster } from "./Media";

/*
 * Cinematic view: a room panorama with one glass window anchored in it (visionOS style).
 * Kept deliberately quiet: one top bar (back · section pop-up menu · search), the selected video as the window's backdrop with a single line
 * of actions, and a shelf of cards with titles and details underneath. Window bar below.
 * HIG: one window, glass, world-anchored; ornaments for navigation; ≥ 60px hit targets;
 * flat white text with three vibrancy levels; smooth, reversible transitions.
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
}) {
  const current = items[index];
  const [layers, setLayers] = useState<{ id: string; src: string }[]>(() => (current ? [{ id: current.id, src: posterLarge(current.id) }] : []));
  const rowRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);

  // pop-up menu closes on outside tap, Esc, or when the view closes
  useEffect(() => {
    if (!menu) return;
    const onDown = (event: PointerEvent) => {
      if (!popRef.current?.contains(event.target as Node)) setMenu(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMenu(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [menu]);
  useEffect(() => {
    if (!open) setMenu(false);
  }, [open]);

  // crossfade: the previous backdrop stays underneath while the new one fades in
  useEffect(() => {
    if (!current) return;
    setLayers((list) => (list[list.length - 1]?.id === current.id ? list : [...list.slice(-1), { id: current.id, src: posterLarge(current.id) }]));
  }, [current]);

  // the shelf follows the selection (hand swipe, arrows, clicks), scrolling only itself
  useEffect(() => {
    const row = rowRef.current;
    const card = row?.children[index] as HTMLElement | undefined;
    if (!row || !card) return;
    row.scrollTo({ left: card.offsetLeft - row.clientWidth / 2 + card.clientWidth / 2, behavior: open ? "smooth" : "auto" });
  }, [index, open]);

  const title = tabs.find((t) => t.id === tab)?.label ?? "Home";

  return (
    <section className={open ? "vr-cinema is-open" : "vr-cinema"} aria-label="Cinematic view" aria-hidden={!open} inert={!open}>
      <picture className="vr-room" aria-hidden="true">
        <source type="image/webp" srcSet="/env/pano-1400.webp 1400w, /env/pano-2000.webp 2000w" sizes="272vh" />
        <img src="/env/pano-2000.jpg" alt="" decoding="async" />
      </picture>

      <div className="vr-win-wrap">
        <div className="vr-win">
          <div className="vr-win-hero" aria-hidden="true">
            {layers.map((layer) => (
              <img key={layer.id} src={layer.src} alt="" />
            ))}
          </div>

          <header className="vr-win-top">
            <button type="button" className="vr-win-icon" aria-label="Back to reel" onClick={onClose}>
              <Glyph>
                <path d="m14.5 6-6 6 6 6" />
              </Glyph>
            </button>
            <div className="vr-pop" ref={popRef}>
              <button
                type="button"
                className={menu ? "vr-pop-btn is-open" : "vr-pop-btn"}
                aria-haspopup="menu"
                aria-expanded={menu}
                onClick={() => setMenu((m) => !m)}
              >
                {title}
                <Glyph size={18}>
                  <path d="m7 10 5 5 5-5" />
                </Glyph>
              </button>
              <div className={menu ? "vr-pop-menu is-open" : "vr-pop-menu"} role="menu" aria-label="Sections" inert={!menu}>
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={t.id === tab}
                    className={t.id === tab ? "vr-pop-item is-on" : "vr-pop-item"}
                    onClick={() => {
                      onTab(t.id);
                      setMenu(false);
                    }}
                  >
                    <span className="vr-pop-check" aria-hidden="true">
                      {t.id === tab ? (
                        <Glyph size={18}>
                          <path d="m5 12.5 4.5 4.5L19 7.5" />
                        </Glyph>
                      ) : null}
                    </span>
                    <span>{t.label}</span>
                    <span className="vr-pop-icon">
                      <Glyph size={20}>{t.icon}</Glyph>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="vr-win-search" onClick={onSearch}>
              <Glyph size={18}>
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-4.2-4.2" />
              </Glyph>
              Search
            </button>
          </header>

          {current ? (
            <div className="vr-win-copy" key={current.id} aria-live="polite">
              <h1>{current.title}</h1>
              <p className="vr-win-meta">
                {getChannel(current.channel)?.name} · {current.durationLabel} · {current.optics}°
              </p>
              <button type="button" className="vr-btn is-primary vr-win-play" onClick={() => onOpen(current)}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
                </svg>
                {playLabel}
              </button>
            </div>
          ) : (
            <p className="vr-win-copy vr-win-meta">No videos in this view yet.</p>
          )}

          <div
            ref={rowRef}
            className="vr-win-row"
            role="listbox"
            aria-label={`${title} videos`}
            onWheel={(event) => {
              if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) event.currentTarget.scrollLeft += event.deltaY;
            }}
          >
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
                  <Poster program={p} sizes="250px" />
                  <span className="vr-win-dur">{p.durationLabel}</span>
                </span>
                <span className="vr-win-card-title">{p.title}</span>
                <span className="vr-win-card-meta">
                  {getChannel(p.channel)?.name}
                  <br />
                  {p.viewsLabel} views · {p.when}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="vr-win-bar">
          <button type="button" className="vr-win-dot" aria-label="Close cinematic view" onClick={onClose} />
          <span className="vr-win-handle" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
