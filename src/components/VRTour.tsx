import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";

/*
 * First-visit tour for /vr: the scene dims and a soft circular cut-out (a CSS mask) spotlights one
 * control at a time, with a short note beside it. Step 1: hand control (camera + gestures);
 * step 2: the eye (cinematic view). The spotlit control stays clickable. Seen once per browser.
 */

const KEY = "deovr.vr-tour";
const steps = [
  {
    target: ".vrp-hand",
    title: "Browse with your hands",
    text: "Turn on hand control to use your camera: sweep an open hand to change video, close it to switch view. Frames stay on this device and are never recorded.",
  },
  {
    target: '.vrp-tools [aria-label="Cinematic view"]',
    title: "Cinematic view",
    text: "Open the video in a window inside a living room, with the list beside it. Tap the eye again, or close your hand, to come back.",
  },
];

function seen() {
  try {
    return localStorage.getItem(KEY) === "done";
  } catch {
    return true;
  }
}

export function VRTour() {
  const [step, setStep] = useState<number | null>(() => (seen() ? null : 0));
  const [box, setBox] = useState<{ x: number; y: number; r: number; top: number } | null>(null);

  const finish = () => {
    try {
      localStorage.setItem(KEY, "done");
    } catch {
      /* private mode: it just shows again next time */
    }
    setStep(null);
  };

  // follow the target (layout moves while the page settles and on resize)
  useLayoutEffect(() => {
    if (step == null) return;
    let frame = 0;
    const track = () => {
      const el = document.querySelector<HTMLElement>(steps[step].target);
      if (el) {
        const r = el.getBoundingClientRect();
        setBox((b) => {
          const next = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.max(r.width, r.height) / 2 + 14, top: r.top };
          return b && Math.abs(b.x - next.x) < 0.5 && Math.abs(b.y - next.y) < 0.5 && b.r === next.r ? b : next;
        });
      }
      frame = requestAnimationFrame(track);
    };
    frame = requestAnimationFrame(track);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  useEffect(() => {
    if (step == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "Enter" || e.key === "ArrowRight") {
        if (step < steps.length - 1) setStep(step + 1);
        else finish();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  if (step == null || !box) return null;
  const s = steps[step];
  const last = step === steps.length - 1;
  // the note sits above the control, kept on screen
  const noteX = Math.min(Math.max(box.x, 190), window.innerWidth - 190);

  return (
    <div className="vr-tour" role="dialog" aria-modal="false" aria-label="Tour" style={{ "--x": `${box.x}px`, "--y": `${box.y}px`, "--r": `${box.r}px` } as CSSProperties}>
      <div className="vr-tour-dim" aria-hidden="true" />
      <span className="vr-tour-ring" aria-hidden="true" />
      <div className="vr-tour-note" key={step} style={{ left: noteX, bottom: window.innerHeight - box.top + box.r - 4 }}>
        <span className="vr-tour-step">
          {step + 1} / {steps.length}
        </span>
        <strong>{s.title}</strong>
        <p>{s.text}</p>
        <div className="vr-tour-actions">
          <button type="button" className="vr-tour-skip" onClick={finish}>
            Skip
          </button>
          <button type="button" className="vr-tour-next" onClick={() => (last ? finish() : setStep(step + 1))}>
            {last ? "Got it" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
