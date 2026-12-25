import { PAL } from "./palette";

export type Swirl = {
  x: number;
  y: number;
  a: number;
  r: number;
  spin: number;
  life: number;
  max: number;
  w: number;
  kind: "ribbon" | "vapor" | "arc" | "spark";
};

export type SwirlField = {
  items: Swirl[];
  ribbons: { phase: number; amp: number; y: number; speed: number }[];
};

export function createSwirlField(): SwirlField {
  const ribbons = [];
  for (let i = 0; i < 7; i++) {
    ribbons.push({
      phase: i * 0.9,
      amp: 18 + i * 6,
      y: 40 + i * 28,
      speed: 0.35 + i * 0.07,
    });
  }
  return { items: [], ribbons };
}

function spawn(field: SwirlField, w: number, h: number, energy: number) {
  const kindRoll = Math.random();
  const kind: Swirl["kind"] =
    kindRoll < 0.35 ? "vapor" : kindRoll < 0.6 ? "ribbon" : kindRoll < 0.85 ? "arc" : "spark";
  field.items.push({
    x: Math.random() * w,
    y: Math.random() * h,
    a: Math.random() * Math.PI * 2,
    r: 6 + Math.random() * 28 * (0.6 + energy),
    spin: (Math.random() - 0.5) * (1.4 + energy * 2),
    life: 0,
    max: 1.2 + Math.random() * 2.4,
    w: 1 + Math.floor(Math.random() * 2),
    kind,
  });
}

export function burst(field: SwirlField, x: number, y: number, n: number, energy: number) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    field.items.push({
      x,
      y,
      a,
      r: 4 + Math.random() * 10,
      spin: 2 + energy * 3,
      life: 0,
      max: 0.8 + Math.random() * 1.2,
      w: 1 + (i % 2),
      kind: i % 3 === 0 ? "spark" : "vapor",
    });
  }
}

export function stepSwirls(
  field: SwirlField,
  dt: number,
  w: number,
  h: number,
  energy: number,
  beatPulse: number
) {
  const want = 18 + Math.floor(energy * 28 + beatPulse * 12);
  while (field.items.length < want) spawn(field, w, h, energy);
  for (const s of field.items) {
    s.life += dt;
    s.a += s.spin * dt;
    if (s.kind === "vapor") {
      s.x += Math.cos(s.a) * (18 + energy * 30) * dt;
      s.y += Math.sin(s.a * 0.7) * 12 * dt - 8 * dt;
    } else if (s.kind === "ribbon") {
      s.x += (22 + energy * 40) * dt;
      s.y += Math.sin(s.a) * 20 * dt;
    } else if (s.kind === "arc") {
      s.r += 18 * dt;
      s.x += Math.cos(s.a) * 8 * dt;
      s.y += Math.sin(s.a) * 8 * dt;
    } else {
      s.x += Math.cos(s.a) * 50 * dt;
      s.y += Math.sin(s.a) * 50 * dt;
    }
  }
  field.items = field.items.filter(
    (s) => s.life < s.max && s.x > -40 && s.x < w + 40 && s.y > -40 && s.y < h + 40
  );
  for (const r of field.ribbons) r.phase += r.speed * dt * (1 + energy);
}

export function drawSwirls(
  ctx: CanvasRenderingContext2D,
  field: SwirlField,
  w: number,
  h: number,
  energy: number,
  beatPulse: number
) {
  ctx.save();
  ctx.lineCap = "square";
  for (const r of field.ribbons) {
    ctx.beginPath();
    ctx.strokeStyle = PAL.white;
    ctx.globalAlpha = 0.12 + energy * 0.16 + beatPulse * 0.12;
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 4) {
      const y =
        r.y +
        Math.sin(x * 0.02 + r.phase) * r.amp +
        Math.sin(x * 0.007 - r.phase * 1.4) * (r.amp * 0.45);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (const s of field.items) {
    const fade = 1 - s.life / s.max;
    ctx.globalAlpha = Math.max(0, fade) * (0.35 + energy * 0.4);
    ctx.strokeStyle = s.kind === "spark" ? PAL.mist : PAL.white;
    ctx.fillStyle = PAL.white;
    if (s.kind === "spark") {
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.w, s.w);
    } else if (s.kind === "arc") {
      ctx.beginPath();
      ctx.lineWidth = s.w;
      ctx.arc(s.x, s.y, s.r, s.a, s.a + 1.2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.lineWidth = s.w;
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(
        s.x + Math.cos(s.a) * s.r,
        s.y + Math.sin(s.a) * s.r,
        s.x + Math.cos(s.a + 0.8) * s.r * 1.4,
        s.y + Math.sin(s.a + 0.8) * s.r * 1.4
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawVortex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  energy: number,
  beatPulse: number
) {
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const spin = t * (0.6 + i * 0.04) + i;
    ctx.beginPath();
    ctx.strokeStyle = i % 3 === 0 ? PAL.mist : PAL.white;
    ctx.globalAlpha = 0.12 + energy * 0.18 + beatPulse * 0.1;
    ctx.lineWidth = 1 + (i % 2);
    for (let k = 0; k < 48; k++) {
      const u = k / 48;
      const rad = 8 + u * (70 + i * 6) * (0.8 + energy * 0.3);
      const a = spin + u * 6.2;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad * 0.62;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
