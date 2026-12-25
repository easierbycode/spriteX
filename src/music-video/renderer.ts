import { PAL } from "./palette";
import { drawE36Front, drawE36Rear, drawE36Side, glowRect } from "./sprites";
import {
  SwirlField,
  burst,
  createSwirlField,
  drawSwirls,
  drawVortex,
  stepSwirls,
} from "./swirls";

export const VIEW_W = 640;
export const VIEW_H = 360;

export type FrameState = {
  t: number;
  dt: number;
  beat: number;
  beatPulse: number;
  barPulse: number;
  scene: string;
  cue: string;
  energy: number;
  flash: number;
};

export type Renderer = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  field: SwirlField;
  lastScene: string;
};

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable.");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx, field: createSwirlField(), lastScene: "" };
}

function fillSky(ctx: CanvasRenderingContext2D, t: number, energy: number) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, "#01060F");
  g.addColorStop(0.4, PAL.night);
  g.addColorStop(0.75, PAL.deep);
  g.addColorStop(1, "#03101F");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // moon
  ctx.fillStyle = PAL.ice;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(540, 52, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAL.night;
  ctx.beginPath();
  ctx.arc(548, 48, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = PAL.glow;
  for (let i = 0; i < 42; i++) {
    const x = (i * 73 + Math.floor(t * 4)) % VIEW_W;
    const y = 10 + ((i * 29) % 110);
    ctx.globalAlpha = 0.25 + ((i * 11) % 10) / 24;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;

  // distant blue skyline
  ctx.fillStyle = "#061A33";
  for (let i = 0; i < 16; i++) {
    const x = i * 42;
    const h = 28 + ((i * 17) % 36);
    ctx.fillRect(x, 168 - h, 28, h);
    ctx.fillStyle = PAL.dakar;
    ctx.globalAlpha = 0.35;
    if (i % 3 === 0) ctx.fillRect(x + 8, 176 - h, 3, 3);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#061A33";
  }

  ctx.fillStyle = PAL.mid;
  ctx.globalAlpha = 0.12 + energy * 0.08;
  ctx.beginPath();
  ctx.ellipse(VIEW_W * 0.5, 70, 220, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  t: number,
  horizon: number,
  speed: number
) {
  ctx.fillStyle = "#07111E";
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(0, horizon, VIEW_W, 3);

  const scroll = (t * speed) % 36;
  ctx.fillStyle = PAL.dakarHi;
  for (let i = -1; i < 22; i++) {
    ctx.fillRect(i * 36 - scroll, horizon + 58, 18, 3);
  }
  ctx.fillStyle = PAL.white;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 10; i++) {
    const y = horizon + 10 + i * 12;
    const w = 50 + i * 28;
    ctx.fillRect(VIEW_W / 2 - w / 2, y, w, 1);
  }
  ctx.globalAlpha = 1;
}

function bob(t: number, beatPulse: number) {
  return Math.round(Math.sin(t * 8) * 1 + beatPulse * 2);
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  state: FrameState,
  title: string,
  artist: string
) {
  ctx.fillStyle = PAL.ice;
  ctx.font = "10px monospace";
  ctx.fillText("SPRITEX", 12, 16);
  ctx.fillStyle = PAL.dakarHi;
  ctx.fillText(title, 12, 30);
  ctx.fillStyle = PAL.mist;
  ctx.fillText(artist, 12, 44);

  ctx.fillStyle = PAL.dakar;
  ctx.fillRect(0, VIEW_H - 4, Math.round((state.t / 237) * VIEW_W), 4);

  if (state.cue) {
    ctx.font = "12px monospace";
    const tw = ctx.measureText(state.cue).width;
    const x = Math.round((VIEW_W - tw) / 2);
    ctx.fillStyle = "rgba(2,8,20,.72)";
    ctx.fillRect(x - 8, VIEW_H - 36, tw + 16, 18);
    ctx.fillStyle = PAL.white;
    ctx.fillText(state.cue, x, VIEW_H - 23);
  }
}

function sceneIntro(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t, s.energy);
  drawVortex(ctx, VIEW_W / 2, VIEW_H / 2 + 16, s.t, 0.45 + s.energy, s.beatPulse);
  const y = 168 + bob(s.t, s.beatPulse);
  drawE36Front(ctx, 220, y, 2);
  ctx.fillStyle = PAL.dakarHi;
  ctx.font = "22px monospace";
  const title = "ON MY MIND";
  ctx.fillText(title, Math.round((VIEW_W - ctx.measureText(title).width) / 2), 58);
  ctx.fillStyle = PAL.white;
  ctx.font = "11px monospace";
  const sub = "BLUE   ·   '96 M3 DAKAR YELLOW   ·   WHITE SWIRLS";
  ctx.fillText(sub, Math.round((VIEW_W - ctx.measureText(sub).width) / 2), 80);
}

function sceneHighway(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t, s.energy);
  drawRoad(ctx, s.t, 188, 110 + s.energy * 50);
  const x = 150 + Math.sin(s.t * 0.7) * 24;
  const y = 196 + bob(s.t, s.beatPulse);
  glowRect(ctx, x + 150, y + 22, 28, 14, PAL.angel, 0.4 + s.beatPulse * 0.35);
  drawE36Side(ctx, x, y, 2);
  ctx.fillStyle = PAL.white;
  ctx.globalAlpha = 0.3 + s.beatPulse * 0.35;
  ctx.fillRect(x - 36, y + 52, 34, 4);
  ctx.fillRect(x - 58, y + 48, 22, 3);
  ctx.globalAlpha = 1;
}

