// Test runner. Covers:
//   1. diagnostics CLI on the plain Haxe fixture (always runs — needs only haxe)
//   2. diagnostics CLI on the Lime fixture (skips without OpenFL/Lime)
//   3. native LSP smoke (skips without haxe-language-server)
"use strict";
const { execFileSync, execSync } = require("child_process");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const node = process.execPath;
const DIAG = path.join(ROOT, "scripts", "haxe-diagnostics.js");

let failures = 0;
const result = (state, label, detail) => {
  console.log(`${state}  ${label}${detail ? "  ::  " + detail : ""}`);
  if (state === "FAIL") failures++;
};

function diagnose(projectRoot) {
  return execFileSync(node, [DIAG, projectRoot], { encoding: "utf8" });
}

// 1. Plain Haxe fixture — known error.
try {
  const out = diagnose(path.join(ROOT, "test", "fixtures", "sample-project"));
  const ok = /Main\.hx:15:\d+: error: String should be Int/.test(out);
  result(ok ? "PASS" : "FAIL", "diagnostics: sample-project known error", out.split("\n").slice(0, 2).join(" | "));
} catch (e) {
  result("FAIL", "diagnostics: sample-project", e.message);
}

// 2. Lime fixture — skip if Lime isn't installed.
let limeAvailable = false;
try { execSync("haxelib run lime --version", { stdio: "ignore", timeout: 30000 }); limeAvailable = true; } catch (_) {}
if (!limeAvailable) {
  result("SKIP", "diagnostics: lime-project (Lime not installed)");
} else {
  try {
    const out = diagnose(path.join(ROOT, "test", "fixtures", "lime-project"));
    const ok = /Main\.hx:\d+:\d+: error: String should be Int/.test(out);
    result(ok ? "PASS" : "FAIL", "diagnostics: lime-project known error", out.split("\n").slice(0, 2).join(" | "));
  } catch (e) {
    result("FAIL", "diagnostics: lime-project", e.message);
  }
}

// 3. Native LSP smoke — skip if haxe-language-server isn't found (lsp-smoke
//    self-skips with exit 0, so any non-zero exit is a real failure).
let serverFound = false;
try {
  const which = execSync(`${node} ${path.join(ROOT, "scripts", "haxe-lsp-launch.js")} --which`, { encoding: "utf8" }).trim();
  serverFound = which && which !== "(not found)";
} catch (_) {}
if (!serverFound) {
  result("SKIP", "native LSP smoke (haxe-language-server not found)");
} else {
  try {
    execFileSync(node, [path.join(ROOT, "scripts", "lsp-smoke.js")], { stdio: "inherit" });
    result("PASS", "native LSP smoke");
  } catch (e) {
    result("FAIL", "native LSP smoke", "lsp-smoke.js exited non-zero");
  }
}

console.log(failures === 0 ? "\nALL TESTS PASS ✅" : `\nTESTS FAILED ❌ (${failures})`);
process.exit(failures === 0 ? 0 : 1);
