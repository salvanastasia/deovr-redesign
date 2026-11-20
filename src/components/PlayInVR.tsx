import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { hrefFor, watchState, type Program } from "../data";
import { sendToHeadset } from "../headset";
import { useHeadsetSupport } from "../hooks";

type State = "idle" | "sending" | "launched" | "unpaired" | "failed";

const label: Record<State, string> = {
  idle: "Play in VR",
  sending: "Sending…",
  launched: "Launched",
  unpaired: "Play in VR",
  failed: "Couldn't reach headset · Retry",
};

/**
 * Sends the video to the headset and shows what actually happened:
 * Play in VR → Sending… → Launched, or a panel with alternatives when no headset is paired.
 */
export function PlayInVR({ program, className = "", role }: { program: Program; className?: string; role?: string }) {
  const [state, setState] = useState<State>("idle");
  const [copied, setCopied] = useState(false);
  const xr = useHeadsetSupport() === "ready";
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (state !== "launched") return;
    const t = window.setTimeout(() => setState("idle"), 2600);
    return () => window.clearTimeout(t);
  }, [state]);

  useEffect(() => {
    if (state !== "unpaired") return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setState("idle");
    };
    const esc = (event: KeyboardEvent) => event.key === "Escape" && setState("idle");
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [state]);

  const send = async () => {
    if (state === "sending") return;
    setState("sending");
    setState(await sendToHeadset(program));
  };

  const link = `${window.location.origin}${hrefFor(program)}`;

  return (
    <span className="pvr" ref={root}>
      <button
        type="button"
        role={role}
        className={`pvr-btn is-${state} ${className}`}
        aria-live="polite"
        aria-expanded={state === "unpaired"}
        disabled={state === "sending"}
        onClick={() => void send()}
      >
        <span className="pvr-icon" aria-hidden="true">
          {state === "launched" ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          ) : state === "sending" ? (
            <span className="pvr-spin" />
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3.5 9.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-3.2l-1.6-2.4a1 1 0 0 0-1.7 0L10.4 16.5H5.5a2 2 0 0 1-2-2z" />
              <circle cx="8" cy="12" r="1.4" />
              <circle cx="16" cy="12" r="1.4" />
            </svg>
          )}
        </span>
        {label[state]}
      </button>

      {state === "unpaired" ? (
        <span className="pvr-sheet" role="dialog" aria-label="Send to your headset">
          <strong>No headset connected</strong>
          <span className="pvr-note">
            Open the DeoVR app on your headset and sign in with the same account to send videos to it in one tap.
          </span>
          {xr ? (
            <Link className="pvr-act is-primary" to={hrefFor(program)} state={watchState(program, "vr")}>
              Watch here in VR
            </Link>
          ) : null}
          <button
            type="button"
            className="pvr-act"
            onClick={() => {
              void navigator.clipboard?.writeText(link).then(() => setCopied(true));
            }}
          >
            {copied ? "Link copied" : "Copy link for your headset browser"}
          </button>
          <Link className="pvr-act" to="/app">
            Get the DeoVR app
          </Link>
        </span>
      ) : null}
    </span>
  );
}
