import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { getChannel, hrefFor, programs, watchState, type Program } from "../data";
import { formatLabel, formatTime } from "../format";
import { posterLarge, posterMedium, warmImage } from "../media";
import { paletteOf, rgb, type Rgb } from "../palette";
import { previewFor, previewsAllowed } from "../previews";
import { Avatar } from "./Media";
import { PlayInVR } from "./PlayInVR";

/*
 * Home hero: the featured video plays in the centre; behind it, a perspective tunnel of video
 * covers streams out along two walls (small near the centre, large at the edges); behind that,
 * the ambient gradient picked from the current video's colours.
 * Rotates through the featured set; pauses on hover / focus; still with reduced motion.
 */

const ROTATE_MS = 8000;
const WALL = 14; // cards per wall

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {dir === "left" ? <path d="M19 12H5m6-6-6 6 6 6" /> : <path d="M5 12h14m-6-6 6 6-6 6" />}
    </svg>
  );
}

export function HomeHero({ items }: { items: Program[] }) {
  const [index, setIndex] = useState(0);
  // hovering the screen or the arrows pauses the timer (the bar below), it resumes where it was
  const [paused, setPaused] = useState(false);
  // push transition: the previous video leaves while the new one enters from the travel direction
  const [leaving, setLeaving] = useState<{ index: number; dir: 1 | -1; key: number } | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  // the duration badge counts down while the preview plays (loops included), per video
  const [played, setPlayed] = useState({ id: "", s: 0 });
  const lastT = useRef(0);
  // the preview clip starts only once the card has landed: decoding a video mid-flight stutters
  const [settled, setSettled] = useState(true);
  // up front, at idle time: decode every featured poster and pick its colours, so a change never
  // has to load, decode or read pixels while cards are moving
  useEffect(() => {
    const idle = (cb: () => void) => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb, { timeout: 1500 });
      else globalThis.setTimeout(cb, 300);
    };
    let i = 0;
    const next = () => {
      const p = items[i++];
      if (!p) return;
      void warmImage(posterLarge(p.id))
        .then(() => paletteOf(posterLarge(p.id)))
        .then(() => idle(next));
    };
    idle(next);
  }, [items]);
  // once the feed has fully covered the hero, stop decoding its preview clip; resume when back
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const feed = heroRef.current?.closest(".feed");
    if (!feed) return;
    const sync = () => {
      const covered = feed.classList.contains("is-risen") || document.hidden;
      heroRef.current?.querySelectorAll("video").forEach((v) => {
        if (covered) v.pause();
        else if (v.paused) void v.play().catch(() => {});
      });
    };
    const mo = new MutationObserver(sync);
    mo.observe(feed, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", sync);
    return () => {
      mo.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  // ambient layers: each palette paints once; the new layer fades in over the old (opacity only)
  const [glows, setGlows] = useState<{ key: string; p: Rgb[] }[]>([]);
  const [clips] = useState(previewsAllowed);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const n = items.length;
  // don't run the timer behind the preloader
  // (checked after the first commit: the preloader is in the DOM by then)
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const booting = () => html.classList.contains("is-booting") || !!document.querySelector(".preload");
    let frame = requestAnimationFrame(function check() {
      if (!booting()) setReady(true);
      else frame = requestAnimationFrame(check);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const current = items[index % Math.max(1, n)];



  // ambient gradient: colours picked from the current video's cover (next one prepared ahead)
  useEffect(() => {
    if (!current) return;
    let alive = true;
    void paletteOf(posterLarge(current.id)).then(
      (p) => alive && setGlows((g) => (g.at(-1)?.key === current.id ? g : [...g.slice(-1), { key: current.id, p }])),
    );
    return () => {
      alive = false;
    };
  }, [current, index, n, items]);

  if (!current) return null;
  const channel = getChannel(current.channel);
  const go = (d: 1 | -1) => {
    setLeaving({ index, dir: d, key: Date.now() });
    setSettled(false);
    setDir(d);
    setIndex((i) => (i + d + n) % n);
  };
  const auto = !still && n > 1 && ready;
  const hold = { onPointerEnter: () => setPaused(true), onPointerLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) };
  const preview = clips ? previewFor(current.id) : undefined;

  // tunnel walls: the rest of the library, alternating sides
  const others = programs.filter((p) => !items.includes(p));
  const walls: [string, Program[]][] = [
    ["l", others.filter((_, i) => i % 2 === 0).slice(0, WALL)],
    ["r", others.filter((_, i) => i % 2 === 1).slice(0, WALL)],
  ];

  return (
    <section
      ref={heroRef}
      className={paused ? "hero-x hero-t is-held" : "hero-x hero-t"}
      aria-roledescription="carousel"
      aria-label="Featured videos"
    >
      <div className="hero-x-stage" aria-hidden="true">
        {glows.map((g, i) => (
          <span
            key={g.key}
            className={i === glows.length - 1 && glows.length > 1 ? "hero-x-glow is-new" : "hero-x-glow"}
            style={{ "--g1": rgb(g.p[0]), "--g2": rgb(g.p[1]), "--g3": rgb(g.p[2]) } as CSSProperties}
          />
        ))}
        <span className="hero-t-dots" />
      </div>

      <div className="hero-t-head" key={`h-${current.id}`}>
        <span className="hero-x-kicker">Featured · {formatLabel(current)}</span>
        <h1 title={current.title}>{current.title}</h1>
      </div>

      <div className="hero-t-stage">
        {/* the corridor is decorative: no moving click targets */}
        <div className="hero-t-tunnel" aria-hidden="true">
          <div className="hero-t-space">
            {walls.map(([side, list]) =>
              list.map((p, i) => (
                <span key={`${side}-${p.id}`} className={`hero-t-card is-${side}`} style={{ "--i": i, "--n": list.length } as CSSProperties}>
                  <img src={posterMedium(p.id)} alt="" loading="lazy" decoding="async" />
                </span>
              )),
            )}
          </div>
        </div>

        {/* the outgoing card flips away into the tunnel, the new one flips in from the travel side */}
        {leaving ? (
          <span
            key={`out-${leaving.key}`}
            className="hero-t-screen is-out"
            style={{ "--dir": leaving.dir } as CSSProperties}
            aria-hidden="true"
            onAnimationEnd={(e) => e.target === e.currentTarget && setLeaving(null)}
          >
            <img src={posterLarge(items[leaving.index].id)} alt="" />
          </span>
        ) : null}
        {/* the screen itself opens nothing; Play below does */}
        <div
          key={`in-${current.id}`}
          className={leaving ? "hero-t-screen is-in" : "hero-t-screen"}
          style={{ "--dir": dir } as CSSProperties}
          tabIndex={0}
          aria-label={current.title}
          onAnimationEnd={(e) => e.target === e.currentTarget && setSettled(true)}
          {...hold}
        >
          <img src={posterLarge(current.id)} alt="" />
          {preview && settled ? (
            <video
              className="hero-t-clip"
              src={preview.mp4}
              muted
              playsInline
              loop
              autoPlay
              preload="auto"
              aria-hidden="true"
              // muted autoplay, started explicitly: some browsers ignore autoPlay set by React
              ref={(v) => {
                if (!v || !v.paused) return;
                v.muted = true;
                void v.play().catch(() => {});
              }}
              onCanPlay={(e) => {
                const v = e.currentTarget;
                if (v.paused) void v.play().catch(() => {});
              }}
              onPlaying={(e) => (lastT.current = e.currentTarget.currentTime)}
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime;
                const d = t >= lastT.current ? t - lastT.current : t; // after a loop restart
                lastT.current = t;
                if (d > 0 && d < 2) setPlayed((p) => ({ id: current.id, s: (p.id === current.id ? p.s : 0) + d }));
              }}
            />
          ) : null}
          <span className="hero-x-dur hero-t-dur" aria-label={`Duration ${current.durationLabel}`}>
            {played.id === current.id && played.s >= 1 ? formatTime(current.durationSec - played.s) : current.durationLabel}
          </span>
        </div>
      </div>

      <div className="hero-t-foot">
        <p className="hero-x-by" key={`b-${current.id}`}>
          <span className="hero-x-avatar">
            <Avatar slug={current.channel} name={channel?.name ?? current.channel} />
          </span>
          {channel?.name} · {current.viewsLabel} views
        </p>
        <div className="hero-x-actions">
          <Link to={hrefFor(current)} state={watchState(current)} className="hero-x-play">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
            </svg>
            Play
          </Link>
          <PlayInVR program={current} className="hero-x-vr" />
        </div>
        <div className="hero-t-controls">
          <button type="button" className="hero-x-arrow" aria-label="Previous featured video" onClick={() => go(-1)} {...hold}>
            <Arrow dir="left" />
          </button>
          {/* the timer: fills over ROTATE_MS, then advances; pauses (keeps its place) while held */}
          <span className={paused ? "hero-t-timer is-held" : "hero-t-timer"} aria-hidden="true">
            {auto ? (
              <b key={`t-${index}`} style={{ "--dur": `${ROTATE_MS}ms` } as CSSProperties} onAnimationEnd={(e) => e.target === e.currentTarget && go(1)} />
            ) : null}
          </span>
          <button type="button" className="hero-x-arrow" aria-label="Next featured video" onClick={() => go(1)} {...hold}>
            <Arrow dir="right" />
          </button>
        </div>
      </div>
    </section>
  );
}
