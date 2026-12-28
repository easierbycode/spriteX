#!/usr/bin/env node
/**
 * spriteX MCP server (stdio).
 *
 * Exposes the spriteX / Evil Invaders Firebase atlas catalog to MCP clients.
 * Tool registrations live in mcp/create-server.mjs so the Streamable HTTP
 * entry point (mcp/http.mjs) can share the same server.
 *
 * Registered for this repo via .mcp.json; run manually with:
 *   node mcp/server.mjs
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./create-server.mjs";

export { createServer };

function isMainModule() {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(entry) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  const server = createServer();
  await server.connect(new StdioServerTransport());
  console.error("spritex MCP server running on stdio");
}
