# spriteX — Claude Project Guide

## Project Overview
spriteX is a browser-based sprite atlas builder and manager for the Evil Invaders game engine. It uses Firebase Realtime Database (RTDB) to store atlas assets (PNG as base64, JSON metadata).

## Key Architecture
- **`src/main.ts`** — Browser UI entry point (atlas builder, sprite detection, animation preview)
- **`src/atlasManager.ts`** — Core atlas logic: Firebase CRUD, sprite detection, atlas packing, frame key encoding
- **`src/tilemapEditor.ts`** — TILEMAP tab: Tiled JSON map upload (map + tileset JSON + tileset PNG), layer rendering, tile/object editing, undo, RTDB tilemaps/* save/load
- **`src/gamepad.ts`** — App-wide gamepad support: virtual cursor, synthesized clicks, tab switching, tilemap grid-mode bindings
- **`src/fontView.ts`** — VIEW › FONT mode: font picker lists fonts only: published `fonts/*` families first, then atlases that are font sheets (a Font Builder config, or a name containing "font"); previews a bitmap font sheet (Font Builder RetroFont config or a plain atlas whose frame order is the glyph order) as sample text; slices glyphs from atlas frames or a fixed RetroFont grid, exports a RetroFont config / char→frame map
- **`src/firebase-config.ts`** — Firebase initialization and DB exports
- **`src/rtdbRoot.ts`** — `rtdbPath()`: puts the page's `window.__RTDB_ROOT__` in front of the catalog nodes (see below)
- **`src/phaser-plugin/spritexPlugin.ts`** — SpriteXPlugin: Phaser 3 global plugin (live asset loading from RTDB, runtime usage tracking, optimized atlas creation). Built to `dist/plugin/` (ESM + IIFE)
- **`scripts/download-atlas.mjs`** — CLI: download full atlas from RTDB
- **`scripts/extract-frames.mjs`** — CLI: extract subset of frames into new atlas PNG+JSON
- **`scripts/optimize-atlas.mjs`** — CLI: build a game's optimized atlas (only the assets it actually uses, from static game data + runtime usage reports)
- **`scripts/canvas-shim.mjs`** — Node.js canvas wrapper (@napi-rs/canvas)
- **`mcp/create-server.mjs`** — shared `createServer()` factory: list/download/extract atlas tools plus `spritex_optimize_game_atlas`, `spritex_get_usage_report` and the `/fonts` tools (`spritex_list_fonts`, `spritex_get_font`)
- **`mcp/server.mjs`** — stdio MCP entry point (registered via `.mcp.json`)
- **`mcp/http.mjs`** — Streamable HTTP MCP entry point (`POST /mcp`, Bearer `SPRITEX_MCP_TOKEN`); run with `npm run mcp:http`

## Firebase RTDB Structure
```
/atlases/{atlasName}/json  — Atlas JSON (may be stringified/double-encoded)
/atlases/{atlasName}/png   — Base64 PNG (may have data:image/png;base64, prefix)
/games/{gameName}/atlases/{atlasName}/  — Game-specific atlases (same shape)
/games/{gameName}/assetUsage/{texKey}/{frameKey}  — Runtime usage recorded by SpriteXPlugin (keys hex-encoded)
/characters/{id}/          — Character data with texture[] frame references
/sprites/{id}/             — Individual sprite images
/tilemaps/{name}/json      — Tiled map JSON (stringified)
/tilemaps/{name}/tileset   — External tileset JSON (stringified, optional)
/tilemaps/{name}/png       — Tileset image as data URL
/fonts/{family}/family     — The key repeated (a plain identifier: letters, digits, _ or -)
/fonts/{family}/png        — Glyph sheet as data URL (RetroFont grid, one cell per char in meta.chars order)
/fonts/{family}/json       — Phaser RetroFont config literal (a JS object literal string, NOT JSON)
/fonts/{family}/ttf        — TrueType traced from the sheet, base64 (no data: prefix)
/fonts/{family}/meta       — { cell:{w,h}, chars, charSet, glyphs, source, exportedAt }
```
- Font Builder still saves its sheets to `atlases/*` (png + RetroFont config as `json`); `/fonts/*` is the published form written by `scripts/export-font.mjs --publish`
- **The catalog can live under a root.** A page serving spriteX may set `window.__RTDB_ROOT__` before it loads (codemonkey.games/spriteX/ sets `"shmupX"`); then `characters`, `atlases`, `levels` and `levelAliases` are read and written under `<root>/` and everything else stays at the database root. Spell every browser path to those four as `rtdbPath(...)` from `src/rtdbRoot.ts`. With no root set (easierbycode.com/spriteX/) nothing moves. The CLI scripts, the MCP server and the Phaser plugin always use the root.

## Atlas JSON Format
Standard texture atlas format with:
- `frames` map: `{ "frameName": { frame: {x,y,w,h}, rotated, trimmed, spriteSourceSize, sourceSize } }`
- `meta`: `{ app, version, image, format, size: {w,h}, scale }`
- Frame keys may be hex-encoded (`k_` prefix) for Firebase RTDB compatibility
- **Two frame layouts exist.** Besides the hash map above, TexturePacker's
  "Phaser 3" export writes an array: `{ textures: [{ frames: [{ filename, frame, … }] }] }`
  (e.g. `evil_invaders_game_asset`). Never index `.frames` directly — read it via
  `getFrameEntries` / `listFrameNames` / `findFrameEntry` / `drawFrame` in
  `scripts/frame-keys.mjs`, or an array-form atlas reports its frames as `"0"`, `"1"`, …

## CLI Tools

### Download full atlas
```bash
node scripts/download-atlas.mjs --atlasName <name> [--gameName <name>] [--outDir <dir>] [--list]
```
- `--list` mode outputs frame names as JSON without saving files

### Extract specific frames
```bash
node scripts/extract-frames.mjs --atlasName <name> --frames "f1,f2,f3" [--gameName <name>] [--outDir <dir>] [--outName <name>] [--split]
```
- Fetches atlas from RTDB, extracts named frames, packs into new atlas
- Output: new PNG + JSON in outDir
- `--split` = one `<frameName>.png` per frame instead of a packed atlas, each restored to its
  untrimmed `sourceSize`

### Build a game's optimized atlas
```bash
node scripts/optimize-atlas.mjs --gameName <name> [--source static|usage|both] [--outDir <dir>] [--outName <name>] [--list] [--save] [--atlases "a,b"] [--no-scan]
```
- Used assets = the game's `texture[]` references in RTDB merged with runtime usage from `/games/{name}/assetUsage`
- Frames resolve against game atlases, hinted atlases, then a JSON-only scan of the whole catalog
- `--list` = dry-run report; `--save` publishes to `/games/{name}/atlases/{outName}`

### Export a Font Builder sheet as a TrueType font
```bash
node scripts/export-font.mjs (--atlasName <name> [--gameName <name>] | --fontName <name>) [--outDir <dir>] [--family <name>] [--no-files] [--publish [--source <text>]]
```
- Only for Font Builder records (json = a RetroFont config literal, PNG = the glyph grid); frame atlases are rejected
- Traces every opaque pixel of every cell into OpenType outlines (`opentype.js`), so the pixel font works anywhere a CSS `font-family` does — DOM, canvas, Phaser text styles
- One em = one cell width: at `font-size: 16px` a 16×12 sheet is pixel-exact, at 8px each glyph advances one 8 px cell; lowercase maps onto the uppercase glyphs
- Writes `<family>.ttf`, the sheet as `<family>.png` and the config as `<family>.retrofont.js` (default outDir `downloads/fonts`)
- `--fontName` = read an already-published `/fonts/{name}` record instead of an atlas (`--gameName` only applies to atlases)
- `--publish` = write `/fonts/{family}` (png + json + ttf + meta); `--source <text>` = provenance note kept as `meta.source`; `--no-files` = skip the local files (publish only)
- Example: `node scripts/export-font.mjs --atlasName athenaFont --publish --source "Dezaemon 2 disc GFONT.BIN font 0"`
- shmupX.github.io's game runtime ships `athenaFont` this way (`static/games/2028-ai/assets/fonts/`): Dezaemon 2's own 8×8 game font, published to `atlases/athenaFont` from the disc's `GFONT.BIN` (font 0, TEXT_SET1 order)

## Phaser Plugin (SpriteXPlugin)
`src/phaser-plugin/spritexPlugin.ts` → `dist/plugin/spritex-phaser-plugin.js` (ESM) and `.iife.js` (`window.SpriteXPlugin`). Zero deps; talks to RTDB over REST. Register as a Phaser global plugin with data `{ gameName, liveLoad, trackUsage, autoSaveUsage, useOptimizedAtlas }`:
- **Live loading**: `load.image(key)` / `load.spritesheet(key, null, frameConfig)` / `load.atlas(key)` without URLs fetch from RTDB (`/sprites`, `/atlases`, `/games/{g}/atlases`); `spritex://<rtdb-path>` URLs always intercept
- **Usage tracking**: records touched texture frames; `saveUsageReport()` PATCHes them to `/games/{g}/assetUsage` (hex-encoded keys)
- **Optimized atlas**: `createOptimizedAtlas({save, download})` packs used frames in-browser; `useOptimizedAtlas: true` boots from the saved optimized atlas and satisfies load calls from it (aliasing textures, no network)
- Needs the Phaser namespace: auto-detects `globalThis.Phaser`, or `SpriteXPlugin.install(Phaser)` / plugin data `{ phaser }`

## MCP Server
`mcp/create-server.mjs` registers the tools; `mcp/server.mjs` (stdio, `@modelcontextprotocol/sdk`) is the local entry point registered in `.mcp.json`. Tools: `spritex_list_games`, `spritex_list_atlases`, `spritex_list_frames`, `spritex_download_atlas`, `spritex_extract_frames` (`split` flag for one PNG per frame), `spritex_optimize_game_atlas` (the optimizer above; `list`/`save` flags), `spritex_get_usage_report`, `spritex_list_fonts` (meta + sizes only), `spritex_get_font` (`outDir` also writes the TTF, sheet PNG and RetroFont config).

Remote clients (Retool and others) use `mcp/http.mjs` (`npm run mcp:http`): Streamable HTTP on `POST /mcp` with `Authorization: Bearer $SPRITEX_MCP_TOKEN`. `GET /health` is the hosting probe. The HTTP server refuses to start without `SPRITEX_MCP_TOKEN` unless `SPRITEX_MCP_ALLOW_UNAUTHENTICATED=1` is set for local development. See `README.md` for deploy and Retool connection steps.

## Music video
`on-my-mind.html` is a SpriteX music video for "On My Mind" by Edwin Robinson II (`M6_MOTW8BCg`). It plays a pixel canvas of blue night, a '96 E36 M3 in Dakar Yellow, and white swirls, driven by a project JSON in the SpriteX MV shape (`assets/music-video/on-my-mind.json`: bpm, lanes, arcade). YouTube IFrame supplies the track; `?visualizer=1` runs the beat clock if the embed is blocked. Open `dist/on-my-mind.html` after `npm run build`, or the workbench header link **ON MY MIND**.

## SpriteX Remix
`remix-90s.html` is a playable SpriteX Remix: a 144 BPM synthwave battle with a left-side pixel challenger crew and a right-side opponent built from three cropped 1990s Makeover faces (`assets/remix/face-before.png`, `face-makeover.png`, `face-final.png`). Phases run BEFORE → 90s MAKEOVER → FINAL FORM (Win95 desktop + Fly_Gal_96 comment) → TRIO / FINAL LAP. A built-in WebAudio groove plays out of the box. Open `dist/remix-90s.html` after `npm run build`, or the workbench header link **REMIX 90s**. `?autoplay=1&phase=trio` jumps into a phase; `?capture=1` freezes looping for screenshots.

## Build
```bash
npm run build        # esbuild (app + plugin + music video + remix) + copy static assets
npm run build:web    # app esbuild only
npm run build:plugin # Phaser plugin only → dist/plugin/
npm run build:mv     # On My Mind music video → dist/assets/music-video.js
npm run build:remix  # 90s Makeover SpriteX Remix → dist/assets/remix-90s.js
```

## Common Tasks
- List all atlases: `curl -s "https://evil-invaders-default-rtdb.firebaseio.com/atlases.json?shallow=true"`
- List frames: `npm run download:atlas -- --atlasName <name> --list`
- Download atlas: `npm run download:atlas -- --atlasName <name>`
- Extract frames: `npm run extract:frames -- --atlasName <name> --frames "f1,f2"`
