import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { programs } from "../data";
import { posterLarge } from "../media";
import { previewFor } from "../previews";
import { colors, followersOf, portraits, shapes, topCreators } from "../creators";
import { Tunnel } from "./Tunnel";

/*
 * Welcome: a dialog over the dimmed page; inside it, the hero's corridor of covers streams while the
 * centre presents the platform in three steps, each staged the same way (dot field, soft light, no
 * card frame): 1 a featured clip playing in a slightly curved window that pans like looking around,
 * 2 the headset rising, 3 a fan of top-creator poster cards. Steps change with the hero's card turn.
 * Opens on every page load; Skip, Esc or a click outside play the dismiss (DISMISS_MS) and then call onSkip; the last step's
 * Continue calls onContinue (fullscreen genre pick). Not shown on /vr or over an open player.
 */

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const headset = (
  <Glyph>
    <path d="M3.5 9.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3.2l-1.6-2.4a1 1 0 0 0-1.7 0L10.4 16.5H5.5a2 2 0 0 1-2-2z" />
    <circle cx="8" cy="12" r="1.4" />
    <circle cx="16" cy="12" r="1.4" />
  </Glyph>
);
const plus = (
  <Glyph>
    <path d="M12 5v14M5 12h14" />
  </Glyph>
);

// step 3: the top creators who have an editorial portrait, as a fan of five poster cards
const crew = topCreators(12)
  .filter((c) => portraits[c.slug])
  .slice(0, 5);
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Art = "film" | "vr" | "creators";

// the welcome's exit before the genre pick (matches .welcome.is-closing in styles.css)
const EXIT_MS = 720;
// Skip / Esc / a click outside: the card sinks away and the backdrop clears (.welcome.is-dismissing)
const DISMISS_MS = 560;

// step 1 cycles through a few featured clips: every FILM_HOLD_MS the next one sweeps across the
// window right → left (FILM_WIPE_MS): a clip mask reveals the next clip
const FILM_HOLD_MS = 3600;
const FILM_WIPE_MS = 1100;
const films = programs.filter((p) => previewFor(p.id) && (p.featured || p.topPick)).slice(0, 4);

function FilmLayer({ id, live }: { id: string; live: boolean }) {
  const clip = live ? previewFor(id) : undefined;
  return (
    <>
      <img src={posterLarge(id)} alt="" />
      {clip ? <video src={clip.mp4} muted playsInline loop autoPlay preload="auto" aria-hidden="true" /> : null}
    </>
  );
}

