# Design World verification map

This folder is the maintained source for verifying what a reader of Design World touches. Read this index, then the
file of the feature you changed, and drive it with `../verify.sh run`. A proof that drives one entry point is not a
proof of the others a file lists.

## Baseline preconditions

- `verify.sh build` and `verify.sh launch` have served this worktree's `dist/` on a port of 8830 to 8899, and
  `verify.sh doctor <port>` prints no `FAIL`. Production instead: `verify.sh doctor --url https://design-world-two.vercel.app`.
- The content is the repository's: every entry, variant and specimen the build holds. The recipes use the Drawer entry
  (`/atlas/components/drawer`: variants Overlay, Push, Inline and "Secondary drawer on an edge handle", in that order),
  which the E2E suite reads too. Another entry works the same way; check its variant ids in `variants/<entry-id>/`.
- Never drive an instance this worktree did not start, and never one on 8821, 8823 or 8824 (the suites').

## Driving conventions

- A journey is a `*.journey.ts` file that imports `journeyTest as test` from `tests/verify/journey.ts`; a new one goes
  in `.claude/verify/journeys/` of the worktree.
- Locate by role and accessible name, then by the site's own data attributes (`data-phase`, `data-specimen-ready`,
  `data-blume-*`). Classes are the last resort (the E2E suite names a few: `.stage-view`, `iframe.stage-frame`).
- Wait on a mark of the site (an attribute, a row, the address), never on a fixed time.
- A test tagged `@desktop` runs on `chromium`, `firefox` and `webkit`; one tagged `@touch` on `iphone` and `ipad`.
- The site is read-only: nothing a journey does changes stored state, so there is nothing to restore.

## Proof and skip reporting

- Capture before and after each action (`evidence.capture`), with the action's own name, so the journal reads as the
  reader's path. The video and the trace of every test are kept by the configuration.
- The proof of a keyboard path is the focus line of `journal.jsonl` at each step; of a switch, the address and
  `aria-selected`; of a touch path, the `iphone` project's run.
- A console error or a page error fails the test (`errors.json`), as it fails the production QA.
- Report each entry point you drove with the project and the run's folder. Report a path you could not drive with the
  command, the project and what stopped it. Never report a path as verified through another one.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph on what the reader sees, then four H2 sections in this
order: `Sub-features` (short ids, one line each), `How to get to it (user POV)` (every entry point),
`Driving it with Playwright` (`Preconditions:`, then labelled bullets pairing an action with the exact call and the
observable result) and `Gotchas`.

## Features

| Feature | File | Committed journey | Proved by the skill |
| ------- | ---- | ----------------- | ------------------- |
| An entry's stage: variant tabs, operating the specimen | [entry-stage.md](./entry-stage.md) | `tests/verify/journeys/entry-stage.journey.ts` | 2026-12-08, `chromium`, `iphone` |
| The search dialog: words, described questions, Japanese | [search-dialog.md](./search-dialog.md) | `tests/verify/journeys/search-dialog.journey.ts` | 2026-12-08, `chromium`, `iphone`; `chromium` on production |
| The menu below 64rem and the page tree | [menu-and-page-tree.md](./menu-and-page-tree.md) | `tests/verify/journeys/menu.journey.ts` | 2026-12-08, `chromium`, `iphone` |
| A specimen's own page | [specimen-page.md](./specimen-page.md) | none yet | not yet |
| The Variants index and its filters | [variants-index.md](./variants-index.md) | none yet | not yet |
| An exhibition and its live pieces | [exhibitions.md](./exhibitions.md) | none yet | not yet |
