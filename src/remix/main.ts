import { createClock, createGroove } from "./audio";
import {
  assertProject,
  beatAt,
  phaseAt,
  type FaceId,
  type RemixProject,
} from "./project";
import { createRenderer, loadFaces, renderFrame, VIEW_H, VIEW_W } from "./renderer";

const PROJECT_URL = "assets/remix/remix-90s.json";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

function params() {
  return new URLSearchParams(window.location.search);
}

function fitCanvas(view: HTMLCanvasElement) {
  const scale = Math.max(
    1,
    Math.floor(Math.min(window.innerWidth / VIEW_W, (window.innerHeight - 150) / VIEW_H))
  );
  view.style.width = `${VIEW_W * scale}px`;
  view.style.height = `${VIEW_H * scale}px`;
}

async function loadProject(): Promise<RemixProject> {
  const res = await fetch(PROJECT_URL);
  if (!res.ok) throw new Error(`Could not load ${PROJECT_URL}`);
  return assertProject(await res.json());
}

async function boot() {
  const project = await loadProject();
  const images = await loadFaces();
  const canvas = $("stage") as HTMLCanvasElement;
  const renderer = createRenderer(canvas, images);
  const playBtn = $("playBtn") as HTMLButtonElement;
  const grooveBtn = $("grooveBtn") as HTMLButtonElement;
  const hint = $("hint");
  const timeEl = $("timeLabel");
  const beatEl = $("beatLabel");
  const phaseEl = $("phaseLabel");
  const seek = $("seekBar") as HTMLInputElement;

  fitCanvas(canvas);
  window.addEventListener("resize", () => fitCanvas(canvas));

  const q = params();
  const startAt = Math.max(0, Number(q.get("t") || 0) || 0);
  const autoplay = q.get("autoplay") === "1" || q.get("capture") === "1";
  const capture = q.get("capture") === "1";
  const phaseJump = q.get("phase");
  const faceJump = q.get("face");

  const clock = createClock(project.duration, startAt, !capture);
  const groove = createGroove(project.bpm);
  let faceLock: FaceId | "trio" | null = null;
  if (faceJump === "before" || faceJump === "makeover" || faceJump === "final" || faceJump === "trio") {
    faceLock = faceJump;
  }
  if (phaseJump) {
    const phase = project.phases.find((p) => p.id === phaseJump);
    if (phase) clock.seek(phase.start + 0.4);
  }

  seek.max = String(project.duration);

  function setPlayingUi(on: boolean) {
    playBtn.textContent = on ? "PAUSE" : "PLAY";
    playBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function setGrooveUi() {
    grooveBtn.textContent = groove.enabled() ? "GROOVE ON" : "GROOVE OFF";
    grooveBtn.setAttribute("aria-pressed", groove.enabled() ? "true" : "false");
  }

  async function togglePlay() {
    if (clock.playing()) {
      clock.pause();
      groove.stop();
      setPlayingUi(false);
    } else {
      clock.play();
      setPlayingUi(true);
      if (!capture) {
        try {
          await groove.start();
        } catch {
          hint.textContent = "Picture is running. Click PLAY again if the browser blocked audio.";
        }
      }
    }
  }

  playBtn.addEventListener("click", () => {
    void togglePlay();
  });
  grooveBtn.addEventListener("click", () => {
    groove.setEnabled(!groove.enabled());
    setGrooveUi();
  });

  for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>("[data-face]"))) {
    btn.addEventListener("click", () => {
      const id = btn.dataset.face;
      if (id === "auto") faceLock = null;
      else if (id === "before" || id === "makeover" || id === "final" || id === "trio") faceLock = id;
      hint.textContent =
        faceLock === null
          ? "AUTO follows the remix phases. Space toggles PLAY / PAUSE."
          : `Face lock: ${faceLock.toUpperCase()}. Hit AUTO to follow the phases again.`;
    });
  }

  seek.addEventListener("input", () => {
    clock.seek(Number(seek.value));
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      void togglePlay();
    }
    if (e.key === "1") faceLock = "before";
    if (e.key === "2") faceLock = "makeover";
    if (e.key === "3") faceLock = "final";
    if (e.key === "4") faceLock = "trio";
    if (e.key === "0") faceLock = null;
    if (e.key === "ArrowRight") clock.seek(clock.time() + 4);
    if (e.key === "ArrowLeft") clock.seek(clock.time() - 4);
  });

  setGrooveUi();
  if (autoplay) {
    clock.play();
    setPlayingUi(true);
    if (!capture) {
      try {
        await groove.start();
      } catch {
        /* autoplay audio may be blocked */
      }
    }
  }

  let last = performance.now();
  let frames = 0;

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frames++;
    const t = clock.time();
    const beat = beatAt(project, t);
    const beatFrac = beat - Math.floor(beat);
    const beatPulse = Math.pow(1 - beatFrac, 3);
    const barPulse =
      Math.floor(beat) % project.beatsPerBar === 0 ? beatPulse : beatPulse * 0.45;
    const phase = phaseAt(project, t);
    const energy = 0.4 + 0.35 * beatPulse + (phase.id === "trio" ? 0.25 : 0);
    const callout =
      faceLock && faceLock !== "trio"
        ? project.faces.find((f) => f.id === faceLock)?.callout || phase.callout
        : faceLock === "trio"
          ? "FINAL LAP!"
          : phase.callout;

    renderFrame(
      renderer,
      {
        t,
        dt,
        beat,
        beatPulse,
        barPulse,
        phase: phase.id,
        callout,
        faceLock,
        energy,
        frame: frames,
        grooveLevel: groove.level(),
      },
      project
    );

    seek.value = String(t);
    timeEl.textContent = `${t.toFixed(1)}s / ${project.duration}s`;
    beatEl.textContent = `BEAT ${beat.toFixed(2)}`;
    phaseEl.textContent = phase.id.toUpperCase();
    if (capture && frames >= 24) {
      document.title = "remix-ready";
      return;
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
