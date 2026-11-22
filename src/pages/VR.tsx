import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
import { SearchOverlay } from "../components/SearchOverlay";
import { VRCinema } from "../components/VRCinema";
import { VRHud } from "../components/VRHud";
import { VRReel } from "../components/VRReel";
import { ageDays, getChannel, hrefFor, opticsLabel, programs, videosIn, watchState, type Program } from "../data";
import { startHandTracker } from "../handTracker";
import { useHeadsetSupport, useTitle } from "../hooks";

/*
 * /vr — spatial layout (rules in docs/visionos-design.md, audit in §13):
 * the video reel owns the whole space; every control lives in a glass ornament.
 * Ornament targets ≥ 60px, ≥ 16px apart, fully rounded, white 2D text.
 */

type Tab = "for-you" | "trending" | "new";
type Optics = "all" | "180" | "360";
type Hand = "off" | "asking" | "on" | "denied";

const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: "for-you", label: "For You", icon: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" /> },
  { id: "trending", label: "Trending", icon: <path d="M4 16.5 9.5 11l3.5 3.5L20 7.5M15 7.5h5v5" /> },
  { id: "new", label: "New", icon: <path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M17.5 6.5 15 9M9 15l-2.5 2.5" /> },
];

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function listFor(tab: Tab, optics: Optics): Program[] {
  let list: Program[] = programs;
  if (tab === "trending") {
    const t = videosIn("Trending This Month");
    list = t.length ? t : programs;
  } else if (tab === "new") {
    list = [...programs].sort((a, b) => ageDays(a.when) - ageDays(b.when));
  }
  return optics === "all" ? list : list.filter((p) => p.optics === optics);
}

