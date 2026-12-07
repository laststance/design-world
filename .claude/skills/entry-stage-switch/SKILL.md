---
name: entry-stage-switch
description: Model-check the entry stage's switch of variant against Back, Forward, links and Astro's router, in every order of a bounded number of reader actions (TLA+ with TLC). Use before merging any change to the files under "Coverage" (Stage.tsx, stage-hooks.ts, variant-address.ts, variant-switch.ts, page-moves-line.ts, variant-address-line.ts, the Astro router patch), when a walk or cross.spec burst fails on a stage page, or to prove that a fix of the stage's timing holds.
---

# Entry stage switch

The walker (`pnpm walk`, `tests/walk/cross.spec.ts`) tries sampled orders of the reader's actions in real browsers.
This skill checks every order: every interleaving of up to 4 reader actions (a tab, Back, Forward, a link) with the
browser's own steps (a switch's view-transition update, a page fetched, a page swapped in, an island hydrating), on the
walker's three pages. `StageSwitch.tla` is the model; each of its actions is one JavaScript task of the code, and the
comment above it names that code.

## Run

```sh
.claude/skills/entry-stage-switch/check.sh             # bound 4: 1.6 million states, about 10 s
.claude/skills/entry-stage-switch/check.sh --bound 5   # 27.7 million states, about 2 min on 4 workers, 8 GB
.claude/skills/entry-stage-switch/check.sh --mutants   # each guard taken out once: all but pagePath must break a promise
```

It needs Java 11 or later, fetches TLA+ tools v1.7.4 once into `~/.cache/design-world/tla2tools/` (SHA-256 pinned in
`check.sh`), and writes nothing into the repository. It ends with `PASS`, `BROKEN: <promise>` (exit 1) or a fault of
the run (exit 2), and says whether the covered code changed since the sync commit. Several agents share one machine,
so it starts 2 workers; `--workers 4` for the deeper bound.

## The promises

Each holds in every state the model reaches. The harm is what a reader sees when it breaks.

| Invariant                         | Promise                                                                                                   | Harm                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `AddressAgreesAtRest`             | At rest, the page on screen is the address's page, and its stage shows the variant the address names.     | The page and its address disagree; a shared link shows another. |
| `SwitchWritesOnlyItsOwnEntry`     | A switch writes its variant only into the entry its tab was pressed on, from the stage on screen.         | Back shows a variant the reader never picked on that entry.     |
| `LastPressShownAtRest`            | At rest, the tab pressed last on this page and entry is the variant shown.                                | A press is lost, or an older press wins.                        |
| `NoStageTransitionDuringPageMove` | While another page is on its way, the stage switches at once and starts no view transition.               | The stage's transition ends the router's; WebKit reports it.    |
| `CalledOffMoveNeverLands`         | A navigation that a later Back, Forward or link went past never puts its page on screen.                  | A page the reader left behind comes after the one they chose.   |

## Coverage

- Sync commit: `5815863c` (the model was last confirmed to describe the code at this commit)
- `features/entry/stage/Stage.tsx`: `Stage`'s `select` and the update it hands to `switchVariant`; the `requestedId` effect
- `features/entry/stage/stage-hooks.ts`: `useSelectedVariant` (`stagePath`, its cleanup, the two `keepSamePage...` effects)
- `features/entry/stage/variant-address.ts`: `selectVariant`, `markVariant`, `historyMovesSoFar`, `keepSamePageHistoryInPlace`
- `features/entry/stage/variant-switch.ts`: `switchVariant`
- `lib/page-moves.ts`: `isPageAsked`, `pagePath`
- `lib/page-moves-line.ts`: `markPageMoves` (`data-page-asked`, `data-page-path`)
- `features/entry/variant-address-line.ts`: `markVariantFromAddress` (the history-move event, the mark at `astro:after-swap`)
- `scripts/patches/astro@7.4.13.patch`: the router's update returns for an aborted navigation

The guards. `check.sh --without <guard>` takes one out of the model; `--mutants` takes each out in turn. The trace
length is the shortest counterexample at bound 4, in steps.