function sceneDrift(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t, s.energy + 0.2);
  ctx.fillStyle = "#07111E";
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, 250, 260, 86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAL.white;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, 250, 190, 58, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const ang = s.t * 0.85;
  const cx = VIEW_W / 2 + Math.cos(ang) * 120;
  const cy = 214 + Math.sin(ang) * 34;
  const flip = Math.cos(ang) < 0;
  drawE36Side(ctx, cx - 96, cy + bob(s.t, s.beatPulse), 2, flip);
  if (s.beatPulse > 0.65) burst(r.field, cx, cy + 40, 12, s.energy);
}

function sceneCluster(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t * 0.4, s.energy);
  ctx.fillStyle = "#05080E";
  ctx.fillRect(48, 40, VIEW_W - 96, VIEW_H - 88);
  ctx.strokeStyle = PAL.dakar;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 40, VIEW_W - 96, VIEW_H - 88);

  const gauges = [
    { x: 180, label: "RPM", v: 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(s.t * 2.2)) },
    { x: 320, label: "KM/H", v: 0.4 + 0.45 * (0.5 + 0.5 * Math.sin(s.t * 1.4 + 1)) },
    { x: 460, label: "TEMP", v: 0.55 + 0.1 * Math.sin(s.t) },
  ];
  for (const g of gauges) {
    ctx.strokeStyle = PAL.ice;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, 168, 54, Math.PI * 0.75, Math.PI * 2.25);
    ctx.stroke();
    ctx.strokeStyle = PAL.dakarHi;
    ctx.beginPath();
    ctx.arc(g.x, 168, 54, Math.PI * 0.75, Math.PI * 0.75 + g.v * Math.PI * 1.5);
    ctx.stroke();
    const a = Math.PI * 0.75 + g.v * Math.PI * 1.5;
    ctx.strokeStyle = PAL.white;
    ctx.beginPath();
    ctx.moveTo(g.x, 168);
    ctx.lineTo(g.x + Math.cos(a) * 42, 168 + Math.sin(a) * 42);
    ctx.stroke();
    ctx.fillStyle = PAL.white;
    ctx.font = "11px monospace";
    ctx.fillText(g.label, g.x - 16, 240);
    ctx.fillStyle = PAL.dakar;
    ctx.fillRect(g.x - 3, 165, 6, 6);
  }
  ctx.fillStyle = PAL.angel;
  ctx.globalAlpha = 0.45 + s.beatPulse * 0.5;
  ctx.fillRect(78, 286, 22, 8);
  ctx.fillRect(VIEW_W - 100, 286, 22, 8);
  ctx.globalAlpha = 1;
}

function sceneAngel(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t, s.energy);
  const pulse = 0.35 + s.beatPulse * 0.5;
  ctx.strokeStyle = PAL.white;
  ctx.globalAlpha = 0.55 + pulse * 0.4;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(150, 150, 52 + s.beatPulse * 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(VIEW_W - 150, 150, 52 + s.beatPulse * 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAL.angel;
  ctx.beginPath();
  ctx.arc(150, 150, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(VIEW_W - 150, 150, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PAL.white;
  ctx.beginPath();
  ctx.arc(150, 150, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(VIEW_W - 150, 150, 8, 0, Math.PI * 2);
  ctx.fill();

  drawE36Front(ctx, 224, 196, 2);
}

function sceneVortex(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t, s.energy + 0.3);
  drawVortex(ctx, VIEW_W / 2, VIEW_H / 2 + 10, s.t * 1.3, 0.85 + s.energy, s.beatPulse);
  drawE36Rear(ctx, 224, 150 + bob(s.t, s.beatPulse), 2);
}

function sceneFinale(r: Renderer, s: FrameState) {
  const { ctx } = r;
  fillSky(ctx, s.t, s.energy);
  drawRoad(ctx, s.t, 210, 46);
  drawVortex(ctx, VIEW_W / 2, 130, s.t, 0.55, s.beatPulse);
  drawE36Side(ctx, 224, 214 + bob(s.t, s.beatPulse), 2);
  ctx.fillStyle = PAL.dakarHi;
  ctx.font = "20px monospace";
  const title = "ON MY MIND";
  ctx.fillText(title, Math.round((VIEW_W - ctx.measureText(title).width) / 2), 48);
}

export function renderFrame(
  r: Renderer,
  s: FrameState,
  arcade: { title: string; artist: string }
) {
  const { ctx } = r;
  ctx.imageSmoothingEnabled = false;
  if (s.scene !== r.lastScene) {
    burst(r.field, VIEW_W / 2, VIEW_H / 2, 24, s.energy + 0.4);
    r.lastScene = s.scene;
  }
  stepSwirls(r.field, s.dt, VIEW_W, VIEW_H, s.energy, s.beatPulse);

  switch (s.scene) {
    case "highway":
      sceneHighway(r, s);
      break;
    case "drift":
      sceneDrift(r, s);
      break;
    case "cluster":
      sceneCluster(r, s);
      break;
    case "angel":
      sceneAngel(r, s);
      break;
    case "vortex":
      sceneVortex(r, s);
      break;
    case "finale":
      sceneFinale(r, s);
      break;
    default:
      sceneIntro(r, s);
  }

  drawSwirls(ctx, r.field, VIEW_W, VIEW_H, s.energy, s.beatPulse);

  if (s.flash > 0) {
    ctx.fillStyle = PAL.white;
    ctx.globalAlpha = s.flash * 0.28;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, s, arcade.title, arcade.artist);
}
