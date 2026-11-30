import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { createBed, type Bed } from "../audio";
import type { Program } from "../data";
import { formatTime } from "../format";
import { cinemaRoom, immersiveFor } from "../immersive";
import { posterLarge } from "../media";
import { clipQuality, sphereQuality, type Quality } from "../quality";
import { usePlayback } from "../playback";
import { saveResume } from "../resume";
import { FullIcon, PauseIcon, PlayIcon, VrIcon } from "./Icons";
import { Stage } from "./Stage";
import { Viewer360 } from "./Viewer360";

// how long after the last volume change the pill folds back to compact
const VOL_REST_MS = 1100;

export function Screening({
  program,
  autoplay,
  startAt = 0,
  initialMode,
}: {
  program: Program;
  autoplay: boolean;
  startAt?: number;
  initialMode?: "desktop" | "vr";
}) {
  const live = Boolean(program.live);
  // a video with an immersive source (immersive.ts) shows the 360° viewer in VR mode instead of the
  // lens preview; it opens there only when asked (the hero's Look around, the 360° toggle): the
  // panorama previews the place, it isn't this video filmed in 360°
  const immersive = immersiveFor(program.id);
  const opening: "desktop" | "vr" = initialMode ?? "desktop";
  const { clock, playing, setPlaying, stamp, seek } = usePlayback({
    id: program.id,
    duration: program.durationSec,
    live,
    autoplay,
    startAt,
  });
  const [mode, setMode] = useState<"desktop" | "vr">(opening);
  const [audioOn, setAudioOn] = useState(false);
  // the volume (0..1), shown as a slider next to the speaker while the sound is on
  const [volume, setVolume] = useState(0.8);
  // the speaker shows muted when the sound is off, or on with the volume all the way down
  const audible = audioOn && volume > 0;
  // after a volume change, the pill folds back to compact once you stop (VOL_REST_MS), even under the
  // pointer; it opens again the next time the pointer comes back. Touch screens keep it open.
  const [resting, setResting] = useState(false);
  const restTimer = useRef(0);
  const volumeInput = useRef<HTMLInputElement>(null);
  const settleVolume = () => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => {
      volumeInput.current?.blur();
      setResting(true);
    }, VOL_REST_MS);
  };
  useEffect(() => () => window.clearTimeout(restTimer.current), []);

  // the latest volume, for turning the sound on from the slider (its state may not have landed yet)
  const volumeRef = useRef(volume);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  const [full, setFull] = useState(false);
  // video quality: Auto, or one of the renditions that exist for what's playing (quality.ts)
  const [quality, setQuality] = useState<Quality>("auto");
  const [qualityOpen, setQualityOpen] = useState(false);
  const clipQ = clipQuality(program.id);
  const sphereQ = immersive ? sphereQuality(immersive) : null;
  const qOptions = mode === "vr" && sphereQ ? sphereQ.options : clipQ.options;
  const qLabel = qOptions.find((o) => o.id === quality)?.label ?? "Auto";
  const normalClip = clipQ.url(quality);
  const clipRef = useRef<HTMLVideoElement>(null);
  // the clip's own sound follows the speaker and the slider
  useEffect(() => {
    const v = clipRef.current;
    if (!v) return;
    v.muted = !audioOn;
    v.volume = volume;
  }, [audioOn, volume, normalClip, mode]);

  // Normal mode: the clip follows play / pause
  useEffect(() => {
    const v = clipRef.current;
    if (!v) return;
    if (playing) void v.play().catch(() => {});
    else v.pause();
  }, [playing, normalClip, mode]);
  // the quality menu closes on a tap outside or Esc
  useEffect(() => {
    if (!qualityOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".pl-quality")) setQualityOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setQualityOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [qualityOpen]);
  const frameRef = useRef<HTMLDivElement>(null);
  const bedRef = useRef<Bed | null>(null);
  const actions = useRef({
    seek,
    setPlaying,
    toggleFull: () => {},
    toggleAudio: () => {},
  });
  const playingNow = useRef(playing);
  const stampNow = useRef(stamp);
  playingNow.current = playing;
  stampNow.current = stamp;

  useEffect(() => {
    setMode(opening);
  }, [program.id, program.optics, opening]);

  useEffect(() => {
    if (live) return;
    if (stamp < 1 || stamp > program.durationSec - 1) return;
    saveResume(program.id, stamp);
  }, [stamp, program.id, program.durationSec, live]);

  useEffect(() => {
    return () => {
      bedRef.current?.close();
      bedRef.current = null;
    };
  }, [program.id]);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  async function toggleFull() {
    const node = frameRef.current;
    if (!node) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await node.requestFullscreen();
  }

  async function toggleAudio() {
    try {
      if (!bedRef.current) {
        const seed = [...program.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
        bedRef.current = createBed(seed);
      }
      await bedRef.current.resume();
      const next = !audioOn;
      // unmuting a volume left at 0 would stay silent: bring it back to the default
      if (next && volumeRef.current === 0) {
        volumeRef.current = 0.8;
        setVolume(0.8);
      }
      bedRef.current.setLevel(next, volumeRef.current);
      setAudioOn(next);
    } catch {
      setAudioOn(false);
    }
  }

  // the generated sound follows the slider
  useEffect(() => {
    bedRef.current?.setLevel(audioOn, volume);
    // only the volume: turning the sound on or off is toggleAudio's job
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volume]);

  actions.current = { seek, setPlaying, toggleFull, toggleAudio };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.documentElement.dataset.overlay === "open") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, .pl-scrub, .v360")) return;
      if (event.code === "Space") {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        actions.current.setPlaying(!playingNow.current);
        return;
      }
      const key = event.key.toLowerCase();
      if (event.key === "ArrowRight") {
        event.preventDefault();
        actions.current.seek(stampNow.current + 5);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        actions.current.seek(stampNow.current - 5);
      } else if (key === "f") {
        void actions.current.toggleFull();
      } else if (key === "v") {
        setMode((current) => (current === "desktop" ? "vr" : "desktop"));
      } else if (key === "m") {
        void actions.current.toggleAudio();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ratio = live || program.durationSec <= 0 ? 1 : Math.min(1, stamp / program.durationSec);

  function scrubTo(event: ReactPointerEvent<HTMLDivElement>) {
    if (live) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const next = ((event.clientX - rect.left) / rect.width) * program.durationSec;
    seek(next);
  }

  return (
    <div className={full ? "player is-full" : "player"} ref={frameRef}>
      <div
        className={mode === "vr" ? "player-visual is-vr" : "player-visual"}
        onClick={() => {
          if (mode === "desktop") setPlaying(!playing);
        }}
        onDoubleClick={() => void toggleFull()}
      >
        {mode === "vr" ? (
          immersive ? (
            <Viewer360 source={immersive} className="player-360" video={sphereQ?.url(quality)} />
          ) : (
            // every other video: the VR cinema, the clip on a curved screen in the /vr room
            <Viewer360 source={cinemaRoom} className="player-360" drift={false} screen={{ image: posterLarge(program.id), video: clipQ.url(quality, true) }} />
          )
        ) : normalClip ? (
          <video
            ref={clipRef}
            key={normalClip}
            className="player-clip"
            src={normalClip}
            poster={posterLarge(program.id)}
            muted
            loop
            playsInline
            autoPlay={playing}
            preload="auto"
            aria-hidden="true"
          />
        ) : (
          <Stage program={program} clock={clock} />
        )}
      </div>
      <div className="player-bar">
        <button type="button" className="pl-play" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying(!playing)}>
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <span className="pl-time">{formatTime(stamp)}</span>
        <div
          className={live ? "pl-scrub is-live" : "pl-scrub"}
          role={live ? "progressbar" : "slider"}
          tabIndex={live ? -1 : 0}
          aria-valuemin={0}
          aria-valuemax={live ? undefined : program.durationSec}
          aria-valuenow={Math.round(stamp)}
          aria-label={live ? "Live now" : "Position"}
          style={{ "--at": ratio } as CSSProperties}
          onPointerDown={(event) => {
            if (live) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            scrubTo(event);
          }}
          onPointerMove={(event) => {
            if (live || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            scrubTo(event);
          }}
          onKeyDown={(event) => {
            if (live) return;
            if (event.key === "ArrowRight") {
              event.preventDefault();
              event.stopPropagation();
              seek(stamp + 5);
            }
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              event.stopPropagation();
              seek(stamp - 5);
            }
          }}
        >
          <i />
        </div>
        <span className="pl-time">{live ? <em className="live-tag">Live</em> : formatTime(program.durationSec)}</span>
        <div
          className={["pl-sound", audioOn ? "is-on" : "", resting ? "is-resting" : ""].filter(Boolean).join(" ")}
          onPointerLeave={() => setResting(false)}
        >
          <button type="button" className={audioOn ? "pl-btn is-on" : "pl-btn"} aria-pressed={audioOn} aria-label={audible ? "Sound on" : "Muted"} title={audible ? "Sound on" : "Muted"} onClick={() => void toggleAudio()}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
              {audible ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
            </svg>
          </button>
            {/* volume: opens on hover; moving it while muted turns the sound on */}
          <input
            ref={volumeInput}
            className="pl-volume"
            type="range"
            min={0}
            max={1}
            step={0.01}
            // muted: the slider reads 0 (the saved level comes back when the sound does)
            value={audioOn ? volume : 0}
            aria-label="Volume"
            style={{ "--vol": audioOn ? volume : 0 } as CSSProperties}
            onChange={(e) => {
              const next = Number(e.target.value);
              setVolume(next);
              volumeRef.current = next;
              settleVolume();
              // moving the slider while muted turns the sound on
              if (!audioOn && next > 0) void toggleAudio();
            }}
          />
        </div>
        {/* the viewing mode: the same two tabs on every video */}
        <div className={mode === "vr" ? "pl-switch is-vr" : "pl-switch"} role="group" aria-label="Viewing mode">
          <button type="button" aria-pressed={mode === "desktop"} onClick={() => setMode("desktop")}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <rect x="3.5" y="6" width="17" height="12" rx="2.5" />
            </svg>
            Normal
          </button>
          <button type="button" aria-pressed={mode === "vr"} onClick={() => setMode("vr")}>
            <VrIcon size={16} />
            VR
          </button>
        </div>
        {qOptions.length > 1 ? (
          <div className="pl-quality">
            <button
              type="button"
              className={qualityOpen ? "pl-chip is-on" : "pl-chip"}
              aria-haspopup="menu"
              aria-expanded={qualityOpen}
              aria-label={`Quality: ${qLabel}`}
              onClick={() => setQualityOpen((o) => !o)}
            >
              {qLabel}
            </button>
            {qualityOpen ? (
              <div className="pl-quality-menu" role="menu" aria-label="Quality">
                <p className="pl-quality-kicker">Quality</p>
                {qOptions.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={quality === o.id}
                    className={quality === o.id ? "is-on" : undefined}
                    onClick={() => {
                      setQuality(o.id);
                      setQualityOpen(false);
                    }}
                  >
                    <span className="pl-check" aria-hidden="true">
                      {quality === o.id ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m5 12.5 4.5 4.5L19 7.5" />
                        </svg>
                      ) : null}
                    </span>
                    {o.label}
                    {o.id === "auto" ? <small>Best for you</small> : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
        <button type="button" className="pl-btn" aria-label={full ? "Exit full screen" : "Full screen"} title={full ? "Exit full screen" : "Full screen"} onClick={() => void toggleFull()}>
          <FullIcon />
        </button>
      </div>
    </div>
  );
}

