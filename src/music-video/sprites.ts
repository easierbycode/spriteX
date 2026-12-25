import { PAL } from "./palette";

function p(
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

function wheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  p(ctx, cx - r, cy - r + 1, r * 2, r * 2 - 2, PAL.rubber);
  p(ctx, cx - r + 1, cy - r, r * 2 - 2, r * 2, PAL.rubber);
  p(ctx, cx - r + 2, cy - r + 2, r * 2 - 4, r * 2 - 4, PAL.black);
  p(ctx, cx - 2, cy - 2, 4, 4, PAL.chrome);
  p(ctx, cx - r + 3, cy - 1, r * 2 - 6, 2, PAL.chrome);
  p(ctx, cx - 1, cy - r + 3, 2, r * 2 - 6, PAL.chrome);
}

/**
 * Side-view '96 E36 M3, nose pointing right.
 * Origin is the rear bumper / ground line.
 */
export function drawE36Side(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flip = false
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(flip ? -scale : scale, scale);
  if (flip) ctx.translate(-96, 0);

  // shadow
  p(ctx, 6, 30, 84, 2, "rgba(0,0,0,.45)");

  // lower body / rocker
  p(ctx, 4, 20, 88, 8, PAL.dakarLo);
  p(ctx, 6, 18, 84, 8, PAL.dakar);
  // hood + cabin
  p(ctx, 10, 12, 70, 8, PAL.dakar);
  p(ctx, 18, 8, 42, 8, PAL.dakarHi);
  p(ctx, 22, 6, 30, 4, PAL.dakarHi);
  // roof
  p(ctx, 24, 4, 26, 4, PAL.dakar);
  p(ctx, 26, 3, 22, 2, PAL.dakarHi);

  // greenhouse glass with Hofmeister kink
  p(ctx, 26, 6, 12, 8, PAL.glass);
  p(ctx, 40, 6, 14, 8, PAL.glass);
  p(ctx, 38, 6, 2, 8, PAL.dakarLo);
  p(ctx, 50, 8, 4, 6, PAL.glass);
  p(ctx, 52, 10, 3, 4, PAL.dakar); // kink
  p(ctx, 24, 7, 2, 6, PAL.dakarShade);

  // windshield slope
  p(ctx, 54, 8, 8, 6, PAL.glass);
  p(ctx, 60, 11, 6, 4, PAL.glass);

  // nose / kidney
  p(ctx, 78, 14, 14, 8, PAL.dakar);
  p(ctx, 88, 16, 6, 6, PAL.dakarHi);
  p(ctx, 90, 17, 3, 4, PAL.black);
  p(ctx, 86, 17, 3, 4, PAL.black);
  p(ctx, 87, 18, 1, 2, PAL.chrome);
  p(ctx, 90, 18, 1, 2, PAL.chrome);

  // angel-eye headlamp
  p(ctx, 80, 15, 6, 5, PAL.black);
  p(ctx, 81, 16, 4, 3, PAL.angel);
  p(ctx, 82, 17, 2, 1, PAL.white);

  // tail lamp
  p(ctx, 4, 16, 5, 4, PAL.tail);
  p(ctx, 5, 17, 3, 2, "#FFD0C8");

  // M3 gill
  p(ctx, 68, 18, 6, 2, PAL.black);
  p(ctx, 69, 18, 1, 2, PAL.dakarShade);
  p(ctx, 71, 18, 1, 2, PAL.dakarShade);

  // mirrors
  p(ctx, 58, 12, 3, 2, PAL.dakarLo);

  // arches + wheels
  p(ctx, 14, 22, 16, 4, PAL.dakarShade);
  p(ctx, 66, 22, 16, 4, PAL.dakarShade);
  wheel(ctx, 22, 27, 6);
  wheel(ctx, 74, 27, 6);

  // quad pipes
  p(ctx, 6, 24, 2, 2, PAL.chrome);
  p(ctx, 9, 24, 2, 2, PAL.chrome);

  ctx.restore();
}

/** Front 3/4 hero with lit angel eyes. Origin top-left of the sprite box. */
export function drawE36Front(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  p(ctx, 14, 50, 68, 3, "rgba(0,0,0,.4)");

  // roof + greenhouse
  p(ctx, 30, 4, 36, 4, PAL.dakarHi);
  p(ctx, 26, 7, 44, 5, PAL.dakar);
  p(ctx, 28, 11, 40, 10, PAL.glass);
  p(ctx, 26, 12, 2, 8, PAL.dakarLo);
  p(ctx, 68, 12, 2, 8, PAL.dakarLo);

  // hood
  p(ctx, 20, 20, 56, 10, PAL.dakarHi);
  p(ctx, 16, 24, 64, 10, PAL.dakar);

  // bumper + valance
  p(ctx, 10, 32, 76, 14, PAL.dakar);
  p(ctx, 8, 36, 80, 10, PAL.dakarLo);
  p(ctx, 18, 40, 10, 4, PAL.black);
  p(ctx, 68, 40, 10, 4, PAL.black);

  // kidney grille
  p(ctx, 38, 28, 8, 10, PAL.black);
  p(ctx, 50, 28, 8, 10, PAL.black);
  p(ctx, 40, 30, 4, 6, PAL.chrome);
  p(ctx, 52, 30, 4, 6, PAL.chrome);
  p(ctx, 41, 31, 2, 4, PAL.black);
  p(ctx, 53, 31, 2, 4, PAL.black);

  // angel eyes
  const eye = (ex: number) => {
    p(ctx, ex, 26, 12, 10, PAL.black);
    p(ctx, ex + 1, 27, 10, 8, PAL.angel);
    p(ctx, ex + 3, 29, 6, 4, PAL.white);
    p(ctx, ex + 4, 30, 4, 2, PAL.dakarHi);
  };
  eye(16);
  eye(68);

  wheel(ctx, 18, 46, 6);
  wheel(ctx, 78, 46, 6);

  ctx.restore();
}

/** Rear 3/4 with L-tails and quad exhaust. */
export function drawE36Rear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  p(ctx, 10, 44, 76, 3, "rgba(0,0,0,.4)");
  p(ctx, 10, 30, 76, 14, PAL.dakarLo);
  p(ctx, 14, 26, 68, 14, PAL.dakar);
  p(ctx, 22, 12, 52, 16, PAL.glass);
  p(ctx, 26, 6, 44, 8, PAL.dakar);
  p(ctx, 30, 4, 36, 4, PAL.dakarHi);

  // L-shaped tails
  p(ctx, 12, 28, 16, 8, PAL.tail);
  p(ctx, 12, 28, 6, 12, PAL.tail);
  p(ctx, 68, 28, 16, 8, PAL.tail);
  p(ctx, 78, 28, 6, 12, PAL.tail);
  p(ctx, 16, 30, 8, 3, "#FFD0C8");
  p(ctx, 72, 30, 8, 3, "#FFD0C8");

  // plate + diffuser
  p(ctx, 38, 32, 20, 8, PAL.black);
  p(ctx, 40, 34, 16, 4, PAL.chrome);
  p(ctx, 28, 40, 4, 3, PAL.chrome);
  p(ctx, 34, 40, 4, 3, PAL.chrome);
  p(ctx, 58, 40, 4, 3, PAL.chrome);
  p(ctx, 64, 40, 4, 3, PAL.chrome);

  wheel(ctx, 18, 42, 6);
  wheel(ctx, 78, 42, 6);
  ctx.restore();
}

export function glowRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.restore();
}
