#!/usr/bin/env node
/**
 * Checks for the On My Mind SpriteX music-video project:
 * schema, YouTube id, palette, beat grid, scene coverage, and production cues.
 *
 * Usage: node scripts/test-music-video.mjs
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const bundled = await build({
  entryPoints: [resolve(root, "src/music-video/project.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
});
const projectMod = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`
);

const raw = JSON.parse(
  await readFile(resolve(root, "assets/music-video/on-my-mind.json"), "utf8")
);
const project = projectMod.assertProject(raw);

assert.equal(project.audio.youtubeId, "M6_MOTW8BCg");
assert.equal(project.duration, 237);
assert.equal(project.palette.dakar.toLowerCase(), "#f2c500");
assert.equal(project.palette.white.toLowerCase(), "#ffffff");
assert.match(project.palette.blue, /^#0/i);

const production = projectMod.toProduction(project);
assert.equal(production.youtubeId, "M6_MOTW8BCg");
assert.ok(production.cues.length >= 8, "expected title / scene cards");
assert.ok(production.events.some((e) => e.type === "scene"));

assert.equal(projectMod.beatAt(project, 0), 0);
assert.ok(Math.abs(projectMod.beatLen(project) - 60 / 90) < 1e-9);
assert.equal(projectMod.barBeat(project, 0), "1.1");
assert.equal(projectMod.sceneAt(production.events, 0), "intro");
assert.equal(projectMod.sceneAt(production.events, 20), "highway");
assert.equal(projectMod.sceneAt(production.events, 60), "drift");
assert.equal(projectMod.sceneAt(production.events, 100), "cluster");
assert.equal(projectMod.sceneAt(production.events, 140), "angel");
assert.equal(projectMod.sceneAt(production.events, 180), "vortex");
assert.equal(projectMod.sceneAt(production.events, 220), "finale");

const cue = projectMod.cueAt(production.cues, 1.5);
assert.equal(cue?.text, "ON MY MIND");

const html = await readFile(resolve(root, "on-my-mind.html"), "utf8");
assert.match(html, /assets\/music-video\.js/);
assert.match(html, /M6_MOTW8BCg/);

console.log("music-video checks passed");
