import type { CSSProperties } from "react";

/*
 * Level indicator shown while a continuous gesture is in progress (environment, distance).
 * Follows the visionOS HUD pattern (a small glass capsule near the top of the view, low and
 * high icons, transient), drawn with DeoVR's dot grid instead of a bar.
 */

const DOTS = 14;

const icons = {
  environment: {
    low: <path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.8A8.5 8.5 0 0 1 15.5 4.5z" />,
    high: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" />
      </>
    ),
  },
  distance: {
    low: <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />,
    high: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9l-5-5M15 9l5-5M9 15l-5 5M15 15l5 5" />,
  },
};

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export function VRHud({ kind, level, visible }: { kind: "environment" | "distance"; level: number; visible: boolean }) {
  const lit = Math.round(Math.max(0, Math.min(1, level)) * DOTS);
  const label = kind === "environment" ? "Environment" : "Distance";
  return (
    <div className={visible ? "vr-hud is-on" : "vr-hud"} role="status" aria-live="polite" aria-hidden={!visible}>
      <span className="vr-hud-icon">
        <Icon>{icons[kind].low}</Icon>
      </span>
      <span className="vr-hud-dots" aria-hidden="true">
        {Array.from({ length: DOTS }, (_, i) => (
          <i key={i} className={i < lit ? "is-lit" : undefined} style={{ "--i": i } as CSSProperties} />
        ))}
      </span>
      <span className="vr-hud-icon">
        <Icon>{icons[kind].high}</Icon>
      </span>
      <span className="vr-hud-label">
        {label} <b>{Math.round(level * 100)}%</b>
      </span>
    </div>
  );
}
