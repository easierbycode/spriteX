import type { FaceId, PhaseId, RemixProject } from "./project";

export const VIEW_W = 960;
export const VIEW_H = 540;

export type FaceImages = {
  before: HTMLImageElement;
  makeover: HTMLImageElement;
  final: HTMLImageElement;
  desktop: HTMLImageElement;
  comment: HTMLImageElement;
};

export type FrameState = {
  t: number;
  dt: number;
  beat: number;
  beatPulse: number;
  barPulse: number;
  phase: PhaseId;
  callout: string;
  faceLock: FaceId | "trio" | null;
  energy: number;
  frame: number;
  grooveLevel: number;
};

export type Renderer = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  images: FaceImages;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

export async function loadFaces(): Promise<FaceImages> {
  const [before, makeover, final, desktop, comment] = await Promise.all([
    loadImage("assets/remix/face-before.png"),
    loadImage("assets/remix/face-makeover.png"),
    loadImage("assets/remix/face-final.png"),
    loadImage("assets/remix/win95-desktop.png"),
    loadImage("assets/remix/flygal-comment.png"),
  ]);
  return { before, makeover, final, desktop, comment };
}

export function createRenderer(canvas: HTMLCanvasElement, images: FaceImages): Renderer {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable.");
  ctx.imageSmoothingEnabled = true;
  return { canvas, ctx, images };
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawSky(ctx: CanvasRenderingContext2D, t: number, energy: number, desktop: HTMLImageElement) {
  const g = ctx.createLinearGradient(0, 0, 0, 330);
  g.addColorStop(0, "#050014");
  g.addColorStop(0.45, "#12082c");
  g.addColorStop(1, "#1a3a78");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, 330);

  ctx.globalAlpha = 0.28 + energy * 0.08;
  ctx.drawImage(desktop, 16, 78, 168, 210);
  ctx.globalAlpha = 1;

  // Windows-cloud puffs
  ctx.fillStyle = "rgba(186, 220, 255, 0.18)";
  for (let i = 0; i < 7; i++) {
    const x = ((i * 150 + t * 18) % (VIEW_W + 80)) - 40;
    const y = 58 + (i % 3) * 22;
    ctx.beginPath();
    ctx.ellipse(x, y, 46, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 28, y + 4, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#7ec8ff";
  for (let i = 0; i < 48; i++) {
    const x = (i * 97 + Math.floor(t * 6)) % VIEW_W;
    const y = 36 + ((i * 29) % 120);
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 20;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawSkyline(ctx: CanvasRenderingContext2D, beatPulse: number) {
  const base = 318;
  ctx.fillStyle = "#070716";
  const widths = [38, 52, 30, 64, 44, 28, 70, 36, 48, 58, 32, 66, 40, 50];
  let x = 0;
  for (let i = 0; i < widths.length; i++) {
    const w = widths[i];
    const h = 48 + ((i * 23) % 70);
    ctx.fillRect(x, base - h, w - 4, h);
    ctx.fillStyle = i % 2 === 0 ? "#19e6ff" : "#f6ff4a";
    ctx.globalAlpha = 0.35 + beatPulse * 0.45;
    for (let wy = base - h + 8; wy < base - 8; wy += 10) {
      for (let wx = x + 6; wx < x + w - 12; wx += 10) {
        if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 3, 4);
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#070716";
    x += w;
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, t: number, energy: number) {
  const horizon = 318;
  ctx.fillStyle = "#09061c";
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  ctx.strokeStyle = `rgba(80, 220, 255, ${0.35 + energy * 0.25})`;
  ctx.lineWidth = 1;
  const scroll = (t * 80) % 28;
  for (let i = 0; i < 16; i++) {
    const y = horizon + 8 + i * i * 0.85 + scroll * (i / 16);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW_W, y);
    ctx.stroke();
  }
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(VIEW_W / 2 + i * 18, horizon);
    ctx.lineTo(VIEW_W / 2 + i * 92, VIEW_H);
    ctx.stroke();
  }
  ctx.fillStyle = "#3df0ff";
  ctx.globalAlpha = 0.55;
  ctx.fillRect(0, horizon, VIEW_W, 2);
  ctx.globalAlpha = 1;
}

function drawFighter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  palette: { body: string; trim: string; skin: string },
  bob: number,
  kind: number
) {
  const yy = y + bob;
  const s = 2;
  const p = (dx: number, dy: number, w: number, h: number, color: string) =>
    px(ctx, x + dx * s, yy + dy * s, w * s, h * s, color);
  p(10, 46, 22, 3, "rgba(0,0,0,.4)");
  p(14, 18, 14, 16, palette.body);
  p(12, 32, 7, 16, palette.body);
  p(23, 32, 7, 16, palette.body);
  p(16, 8, 12, 12, palette.skin);
  p(15, 6, 14, 5, palette.trim);
  p(18, 12, 2, 2, "#1a1020");
  p(24, 12, 2, 2, "#1a1020");
  if (kind === 0) {
    p(4, 20, 10, 4, palette.trim);
    p(28, 18, 12, 4, palette.body);
    p(36, 16, 4, 8, "#f6ff4a");
  } else if (kind === 1) {
    p(8, 4, 6, 8, palette.trim);
    p(26, 4, 6, 8, palette.trim);
    p(10, 22, 22, 4, palette.trim);
  } else if (kind === 2) {
    p(12, 4, 18, 8, "#d9e2ef");
    p(18, 12, 6, 3, "#19e6ff");
    p(8, 22, 26, 8, "#9aa8b8");
  } else if (kind === 3) {
    p(10, 20, 22, 10, palette.trim);
    p(6, 22, 8, 4, palette.skin);
    p(30, 20, 10, 4, palette.body);
  } else {
    p(14, 20, 14, 12, palette.skin);
    p(8, 22, 8, 4, palette.skin);
    p(28, 22, 8, 4, palette.skin);
    p(16, 6, 12, 4, "#2a1a12");
  }
}

function drawChallengers(ctx: CanvasRenderingContext2D, t: number, beatPulse: number) {
  const bob = Math.round(Math.sin(t * 8) * 2 + beatPulse * 3);
  const crew = [
    { x: 28, pal: { body: "#e8f4ff", trim: "#19e6ff", skin: "#f0c7a0" }, kind: 0 },
    { x: 112, pal: { body: "#ff9a3c", trim: "#ffe14a", skin: "#ffbf7a" }, kind: 1 },
    { x: 196, pal: { body: "#c5d0dc", trim: "#7ec8ff", skin: "#dfe7f2" }, kind: 2 },
    { x: 280, pal: { body: "#ff4d6d", trim: "#ffd000", skin: "#f0c7a0" }, kind: 3 },
    { x: 364, pal: { body: "#3a2a22", trim: "#f6ff4a", skin: "#c68642" }, kind: 4 },
  ];
  crew.forEach((c, i) => {
    drawFighter(ctx, c.x, 368, c.pal, bob * (i % 2 === 0 ? 1 : -1), c.kind);
  });
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  h: number,
  pulse: number,
  glow: string
) {
  const scale = 1 + pulse * 0.045;
  const dw = (img.width / img.height) * h * scale;
  const dh = h * scale;
  const dx = x - dw / 2;
  const dy = y - dh / 2;
  ctx.save();
  ctx.shadowColor = glow;
  ctx.shadowBlur = 18 + pulse * 16;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function drawOpponent(
  r: Renderer,
  s: FrameState,
  project: RemixProject
) {
  const { ctx, images } = r;
  const bob = Math.sin(s.t * 3.2) * 8 + s.beatPulse * 10;
  const mode = s.faceLock || (s.phase === "trio" ? "trio" : s.phase);
  if (mode === "trio") {
    drawFace(ctx, images.before, 668, 198 + bob, 150, s.beatPulse, "#7ec8ff");
    drawFace(ctx, images.makeover, 790, 156 - bob * 0.6, 168, s.barPulse, "#ff4fd8");
    drawFace(ctx, images.final, 898, 214 + bob * 0.4, 156, s.beatPulse, "#3dffd2");
  } else {
    const img = images[mode];
    const glow = mode === "before" ? "#7ec8ff" : mode === "makeover" ? "#ff4fd8" : "#3dffd2";
    drawFace(ctx, img, 800, 214 + bob, 236, s.beatPulse, glow);
  }

  if (s.phase === "final" || s.phase === "trio" || mode === "final") {
    const fly = Math.sin(s.t * 1.7) * 10;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(images.desktop, 455, 86 + fly, 148, 198);
    ctx.strokeStyle = "#d0d0d0";
    ctx.lineWidth = 2;
    ctx.strokeRect(455, 86 + fly, 148, 198);
    ctx.restore();
    const pop = 0.9 + s.beatPulse * 0.12;
    ctx.save();
    ctx.translate(448, 300 + Math.sin(s.t * 2.4) * 6);
    ctx.scale(pop, pop);
    ctx.drawImage(images.comment, 0, 0, 292, 60);
    ctx.restore();
  }

  ctx.fillStyle = "#f6ff4a";
  ctx.font = "12px monospace";
  const label =
    mode === "trio"
      ? "OPPONENT  ·  TRIO FORMATION"
      : `OPPONENT  ·  ${project.faces.find((f) => f.id === mode)?.label || mode}`.toUpperCase();
  ctx.fillText(label, 640, 448);
}

function drawCallout(
  ctx: CanvasRenderingContext2D,
  text: string,
  pulse: number,
  shiftX = 0
) {
  ctx.font = "28px monospace";
  const tw = ctx.measureText(text).width;
  const x = Math.round((VIEW_W - tw) / 2 + shiftX);
  const y = 268;
  ctx.fillStyle = "rgba(8, 6, 0, 0.82)";
  ctx.fillRect(x - 16, y - 28, tw + 32, 40);
  ctx.strokeStyle = "#f6ff4a";
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 16, y - 28, tw + 32, 40);
  ctx.fillStyle = pulse > 0.55 ? "#fff7a8" : "#f6ff4a";
  ctx.fillText(text, x, y);
}

function drawBadges(ctx: CanvasRenderingContext2D, s: FrameState) {
  const lap =
    s.phase === "trio"
      ? "FINAL LAP"
      : s.phase === "final"
        ? "BLOWOUT"
        : s.phase === "makeover"
          ? "MAKEOVER"
          : "ROUND 1";
  ctx.fillStyle = "#041820";
  ctx.fillRect(12, 40, 108, 28);
  ctx.strokeStyle = "#19e6ff";
  ctx.strokeRect(12, 40, 108, 28);
  ctx.fillStyle = "#19e6ff";
  ctx.font = "13px monospace";
  ctx.fillText(lap, 24, 59);

  ctx.fillStyle = "#111";
  ctx.fillRect(VIEW_W - 78, 36, 64, 36);
  ctx.fillStyle = "#f6ff4a";
  ctx.font = "18px monospace";
  ctx.fillText("MTV", VIEW_W - 70, 54);
  ctx.fillStyle = "#ffffff";
  ctx.font = "8px monospace";
  ctx.fillText("PREMIERE", VIEW_W - 72, 66);
}

function drawHud(ctx: CanvasRenderingContext2D, s: FrameState, project: RemixProject) {
  px(ctx, 0, 0, VIEW_W, 28, "#050505");
  ctx.fillStyle = "#f6ff4a";
  ctx.font = "14px monospace";
  ctx.fillText(project.arcade.title, 12, 19);
  ctx.fillStyle = "#d7f7ff";
  ctx.font = "12px monospace";
  ctx.fillText(`BPM ${project.bpm}`, 168, 18);

  const beatInBar = Math.floor(s.beat) % project.beatsPerBar;
  for (let i = 0; i < project.beatsPerBar; i++) {
    px(ctx, 250 + i * 14, 10, 10, 10, i === beatInBar ? "#19e6ff" : "#334155");
  }

  const m = Math.floor(s.t / 60);
  const sec = Math.floor(s.t % 60);
  const stamp = `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  ctx.fillStyle = "#f6ff4a";
  ctx.fillText(`${stamp}  F${String(s.frame).padStart(5, "0")}`, VIEW_W - 168, 18);

  drawBadges(ctx, s);

  // spectrum
  const bars = 48;
  const baseY = VIEW_H - 8;
  for (let i = 0; i < bars; i++) {
    const n =
      8 +
      Math.abs(Math.sin(s.t * 6 + i * 0.45)) * 22 * (0.45 + s.energy) +
      s.grooveLevel * 28 +
      s.beatPulse * 10;
    const h = Math.min(34, n);
    const x = 16 + i * 19.4;
    const col = i < 8 || i > 40 ? "#ff4d4d" : i < 16 || i > 32 ? "#f6ff4a" : "#3dff7a";
    px(ctx, x, baseY - h, 12, h, col);
  }
  ctx.fillStyle = "#9ad7ff";
  ctx.font = "10px monospace";
  ctx.fillText("MTV WORLD PREMIERE  spriteX REMIX", 360, VIEW_H - 40);
}

export function renderFrame(r: Renderer, s: FrameState, project: RemixProject) {
  const { ctx } = r;
  ctx.imageSmoothingEnabled = true;
  drawSky(ctx, s.t, s.energy, r.images.desktop);
  drawSkyline(ctx, s.beatPulse);
  drawGrid(ctx, s.t, s.energy);
  drawChallengers(ctx, s.t, s.beatPulse);
  drawOpponent(r, s, project);
  const calloutShift = s.phase === "final" || s.phase === "trio" ? -90 : 0;
  drawCallout(ctx, s.callout, s.beatPulse, calloutShift);
  drawHud(ctx, s, project);

  if (s.beatPulse > 0.82) {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
