import { useEffect, useRef, useState } from "react";

export type Clock = { time: number };

export function usePlayback(options: {
  id: string;
  duration: number;
  live: boolean;
  autoplay: boolean;
  startAt: number;
}) {
  const { id, duration, live, autoplay, startAt } = options;
  const clockRef = useRef<Clock>({ time: live ? 0 : startAt });
  const playingRef = useRef(autoplay);
  const [playing, setPlayingState] = useState(autoplay);
  const [stamp, setStamp] = useState(live ? 0 : startAt);

  const setPlaying = (next: boolean) => {
    if (!live && next && clockRef.current.time >= duration) clockRef.current.time = 0;
    playingRef.current = next;
    setPlayingState(next);
    setStamp(clockRef.current.time);
  };

  const seek = (next: number) => {
    if (live) return;
    const time = Math.min(duration, Math.max(0, next));
    clockRef.current.time = time;
    setStamp(time);
  };

  useEffect(() => {
    clockRef.current.time = live ? 0 : startAt;
    playingRef.current = autoplay;
    setPlayingState(autoplay);
    setStamp(clockRef.current.time);
    let frame = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        clockRef.current.time += dt;
        if (!live && clockRef.current.time >= duration) {
          clockRef.current.time = duration;
          playingRef.current = false;
          setPlayingState(false);
          setStamp(duration);
        } else {
          acc += dt;
          if (acc >= 0.25) {
            acc = 0;
            setStamp(clockRef.current.time);
          }
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [id, duration, live, autoplay, startAt]);

  return { clock: clockRef.current, playing, setPlaying, stamp, seek };
}