function FilmWindow({ first, live }: { first: { id: string }; live: boolean }) {
  const list = films.some((p) => p.id === first.id) ? films : [first, ...films].slice(0, 4);
  const [cur, setCur] = useState(() => Math.max(0, list.findIndex((p) => p.id === first.id)));
  const [next, setNext] = useState<number | null>(null);
  const [wipe, setWipe] = useState(0);
  useEffect(() => {
    if (!live || list.length < 2 || next != null) return;
    const t = window.setTimeout(() => {
      setNext((cur + 1) % list.length);
      setWipe((w) => w + 1);
    }, FILM_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [live, cur, next, list.length]);
  return (
    <span className="welcome-film" style={{ "--wipe": `${FILM_WIPE_MS}ms` } as CSSProperties}>
      <span className="welcome-film-layer">
        <FilmLayer id={list[cur].id} live={live} />
      </span>
      {next != null ? (
        <span
            key={`n-${wipe}`}
            className="welcome-film-layer is-next"
            onAnimationEnd={(e) => {
              if (e.target !== e.currentTarget) return;
              setCur(next);
              setNext(null);
            }}
          >
            <FilmLayer id={list[next].id} live={live} />
          </span>
      ) : null}
      <span className="welcome-film-sheen" aria-hidden="true" />
    </span>
  );
}

/** One step's stage: dot field + soft light, then the film, the headset or the creators; chips below. */
function WelcomeArt({ art, film, chips, out }: { art: Art; film: { id: string }; chips: ReactNode; out?: boolean }) {
  if (art === "vr") {
    return (
      <span className="welcome-vr">
        <span className="welcome-vr-dots" aria-hidden="true" />
        <img className="welcome-vr-device" src="/welcome-headset.png" alt="" />
        <span className="welcome-chips is-below">{chips}</span>
      </span>
    );
  }
  if (art === "film") {
    return (
      <span className="welcome-vr is-film">
        <span className="welcome-vr-dots" aria-hidden="true" />
        <FilmWindow first={film} live={!out && !still()} />
        <span className="welcome-chips is-below">{chips}</span>
      </span>
    );
  }
  return (
    <span className="welcome-vr is-creators">
      <span className="welcome-vr-dots" aria-hidden="true" />
      {/* the logo-letter cut-outs (same outlines as Top creators), defined once for this stage */}
      <svg className="creator-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          {shapes.map((s) => (
            <clipPath key={s.id} id={`welcome-crew-${s.id}`} clipPathUnits="objectBoundingBox">
              <path d={s.d} />
            </clipPath>
          ))}
        </defs>
      </svg>
      <span className="welcome-crew">
        {crew.map((c, i) => {
          const p = portraits[c.slug];
          const shape = shapes[i % shapes.length];
          const k = i - (crew.length - 1) / 2; // -2 … 2: place in the fan
          const style = {
            "--i": i,
            "--k": k,
            "--ka": Math.abs(k),
            "--card": p?.card ?? colors[i % colors.length],
            "--ar": shape.ar,
            "--clip": `url(#welcome-crew-${shape.id})`,
          } as CSSProperties;
          return (
            <span key={c.slug} className={k === 0 ? "welcome-crew-card is-center" : "welcome-crew-card"} style={style}>
              <span className="welcome-crew-poster">
                <span className="welcome-crew-cut">
                  {p ? <img src={`/creators/${p.name}-480.${p.format ?? "webp"}`} alt="" decoding="async" /> : null}
                </span>
                <span className="welcome-crew-rank">No. {i + 1}</span>
              </span>
              <span className="welcome-crew-name">{c.name}</span>
              <span className="welcome-crew-meta">{compact.format(followersOf(c))} followers</span>
            </span>
          );
        })}
      </span>
      <span className="welcome-chips is-below">{chips}</span>
    </span>
  );
}

const steps: { art: Art; kicker: string; title: string; text: string; chips: ReactNode }[] = [
  {
    art: "film",
    kicker: "Immersive library",
    title: "Step inside the video",
    text: "180° and 360° films, in 3D and up to 8K: travel, nature, concerts and short films from creators around the world.",
    chips: (
      <>
        <em>180°</em>
        <em>360°</em>
        <em>3D</em>
        <em>8K</em>
      </>
    ),
  },
  {
    art: "vr",
    kicker: "VR & Premium",
    title: "Play it in VR",
    text: "Send a video to your headset in one tap, or watch it right here in the browser. Premium unlocks the full library on every major headset.",
    chips: (
      <>
        <em className="is-pill">
          {headset}
          Play in VR
        </em>
        <em className="is-pill">Premium</em>
      </>
    ),
  },
  {
    art: "creators",
    kicker: "Creators",
    title: "Meet the top creators",
    text: "Follow the people filming the world in 180° and 360°: travel diaries, concerts, short films. Their new videos land in your feed.",
    chips: (
      <>
        <em className="is-pill">
          {plus}
          Follow
        </em>
        <em className="is-pill">New in your feed</em>
      </>
    ),
  },
];

