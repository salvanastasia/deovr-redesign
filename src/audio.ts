export type Bed = {
  resume: () => Promise<void>;
  setLevel: (on: boolean) => void;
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
    setLevel(on: boolean) {
      const t = ctx.currentTime;
      tone.gain.cancelScheduledValues(t);
      noise.gain.cancelScheduledValues(t);
      tone.gain.linearRampToValueAtTime(on ? 0.028 : 0, t + 0.06);
      noise.gain.linearRampToValueAtTime(on ? 0.012 : 0, t + 0.06);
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
