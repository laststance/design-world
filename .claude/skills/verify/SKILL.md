---
name: verify
description: Serve Design World's static build (Blume 2.2.7 on Astro 7) on a port of its own and drive it the way a reader does, with a mouse, the keyboard and a phone's touch screen, through the repo's Playwright, keeping a video, a trace, pictures, accessibility trees and a focus journal as evidence. Use to prove that a change to a page, an entry's stage, a specimen, the search dialog, the menu and page tree or an index works in the real site, locally or read-only on production (https://design-world-two.vercel.app).
---

# Verify Design World

The surface is a static site. A reader touches pages in a browser: an entry page with its stage, a specimen page, the
search dialog, the menu below 64rem with the page tree, the indexes, the exhibitions. You prove a change by serving the
build of your worktree, running a journey (a Playwright file) against it, and keeping the evidence the run writes.

Read `features/README.md`, then the feature file of what you changed: it holds the handles and the end state that
proves the feature works. Every command below runs from your worktree; `verify.sh` finds the worktree by git.

## Launch

```sh
.claude/skills/verify/verify.sh build          # pnpm build into dist/, through slot.sh; stamps the tree it built
.claude/skills/verify/verify.sh launch         # serves dist/ on 127.0.0.1, first free port of 8830-8899
.claude/skills/verify/verify.sh launch 8831    # or a port you name (a second instance beside the first)
```

- `build` takes about a minute and a half (82 s on 2026-12-08), longer while `slot.sh` waits for a slot or for the
  load average to fall under 40.
  Exit 75 means the machine was too loaded and nothing ran: try again later, never around `slot.sh`.
- `launch` prints `ready: http://127.0.0.1:<port>` once `/` serves this worktree's `dist/index.html` byte for byte. It
  refuses a port that answers already and a worktree with no `dist/`.
- The site has no data, no login and no seed: a build is the whole state. The suites keep their ports (8821 E2E, 8823
  `pnpm specimens:record`, 8824 the walker); never launch on them.
- After you change a file, build again, then `stop` and `launch`: the server serves the files it found at launch.
  Any file git would take counts, a document at the root too; only `tests/` and `.claude/` do not. Finish the edits a
  proof covers before you build, or `run` refuses the stale build halfway through a set of journeys.

## Doctor

```sh
.claude/skills/verify/verify.sh doctor [port]                                  # a local instance
.claude/skills/verify/verify.sh doctor --url https://design-world-two.vercel.app  # production
```

Read-only. Each line is `ok` or `FAIL`; it exits 1 on a failure. Locally it checks that the server this worktree
started runs and alone holds the port, that `/` is this worktree's `dist/index.html`, that a specimen page and the
search's meaning file answer, and that `dist/` was built from the files as they are now (every file git would take,
committed or not, but `tests/` and `.claude/`, which no build reads). A stale build fails: a journey against it proves
an older change. `run` calls the doctor first and stops on a failure.

## Drive

A journey is a `*.journey.ts` file of Playwright tests that use `journeyTest` from `tests/verify/journey.ts`:

```sh
.claude/skills/verify/verify.sh run tests/verify/journeys/entry-stage.journey.ts                    # chromium
.claude/skills/verify/verify.sh run tests/verify/journeys/entry-stage.journey.ts --project iphone
.claude/skills/verify/verify.sh run .claude/verify/journeys/my-change.journey.ts --port 8831
.claude/skills/verify/verify.sh run tests/verify/journeys/search-dialog.journey.ts --url https://design-world-two.vercel.app
.claude/skills/verify/verify.sh run <journey> -- --grep "keyboard"                                   # Playwright options after --
```

- `-- --project iphone` after `--project chromium` runs both in one run; the run's folder names the first.
- Projects (`tests/verify/verify.config.ts`), the names of the E2E suite: `chromium` (Desktop Chrome, 1280 by 720),
  `firefox`, `webkit` (Desktop Safari), `iphone` (iPhone 15: WebKit, a 393 by 659 window, touch, `isMobile`) and `ipad`
  (iPad Pro 11: WebKit, 834 by 1194, touch). A test tagged `@touch` runs on `iphone` and `ipad` only, one tagged `@desktop` on the other three only.
