import {
  assertProject,
  beatAt,
  cueAt,
  sceneAt,
  toProduction,
  type MvProject,
  type Production,
} from "./project";
import {
  createVisualizerClock,
  createYouTubeClock,
  type Clock,
} from "./audio";
import { createRenderer, renderFrame, VIEW_H, VIEW_W } from "./renderer";

const PROJECT_URL = "assets/music-video/on-my-mind.json";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

function params() {
  return new URLSearchParams(window.location.search);
}

function fmt(t: number) {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const r = Math.floor(s - m * 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

async function loadProject(): Promise<MvProject> {
  const res = await fetch(PROJECT_URL);
  if (!res.ok) throw new Error(`Could not load ${PROJECT_URL}`);
  return assertProject(await res.json());
}

function fitCanvas(view: HTMLCanvasElement) {
  const scale = Math.max(
    1,
    Math.floor(
      Math.min(window.innerWidth / VIEW_W, (window.innerHeight - 120) / VIEW_H)
    )
  );
  view.style.width = `${VIEW_W * scale}px`;
  view.style.height = `${VIEW_H * scale}px`;
}

async function boot() {
  const project = await loadProject();
  const production: Production = toProduction(project);
  const canvas = $("stage") as HTMLCanvasElement;
  const renderer = createRenderer(canvas);
  const playBtn = $("playBtn") as HTMLButtonElement;
  const modeEl = $("modeLabel");
  const timeEl = $("timeLabel");
  const beatEl = $("beatLabel");
  const seek = $("seekBar") as HTMLInputElement;
  const ytMount = $("ytMount");
  const hint = $("hint");

  fitCanvas(canvas);
  window.addEventListener("resize", () => fitCanvas(canvas));

  const q = params();
  const forceViz = q.get("visualizer") === "1" || q.get("capture") === "1";
  const startAt = Math.max(0, Number(q.get("t") || 0) || 0);
  const autoplay = q.get("autoplay") === "1" || q.get("capture") === "1";

  let clock: Clock = createVisualizerClock(production.duration, startAt);
  modeEl.textContent = "VISUALIZER";

  if (!forceViz) {
    try {
      clock.destroy();
      clock = await createYouTubeClock(
        ytMount,
        production.youtubeId,
        production.duration
      );
      modeEl.textContent = "YOUTUBE";
      hint.textContent =
        "YouTube plays On My Mind. If the embed is blocked, the visualizer clock still runs the picture.";
    } catch {
      clock = createVisualizerClock(production.duration, startAt);
      modeEl.textContent = "VISUALIZER";
      ytMount.hidden = true;
      hint.textContent =
        "YouTube embed unavailable — visualizer clock is driving the SpriteX picture. Open the track link to hear the song.";
    }
  } else {
    ytMount.hidden = true;
    hint.textContent =
      "Visualizer mode: beat-synced picture without the embed. Use PLAY WITH YOUTUBE for the track.";
  }

  if (startAt > 0) clock.seek(startAt);

  let last = performance.now();
  let flash = 0;
  let lastScene = "";
  let seeking = false;

  const arcade = {
    title: project.arcade?.title || "ON MY MIND",
    artist: project.arcade?.artist || "EDWIN ROBINSON II",
  };

  function setPlayingUi(on: boolean) {
    playBtn.textContent = on ? "PAUSE" : "PLAY";
    playBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function switchToVisualizer(reason: string) {
    const t = clock.time();
    clock.destroy();
    clock = createVisualizerClock(production.duration, t);
    modeEl.textContent = "VISUALIZER";
    hint.textContent = reason;
    void clock.play();
    setPlayingUi(true);
  }

  async function ensureYouTubeAdvances() {
    if (clock.mode !== "youtube") return;
    const before = clock.time();
    await new Promise((r) => setTimeout(r, 2200));
    if (clock.mode === "youtube" && clock.time() <= before + 0.05) {
      switchToVisualizer(
        "YouTube embed is blocked here — visualizer clock is driving the SpriteX picture. Open the track link to hear the song."
      );
    }
  }

  async function togglePlay() {
    if (clock.playing()) {
      clock.pause();
      setPlayingUi(false);
    } else {
      await clock.play();
      setPlayingUi(true);
      void ensureYouTubeAdvances();
    }
  }

  playBtn.addEventListener("click", () => {
    void togglePlay();
  });
  $("vizBtn").addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.set("visualizer", "1");
    url.searchParams.set("autoplay", "1");
    window.location.href = url.toString();
  });
  $("ytBtn").addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("visualizer");
    url.searchParams.delete("capture");
    window.location.href = url.toString();
  });

  seek.max = String(production.duration);
  seek.addEventListener("input", () => {
    seeking = true;
    clock.seek(Number(seek.value));
  });
  seek.addEventListener("change", () => {
    seeking = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      void togglePlay();
    }
    if (e.key === "ArrowRight") clock.seek(clock.time() + 5);
    if (e.key === "ArrowLeft") clock.seek(Math.max(0, clock.time() - 5));
  });

  if (autoplay) {
    try {
      await clock.play();
      setPlayingUi(true);
      void ensureYouTubeAdvances();
    } catch {
      setPlayingUi(false);
    }
  }

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = clock.time();
    const beat = beatAt(production, t);
    const beatFrac = beat - Math.floor(beat);
    const beatPulse = Math.pow(1 - beatFrac, 3);
    const barPulse =
      Math.floor(beat) % production.beatsPerBar === 0 ? beatPulse : beatPulse * 0.4;
    const scene = sceneAt(production.events, t);
    if (scene !== lastScene) {
      flash = 1;
      lastScene = scene;
    }
    flash = Math.max(0, flash - dt * 2.4);
    const cue = cueAt(production.cues, t);
    const energy = 0.35 + 0.4 * beatPulse + (scene === "vortex" || scene === "drift" ? 0.25 : 0);

    renderFrame(
      renderer,
      {
        t,
        dt,
        beat,
        beatPulse,
        barPulse,
        scene,
        cue: cue?.text || "",
        energy,
        flash,
      },
      arcade
    );

    if (!seeking) seek.value = String(t);
    timeEl.textContent = `${fmt(t)} / ${fmt(production.duration)}`;
    beatEl.textContent = `BEAT ${beat.toFixed(2)}`;
    if (clock.mode === "visualizer" && clock.playing() !== (playBtn.textContent === "PAUSE")) {
      setPlayingUi(clock.playing());
    }
    if (t >= production.duration - 0.05 && clock.playing()) {
      clock.pause();
      setPlayingUi(false);
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

boot().catch((err) => {
  const hint = document.getElementById("hint");
  if (hint) hint.textContent = String(err?.message || err);
  console.error(err);
});
