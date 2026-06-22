---
name: haxe-diagnostics
description: Run a full Haxe compiler check on a Haxe or OpenFL/Lime project and report errors/warnings. Use after editing .hx files, when asked whether code compiles, or to find type errors the editor's live diagnostics may miss (e.g. "Type not found", macro failures). Works for build.hxml and project.xml (Lime) projects.
---

# Haxe diagnostics

The native LSP in this plugin pushes diagnostics automatically after you edit a
`.hx` file, but it can miss **build-breaking** errors (e.g. `Type not found`,
macro failures) because those bypass the language server's diagnostics channel.
When you need an authoritative, whole-project check, run the compiler directly.

## How to run it

```sh
node "${CLAUDE_PLUGIN_ROOT}/scripts/haxe-diagnostics.js" [projectRoot]
```

- `projectRoot` defaults to the current working directory. Pass it explicitly if
  the project lives elsewhere.
- It auto-resolves the build args: `build.hxml` for plain Haxe projects, or
  `lime display <target>` for OpenFL/Lime projects (those have a `project.xml`,
  not an hxml).
- For a Lime target other than the default `html5`, set `HAXE_LIME_TARGET`
  (e.g. `HAXE_LIME_TARGET=flash`).
- If the server can't find an hxml/project, set `HAXE_HXML` to a specific hxml.

## When to use it

- After editing `.hx` files, to confirm the project still compiles.
- When the user asks "does this compile?" / "are there errors?".
- When the editor's live diagnostics look empty but something seems wrong — a
  clean editor with a broken build is exactly the case this catches.

## Output

```
2 error(s), 0 warning(s)
src/Main.hx:18:3: error: String should be Int
src/Game.hx:42:12: error: Player has no field thisMethodDoesNotExist
```

Library-internal warnings are filtered out; project errors and warnings are
reported with `path:line:col`. "No diagnostics" means the project type-checks
cleanly.