export function VRPage() {
  useTitle("VR mode");
  const navigate = useNavigate();
  const headset = useHeadsetSupport();
  const [tab, setTab] = useState<Tab>("for-you");
  const [optics, setOptics] = useState<Optics>("all");
  const [index, setIndex] = useState(0);
  const [ambience, setAmbience] = useState(0.55);
  // cinematic window distance: < 1 farther, > 1 nearer
  const [depth, setDepth] = useState(1);
  const [hud, setHud] = useState<{ kind: "environment" | "distance"; on: boolean }>({ kind: "environment", on: false });
  const hudTimer = useRef(0);
  const showHud = useCallback((kind: "environment" | "distance") => {
    setHud({ kind, on: true });
    window.clearTimeout(hudTimer.current);
    hudTimer.current = window.setTimeout(() => setHud((h) => ({ ...h, on: false })), 1200);
  }, []);
  const nudgeAmbience = useCallback(
    (d: number) => {
      setAmbience((a) => Math.max(0, Math.min(1, a + d)));
      showHud("environment");
    },
    [showHud],
  );
  const DEPTH_MIN = 0.65;
  const DEPTH_MAX = 1.2;
  const nudgeDepth = useCallback(
    (d: number) => {
      setDepth((v) => Math.max(DEPTH_MIN, Math.min(DEPTH_MAX, v + d)));
      showHud("distance");
    },
    [showHud],
  );
  const setDepthClamped = useCallback(
    (v: number) => {
      setDepth(Math.max(DEPTH_MIN, Math.min(DEPTH_MAX, v)));
      showHud("distance");
    },
    [showHud],
  );
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [hand, setHand] = useState<Hand>("off");
  const [level, setLevel] = useState(0);
  const [pulse, setPulse] = useState<{ dir: 1 | -1; n: number } | null>(null);
  const [view, setView] = useState<"reel" | "cinema">("reel");
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const [handMode, setHandMode] = useState<"pose" | "motion" | null>(null);
  const flash = useCallback((text: string) => setToast((t) => ({ text, n: (t?.n ?? 0) + 1 })), []);
  const toggleView = useCallback(() => setView((v) => (v === "reel" ? "cinema" : "reel")), []);
  const rootRef = useRef<HTMLDivElement>(null);
  // reserve exactly the space the ornaments take, so the reel never slides under them
  const bottomRef = useRef<HTMLDivElement>(null);
  const [reserve, setReserve] = useState({ top: 96, bottom: 230 });
  useEffect(() => {
    const bottom = bottomRef.current;
    const root = rootRef.current;
    if (!bottom || !root) return;
    const measure = () => {
      // layout offsets, not bounding boxes: entrance animations must not skew the numbers
      const h = root.clientHeight;
      const tabs = root.querySelector<HTMLElement>(".vr-tabs");
      const tabsOnTop = tabs && tabs.offsetTop < h * 0.3;
      setReserve({
        top: Math.round((tabsOnTop ? tabs.offsetTop + tabs.offsetHeight : 78) + 18),
        bottom: Math.round(h - bottom.offsetTop + 18),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bottom);
    ro.observe(root);
    return () => ro.disconnect();
  }, []);
  // head position (viewer space, -1..1): webcam face when available, else pointer or device tilt
  const headRef = useRef({ x: 0, y: 0, faceAt: 0, hands: 0, handsAt: 0 });
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = rootRef.current;
    if (!root) return;
    const head = headRef.current;
    let tx = 0;
    let ty = 0;
    let sx = 0;
    let sy = 0;
    const fresh = () => performance.now() - head.faceAt < 600;
    const onPointer = (event: PointerEvent) => {
      if (fresh()) return;
      // the pointer stands in for the head, but holds still over the window so targets don't drift away
      const px = (event.clientX / window.innerWidth) * 2 - 1;
      const py = (event.clientY / window.innerHeight) * 2 - 1;
      const atEdge = Math.abs(px) > 0.82 || Math.abs(py) > 0.82; // edges always steer, so you can look back
      if (!atEdge && (event.target as HTMLElement | null)?.closest(".vr-win")) return;
      tx = px * 0.8;
      ty = py * 0.8;
    };
    const onTilt = (event: DeviceOrientationEvent) => {
      if (fresh() || event.gamma == null || event.beta == null) return;
      tx = Math.max(-1, Math.min(1, event.gamma / 25));
      ty = Math.max(-1, Math.min(1, (event.beta - 45) / 25));
    };
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      // "look, then act": while a hand is up (and briefly after), the view holds still
      const acting = head.hands > 0 || performance.now() - head.handsAt < 500;
      if (fresh() && !acting) {
        // deadzone + gentle gain: posture shifts don't move the scene, a real head turn does
        const dz = (v: number) => (Math.abs(v) < 0.08 ? 0 : (v - Math.sign(v) * 0.08) / 0.92);
        tx = Math.max(-1, Math.min(1, dz(head.x) * 1.4));
        ty = Math.max(-1, Math.min(1, dz(head.y) * 1.2));
      }
      const ease = acting ? 0 : 0.06;
      const nx = sx + (tx - sx) * ease;
      const ny = sy + (ty - sy) * ease;
      if (Math.abs(nx - sx) + Math.abs(ny - sy) < 0.0004) return; // at rest: no style writes
      sx = nx;
      sy = ny;
      root.style.setProperty("--hx", sx.toFixed(4));
      root.style.setProperty("--hy", sy.toFixed(4));
    };
    frame = requestAnimationFrame(loop);
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("deviceorientation", onTilt);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);
  const camRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const items = useMemo(() => listFor(tab, optics), [tab, optics]);
  const current = items[Math.min(index, items.length - 1)];
  const go = useCallback((i: number) => setIndex(Math.max(0, Math.min(items.length - 1, i))), [items.length]);
  const open = useCallback((p: Program) => navigate(hrefFor(p), { state: watchState(p) }), [navigate]);

  // keyboard: arrows move, Enter plays, Esc closes search
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (search) {
        if (event.key === "Escape") setSearch(false);
        return;
      }
      if (event.key === "Escape" && view === "cinema") {
        setView("reel");
        return;
      }
      if ((event.target as HTMLElement | null)?.closest("input")) return;
      // keyboard alternatives to the continuous gestures
      if (event.key === "ArrowUp") nudgeAmbience(0.08);
      else if (event.key === "ArrowDown") nudgeAmbience(-0.08);
      else if (view === "cinema" && (event.key === "+" || event.key === "=")) nudgeDepth(0.05);
      else if (view === "cinema" && event.key === "-") nudgeDepth(-0.05);
      else if (event.key === "ArrowRight") go(index + 1);
      else if (event.key === "ArrowLeft") go(index - 1);
      else if (event.key === "Enter" && current) open(current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [search, view, index, go, open, current, nudgeAmbience, nudgeDepth]);

  // hand control: only after the person turns it on; frames never leave the device
  const indexRef = useRef(index);
  const viewRef = useRef(view);
  const depthRef = useRef(depth);
  useEffect(() => {
    indexRef.current = index;
    viewRef.current = view;
    depthRef.current = depth;
  }, [index, view, depth]);
  useEffect(() => {
    if (hand !== "on") return;
    const video = camRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => {});
    let n = 0;
    let stop = () => {};
    let dead = false;
    void startHandTracker(video, {
      onSwipe: (dir) => {
        go(indexRef.current + dir);
        setPulse({ dir, n: ++n });
      },
      onFist: () => {
        setView((v) => {
          flash(v === "reel" ? "Cinematic view" : "Back to reel");
          return v === "reel" ? "cinema" : "reel";
        });
      },
      onLevel: (v) => setLevel(v),
      onMode: (m) => setHandMode(m),
      onAmbience: (phase, delta) => {
        if (phase === "move") nudgeAmbience(delta);
        else if (phase === "start") showHud("environment");
      },
      onZoom: (() => {
        let from = 1;
        return (phase: "start" | "move" | "end", ratio: number) => {
          if (viewRef.current !== "cinema") return;
          if (phase === "start") {
            from = depthRef.current;
            showHud("distance");
          }
          else if (phase === "move") setDepthClamped(from * ratio);
        };
      })(),
      onHands: (count) => {
        const head = headRef.current;
        if (head.hands > 0 && count === 0) head.handsAt = performance.now();
        head.hands = count;
      },
      onHead: (x, y) => {
        const head = headRef.current;
        head.x = x;
        head.y = y;
        head.faceAt = performance.now();
      },
    }).then((s) => {
      if (dead) s();
      else stop = s;
    });
    return () => {
      dead = true;
      stop();
    };
  }, [hand, go, flash, nudgeAmbience, setDepthClamped, showHud]);
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const toggleHand = async () => {
    if (hand === "on") {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setHand("off");
      return;
    }
    setHand("asking");
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240, facingMode: "user" },
        audio: false,
      });
      setHand("on");
    } catch {
      setHand("denied");
    }
  };

  const channel = current ? getChannel(current.channel)?.name : "";

  return (
    <div ref={rootRef} className={view === "cinema" ? "vr is-cinema" : "vr"} style={{ "--ambience": ambience, "--depth": depth } as CSSProperties}>
      <div className="vr-env" aria-hidden="true">
        <span className="vr-env-glow a" />
        <span className="vr-env-glow b" />
        <span className="vr-floor" />
      </div>

      <VRReel items={items} index={index} onIndex={go} onOpen={open} reserveTop={reserve.top} reserveBottom={reserve.bottom} />

      <VRCinema
        open={view === "cinema"}
        items={items}
        index={Math.min(index, items.length - 1)}
        onIndex={go}
        onOpen={open}
        onClose={() => setView("reel")}
        onSearch={() => setSearch(true)}
        tabs={tabs}
        tab={tab}
        onTab={(id) => {
          setTab(id as Tab);
          setIndex(0);
        }}
        playLabel={headset === "ready" ? "Watch in headset" : "Play"}
      />

      {toast ? (
        <p key={toast.n} className="vr-ornament vr-toast" role="status">
          {toast.text}
        </p>
      ) : null}

      <VRHud
        kind={hud.kind}
        level={hud.kind === "environment" ? ambience : (depth - DEPTH_MIN) / (DEPTH_MAX - DEPTH_MIN)}
        visible={hud.on}
      />

      <header className="vr-top">
        <span className="vr-ornament vr-brand">
          <Logo className="vr-logo" />
        </span>
        <Link to="/" className="vr-ornament vr-btn vr-exit">
          Exit VR mode
        </Link>
      </header>

      <nav className="vr-tabs vr-ornament" aria-label="Sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={tab === t.id ? "vr-tab is-on" : "vr-tab"}
            aria-current={tab === t.id ? "page" : undefined}
            onClick={() => {
              setTab(t.id);
              setIndex(0);
            }}
          >
            <Icon>{t.icon}</Icon>
            <span className="vr-tab-label">{t.label}</span>
          </button>
        ))}
      </nav>

      {hand !== "off" ? (
        <p className={hand === "on" ? "vr-ornament vr-hint is-brief" : "vr-ornament vr-hint"} role="status">
          {hand === "asking"
            ? "Hand control uses your camera on this device to read your hand: wave to browse, close your hand for the cinematic view. Nothing is recorded or sent."
            : hand === "denied"
              ? "Camera access was blocked. You can still use the arrows, drag or scroll to browse."
              : handMode === "motion"
                ? "Wave your hand left or right to move between videos. Hand shapes aren't available on this device."
                : "Sweep an open hand right → left for the next video, left → right for the previous. Close your hand to switch view. Two fingers up or down change the environment. In cinematic view, pinch with both hands and move them apart or together to bring the window nearer or farther."}
        </p>
      ) : null}

      <div className="vr-bottom" ref={bottomRef}>
        <section className="vr-ornament vr-info" aria-roledescription="carousel" aria-label="Videos">
          {current ? (
            <>
              <div className="vr-info-text" key={current.id} aria-live="polite">
                <span className="vr-info-kicker">
                  {opticsLabel(current.optics)} · {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
                </span>
                <strong>{current.title}</strong>
                <span className="vr-info-meta">
                  {channel} · {current.viewsLabel} views · {current.durationLabel}
                </span>
              </div>
              <div className="vr-info-actions">
                <button type="button" className="vr-btn is-round" aria-label="Previous video" disabled={index === 0} onClick={() => go(index - 1)}>
                  <Icon>
                    <path d="m14.5 6-6 6 6 6" />
                  </Icon>
                </button>
                <button type="button" className="vr-btn is-primary" onClick={() => open(current)}>
                  <Icon>
                    <path d="M8 5.5v13l10-6.5z" fill="currentColor" stroke="none" />
                  </Icon>
                  {headset === "ready" ? "Watch in headset" : "Play"}
                </button>
                <button
                  type="button"
                  className="vr-btn is-round"
                  aria-label="Next video"
                  disabled={index >= items.length - 1}
                  onClick={() => go(index + 1)}
                >
                  <Icon>
                    <path d="m9.5 6 6 6-6 6" />
                  </Icon>
                </button>
              </div>
            </>
          ) : (
            <p className="vr-info-empty">No {optics === "all" ? "" : `${optics}° `}videos in this view yet.</p>
          )}
        </section>

        <div className="vr-ornament vr-toolbar" role="toolbar" aria-label="Controls">
          <button type="button" className="vr-btn is-round" aria-label="Cinematic view" title="Cinematic view" onClick={toggleView}>
            <Icon>
              <rect x="3.5" y="5" width="17" height="11" rx="2.5" />
              <path d="M8 20h8M12 16v4" />
            </Icon>
          </button>
          <button type="button" className="vr-btn is-round" aria-label="Search" onClick={() => setSearch(true)}>
            <Icon>
              <circle cx="11" cy="11" r="6" />
              <path d="m20 20-4.2-4.2" />
            </Icon>
          </button>
          <div className="vr-seg" role="group" aria-label="Projection">
            {(["all", "180", "360"] as const).map((o) => (
              <button
                key={o}
                type="button"
                className={optics === o ? "vr-seg-item is-on" : "vr-seg-item"}
                aria-pressed={optics === o}
                onClick={() => {
                  setOptics(o);
                  setIndex(0);
                }}
              >
                {o === "all" ? "All" : `${o}°`}
              </button>
            ))}
          </div>
          <label className="vr-dim">
            <Icon>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 3v2M12 19v2M3 12h2M19 12h2" />
            </Icon>
            <span className="vr-dim-label">Ambience</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={ambience}
              onChange={(event) => setAmbience(Number(event.target.value))}
              aria-label="Ambience brightness"
            />
          </label>
          <button
            type="button"
            className={hand === "on" ? "vr-btn vr-hand is-on" : "vr-btn vr-hand"}
            aria-pressed={hand === "on"}
            onClick={() => void toggleHand()}
            title="Uses your camera on this device to read your hand. Nothing is recorded or sent."
          >
            {hand === "on" ? (
              <span className="vr-cam" style={{ "--level": Math.min(1, level * 6) } as CSSProperties}>
                <video ref={camRef} muted playsInline aria-hidden="true" />
                {pulse ? (
                  <span key={pulse.n} className="vr-cam-pulse" aria-hidden="true">
                    {pulse.dir > 0 ? "→" : "←"}
                  </span>
                ) : null}
              </span>
            ) : (
              <Icon>
                <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-6a1.5 1.5 0 0 1 3 0V12M14 12V7.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.6a5 5 0 0 1-4-2l-2.6-3.4a1.5 1.5 0 0 1 2.3-2L8 14" />
              </Icon>
            )}
            <span>
              {hand === "on" ? "Wave to browse" : hand === "asking" ? "Allow camera…" : hand === "denied" ? "Camera blocked" : "Hand control"}
            </span>
          </button>
        </div>
      </div>

      {search ? <SearchOverlay query={query} onQuery={setQuery} onClose={() => setSearch(false)} /> : null}
    </div>
  );
}
