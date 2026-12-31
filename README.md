# spriteX

Browser-based sprite atlas builder and manager for the Evil Invaders game engine. Atlas assets live in Firebase Realtime Database.

## spriteX Visualizer

![spriteX Visualizer clip of I Love the Dough: the EVIL title card fading into synthwave spriteX dancers and an audio spectrum](assets/visualizer/spritex-visualizer-i-love-the-dough.gif)

The EVIL · SPRITEX VISUALIZER title card fades into a synthwave scene of spriteX dancers with an audio spectrum, set to “I Love the Dough” by The Notorious B.I.G. featuring Jay-Z and Angela Winbush.

## MCP servers

spriteX exposes catalog tools over MCP. Tool registrations live in `mcp/create-server.mjs` and are shared by both entry points.

### Local stdio (Cursor, Claude, etc.)

`.mcp.json` already registers the stdio server:

```bash
node mcp/server.mjs
```

### Remote Streamable HTTP (Retool and other HTTPS MCP clients)

The static GitHub Pages site cannot host MCP. Run the Node HTTP server on a host that terminates HTTPS (Render, Fly.io, or similar). Some tools write files to caller-supplied paths, and `spritex_optimize_game_atlas` can publish to Firebase, so the HTTP endpoint requires a bearer token.

```bash
export SPRITEX_MCP_TOKEN="$(openssl rand -hex 32)"
npm run mcp:http
```

Defaults: `HOST=0.0.0.0`, `PORT=8787`. Override with those env vars.

| Path | Method | Auth | Result |
| --- | --- | --- | --- |
| `/mcp` | `POST` | `Authorization: Bearer <SPRITEX_MCP_TOKEN>` | MCP JSON-RPC |
| `/mcp` | `GET`, `DELETE`, … | Bearer token | `405 Method Not Allowed` |
| `/health` | `GET` | none | `200` for hosting probes |

The process refuses to start if `SPRITEX_MCP_TOKEN` is unset. For local development only, set `SPRITEX_MCP_ALLOW_UNAUTHENTICATED=1`.

#### Deploy (Render or Fly)

1. Create a Node web service from this repo.
2. Install with `npm ci`. Start with `npm run mcp:http`.
3. Set `SPRITEX_MCP_TOKEN` to a long random secret. Leave `HOST`/`PORT` at the platform defaults (`PORT` is usually injected).
4. Point the platform health check at `GET /health`.
5. Serve the app over HTTPS. Do not put this process on GitHub Pages.

#### Connect in Retool

1. In Retool, create a new **MCP Server** resource ([docs](https://docs.retool.com/data-sources/guides/connect/mcp)).
2. **Server URL:** `https://<host>/mcp`
3. **Authentication:** Bearer Token — paste the same value as `SPRITEX_MCP_TOKEN`.
4. Click **Test connection**. A successful test lists the spriteX tools.

## Tests

```bash
npm test
```
