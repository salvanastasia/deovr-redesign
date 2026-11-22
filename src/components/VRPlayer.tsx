import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { getChannel, hrefFor, type Program } from "../data";
import { formatTime, parseCount } from "../format";
import { addToPlaylist, likedIds, playlistIds, toggleLiked } from "../library";
import { Poster } from "./Media";

/*
 * Default /vr controls, laid out like the DeoVR player: a row of info and actions above a glass
 * panel; inside it a "timeline" of the current list (one segment per video, popularity drawn as a
 * heat line above, hover to preview, click to jump), then the transport (previous · play · next)
 * with ambience on the left and view tools on the right; below, back and the clock/battery.
 * Nothing here pretends to play a video: every control acts on browsing.
 */

function Glyph({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

type Optics = "all" | "180" | "360";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 20_000);
    return () => window.clearInterval(t);
  }, []);
  return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

type BatteryLike = { level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void };
function useBattery() {
  const [battery, setBattery] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryLike> };
    if (!nav.getBattery) return;
    let b: BatteryLike | null = null;
    const sync = () => b && setBattery({ level: b.level, charging: b.charging });
    void nav.getBattery().then((res) => {
      b = res;
      sync();
      b.addEventListener("levelchange", sync);
      b.addEventListener("chargingchange", sync);
    });
    return () => {
      b?.removeEventListener("levelchange", sync);
      b?.removeEventListener("chargingchange", sync);
    };
  }, []);
  return battery;
}

/** smooth "heat" line over the list: each video's views, normalised */
function heatPath(items: Program[]) {
  if (items.length < 2) return "";
  const v = items.map((p) => Math.log10(1 + parseCount(p.viewsLabel)));
  const max = Math.max(...v) || 1;
  const min = Math.min(...v);
  const pts = v.map((x, i) => [(i / (v.length - 1)) * 100, 22 - ((x - min) / (max - min || 1)) * 18] as const);
  let d = `M0 24 L${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`;
  }
  return `${d} L100 24 Z`;
}

