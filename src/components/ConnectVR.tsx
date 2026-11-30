import { useEffect, useId, useState } from "react";
import { connectVrDevice, deviceImage, disconnectVrDevice, nearby, readVrDevice, type VrDevice, type VrKind } from "../vrDevice";

/*
 * Connect VR chip + Apple-style device card, shown with the headset's product image (no status dots). Not paired: opening it starts a scan (an animated
 * radar around a headset); after SCAN_MS the headsets nearby show up as rows, each with its
 * product image (Quest or Vision Pro); tapping one pairs it (CONNECT_MS), and the chip then shows
 * that device's image and name. Paired: name, model, battery, status.
 * Discovery and pairing are local demos until a real headset API is wired.
 */

const SCAN_MS = 1600;
const CONNECT_MS = 900;

/** the headset itself: its product render on a transparent background (public/vr) */
export function DeviceImage({ kind, className, sizes }: { kind: VrKind; className: string; sizes: string }) {
  return (
    <img
      className={className}
      src={deviceImage(kind, 192)}
      srcSet={`${deviceImage(kind, 96)} 96w, ${deviceImage(kind, 192)} 192w, ${deviceImage(kind, 384)} 384w`}
      sizes={sizes}
      alt=""
      decoding="async"
      draggable={false}
    />
  );
}

/** iOS-style battery: a rounded body with a light outline and a round nub, the charge inside with a
 * small inset (white; orange when low; green with a bolt when charging), the percentage beside it */
export function Battery({ level, charging }: { level: number; charging: boolean }) {
  const fill = Math.max(0, Math.min(100, Math.round(level)));
  const low = fill <= 20;
  const state = charging ? "is-charging" : low ? "is-low" : "";
  return (
    <span className={["vr-bat", state].filter(Boolean).join(" ")} title={`${fill}%`} aria-label={charging ? `Battery ${fill} percent, charging` : `Battery ${fill} percent`}>
      <svg viewBox="0 0 27 13" width="27" height="13" aria-hidden="true">
        <rect className="vr-bat-body" x="0.6" y="0.6" width="22.8" height="11.8" rx="3.6" />
        <path className="vr-bat-nub" d="M24.6 4.4c1.1.3 1.8 1.1 1.8 2.1s-.7 1.8-1.8 2.1z" />
        <rect className="vr-bat-fill" x="2.4" y="2.4" width={Math.max(1.6, (19.2 * fill) / 100)} height="8.2" rx="2" />
        {charging ? <path className="vr-bat-bolt" d="M12.9 1.6 8.6 7.2h3l-.9 4.2 4.4-5.7h-3z" /> : null}
      </svg>
      <em>{fill}%</em>
    </span>
  );
}

export function ConnectVR({
  open,
  onToggle,
  onClose,
  onPaired,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  /** a headset has just been paired from this card */
  onPaired?: (device: VrDevice) => void;
}) {
  const [device, setDevice] = useState<VrDevice | null>(readVrDevice);
  // scan → a headset found → connecting (only while not paired)
  const [phase, setPhase] = useState<"scan" | "found" | "connecting">("scan");
  // the headset being paired (while phase is "connecting")
  const [pending, setPending] = useState<string | null>(null);
  const titleId = useId();

  // every time the card opens unpaired, scan again
  useEffect(() => {
    if (!open || device) return;
    const t = window.setTimeout(() => setPhase("found"), SCAN_MS);
    return () => {
      window.clearTimeout(t);
      // closed (or paired): the next opening starts from the scan
      setPhase("scan");
    };
  }, [open, device]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".vr-connect")) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const pair = async (id: string) => {
    if (phase !== "found") return;
    setPending(id);
    setPhase("connecting");
    // a short handshake, so pairing reads as something happening
    await new Promise((r) => setTimeout(r, CONNECT_MS));
    const paired = connectVrDevice(id);
    setDevice(paired);
    setPending(null);
    onPaired?.(paired);
  };
  const pendingDevice = nearby.find((x) => x.id === pending);

  const unpair = () => {
    disconnectVrDevice();
    setDevice(null);
  };

  const connected = !!device;

  return (
    <div className="vr-connect feed-drop">
      <button
        type="button"
        className={open ? "feed-drop-btn is-on" : connected ? "feed-drop-btn is-live" : "feed-drop-btn"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={onToggle}
      >
        <DeviceImage kind={device?.kind ?? "quest"} className="vr-chip-img" sizes="36px" />
        {connected && device ? (
          <span className="vr-chip-name" title={device.name}>
            {device.name}
          </span>
        ) : (
          "Connect VR"
        )}
      </button>

      {open ? (
        <div className="vr-card" role="dialog" aria-labelledby={titleId}>
          {connected && device ? (
            <>
              {/* same header as the scan (closes with a tap outside or Esc) */}
              <div className="vr-scan-head">
                <strong id={titleId} className="vr-scan-title">
                  Connected · Ready to play
                </strong>
              </div>
              <div className="vr-card-head">
                <DeviceImage kind={device.kind} className="vr-card-img" sizes="64px" />
                <div className="vr-card-id">
                  <strong>{device.name}</strong>
                  <span>{device.model}</span>
                </div>
                <Battery level={device.battery} charging={device.charging} />
              </div>
              <div className="vr-card-actions">
                <button type="button" className="welcome-btn" onClick={unpair}>
                  Disconnect
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="vr-scan-head">
                <strong id={titleId} className="vr-scan-title">
                  Connect a headset
                </strong>
                <button type="button" className="vr-scan-dismiss" onClick={onClose}>
                  Not now
                </button>
              </div>
              {/* the radar: rings spread out, a sweep turns; a blip appears when a headset is found */}
              <div className={`vr-radar is-${phase}`} aria-hidden="true">
                <i />
                <i />
                <i />
                <span className="vr-radar-sweep" />
                <span className="vr-radar-core">
                  <DeviceImage kind={pendingDevice?.kind ?? "quest"} className="vr-radar-img" sizes="104px" />
                </span>
                {phase !== "scan" ? <span className="vr-radar-blip" /> : null}
              </div>
              <p className="vr-scan-status" aria-live="polite">
                {phase === "scan"
                  ? "Looking for headsets nearby…"
                  : phase === "found"
                    ? `${nearby.length} ${nearby.length === 1 ? "headset" : "headsets"} found`
                    : `Connecting to ${pendingDevice?.name ?? "headset"}…`}
              </p>
              {phase !== "scan" ? (
                <div className="vr-found-list">
                  {nearby.map((x, i) => {
                    const busy = phase === "connecting";
                    const mine = pending === x.id;
                    return (
                      <button
                        key={x.id}
                        type="button"
                        className={mine ? "vr-found is-connecting" : busy ? "vr-found is-waiting" : "vr-found"}
                        style={{ animationDelay: `${i * 90}ms` }}
                        disabled={busy}
                        onClick={() => void pair(x.id)}
                      >
                        <DeviceImage kind={x.kind} className="vr-card-img" sizes="64px" />
                        <span className="vr-card-id">
                          <strong>{x.name}</strong>
                          <span>{x.model}</span>
                        </span>
                        {mine ? (
                          <span className="vr-found-spin" aria-hidden="true" />
                        ) : (
                          <span className="vr-found-go">
                            {/* a link: two rings joining */}
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.1 1.1" />
                              <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.1-1.1" />
                            </svg>
                            Connect
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              <p className="vr-card-hint">Put your headset on and unlock it. DeoVR will send videos straight to it — like Continuity for your headset.</p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