export function Welcome({ onContinue, onSkip }: { onContinue: () => void; onSkip: () => void }) {
  const location = useLocation();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [leaving, setLeaving] = useState<{ step: number; dir: 1 | -1; key: number } | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [covers] = useState(() => {
    const pool = [...programs.filter((p) => p.featured), ...programs.filter((p) => p.topPick && !p.featured), ...programs];
    // step 1 plays a clip: lead with the first featured video that has one
    const film = pool.find((p) => previewFor(p.id)) ?? pool[0];
    return [film, ...pool.filter((p) => p !== film)].slice(0, steps.length);
  });
  const blocked = location.pathname.startsWith("/vr") || new URLSearchParams(location.search).has("play");
  const visible = !blocked;

  // "Pick your genres": the creators scatter and the card leaves (EXIT_MS), then the genre pick opens
  const [closing, setClosing] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const dismiss = () => {
    if (closing || dismissing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onSkip();
      return;
    }
    setDismissing(true);
    window.setTimeout(onSkip, DISMISS_MS);
  };
  const toGenres = () => {
    if (closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onContinue();
      return;
    }
    setClosing(true);
    window.setTimeout(onContinue, EXIT_MS);
  };

  const go = (next: number) => {
    if (next < 0 || next >= steps.length || next === step) return;
    const d = next > step ? 1 : -1;
    setLeaving({ step, dir: d, key: Date.now() });
    setDir(d);
    setStep(next);
  };

  useEffect(() => {
    if (!visible) return;
    primary.current?.focus({ preventScroll: true });
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
      else if (e.key === "ArrowRight") {
        if (step === steps.length - 1) toGenres();
        else go(step + 1);
      } else if (e.key === "ArrowLeft") go(step - 1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  useEffect(() => {
    if (!visible) onSkip();
  }, [visible, onSkip]);

  if (!visible) return null;

  const s = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className={closing ? "welcome is-closing" : dismissing ? "welcome is-dismissing" : "welcome"} aria-busy={closing || dismissing}>
      <div className="welcome-backdrop" onClick={dismiss} aria-hidden="true" />
      <div className="welcome-panel" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <div className="welcome-glow" aria-hidden="true" />
        <button type="button" className="welcome-skip" onClick={dismiss}>
          Skip
        </button>

        <div className="hero-t-stage welcome-stage">
          {/* the corridor of covers streams only behind the headset (step 2); steps 1 and 3 stand alone */}
          {s.art === "vr" ? <Tunnel exclude={covers} /> : null}
          {leaving ? (
            <span
              key={`out-${leaving.key}`}
              className="hero-t-screen welcome-screen is-vr is-out"
              style={{ "--dir": leaving.dir } as CSSProperties}
              aria-hidden="true"
              onAnimationEnd={(e) => e.target === e.currentTarget && setLeaving(null)}
            >
              <WelcomeArt art={steps[leaving.step].art} film={covers[0]} chips={steps[leaving.step].chips} out />
            </span>
          ) : null}
          <div
            key={`in-${step}`}
            className={[
              "hero-t-screen welcome-screen is-vr",
              leaving ? "is-in" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={{ "--dir": dir } as CSSProperties}
            aria-hidden="true"
          >
            <WelcomeArt art={s.art} film={covers[0]} chips={s.chips} />
          </div>
        </div>

        <div className="welcome-copy" key={`c-${step}`} aria-live="polite">
          <p className="welcome-kicker">
            {step + 1} / {steps.length} · {s.kicker}
          </p>
          <h2 id="welcome-title">{s.title}</h2>
          <p className="welcome-text">{s.text}</p>
        </div>

        <div className="welcome-foot">
          <div className="welcome-dots" role="tablist" aria-label="Steps">
            {steps.map((item, i) => (
              <button
                key={item.title}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`Step ${i + 1}: ${item.title}`}
                className={i === step ? "is-on" : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <div className="welcome-actions">
            {step > 0 ? (
              <button type="button" className="welcome-btn" onClick={() => go(step - 1)}>
                Back
              </button>
            ) : null}
            <button
              type="button"
              ref={primary}
              className="welcome-btn is-primary"
              onClick={() => (last ? toGenres() : go(step + 1))}
            >
              {last ? "Pick your genres" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
