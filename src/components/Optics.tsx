import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { OpticsKind, Program } from "../data";
import { opticsLabel } from "../data";
import { getXR, useHeadsetSupport, type HeadsetSession } from "../hooks";
import type { Clock } from "../playback";
import { Headset } from "./Headset";
import { Stage } from "./Stage";

const projections: OpticsKind[] = ["flat", "180", "360"];

export function Optics({
  program,
  clock,
  projection,
  onProjection,
}: {
  program: Program;
  clock: Clock;
  projection: OpticsKind;
  onProjection: (next: OpticsKind) => void;
}) {
  const support = useHeadsetSupport();
  const [ipd, setIpd] = useState(63.5);
  const [yaw, setYaw] = useState(0);
  const [session, setSession] = useState<HeadsetSession | null>(null);
  const [denied, setDenied] = useState(false);
  const drag = useRef<{ x: number; yaw: number } | null>(null);

  useEffect(() => {
    setYaw(0);
  }, [projection, program.id]);

  useEffect(() => {
    if (!session) return;
    const onEnd = () => setSession(null);
    session.addEventListener("end", onEnd);
    return () => session.removeEventListener("end", onEnd);
  }, [session]);

  const delta = (ipd - 63.5) / 14;
  const azimuth = ((yaw % 360) + 360) % 360;
  const status =
    session
      ? "Headset session active"
      : denied
        ? "Headset access was denied"
        : support === "ready"
          ? "Headset available"
          : support === "checking"
            ? "Looking for a headset…"
            : "No headset found — lens preview";

  async function enter() {
    const xr = getXR();
    if (!xr) return;
    try {
      const next = await xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] });
      setDenied(false);
      setSession(next);
    } catch {
      setDenied(true);
    }
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, yaw };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const next = drag.current.yaw + (event.clientX - drag.current.x) * 0.18;
    setYaw(clampYaw(projection, next));
  }

  function onPointerUp() {
    drag.current = null;
  }

  return (
    <div
      className="optics"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="optics-floor" aria-hidden="true" />
      <div className="optics-hud" onPointerDown={(event) => event.stopPropagation()}>
        <span title={program.title}>{program.title}</span>
        <span>{opticsLabel(projection)}</span>
        <span>Heading {azimuth.toFixed(0).padStart(3, "0")}°</span>
      </div>
      <div className={`lenses is-${projection}`}>
        <div className="lens left">
          <i>L</i>
          <Stage program={program} clock={clock} eye={-(0.7 + delta)} yaw={yaw} />
        </div>
        <div className="reticle" aria-hidden="true" />
        <div className="lens right">
          <i>R</i>
          <Stage program={program} clock={clock} eye={0.7 + delta} yaw={yaw} />
        </div>
      </div>
      <div className="optics-foot" onPointerDown={(event) => event.stopPropagation()}>
        <div className="seg" role="group" aria-label="Projection">
          {projections.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={projection === item}
              onClick={() => onProjection(item)}
            >
              {item === "flat" ? "Flat" : `${item}°`}
            </button>
          ))}
        </div>
        <label className="ipd">
          <span>IPD</span>
          <input
            type="range"
            min={56}
            max={72}
            step={0.5}
            value={ipd}
            aria-label="Interpupillary distance (mm)"
            onChange={(event) => setIpd(Number(event.target.value))}
          />
          <b>{ipd.toFixed(1)}</b>
        </label>
        <span className="optics-status">{status}</span>
        <button type="button" className="btn" onClick={() => void enter()} disabled={support !== "ready" || Boolean(session)}>
          Enter headset
        </button>
      </div>
      {session ? (
        <>
          <Headset
            session={session}
            program={program}
            clock={clock}
            projection={projection}
            onFail={() => {
              setSession(null);
              setDenied(true);
            }}
          />
          <button type="button" className="xr-exit" onClick={() => void session.end()}>
            Exit headset
          </button>
        </>
      ) : null}
    </div>
  );
}

function clampYaw(projection: OpticsKind, value: number) {
  if (projection === "flat") return Math.max(-14, Math.min(14, value));
  if (projection === "180") return Math.max(-48, Math.min(48, value));
  return value;
}
