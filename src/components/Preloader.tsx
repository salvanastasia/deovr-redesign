import { useEffect, useRef, useState, type CSSProperties } from "react";
import { readSession } from "../session";
import { Logo } from "./Logo";

const GRID = 22;
// soft "spheres" of brighter dots; centre (fraction of viewport), diameter, rhythm
const zoneSpec = [
  { x: 0.24, y: 0.3, d: 420, dur: 5.6, delay: 0 },
  { x: 0.74, y: 0.62, d: 480, dur: 6.4, delay: -2.1 },
  { x: 0.52, y: 0.2, d: 320, dur: 5.2, delay: -3.4 },
  { x: 0.18, y: 0.78, d: 360, dur: 6, delay: -1.2 },
  { x: 0.86, y: 0.22, d: 300, dur: 5.8, delay: -4.3 },
];

/** snap each zone's box to the dot grid so its pattern lines up with the base grid */
function zoneStyles(): CSSProperties[] {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const snap = (v: number) => Math.round(v / GRID) * GRID;
  return zoneSpec.map((z) => {
    const size = snap(Math.min(z.d, Math.max(w, h) * 0.6));
    return {
      left: snap(z.x * w - size / 2),
      top: snap(z.y * h - size / 2),
      width: size,
      height: size,
      animationDuration: `${z.dur}s`,
      animationDelay: `${z.delay}s`,
    };
  });
}

export function Preloader({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);
  // signed in: a shorter intro, no glass, no flight; the whole navbar drops in afterwards
  const [quick] = useState(readSession);
  const [flight, setFlight] = useState<CSSProperties | undefined>();
  const markRef = useRef<HTMLDivElement>(null);
  const [zones] = useState(zoneStyles);
  const finishRef = useRef<() => void>(() => {});
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    document.documentElement.classList.add("is-booting");
    let frame = 0;
    let timer = 0;
    let alive = true;
    let finished = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const min = reduce ? 380 : quick ? 1300 : 2300;
    const start = performance.now();
    let fontsOk = false;
    const markFonts = () => {
      fontsOk = true;
    };
    const fontTimeout = window.setTimeout(markFonts, 2600);
    document.fonts.ready.then(markFonts).catch(markFonts);
    let value = 0;

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      if (!alive) return;
      // beats 1–3 run in CSS on .is-leaving: glass wipes the other glyphs, the "o" colour swells, then fades
      setLeaving(true);
      if (reduce || quick) {
        // quick: the curtain (logotype included) fades; the navbar drops in when it's gone
        timer = window.setTimeout(() => alive && onDoneRef.current(), reduce ? 20 : 520);
        return;
      }
      if (reduce) {
        timer = window.setTimeout(() => alive && onDoneRef.current(), 20);
        return;
      }
      timer = window.setTimeout(() => {
        if (!alive) return;
        // beat 2: fly the "o" onto the navbar's "o" trigger
        const mark = markRef.current;
        const from = mark?.querySelector(".logo-live-base .is-o")?.getBoundingClientRect();
        // the full bar's "o" (the compact bar has its own, hidden one earlier in the DOM)
        const to = document.querySelector(".dock-bar .dock-trigger path")?.getBoundingClientRect();
        if (mark && from && to && from.width > 0 && to.width > 0) {
          const origin = mark.getBoundingClientRect();
          const k = to.width / from.width;
          const dx = to.left - origin.left - k * (from.left - origin.left);
          const dy = to.top - origin.top - k * (from.top - origin.top);
          setFlight({ transformOrigin: "0 0", transform: `translate(${dx}px, ${dy}px) scale(${k})` });
        } else {
          // no navbar to land in (e.g. /vr): let the "o" settle and fade with the curtain
          setFlight({ opacity: 0, transform: "scale(0.92)", transition: "opacity 600ms ease, transform 800ms ease" });
        }
        timer = window.setTimeout(() => alive && onDoneRef.current(), 820);
      }, 2150); // after: glass sweep wipes the letters (1 s) → "o" colour swell → colour fade
    };
    finishRef.current = finish;

    const step = (now: number) => {
      if (finished) return;
      const elapsed = now - start;
      const timed = Math.min(1, elapsed / min);
      const target = (fontsOk ? timed : Math.min(timed, 0.9)) * 100;
      value += (target - value) * (reduce ? 1 : 0.09);
      if (fontsOk && elapsed >= min && value > 99.2) {
        finish();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      alive = false;
      finished = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(fontTimeout);
      const html = document.documentElement;
      html.classList.remove("is-booting");
      // signed in: the whole navbar drops in from the top (styles.css: html.is-landing).
      // signed out: the "o" has flown into place and the bar is simply there.
      if (quick) {
        html.classList.add("is-landing");
        window.setTimeout(() => html.classList.remove("is-landing"), 1400);
      }
    };
  }, [quick]);

  return (
    <div
      className={`preload${leaving ? " is-leaving" : ""}${quick ? " is-quick" : ""}`}
      role="status"
      aria-label="Caricamento"
      onClick={() => finishRef.current()}
    >
      <div className="preload-zones" aria-hidden="true">
        {zones.map((style, i) => (
          <i key={i} style={style} />
        ))}
      </div>
      <div className="preload-center">
        <div className="preload-mark" ref={markRef} style={flight}>
          {/* two glass lenses close in from either side on exit, refracting (stretching, doubling,
              smearing) the letters they pass and wiping them away; they stop short of the "o",
              collapse and vanish */}
          <div className="glens">
            <Logo className="preload-logo glens-base" animated />
            {(["a", "b"] as const).map((side) => (
              <div key={side} className={`glens-band is-${side}`} aria-hidden="true">
                <Logo className="glens-copy c1" />
                <Logo className="glens-copy c2" />
                <Logo className="glens-copy c3" />
                <span className="glens-glass" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
