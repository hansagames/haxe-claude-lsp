#!/usr/bin/env node
// Launcher for haxe-language-server used by the native `lspServers` plugin
// config. A plugin config can only specify a static command, so this script:
//   1. discovers the server's bin/server.js at runtime, and
//   2. regenerates the project's display-args file (build.hxml or, for Lime,
//      `lime display`) so a single static config works for every project shape,
// then runs the server in-process (it reads/writes process.stdin/stdout, so
// requiring it hands over the LSP transport transparently).
//
// Run with `--which` to print the resolved server path and exit.
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { ensureDisplayHxml } = require("./lib/resolve-hxml");

function compareVersions(a, b) {
  const pa = a.split("."), pb = b.split(".");
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = parseInt(pa[i] || "0", 10) || 0;
    const nb = parseInt(pb[i] || "0", 10) || 0;
    if (na !== nb) return na - nb;
  }
  return 0;
}

function findBundledServer() {
  const extDir = path.join(os.homedir(), ".vscode", "extensions");
  if (!fs.existsSync(extDir)) return null;
  const prefix = "nadako.vshaxe-";
  let best = null, bestVersion = "";
  for (const entry of fs.readdirSync(extDir)) {
    if (!entry.startsWith(prefix)) continue;
    const serverJs = path.join(extDir, entry, "server", "bin", "server.js");
    if (!fs.existsSync(serverJs)) continue;
    const version = entry.slice(prefix.length);
    if (best === null || compareVersions(version, bestVersion) > 0) { best = serverJs; bestVersion = version; }
  }
  return best;
}

function resolveServer() {
  const override = process.env.HAXE_LANGUAGE_SERVER_PATH;
  if (override && fs.existsSync(override)) return override;
  return findBundledServer();
}

const serverPath = resolveServer();

if (process.argv.includes("--which")) {
  console.log(serverPath || "(not found)");
  process.exit(serverPath ? 0 : 1);
}

if (!serverPath) {
  process.stderr.write(
    "[haxe-claude-lsp] haxe-language-server not found.\n" +
      "Install the Haxe extension in VS Code, or set HAXE_LANGUAGE_SERVER_PATH to its bin/server.js.\n"
  );
  process.exit(1);
}

try {
  ensureDisplayHxml(process.cwd());
} catch (e) {
  process.stderr.write(`[haxe-claude-lsp] could not generate display args: ${e.message}\n`);
}

process.stderr.write(`[haxe-claude-lsp] launching ${serverPath}\n`);
require(serverPath);
