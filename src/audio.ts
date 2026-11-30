export type Bed = {
  resume: () => Promise<void>;
  /** on / off, at a volume 0..1 */
  setLevel: (on: boolean, volume?: number) => void;
  close: () => void;
};

export function createBed(seed: number): Bed {
  const ctx = new AudioContext();
  const osc = ctx.createOscillator();
  const tone = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 220;
  osc.type = "sine";
  osc.frequency.value = 72 + (seed % 36);
  tone.gain.value = 0;
  osc.connect(filter);
  filter.connect(tone);
  tone.connect(ctx.destination);
  osc.start();

  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let noiseSample = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    noiseSample = (noiseSample + 0.02 * white) / 1.02;
    data[i] = noiseSample * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const noise = ctx.createGain();
  noise.gain.value = 0;
  source.connect(noise);
  noise.connect(ctx.destination);
  source.start();

  return {
    async resume() {
      if (ctx.state !== "running") await ctx.resume();
    },
    setLevel(on: boolean, volume = 1) {
      const t = ctx.currentTime;
      const v = on ? Math.max(0, Math.min(1, volume)) : 0;
      tone.gain.cancelScheduledValues(t);
      noise.gain.cancelScheduledValues(t);
      tone.gain.linearRampToValueAtTime(0.028 * v, t + 0.06);
      noise.gain.linearRampToValueAtTime(0.012 * v, t + 0.06);
    },
    close() {
      try {
        osc.stop();
        source.stop();
      } catch {
        /* already stopped */
      }
      void ctx.close();
    },
  };
}
