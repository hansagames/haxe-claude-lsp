#!/usr/bin/env node
// On-demand Haxe diagnostics for Claude. Resolves the project's display args
// (build.hxml or, for OpenFL/Lime, `lime display <target>`), compiles in
// check-only mode, and prints parsed errors/warnings as `relpath:line:col`.
//
// Why compile directly instead of asking the language server? Because
// haxe-language-server only surfaces per-file diagnostics when its cached build
// succeeds — a project that fails to compile reports errors through a side
// channel the LSP diagnostics API doesn't expose. Compiling always reflects the
// true state of the code on disk.
//
// Usage: node haxe-diagnostics.js [projectRoot]   (defaults to cwd)
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const { resolveHxmlPath } = require("./lib/resolve-hxml");

// path:line: characters a-b : message   (also "character", "lines")
const POSITION = /^(.+?):(\d+): (?:characters?|lines?) (\d+)(?:-(\d+))? : (.*)$/;

const projectRoot = path.resolve(process.argv[2] || process.cwd());

function isProjectPath(file) {
  return file.startsWith(projectRoot) && !file.includes("haxe_libraries") && !file.includes("/haxelib/");
}

function compile(hxml) {
  const haxe = process.env.HAXE_PATH || "haxe";
  try {
    return execSync(`"${haxe}" "${hxml}" --no-output 2>&1`, { cwd: projectRoot, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  } catch (e) {
    return (e.stdout || "") + (e.stderr || "");
  }
}

function main() {
  let hxml;
  try {
    hxml = resolveHxmlPath(projectRoot);
  } catch (e) {
    console.error(`Could not resolve project build args: ${e.message}`);
    process.exit(2);
  }
  if (!hxml) {
    console.error(`No build.hxml or OpenFL/Lime project.xml found in ${projectRoot}. Set HAXE_HXML to point at an hxml.`);
    process.exit(2);
  }

  const output = compile(hxml);
  const seen = new Set();
  const projectDiags = [];
  const libraryDiags = [];
  let errors = 0, warnings = 0;

  for (const raw of output.split("\n")) {
    const line = raw.trim();
    const m = POSITION.exec(line);
    if (!m || seen.has(line)) continue;
    seen.add(line);

    const file = path.isAbsolute(m[1]) ? m[1] : path.join(projectRoot, m[1]);
    const lineNo = m[2], col = m[3];
    const message = m[5];
    const isWarning = message.startsWith("Warning");
    const inProject = isProjectPath(file);
    if (isWarning && !inProject) continue; // drop library warning noise

    const rel = file.startsWith(projectRoot) ? path.relative(projectRoot, file) : file;
    const text = isWarning ? message.replace(/^Warning :\s*/, "") : message;
    (inProject ? projectDiags : libraryDiags).push(`${rel}:${lineNo}:${col}: ${isWarning ? "warning" : "error"}: ${text}`);
    if (isWarning) warnings++; else errors++;
  }

  if (projectDiags.length === 0 && libraryDiags.length === 0) {
    console.log("No diagnostics — project type-checks cleanly. ✅");
    return;
  }
  console.log(`${errors} error(s), ${warnings} warning(s)`);
  // Project errors first (actionable); library-internal diagnostics after.
  if (projectDiags.length) console.log(projectDiags.join("\n"));
  if (libraryDiags.length) {
    if (projectDiags.length) console.log("\n— library-internal (usually cascade from the above) —");
    console.log(libraryDiags.join("\n"));
  }
}

main();
