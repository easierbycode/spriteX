#!/usr/bin/env node
/**
 * Crop the three 1990s Makeover faces from the source collage and write
 * framed sprite PNGs plus Win95 props for the SpriteX Remix page.
 *
 * Usage:
 *   node scripts/extract-remix-faces.mjs [source.jpg]
 */

import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const outDir = resolve(root, "assets/remix");

const DEFAULT_SRC =
  "/home/ubuntu/.cursor/projects/agent-repos-spriteX/uploads/92d5dbcbbcaa3544aa41bdb6407a228ae4cac622c9c9cd297518530d145037e0_fb99.jpg";

const CROPS = {
  before: { x: 0, y: 110, w: 344, h: 390 },
  makeover: { x: 344, y: 110, w: 344, h: 433 },
  final: { x: 344, y: 639, w: 344, h: 465 },
  desktop: { x: 0, y: 639, w: 344, h: 465 },
  comment: { x: 8, y: 1396, w: 672, h: 140 },
};

function cropCanvas(img, box) {
  const c = createCanvas(box.w, box.h);
  const ctx = c.getContext("2d");
  ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return c;
}

function roundedMask(imageData, radius) {
  const { data, width: w, height: h } = imageData;
  const r = radius;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let dx = 0;
      let dy = 0;
      if (x < r && y < r) {
        dx = r - x;
        dy = r - y;
      } else if (x >= w - r && y < r) {
        dx = x - (w - r - 1);
        dy = r - y;
      } else if (x < r && y >= h - r) {
        dx = r - x;
        dy = y - (h - r - 1);
      } else if (x >= w - r && y >= h - r) {
        dx = x - (w - r - 1);
        dy = y - (h - r - 1);
      }
      if (dx || dy) {
        const d = Math.sqrt(dx * dx + dy * dy);
        const i = (y * w + x) * 4;
        if (d > r) data[i + 3] = 0;
        else if (d > r - 2) data[i + 3] = Math.round(data[i + 3] * ((r - d) / 2));
      }
    }
  }
}

function featherAlpha(imageData, radius = 1) {
  const { data, width: w, height: h } = imageData;
  const src = new Uint8ClampedArray(data);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] === 0) continue;
      let edge = false;
      for (let oy = -radius; oy <= radius && !edge; oy++) {
        for (let ox = -radius; ox <= radius; ox++) {
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h || src[(ny * w + nx) * 4 + 3] === 0) {
            edge = true;
            break;
          }
        }
      }
      if (!edge) continue;
      let opaque = 0;
      let total = 0;
      for (let oy = -radius; oy <= radius; oy++) {
        for (let ox = -radius; ox <= radius; ox++) {
          const nx = x + ox;
          const ny = y + oy;
          total++;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && src[(ny * w + nx) * 4 + 3] > 0) opaque++;
        }
      }
      data[i + 3] = Math.round(255 * (opaque / total));
    }
  }
}

function frameSprite(srcCanvas, kind) {
  const pad = 10;
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const ctx0 = srcCanvas.getContext("2d");
  const imageData = ctx0.getImageData(0, 0, w, h);
  roundedMask(imageData, 28);
  featherAlpha(imageData, 1);
  ctx0.putImageData(imageData, 0, 0);

  const out = createCanvas(w + pad * 2, h + pad * 2);
  const ctx = out.getContext("2d");
  ctx.clearRect(0, 0, out.width, out.height);

  // neon arcade plate
  ctx.fillStyle = kind === "before" ? "#1a2230" : kind === "makeover" ? "#2a1830" : "#10282c";
  roundRect(ctx, 2, 2, out.width - 4, out.height - 4, 32);
  ctx.fill();
  ctx.drawImage(srcCanvas, pad, pad);

  ctx.lineWidth = 4;
  ctx.strokeStyle = kind === "before" ? "#7ec8ff" : kind === "makeover" ? "#ff4fd8" : "#3dffd2";
  roundRect(ctx, 3, 3, out.width - 6, out.height - 6, 32);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#f6ff4a";
  roundRect(ctx, 7, 7, out.width - 14, out.height - 14, 28);
  ctx.stroke();

  // CRT scanlines over the portrait only
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, pad, pad, w, h, 28);
  ctx.clip();
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let y = pad; y < pad + h; y += 3) ctx.fillRect(pad, y, w, 1);
  ctx.restore();
  return out;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function writePng(canvas, name) {
  const buf = canvas.toBuffer("image/png");
  writeFileSync(resolve(outDir, name), buf);
  console.log(`wrote ${name} (${canvas.width}x${canvas.height}, ${buf.length} bytes)`);
}

async function main() {
  const src = resolve(process.argv[2] || DEFAULT_SRC);
  await mkdir(outDir, { recursive: true });
  const img = await loadImage(src);
  if (img.width !== 688 || img.height !== 1544) {
    console.warn(`unexpected source size ${img.width}x${img.height}; crops assume 688x1544`);
  }

  writePng(frameSprite(cropCanvas(img, CROPS.before), "before"), "face-before.png");
  writePng(frameSprite(cropCanvas(img, CROPS.makeover), "makeover"), "face-makeover.png");
  writePng(frameSprite(cropCanvas(img, CROPS.final), "final"), "face-final.png");
  writePng(cropCanvas(img, CROPS.desktop), "win95-desktop.png");
  writePng(cropCanvas(img, CROPS.comment), "flygal-comment.png");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
