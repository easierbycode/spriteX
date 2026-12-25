#!/usr/bin/env node
/**
 * Checks for the 90s Makeover SpriteX Remix: project schema, three faces,
 * phase coverage, HTML wiring, and cropped sprite assets.
 *
 * Usage: node scripts/test-remix-90s.mjs
 */

import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const bundled = await build({
  entryPoints: [resolve(root, "src/remix/project.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
});
const projectMod = await import(
  `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`
);

const raw = JSON.parse(await readFile(resolve(root, "assets/remix/remix-90s.json"), "utf8"));
const project = projectMod.assertProject(raw);

assert.equal(project.bpm, 144);
assert.equal(project.duration, 72);
assert.equal(project.faces.length, 3);
assert.deepEqual(
  project.faces.map((f) => f.id),
  ["before", "makeover", "final"]
);
assert.equal(projectMod.phaseAt(project, 0).id, "before");
assert.equal(projectMod.phaseAt(project, 16).id, "makeover");
assert.equal(projectMod.phaseAt(project, 32).id, "final");
assert.equal(projectMod.phaseAt(project, 52).id, "trio");
assert.equal(projectMod.phaseAt(project, 0).callout, "WHO IS THIS?!");
assert.equal(projectMod.phaseAt(project, 20).callout, "90s MAKEOVER!");
assert.equal(projectMod.phaseAt(project, 40).callout, "BLOWOUT!");
assert.equal(projectMod.phaseAt(project, 60).callout, "FINAL LAP!");
assert.match(project.comment, /blowout is FIRE/);
assert.ok(Math.abs(projectMod.beatLen(project) - 60 / 144) < 1e-9);

const html = await readFile(resolve(root, "remix-90s.html"), "utf8");
assert.match(html, /assets\/remix-90s\.js/);
assert.match(html, /GROOVE ON/);
assert.match(html, /data-face="trio"/);

const index = await readFile(resolve(root, "index.html"), "utf8");
assert.match(index, /remix-90s\.html/);
assert.match(index, /REMIX 90s/);

for (const name of [
  "face-before.png",
  "face-makeover.png",
  "face-final.png",
  "win95-desktop.png",
  "flygal-comment.png",
]) {
  const info = await stat(resolve(root, "assets/remix", name));
  assert.ok(info.size > 10_000, `${name} looks too small`);
}

console.log("remix-90s checks passed");
