#!/usr/bin/env node
/**
 * Checks for the spriteX MCP servers:
 *   - Streamable HTTP entry point (auth, initialize, tools/list, 405, health)
 *   - stdio entry point still loads cleanly
 *
 * Usage: node scripts/test-mcp-http.mjs
 */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { listenMcpHttpServer, resolveAuthConfig } from "../mcp/http.mjs";
import { createServer } from "../mcp/create-server.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TOKEN = "test-spritex-mcp-token";

const EXPECTED_TOOLS = [
  "spritex_list_games",
  "spritex_list_atlases",
  "spritex_list_frames",
  "spritex_download_atlas",
  "spritex_extract_frames",
  "spritex_optimize_game_atlas",
  "spritex_get_usage_report",
  "spritex_list_fonts",
  "spritex_get_font",
];

function mcpHeaders(token) {
  const headers = {
    accept: "application/json, text/event-stream",
    "content-type": "application/json",
  };
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}

async function postMcp(baseUrl, body, token) {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: "POST",
    headers: mcpHeaders(token),
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { res, json };
}

assert.throws(() => resolveAuthConfig({}), /SPRITEX_MCP_TOKEN is required/);
assert.deepEqual(resolveAuthConfig({ SPRITEX_MCP_ALLOW_UNAUTHENTICATED: "1" }), {
  token: null,
  allowUnauthenticated: true,
});

const factory = createServer();
assert.equal(typeof factory.connect, "function");
await factory.close();

const { server, port } = await listenMcpHttpServer({
  host: "127.0.0.1",
  port: 0,
  auth: { token: TOKEN, allowUnauthenticated: false },
});
const baseUrl = `http://127.0.0.1:${port}`;

try {
  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  const healthBody = await health.json();
  assert.equal(healthBody.ok, true);

  const missing = await postMcp(baseUrl, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "spritex-http-test", version: "1.0.0" },
    },
  });
  assert.equal(missing.res.status, 401);

  const wrong = await postMcp(
    baseUrl,
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "spritex-http-test", version: "1.0.0" },
      },
    },
    "wrong-token"
  );
  assert.equal(wrong.res.status, 401);

  const init = await postMcp(
    baseUrl,
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "spritex-http-test", version: "1.0.0" },
      },
    },
    TOKEN
  );
  assert.equal(init.res.status, 200, `initialize status ${init.res.status}: ${JSON.stringify(init.json)}`);
  assert.equal(init.json?.jsonrpc, "2.0");
  assert.equal(init.json?.id, 1);
  assert.equal(init.json?.result?.serverInfo?.name, "spritex");
  assert.ok(init.json?.result?.capabilities?.tools, "initialize should advertise tools");

  const listed = await postMcp(
    baseUrl,
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    TOKEN
  );
  assert.equal(listed.res.status, 200, `tools/list status ${listed.res.status}: ${JSON.stringify(listed.json)}`);
  const toolNames = (listed.json?.result?.tools ?? []).map((tool) => tool.name).sort();
  assert.deepEqual(toolNames, [...EXPECTED_TOOLS].sort());

  for (const method of ["GET", "DELETE"]) {
    const res = await fetch(`${baseUrl}/mcp`, {
      method,
      headers: { authorization: `Bearer ${TOKEN}` },
    });
    assert.equal(res.status, 405, `${method} /mcp should be 405`);
    assert.equal(res.headers.get("allow"), "POST");
  }
} finally {
  server.close();
  await once(server, "close");
}

await new Promise((resolvePromise, reject) => {
  const child = spawn(process.execPath, [resolve(root, "mcp/server.mjs")], {
    cwd: root,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stderr = "";
  let stdout = "";
  const timer = setTimeout(() => {
    child.kill("SIGTERM");
    reject(new Error(`stdio MCP server did not start: ${stderr || stdout}`));
  }, 8000);

  child.stderr.on("data", (chunk) => {
    stderr += chunk;
    if (stderr.includes("spritex MCP server running on stdio")) {
      child.stdin.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo: { name: "spritex-stdio-test", version: "1.0.0" },
          },
        }) + "\n"
      );
    }
  });
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
    if (stdout.includes("\n")) {
      clearTimeout(timer);
      try {
        const message = JSON.parse(stdout.trim().split("\n")[0]);
        assert.equal(message.result?.serverInfo?.name, "spritex");
        child.kill("SIGTERM");
        resolvePromise();
      } catch (error) {
        child.kill("SIGTERM");
        reject(error);
      }
    }
  });
  child.on("error", (error) => {
    clearTimeout(timer);
    reject(error);
  });
  child.on("exit", (code, signal) => {
    if (signal === "SIGTERM") return;
    if (code && code !== 0) {
      clearTimeout(timer);
      reject(new Error(`stdio MCP server exited ${code}: ${stderr}`));
    }
  });
});

await new Promise((resolvePromise, reject) => {
  const child = spawn(process.execPath, [resolve(root, "mcp/http.mjs")], {
    cwd: root,
    env: { ...process.env, SPRITEX_MCP_TOKEN: "", SPRITEX_MCP_ALLOW_UNAUTHENTICATED: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  child.on("exit", (code) => {
    try {
      assert.notEqual(code, 0);
      assert.match(stderr, /SPRITEX_MCP_TOKEN is required/);
      resolvePromise();
    } catch (error) {
      reject(error);
    }
  });
  child.on("error", reject);
});

console.log("mcp http/stdio checks passed");
