# haxe-claude-lsp

Gives Claude Code real-time **Haxe language intelligence** — code navigation plus
compiler diagnostics — by connecting it to
[`vshaxe/haxe-language-server`](https://github.com/vshaxe/haxe-language-server)
and the Haxe compiler. Works for plain Haxe (`build.hxml`) **and** OpenFL/Lime
(`project.xml`) projects.

Instead of guessing types from source text, Claude queries the actual compiler:
hover/definition/references for understanding code, and an on-demand diagnostics
check that reports real errors.

## What you get

1. **Native LSP** (`lspServers` in the plugin) — hover, go-to-definition,
   find-references, document symbols, and automatic diagnostics after edits.
2. **`haxe-diagnostics` skill** — an on-demand, whole-project compiler check.
   This exists because the language server only surfaces per-file diagnostics
   when its cached build *succeeds*; a project that fails to compile reports
   errors through a channel the LSP doesn't expose. The skill compiles directly,
   so **build-breaking errors (`Type not found`, macro failures) are always
   caught** — exactly the class the editor's live diagnostics miss.

No MCP server, no build step, no runtime dependencies — just a config, a launcher
script, and a skill.

## Prerequisites

- **Haxe** on your `PATH` (`haxe --version`).
- **haxe-language-server** — easiest via the VS Code Haxe extension
  (`nadako.vshaxe`); the launcher auto-detects its bundled `server/bin/server.js`.
  Or set `HAXE_LANGUAGE_SERVER_PATH` to a `bin/server.js` you built.
- A project with a `build.hxml`, **or** an OpenFL/Lime `project.xml` (display
  args are generated via `lime display <target>`).

Verify server discovery any time:

```sh
node scripts/haxe-lsp-launch.js --which
```

## Install

From GitHub:

```
/plugin marketplace add hansagames/haxe-claude-lsp
/plugin install haxe-claude-lsp@haxe-claude-lsp
```

Or from a local clone, point `marketplace add` at the checkout directory.

Then **restart Claude Code**, open a Haxe/OpenFL project, and:
- navigation + after-edit diagnostics work automatically;
- ask *"check this project for errors"* and Claude runs the diagnostics skill.

## Diagnostics, directly

The skill (and you) can run the check by hand:

```sh
node scripts/haxe-diagnostics.js [projectRoot]     # defaults to cwd
```

Output groups actionable project errors first:

```
25 error(s), 1 warning(s)
src/client/Main.hx:3:8: error: Type not found : coreutils.math.MathUtils
...
```

Env overrides: `HAXE_LANGUAGE_SERVER_PATH`, `HAXE_HXML`, `HAXE_LIME_TARGET`
(Lime target, default `html5`), `HAXE_PATH`.

## Development

```sh
npm test     # diagnostics CLI (always) + Lime + native-LSP smoke (skip if tooling absent)
```

Tests run against [`test/fixtures`](test/fixtures): a plain Haxe project and a
minimal Lime project, each with a known error for deterministic assertions.

### Shipping an update

Claude Code uses the `version` in `.claude-plugin/plugin.json` as the update key —
users only receive changes via `/plugin update` when it's bumped. To release:

```sh
npm version patch    # or minor / major — bumps package.json
npm run sync-version # propagates the version into plugin.json
git commit -am "release vX.Y.Z" && git push
```

## License

MIT