export function VRPlayer({
  items,
  index,
  onIndex,
  onOpen,
  playLabel,
  ambience,
  onAmbience,
  optics,
  onOptics,
  onSearch,
  onToggleView,
  handControl,
}: {
  items: Program[];
  index: number;
  onIndex: (i: number) => void;
  onOpen: (p: Program) => void;
  playLabel: string;
  ambience: number;
  onAmbience: (v: number) => void;
  optics: Optics;
  onOptics: (o: Optics) => void;
  onSearch: () => void;
  onToggleView: () => void;
  handControl: ReactNode;
}) {
  const current = items[index];
  const n = items.length;
  const [hover, setHover] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  const [settings, setSettings] = useState(false);
  const [liked, setLiked] = useState<string[]>(likedIds);
  const [saved, setSaved] = useState<string[]>(playlistIds);
  const clock = useClock();
  const battery = useBattery();

  if (!current) {
    return (
      <div className="vrp">
        <div className="vrp-panel vrp-empty">No {optics === "all" ? "" : `${optics}° `}videos in this view yet.</div>
      </div>
    );
  }

  const channel = getChannel(current.channel)?.name ?? current.channel;
  const isLiked = liked.includes(current.id);
  const isSaved = saved.includes(current.id);
  const total = items.reduce((s, p) => s + p.durationSec, 0);
  const shown = hover ?? index;
  const resolution = current.format.resolution ?? "4K";

  return (
    <div className="vrp">
      {/* info + actions above the panel */}
      <div className="vrp-meta">
        <div className="vrp-title">
          <button type="button" className={info ? "vrp-round is-on" : "vrp-round"} aria-label="Video details" aria-expanded={info} onClick={() => setInfo((o) => !o)}>
            <Glyph>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 7.6v.4" />
            </Glyph>
          </button>
          <span className="vrp-title-text" key={current.id}>
            <strong>{current.title}</strong>
            <small>{channel}</small>
          </span>
          {info ? (
            <div className="vrp-pop vrp-info" role="dialog" aria-label="Video details">
              <strong>{current.title}</strong>
              <span>
                {channel} · {current.viewsLabel} views · {current.when}
              </span>
              <span>
                {current.durationLabel} · {current.format.projection}
                {current.format.stereo ? " · 3D" : ""}
                {current.format.resolution ? ` · ${current.format.resolution}` : ""}
              </span>
              <Link to={hrefFor(current)} className="vrp-link">
                Open video page →
              </Link>
            </div>
          ) : null}
        </div>
        <div className="vrp-actions">
          <Link to="/join" className="vrp-premium">
            <Glyph size={18}>
              <path d="M6 4h12l3 5-9 11L3 9z M3 9h18 M9 4l3 16 3-16" />
            </Glyph>
            Get Premium
          </Link>
          <button
            type="button"
            className={isLiked ? "vrp-pill is-on" : "vrp-pill"}
            aria-pressed={isLiked}
            aria-label={isLiked ? "Unlike" : "Like"}
            onClick={() => {
              toggleLiked(current.id);
              setLiked(likedIds());
            }}
          >
            <Glyph size={18}>
              <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={isLiked ? "currentColor" : "none"} />
            </Glyph>
            {current.likesLabel}
          </button>
          <Link to={hrefFor(current)} className="vrp-pill" aria-label="Comments">
            <Glyph size={18}>
              <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
            </Glyph>
            {current.commentsLabel ?? "0"}
          </Link>
          <button
            type="button"
            className={isSaved ? "vrp-round is-on" : "vrp-round"}
            aria-pressed={isSaved}
            aria-label={isSaved ? "In Watch later" : "Add to Watch later"}
            onClick={() => {
              addToPlaylist(current.id);
              setSaved(playlistIds());
            }}
          >
            <Glyph size={20}>
              <path d="M4 7h11M4 12h11M4 17h7M18 13v8M14 17h8" />
            </Glyph>
          </button>
        </div>
      </div>

      {/* the panel */}
      <div className="vrp-panel">
        <div className="vrp-times">
          <span>
            {String(shown + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <span>{formatTime(total)}</span>
        </div>

        <div className="vrp-track" onPointerLeave={() => setHover(null)}>
          <svg className="vrp-heat" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
            <path d={heatPath(items)} />
          </svg>
          <div className="vrp-segs" role="listbox" aria-label="Videos in this list">
            {items.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="option"
                aria-selected={i === index}
                aria-label={p.title}
                className={i < index ? "vrp-seg is-past" : i === index ? "vrp-seg is-now" : "vrp-seg"}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => onIndex(i)}
              />
            ))}
            <span className="vrp-knob" style={{ "--at": `${((index + 0.5) / n) * 100}%` } as CSSProperties} aria-hidden="true" />
          </div>
          {hover != null && items[hover] ? (
            <div className="vrp-preview" style={{ "--at": `${((hover + 0.5) / n) * 100}%` } as CSSProperties} aria-hidden="true">
              <span className="vrp-preview-thumb">
                <Poster program={items[hover]} sizes="200px" />
                <span className="vrp-preview-dur">{items[hover].durationLabel}</span>
              </span>
              <span className="vrp-preview-label">{items[hover].title}</span>
            </div>
          ) : null}
        </div>

        <div className="vrp-controls">
          <label className="vrp-ambience">
            <Glyph>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
            </Glyph>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={ambience}
              style={{ "--v": `${ambience * 100}%` } as CSSProperties}
              onChange={(e) => onAmbience(Number(e.target.value))}
              aria-label="Ambience brightness"
            />
          </label>

          <div className="vrp-transport">
            <button type="button" className="vrp-icon" aria-label="Previous video" disabled={index === 0} onClick={() => onIndex(index - 1)}>
              <Glyph size={26}>
                <path d="M18 6v12l-8.5-6z M6 6v12" />
              </Glyph>
            </button>
            <button type="button" className="vrp-play" aria-label={`${playLabel}: ${current.title}`} onClick={() => onOpen(current)}>
              <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
                <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
              </svg>
            </button>
            <button type="button" className="vrp-icon" aria-label="Next video" disabled={index >= n - 1} onClick={() => onIndex(index + 1)}>
              <Glyph size={26}>
                <path d="M6 6v12l8.5-6z M18 6v12" />
              </Glyph>
            </button>
          </div>

          <div className="vrp-tools">
            <button type="button" className="vrp-icon" aria-label="Search" onClick={onSearch}>
              <Glyph>
                <circle cx="11" cy="11" r="6" />
                <path d="m20 20-4.2-4.2" />
              </Glyph>
            </button>
            <span className="vrp-divider" aria-hidden="true" />
            <button type="button" className="vrp-icon" aria-label="Cinematic view" title="Cinematic view" onClick={onToggleView}>
              <Glyph>
                <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
                <circle cx="12" cy="12" r="3" />
              </Glyph>
            </button>
            {handControl}
            <div className="vrp-settings">
              <button type="button" className={settings ? "vrp-icon is-on" : "vrp-icon"} aria-label="Projection settings" aria-expanded={settings} onClick={() => setSettings((o) => !o)}>
                <Glyph>
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
                </Glyph>
                <span className="vrp-badge">{resolution}</span>
              </button>
              {settings ? (
                <div className="vrp-pop vrp-proj" role="group" aria-label="Projection">
                  <span className="vrp-pop-kicker">Projection</span>
                  {(["all", "180", "360"] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      className={optics === o ? "vrp-choice is-on" : "vrp-choice"}
                      aria-pressed={optics === o}
                      onClick={() => {
                        onOptics(o);
                        setSettings(false);
                      }}
                    >
                      {o === "all" ? "All" : `${o}°`}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* back + status */}
      <div className="vrp-foot">
        <Link to="/" className="vrp-round vrp-back" aria-label="Exit VR mode">
          <Glyph>
            <path d="m14.5 6-6 6 6 6" />
          </Glyph>
        </Link>
        <div className="vrp-status" aria-label="Status">
          <span>{clock}</span>
          {battery ? (
            <span className="vrp-battery">
              <svg viewBox="0 0 26 14" width="22" height="12" aria-hidden="true">
                <rect x="0.75" y="0.75" width="21.5" height="12.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.3" opacity="0.6" />
                <rect x="23.5" y="4.5" width="2" height="5" rx="1" fill="currentColor" opacity="0.6" />
                <rect x="2.5" y="2.5" width={Math.max(1.5, 18 * battery.level)} height="9" rx="1.6" fill={battery.level < 0.2 && !battery.charging ? "#ff8a73" : "#f2f1ec"} />
              </svg>
              {Math.round(battery.level * 100)}%
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