- Write the journey of your own change in `.claude/verify/journeys/` of your worktree. Git ignores it, so nothing
  walks it and nothing commits it, and `@playwright/test` resolves from there. Start from a committed journey of
  `tests/verify/journeys/` and import `journeyTest as test` from `../../../tests/verify/journey.ts`.
- Act as a reader: `click`, `tap`, `keyboard.press`, `fill`, `selectOption` on locators by role and name
  (`getByRole('tab', { name: 'Push' })`). Never set state by script, never call a component, never press a control
  that is hidden or off screen. Wait on the site's own marks, never on time: the stage's `.stage-view[data-phase="ready"]`,
  `html[data-specimen-ready]` on a specimen page, the dialog's rows, the address.
- `evidence.capture('<what-the-reader-sees>', part?)` keeps the moment: name each one by what it shows, and capture
  before and after every action that changes something. Pass the part (the open dialog) to keep its tree alone.
- Helpers of the E2E suite you may import: `axeResultsOf` (`tests/site/axe-results.ts`, every axe run goes through
  it), `measureHitAreas` and `hitAreaOf` (`hit-area.ts`, where a finger lands), `filmOfTransitionsWhile`
  (`transition-film.ts`, a transition frame by frame), `unfinishedAnimationsOf` (`animation-end.ts`),
  `waitForArrivalToEnd` (`arrival-settled.ts`, before a press by coordinates), `swipe` (`swipe.ts`).
- Motion: `test.use({ reducedMotion: 'reduce' })` for a reader who asked for less; the default welcomes motion. Judge
  motion on the video or on `filmOfTransitionsWhile`, never on one picture.
- `pnpm exec playwright show-trace <run>/playwright/<test>/trace.zip` opens a run's trace to see why a step failed.

### Production, read-only

`--url https://design-world-two.vercel.app` drives the deployed site, which is `main` as last deployed (a merge to
`main` is the deploy). Doctor it first with `doctor --url`. Only read: open pages, press controls, search, open the
menu. Never follow "Report a problem" to a submitted issue and never post a form to another site. Vercel deploys `main`
alone, so a branch has no preview to drive (#793).

## Evidence

Each run writes `~/.local/state/design-world-verify/evidence/<worktree>/<YYYYMMDD-HHMMSS>-<journey>-<project>/`
(`VERIFY_EVIDENCE_ROOT` moves it; `verify.sh evidence` lists the runs):

- `run.json`: the journey, the project, the address, the build's stamp (the hash of the files it was built from) and
  the commit checked out.
- `playwright/<test>/`: `video.webm`, `trace.zip`, `test-finished-1.png`, and for each capture `NN-<name>.png` with
  `NN-<name>.aria.yml`, then `journal.jsonl` (one line per capture: address, what holds the focus, through the
  stage's frame) and `errors.json` (console and page errors; any fails the test).
- `report/` (Playwright's HTML report) and `report.json`.

A proof drives the reader's path (no setters, no test-only address), captures the action and the state it leads to,
and reads the side effects a reader can check: the address (`?variant=`, the Variants filters' query), the focus, the
copied text. The evidence never goes into git (`site-assets.test.ts` fails on a film or a picture that is no
variant's still). Attach what a pull request needs with `gh pr create --attach` or `gh pr edit --attach`.

## Cleanup

```sh
.claude/skills/verify/verify.sh stop 8830     # one instance
.claude/skills/verify/verify.sh stop --all    # every instance this worktree started
```

`stop` kills only the server whose pid this worktree recorded, and only while that pid is still a `blume preview` on
that port; never kill by name. It keeps the log (`.claude/verify/instances/<port>.log`) and the evidence. Run it after
every failed attempt too, so no port stays taken. A journey in `.claude/verify/journeys/` goes with the worktree.

## Helpers

- `verify.sh` (this folder): `build`, `launch`, `doctor`, `run`, `stop`, `evidence`; `verify.sh` alone prints them.
- `tests/verify/verify.config.ts`: the projects, the video, the trace and the evidence folder of a run.
- `tests/verify/journey.ts`: `journeyTest`, Playwright's `test` with the `evidence` fixture.
- `tests/verify/journeys/`: the journeys that proved this skill; copy one to start yours.
