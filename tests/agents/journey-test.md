# The journey test of the agent half

The design document's decision F5 (CEO review D26, 2026-11-29) asks for one run, before the bulk imports, in which an
agent that has only the MCP server and a real request finds the entry, its variants, the variant that was chosen and
why, and installs it with the site's one line. Issue #474 asks for its result in the repository. This is that run.

## How it ran

- **When**: 2026-12-11, on the branch `feat/agents-top-bar-and-page-copy` (base `main` at `2a219c43`), before the merge
  that puts `/api/mcp` in production.
- **Server**: the build of that branch, served by `blume preview`, with `/api/mcp` answered by the bundled function
  (`api/_mcp-server.mjs`) exactly as Vercel runs it, and every other address proxied to the preview, on port 9410.
- **Agent**: a fresh subagent (Claude Opus), told the request and the server's address and nothing else. It read no
  file of the repository and no HTML page of the site, and talked to the server with plain JSON-RPC POSTs.
- **Request**: "build me a settings screen".
- **Project**: a new folder with nothing but `npm init -y`.

## What the agent did

| Step | Call                                           | What it answered                                                                                                                     |
| ---- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `initialize`                                   | The server `design-world` 1.0.0                                                                                                      |
| 2    | `tools/list`                                   | `search`, `list_pages`, `get_page`, `get_variant`                                                                                    |
| 3    | `search` "settings screen"                     | `/galleries/picks/settings-screens` (a pick), `/atlas/patterns/settings` (an entry), `/atlas/components/drill-down-menu`             |
| 4    | `search` "build me a settings screen", limit 5 | `/galleries/picks/settings-screens`, `/atlas/color/primary-color`, `/atlas/devices/mobile-first`: the Settings entry not in the five |
| 5    | `search` "settings", limit 5                   | `/atlas/patterns/settings`, `/atlas/devices/dark-mode-system-setting`, `/galleries/picks/settings-screens`                           |
| 6    | `get_page` `/atlas/patterns/settings`          | The entry Settings with five variants: `settings--section-menu` "Chosen in the product", the other four "Not chosen in the product"  |
| 7    | `get_variant` `settings--section-menu`         | Its choice, why the site kept it, its install line, no package, one HTML file of 22,756 characters                                   |

The variant it found: `settings--section-menu`, "Section menu". The reason, as the server gave it: "The title is a menu of
sections and only the chosen section's rows show: the idea the product kept." Choice: "Chosen in the product".

## The install

```sh
npx shadcn@latest add http://127.0.0.1:9410/r/settings--section-menu.json
```

It asked nothing, needed no `components.json` and printed "Created 1 file:
components/design-world/specimens/settings/section-menu.html", then the item's note on how to use it. A second run
exited 0 with "Skipped 1 file" (the same file). The project then held `package.json` and that file, the same text as
`get_variant` gave.

## Verdict

**Pass.** The chosen variant was found with its reason from the server's text alone and installed with its one line
into an empty project.

## Frictions, and what was done about each

- The request in the user's own words found the gallery pick first and no Settings entry in the first five; "settings
  screen" found it second and "settings" first. The `search` tool's description now says to ask with the thing and not
  the whole request.
- `search` answers a `type` that only `list_pages` explained. Its description now says what each type is.
- `get_page`'s description promised variant ids, which the Markdown gives inside each variant's address
  (`?variant=<id>`). Its description now says where the id stands.
- The static variant is a sheet of the thing's states side by side, not one screen. The item's note now says so and
  says to take the state one needs.
- The reason says what the kept idea is, not why the product chose it over the other four: that is the content of
  the trial's variants, outside this run.
