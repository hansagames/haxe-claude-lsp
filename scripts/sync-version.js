// Single source of truth for the version is package.json. This propagates it to
// the other manifests so a release never drifts. Run after `npm version`.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const version = require(path.join(ROOT, "package.json")).version;

function patch(relPath, mutate) {
  const file = path.join(ROOT, relPath);
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  mutate(json);
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
  console.log(`updated ${relPath} -> ${version}`);
}

patch(".claude-plugin/plugin.json", (j) => { j.version = version; });

console.log(`\nAll manifests synced to ${version}.`);
