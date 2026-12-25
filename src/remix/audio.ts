/**
 * Visualizer clock plus a built-in 90s WebAudio groove so the remix plays
 * with energy even when no external track is loaded.
 */

export type Clock = {
  play: () => void;
  pause: () => void;
  seek: (t: number) => void;
  time: () => number;
  duration: () => number;
  playing: () => boolean;
};

export function createClock(duration: number, startAt = 0, loop = true): Clock {
  let t0 = performance.now();
  let offset = startAt;
  let running = false;
  const wrap = (t: number) => {
    if (!loop) return Math.max(0, Math.min(duration, t));
    return ((t % duration) + duration) % duration;
  };
  return {
    play() {
      if (!running) {
        t0 = performance.now();
        running = true;
      }
    },
    pause() {
      if (running) {
        offset = wrap(offset + (performance.now() - t0) / 1000);
        running = false;
      }
    },
    seek(t: number) {
      offset = wrap(t);
      t0 = performance.now();
    },
    time() {
      if (!running) return wrap(offset);
      return wrap(offset + (performance.now() - t0) / 1000);
    },
    duration() {
      return duration;
    },
    playing() {
      return running;
    },
  };
}

type Groove = {
  start: () => Promise<void>;
  stop: () => void;
  setEnabled: (on: boolean) => void;
  enabled: () => boolean;
  level: () => number;
};

function envGain(ctx: AudioContext, peak: number, attack: number, release: number) {
  const g = ctx.createGain();
  const now = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(peak, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + attack + release);
  return g;
}

export function createGroove(bpm: number): Groove {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let timer = 0;
  let nextTime = 0;
  let step = 0;
  let on = true;
  let running = false;
  const stepDur = 60 / bpm / 2; // 8th notes
  const bins = new Uint8Array(32);

  function ensure() {
    if (ctx) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.22;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    master.connect(analyser);
    analyser.connect(ctx.destination);
  }

  function noiseBuffer(audio: AudioContext) {
    const buf = audio.createBuffer(1, audio.sampleRate * 0.3, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function kick(time: number) {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(148, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.18);
    g.gain.setValueAtTime(0.9, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  function snare(time: number) {
    if (!ctx || !master) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    const g = envGain(ctx, 0.45, 0.005, 0.16);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + 0.2);
  }

  function hat(time: number, open: boolean) {
    if (!ctx || !master) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const g = envGain(ctx, open ? 0.18 : 0.1, 0.002, open ? 0.12 : 0.04);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + 0.14);
  }

  function bass(time: number, freq: number) {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, time);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, time);
    const g = envGain(ctx, 0.22, 0.01, 0.18);
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  function stab(time: number) {
    if (!ctx || !master) return;
    for (const freq of [220, 277, 330]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, time);
      const g = envGain(ctx, 0.07, 0.01, 0.28);
      osc.connect(g);
      g.connect(master);
      osc.start(time);
      osc.stop(time + 0.32);
    }
  }

  const bassline = [55, 55, 82, 55, 73, 55, 98, 82];

  function schedule() {
    if (!ctx || !running || !on) return;
    while (nextTime < ctx.currentTime + 0.12) {
      const s = step % 16;
      if (s % 4 === 0) kick(nextTime);
      if (s === 4 || s === 12) snare(nextTime);
      hat(nextTime, s % 4 === 2);
      if (s % 2 === 0) bass(nextTime, bassline[(s / 2) % bassline.length]);
      if (s === 0) stab(nextTime);
      nextTime += stepDur;
      step++;
    }
  }

  return {
    async start() {
      ensure();
      if (!ctx) return;
      if (ctx.state === "suspended") {
        await Promise.race([
          ctx.resume(),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ]);
      }
      if (!running) {
        running = true;
        nextTime = ctx.currentTime + 0.05;
        timer = window.setInterval(schedule, 25);
      }
    },
    stop() {
      running = false;
      if (timer) window.clearInterval(timer);
      timer = 0;
    },
    setEnabled(value: boolean) {
      on = value;
      if (master) master.gain.value = value ? 0.22 : 0;
    },
    enabled() {
      return on;
    },
    level() {
      if (!analyser) return 0;
      analyser.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = 0; i < bins.length; i++) sum += bins[i];
      return sum / (bins.length * 255);
    },
  };
}
