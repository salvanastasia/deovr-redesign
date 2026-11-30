import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { getChannel, hrefFor, watchState, type Program } from "../data";
import { formatLabel, formatTime } from "../format";
import { posterLarge, posterMedium, warmImage } from "../media";
import { previewFor, previewsAllowed } from "../previews";
import { Avatar } from "./Media";
import { PlayInVR } from "./PlayInVR";

/*
 * Home hero, full bleed: the featured video fills the whole first screen (its cover, then its
 * preview clip once the change has settled). The picture holds still (it doesn't follow the pointer).
 * Title and actions sit bottom left; the featured set is a row of
 * thumbnails bottom right, the current one filling its bar until the next takes over.
 * Pauses while hovered or focused; still with reduced motion.
 */

const ROTATE_MS = 8000;

export function HomeHero({ items }: { items: Program[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // the previous cover stays underneath while the new one fades in
  const [previous, setPrevious] = useState<number | null>(null);
  // the duration counts down while the preview plays (loops included), per video
  const [played, setPlayed] = useState({ id: "", s: 0 });
  const lastT = useRef(0);
  // the clip starts once the new cover has faded in: decoding a video mid-fade stutters
  const [settled, setSettled] = useState(true);
  const [clips] = useState(previewsAllowed);
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const n = items.length;
  const heroRef = useRef<HTMLElement>(null);

  // decode every featured cover up front, at idle time, so a change never waits on an image
  useEffect(() => {
    const idle = (cb: () => void) => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb, { timeout: 1500 });
      else globalThis.setTimeout(cb, 300);
    };
    let i = 0;
    const next = () => {
      const p = items[i++];
      if (!p) return;
      void warmImage(posterLarge(p.id)).then(() => idle(next));
    };
    idle(next);
  }, [items]);

  // don't run the timer behind the preloader or the first-visit welcome
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const booting = () => html.classList.contains("is-booting") || !!document.querySelector(".preload, .welcome, .genres");
    let frame = requestAnimationFrame(function check() {
      if (!booting()) setReady(true);
      else frame = requestAnimationFrame(check);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // once the feed has fully covered the hero, stop decoding its clip; resume when back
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

  const current = items[index % Math.max(1, n)];
  if (!current) return null;
  const channel = getChannel(current.channel);
  const select = (i: number) => {
    const next = ((i % n) + n) % n;
    if (next === index) return;
    setPrevious(index);
    setSettled(false);
    setIndex(next);
  };
  const auto = !still && n > 1 && ready;
  const hold = { onPointerEnter: () => setPaused(true), onPointerLeave: () => setPaused(false), onFocus: () => setPaused(true), onBlur: () => setPaused(false) };
  const preview = clips ? previewFor(current.id) : undefined;
  const remaining = played.id === current.id && played.s >= 1 ? formatTime(current.durationSec - played.s) : current.durationLabel;

  return (
    <section ref={heroRef} className={paused ? "hero-x hero-v is-held" : "hero-x hero-v"} aria-roledescription="carousel" aria-label="Featured videos">
      {/* the picture: previous cover underneath, the current one fading in over it, then its clip */}
      <div className="hero-v-media" aria-hidden="true">
        {previous != null && previous !== index ? (
          <img key={`p-${items[previous].id}`} className="hero-v-layer" src={posterLarge(items[previous].id)} alt="" />
        ) : null}
        <div
          key={`c-${current.id}`}
          className="hero-v-layer is-current"
          onAnimationEnd={(e) => {
            if (e.target !== e.currentTarget) return;
            setSettled(true);
            setPrevious(null);
          }}
        >
          <img src={posterLarge(current.id)} alt="" />
          {preview && settled ? (
            <video
              className="hero-v-clip"
              // full screen: the high-quality rendition when there is one
              src={preview.hd?.mp4 ?? preview.mp4}
              muted
              playsInline
              loop
              autoPlay
              preload="auto"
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
        </div>
      </div>
      <div className="hero-v-scrim" aria-hidden="true" />

      <div className="hero-v-copy" key={`t-${current.id}`}>
        <p className="hero-v-kicker">
          <span>Featured</span>
          {formatLabel(current)}
        </p>
        {/* the short hand-written title, one line; the full one in the tooltip */}
        <h1 title={current.title}>{current.shortTitle}</h1>
        <p className="hero-x-by">
          <span className="hero-x-avatar">
            <Avatar slug={current.channel} name={channel?.name ?? current.channel} />
          </span>
          <span className="hero-v-by-text">
            {channel?.name} · {current.viewsLabel} views · <span className="hero-v-time">{remaining}</span>
          </span>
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
      </div>

      {/* the featured set: pick one; the current one fills its bar, then the next takes over */}
      {n > 1 ? (
        <div className="hero-v-picks" role="tablist" aria-label="Featured videos" {...hold}>
          {items.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={p.title}
              title={p.title}
              className={i === index ? "hero-v-pick is-on" : "hero-v-pick"}
              onClick={() => select(i)}
            >
              <img src={posterMedium(p.id)} alt="" loading="lazy" decoding="async" />
              <span className="hero-v-bar" aria-hidden="true">
                {i === index && auto ? (
                  <b key={`b-${index}`} style={{ "--dur": `${ROTATE_MS}ms` } as CSSProperties} onAnimationEnd={(e) => e.target === e.currentTarget && select(index + 1)} />
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
