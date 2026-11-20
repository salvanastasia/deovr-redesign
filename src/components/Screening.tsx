import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { createBed, type Bed } from "../audio";
import type { OpticsKind, Program } from "../data";
import { formatTime } from "../format";
import { usePlayback } from "../playback";
import { saveResume } from "../resume";
import { FullIcon, PauseIcon, PlayIcon } from "./Icons";
import { Optics } from "./Optics";
import { Stage } from "./Stage";

export function Screening({
  program,
  autoplay,
  startAt = 0,
  initialMode = "desktop",
}: {
  program: Program;
  autoplay: boolean;
  startAt?: number;
  initialMode?: "desktop" | "vr";
}) {
  const live = Boolean(program.live);
  const { clock, playing, setPlaying, stamp, seek } = usePlayback({
    id: program.id,
    duration: program.durationSec,
    live,
    autoplay,
    startAt,
  });
  const [mode, setMode] = useState<"desktop" | "vr">(initialMode);
  const [projection, setProjection] = useState<OpticsKind>(program.optics);
  const [audioOn, setAudioOn] = useState(false);
  const [full, setFull] = useState(false);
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
    setProjection(program.optics);
    setMode(initialMode);
  }, [program.id, program.optics, initialMode]);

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
      bedRef.current.setLevel(next);
      setAudioOn(next);
    } catch {
      setAudioOn(false);
    }
  }

  actions.current = { seek, setPlaying, toggleFull, toggleAudio };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.documentElement.dataset.overlay === "open") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, .scrub")) return;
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
          <Optics program={program} clock={clock} projection={projection} onProjection={setProjection} />
        ) : (
          <Stage program={program} clock={clock} />
        )}
      </div>
      <div className="player-bar">
        <button
          type="button"
          className="icon-btn"
          aria-label={playing ? "Pausa" : "Riproduci"}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <span className="time">{formatTime(stamp)}</span>
        <div
          className={live ? "scrub is-live" : "scrub"}
          role={live ? "progressbar" : "slider"}
          tabIndex={live ? -1 : 0}
          aria-valuemin={0}
          aria-valuemax={live ? undefined : program.durationSec}
          aria-valuenow={Math.round(stamp)}
          aria-label={live ? "Diretta in corso" : "Posizione"}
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
          <i>
            <b style={{ width: `${ratio * 100}%` }} />
          </i>
        </div>
        <span className="time">{live ? <em className="live-tag">Live</em> : formatTime(program.durationSec)}</span>
        <button type="button" className={audioOn ? "text-btn is-on" : "text-btn"} aria-pressed={audioOn} onClick={() => void toggleAudio()}>
          {audioOn ? "Audio" : "Muto"}
        </button>
        <div className="seg" role="group" aria-label="Modalità di visione">
          <button type="button" aria-pressed={mode === "desktop"} onClick={() => setMode("desktop")}>
            Desktop
          </button>
          <button type="button" aria-pressed={mode === "vr"} onClick={() => setMode("vr")}>
            VR
          </button>
        </div>
        <button type="button" className="icon-btn" aria-label={full ? "Esci da schermo intero" : "Schermo intero"} onClick={() => void toggleFull()}>
          <FullIcon />
        </button>
      </div>
    </div>
  );
}
