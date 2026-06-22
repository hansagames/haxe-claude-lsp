// Shared display-args resolution, used by both the LSP launcher and the
// on-demand diagnostics CLI. Handles plain Haxe (build.hxml) and OpenFL/Lime
// (project.xml -> `lime display <target>`) projects.
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execSync } = require("child_process");

function limeProjectFile(root) {
  return ["project.xml", "Project.xml"].find((f) => fs.existsSync(path.join(root, f))) || null;
}

// Run `lime display <target>` and return the hxml text, or null.
function limeDisplay(root) {
  if (!limeProjectFile(root)) return null;
  const target = process.env.HAXE_LIME_TARGET || "html5";
  const out = execSync(`haxelib run lime display ${target}`, { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  return out && out.trim() ? out : null;
}

function sanitize(s) {
  return s.replace(/[^a-zA-Z0-9]/g, "-");
}

// Returns a path to an hxml usable as `haxe <path>`, resolving project shape:
//   HAXE_HXML override -> build.hxml -> Lime project.xml -> first other *.hxml.
// Lime output is written to a temp file (it uses absolute classpaths).
function resolveHxmlPath(projectRoot) {
  const env = process.env.HAXE_HXML;
  if (env) return path.isAbsolute(env) ? env : path.join(projectRoot, env);

  if (fs.existsSync(path.join(projectRoot, "build.hxml"))) return path.join(projectRoot, "build.hxml");

  if (limeProjectFile(projectRoot)) {
    const hxml = limeDisplay(projectRoot);
    if (hxml) {
      const file = path.join(os.tmpdir(), `haxe-claude-lsp-${sanitize(projectRoot)}.hxml`);
      fs.writeFileSync(file, hxml);
      return file;
    }
    return null;
  }

  const other = fs.readdirSync(projectRoot).find((f) => f.endsWith(".hxml") && f !== ".haxe-claude-lsp.hxml");
  return other ? path.join(projectRoot, other) : null;
}

// Canonical filename the lspServers config references as displayArguments. The
// launcher writes it on startup so a single static config works for all project
// shapes.
const GENERATED_HXML = ".haxe-claude-lsp.hxml";

// Ensure GENERATED_HXML exists in the workspace. Only writes when the cwd looks
// like a Haxe project, so a wrong cwd can't litter unrelated directories.
function ensureDisplayHxml(cwd) {
  if (fs.existsSync(path.join(cwd, "build.hxml"))) {
    fs.writeFileSync(path.join(cwd, GENERATED_HXML), "build.hxml\n");
    return true;
  }
  if (limeProjectFile(cwd)) {
    const hxml = limeDisplay(cwd);
    if (hxml) { fs.writeFileSync(path.join(cwd, GENERATED_HXML), hxml); return true; }
    return false;
  }
  const other = fs.readdirSync(cwd).find((f) => f.endsWith(".hxml") && f !== GENERATED_HXML);
  if (other) { fs.writeFileSync(path.join(cwd, GENERATED_HXML), other + "\n"); return true; }
  return false;
}

module.exports = { resolveHxmlPath, ensureDisplayHxml, limeProjectFile, GENERATED_HXML };