| Guard              | Code (at the sync commit)                                                       | Breaks without it                       |
| ------------------ | ------------------------------------------------------------------------------- | --------------------------------------- |
| `requested`        | `Stage.tsx:114` `requestedId.current !== variantId`                             | `LastPressShownAtRest`, 6               |
| `moves`            | `Stage.tsx:115` `historyMovesSoFar() !== movesWhenAsked`                        | `SwitchWritesOnlyItsOwnEntry`, 8        |
| `fromMoves`        | `Stage.tsx:98` `movesAtRequest.current === historyMovesSoFar() ? ... : selected.id` | `LastPressShownAtRest`, 9           |
| `stagePathCleared` | `stage-hooks.ts:85` `stagePath.current = null` (and the check at line 96)       | `SwitchWritesOnlyItsOwnEntry`, 7        |
| `pagePath`         | `variant-address.ts:400` `pagePath(view) !== stagePath`                         | nothing (see below)                     |
| `pathname`         | `variant-address.ts:405` `view.location.pathname === stagePath`                 | `SwitchWritesOnlyItsOwnEntry`, 4        |
| `asked`            | `variant-switch.ts:84` `isPageAsked(page)`                                      | `NoStageTransitionDuringPageMove`, 4    |
| `historyAsked`     | `variant-address.ts:587` `isPageAsked(view.document)`                           | `AddressAgreesAtRest`, 6                |
| `historyOwnPath`   | `variant-address.ts:588` `view.location.pathname !== ownPath`                   | `AddressAgreesAtRest`, 3                |
| `routerAbort`      | `astro@7.4.13.patch:13` `if (prepEvent.signal.aborted) return;`                 | `CalledOffMoveNeverLands`, 5            |

## Reading a result

Read every result with the `/statechart` skill: it tells a broken invariant as its shortest path in plain words, and
draws how the stage moves between states when the check passes. TLC's own trace lists the steps by action name:
`ReaderPressesTab`, `ReaderGoesBack`, `ReaderGoesForward`, `ReaderFollowsLink`, `SwitchUpdateRuns` (a switch's
view-transition update runs), `PageFetched`, `PageArrives` (the router swaps the page in), `StageHydrates`.

A `BROKEN` run is either a bug of the code or a fault of the model. Replay the trace against the code, step by step:

- Every step can happen in a browser, in that order, and the code does what the model did: a bug. File an issue with the
  trace told in the code's words (the steps, the page, the address and the variant at the end) and the promise it
  breaks. Never weaken an invariant or a guard to make it pass.
- A step the code cannot take, or takes differently (another task boundary, a check the model lacks): a fault of the
  model. Fix the action so that it does what the code does, cite the code in its comment, and run again.

## When the code changes

1. `check.sh` prints `DRIFT` with the covered files that changed since the sync commit. Read their diff.
2. A changed guard or a new one: change the action in `StageSwitch.tla` that cites it, or add the guard to `AllGuards`,
   `StageSwitch.cfg`, the table above and `check.sh --mutants`. A guard that is removed on purpose is removed from the
   model the same way. A new task boundary (an `await`, a timer, an event) is a new action.
3. Run `check.sh`, then `check.sh --mutants`. A new guard that breaks nothing when taken out is a guard no promise
   needs: say so in the pull request.
4. Only once the model describes the code at the new commit, move the sync commit above to it.

`/maintain-formal-verification-skill` does this pass for every change since the sync commit.

## What a pass does not cover

- More than 4 reader actions (5 with `--bound 5`), more than the walker's three pages, more than one tab.
- Links to a place on the page (fragments, "Skip the specimen"), entries without state and the reload that
  `page-moves-line.ts` makes for them, leaving the site, and the address writes past 40 in 10 s
  (`writeVariantToAddress`).
- Anything of a frame, the focus, scrolling or what the page looks like; the router's animation after its swap.
- The assumptions, read from the code at the sync commit: Astro's island unmounts in the task of `astro:after-swap`
  (`astro-island`'s `disconnectedCallback`), and React 19.3.1 flushes a sync render's effects at the end of its commit,
  so `stagePath` is null and the listeners are gone in that same task. A browser calls the update of a view transition
  that a newer one skipped. The model lets that update run at any later time, which covers every real order.
- `pagePath` breaks nothing: under these assumptions a live stage's page is always the page on screen, and a dead one's
  `stagePath` is null. It guards the code against a later change of those assumptions.
