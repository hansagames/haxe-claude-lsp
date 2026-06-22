// Validates the NATIVE lspServers config path end-to-end: it launches the
// server through the plugin launcher and replays exactly what Claude Code's
// LSP client does using the values from .claude-plugin/plugin.json
// (initializationOptions + settings), then opens the fixture and checks the
// known diagnostic appears. If this passes, the native plugin will work.
const { spawn, execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const ROOT = path.resolve(__dirname, "..");
const FIXTURE = path.join(ROOT, "test", "fixtures", "sample-project");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"))).lspServers.haxe;
const DEBUG = !!process.env.SMOKE_DEBUG;

// Needs haxe-language-server. Skip gracefully if unavailable (e.g. CI).
try {
  const which = execSync(`node ${path.join(ROOT, "scripts", "haxe-lsp-launch.js")} --which`, { encoding: "utf8" }).trim();
  if (!which || which === "(not found)") throw new Error("not found");
} catch (_) {
  console.log("SKIP  haxe-language-server not found — skipping native LSP smoke.");
  process.exit(0);
}

const srv = spawn("node", [path.join(ROOT, "scripts", "haxe-lsp-launch.js")], {
  cwd: FIXTURE,
  stdio: ["pipe", "pipe", DEBUG ? "inherit" : "ignore"],
});

// --- LSP Content-Length framing ---
let buf = Buffer.alloc(0);
let need = -1;
const notifyHandlers = {};
srv.stdout.on("data", (chunk) => {
  buf = Buffer.concat([buf, chunk]);
  for (;;) {
    if (need < 0) {
      const i = buf.indexOf("\r\n\r\n");
      if (i < 0) return;
      const header = buf.slice(0, i).toString("ascii");
      const m = /content-length:\s*(\d+)/i.exec(header);
      need = m ? parseInt(m[1], 10) : 0;
      buf = buf.slice(i + 4);
    }
    if (buf.length < need) return;
    const msg = JSON.parse(buf.slice(0, need).toString("utf8"));
    buf = buf.slice(need);
    need = -1;
    if (msg.method && notifyHandlers[msg.method]) notifyHandlers[msg.method](msg.params);
    // Auto-answer server->client requests so startup doesn't stall.
    if (msg.id != null && msg.method) send({ jsonrpc: "2.0", id: msg.id, result: msg.method === "workspace/configuration" ? (msg.params.items || []).map(() => null) : null });
  }
});
function send(obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  srv.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
  srv.stdin.write(body);
}
const uri = (p) => "file://" + p;

(async () => {
  let connected = false;
  const diagnostics = {};
  notifyHandlers["window/logMessage"] = (p) => { if (p && /Haxe connected!/.test(p.message || "")) connected = true; };
  notifyHandlers["textDocument/publishDiagnostics"] = (p) => { diagnostics[p.uri] = p.diagnostics; };

  // initialize — using the EXACT initializationOptions from the plugin config.
  send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {
    processId: process.pid, rootUri: uri(FIXTURE), rootPath: FIXTURE,
    capabilities: { textDocument: { publishDiagnostics: {} } },
    initializationOptions: cfg.initializationOptions,
  }});
  await new Promise((r) => setTimeout(r, 300));
  send({ jsonrpc: "2.0", method: "initialized", params: {} });
  // didChangeConfiguration — using the EXACT settings from the plugin config.
  send({ jsonrpc: "2.0", method: "workspace/didChangeConfiguration", params: { settings: cfg.settings } });

  // Wait for the display server to connect.
  const start = Date.now();
  while (!connected && Date.now() - start < 20000) await new Promise((r) => setTimeout(r, 200));

  // Open the file and request global diagnostics.
  const mainFile = path.join(FIXTURE, "src", "Main.hx");
  send({ jsonrpc: "2.0", method: "textDocument/didOpen", params: { textDocument: { uri: uri(mainFile), languageId: "haxe", version: 1, text: fs.readFileSync(mainFile, "utf8") } } });
  send({ jsonrpc: "2.0", method: "haxe/runGlobalDiagnostics", params: {} });
  await new Promise((r) => setTimeout(r, 4000));

  srv.kill();

  const all = Object.entries(diagnostics).flatMap(([u, ds]) => (ds || []).map((d) => `${u} ${d.message}`));
  const ok = connected && all.some((s) => /Main\.hx/.test(s) && /String should be Int/.test(s));
  console.log("display server connected:", connected);
  console.log("diagnostics:", JSON.stringify(all, null, 2));
  console.log(ok ? "\nNATIVE LSP PATH PASS ✅" : "\nNATIVE LSP PATH FAIL ❌");
  process.exit(ok ? 0 : 1);
})();
