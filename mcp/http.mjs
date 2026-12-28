#!/usr/bin/env node
/**
 * spriteX MCP server (Streamable HTTP).
 *
 * Serves POST /mcp for remote MCP clients (Retool, etc.) using the same
 * tools as the stdio server. Stateless: a fresh McpServer + transport per
 * request, with JSON responses enabled so the endpoint works behind
 * standard hosts.
 *
 * Auth: Authorization: Bearer <SPRITEX_MCP_TOKEN>
 * Local-dev opt-out: SPRITEX_MCP_ALLOW_UNAUTHENTICATED=1 (never use in production)
 *
 *   SPRITEX_MCP_TOKEN=... npm run mcp:http
 */

import { createHash, timingSafeEqual } from "node:crypto";
import { createServer as createHttpServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./create-server.mjs";

export const DEFAULT_HOST = "0.0.0.0";
export const DEFAULT_PORT = 8787;

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

function isMainModule() {
  const entry = process.argv[1];
  if (!entry) return false;
  return path.resolve(entry) === fileURLToPath(import.meta.url);
}

function hashToken(value) {
  return createHash("sha256").update(String(value), "utf8").digest();
}

/** Timing-safe equality for bearer tokens (hashes first so length never leaks). */
export function tokensEqual(provided, expected) {
  return timingSafeEqual(hashToken(provided), hashToken(expected));
}

export function parseBearerToken(header) {
  if (typeof header !== "string") return null;
  const match = header.match(/^Bearer\s+(\S+)\s*$/i);
  return match ? match[1] : null;
}

/**
 * Read auth settings from the environment. Fails closed unless the explicit
 * local-dev opt-out is set and no token is configured.
 */
export function resolveAuthConfig(env = process.env) {
  const token = typeof env.SPRITEX_MCP_TOKEN === "string" ? env.SPRITEX_MCP_TOKEN.trim() : "";
  const allowUnauthenticated = env.SPRITEX_MCP_ALLOW_UNAUTHENTICATED === "1";
  if (!token && !allowUnauthenticated) {
    const error = new Error(
      "SPRITEX_MCP_TOKEN is required to start the HTTP MCP server. " +
        "Set SPRITEX_MCP_ALLOW_UNAUTHENTICATED=1 only for local development."
    );
    error.code = "SPRITEX_MCP_TOKEN_REQUIRED";
    throw error;
  }
  return {
    token: token || null,
    allowUnauthenticated: !token && allowUnauthenticated,
  };
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    ...JSON_HEADERS,
    "content-length": Buffer.byteLength(payload),
    ...extraHeaders,
  });
  res.end(payload);
}

function methodNotAllowed(res) {
  sendJson(
    res,
    405,
    {
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed." },
      id: null,
    },
    { allow: "POST" }
  );
}

function unauthorized(res) {
  sendJson(res, 401, { error: "Unauthorized" }, { "www-authenticate": "Bearer" });
}

function isAuthorized(req, auth) {
  if (auth.allowUnauthenticated) return true;
  const provided = parseBearerToken(req.headers.authorization);
  if (!provided || !auth.token) return false;
  return tokensEqual(provided, auth.token);
}

async function handleMcpPost(req, res) {
  const mcp = createServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  const close = () => {
    transport.close().catch(() => {});
    mcp.close().catch(() => {});
  };
  res.on("close", close);

  try {
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("MCP HTTP request failed:", error);
    if (!res.headersSent) {
      sendJson(res, 500, {
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null,
      });
    }
  }
}

export function createMcpHttpServer(options = {}) {
  const auth = options.auth ?? resolveAuthConfig(options.env ?? process.env);

  return createHttpServer((req, res) => {
    const host = req.headers.host ?? "localhost";
    let pathname;
    try {
      pathname = new URL(req.url ?? "/", `http://${host}`).pathname;
    } catch {
      sendJson(res, 400, { error: "Bad request" });
      return;
    }

    if (pathname === "/health") {
      if (req.method === "GET" || req.method === "HEAD") {
        if (req.method === "HEAD") {
          res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
          res.end();
          return;
        }
        sendJson(res, 200, { ok: true, service: "spritex-mcp" });
        return;
      }
      sendJson(res, 405, { error: "Method not allowed" }, { allow: "GET, HEAD" });
      return;
    }

    if (pathname !== "/mcp") {
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    if (!isAuthorized(req, auth)) {
      unauthorized(res);
      return;
    }

    if (req.method !== "POST") {
      methodNotAllowed(res);
      return;
    }

    handleMcpPost(req, res);
  });
}

export function listenMcpHttpServer(options = {}) {
  const env = options.env ?? process.env;
  const auth = options.auth ?? resolveAuthConfig(env);
  const host = options.host ?? env.HOST ?? DEFAULT_HOST;
  const port = Number(options.port ?? env.PORT ?? DEFAULT_PORT);
  const server = createMcpHttpServer({ auth });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      const address = server.address();
      resolve({ server, host, port: typeof address === "object" && address ? address.port : port, auth });
    });
  });
}

if (isMainModule()) {
  try {
    const { host, port, auth } = await listenMcpHttpServer();
    const mode = auth.allowUnauthenticated ? "unauthenticated (local-dev opt-out)" : "Bearer token";
    console.error(`spritex MCP HTTP server listening on http://${host}:${port}/mcp (${mode})`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
