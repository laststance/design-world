# Contributing to Design World

**Design World is where you find the name of a design or a UI part that you have seen and cannot name.** Every change
answers one question first: **what does this do for a person who is looking for a name?** Work that does nothing for
such a person is not needed here, however good a practice it is elsewhere ([CLAUDE.md](CLAUDE.md), "The core concept").

See [README.md](README.md) for the content model, [DESIGN.md](DESIGN.md) for visual tokens and rules,
[ERRORS.md](ERRORS.md) for content problem codes and [CLAUDE.md](CLAUDE.md) for the architecture.

## Drafts and publishing

- **There are no drafts.** Everything written in the repository is published in the single production build
  (`pnpm build`). A page with `draft: true` fails the build (`DW1405`).
- **Who publishes.** Merging a pull request into `main` publishes directly to production
  ([design-world-two.vercel.app](https://design-world-two.vercel.app)). There is no separate staging branch or manual
  release step between merge and deploy: a pull request merges once every check of its CI is green (a branch rule on
  `main` requires them) and its diff is read. Its reviews ran before the merge, on a local build of the branch, and
  nothing reviews the deployed pages after it: each request to the deployed site is billed.

## Requirements

You need Node.js 24 (`.node-version`) and pnpm 12.30.1 (`packageManager` in `package.json`).

```sh
pnpm install
```

## Rules before you change anything

- **No third-party material.** Every specimen, picture and sample text is written for this site with no real product
  name, company name, logo or personal data (`specimens/real-names.test.ts`). Never copy sentences from a source.
- **Source every name.** Entry titles and Japanese names (`namesJa`) must exist on a source page that passes the link
  check.
- **Keep checks intact.** A check that serves the purpose is never weakened, silenced or skipped (fallow at its
  defaults, no baseline, no suppression, no skipped test). A check that does not serve the purpose is removed whole.
  Never add a fallow baseline or suppression, an `eslint-disable` comment, a skipped test or a raised timeout. Fix the
  code instead.
- **Keep the site's words consistent.** Use sentence case for titles (`DW3101`), straight quotes `'` and `"` (`DW3102`)
  and British spelling (`colour`, `centre`, `behaviour`, `licence`; `DW3103`).
- **Keep private folders out of git.** Never commit or modify `reference/`, `.gstack/` (except `.gstack/pregate.json`)
  or `Web UI/`. If you add a root file or top-level folder, add it to `.gstack/pregate.json` (`strays.allow`), and add
  any new root Markdown document to `ROOT_DOCUMENTS` in `specimens/specimen-styles.ts`.

## What every entry holds

- `title`: a name a source holds. `otherNames` where sources give them.
- 10 to 20 `describedAs` and 10 to 20 `describedAsJa`: vague descriptions in your own words, the way someone who does not
  know the name would say it (five describing what it looks like or does, plus five covering the viewpoints those leave
  out: someone who wants to build it, someone who has the problem it solves, someone who saw it and says what it did).
  A phrase past the tenth brings words that no other field of the entry holds yet: another noun for the thing, another
  verb for what it does, the moment one meets it, what one would say to a colleague or type into a search box when the
  name is gone. Never a question's words, never another entry's thing as its own. Then run `pnpm keywords:fix`.
- A one-sentence definition, and `usedFor`: 2 to 4 sentences in your own words on where it is commonly used and what it
  does there. Never the word "prompt".
- The words follow `DESIGN.md`, "The site's words", which the catalog checks: the title in sentence case (`Bar chart`,
  `DW3101`), the straight marks `'` and `"` and never `’ “ ”` (`DW3102`), and British spelling in your own sentences
  (`colour`, `centre`, `DW3103`; a name, a CSS name and a quoted term keep their source's). `pnpm writing:fix` writes them.
- `namesJa`: the names that Japanese pages write for it, each with the address of a Japanese page that holds it (a
  platform's documentation in Japanese, a government or company design system, Japanese Wikipedia, a Japanese article).
  Open the page and see the name there before you write it; none where no page holds one, or where Japanese writes the
  name in Latin letters. Then `pnpm keywords:fix` (`DW3401` to `DW3403`).
- 3 checks, and 2 or more sources that pass the link check.
- 1 or more specimens that run on the page. A specimen works with mouse, keyboard and touch, shows every state the thing
  has (hover, focus, press, disabled, loading, empty, error, dragging, drop target, after paste) and names each state. It
  holds at 390, 768 and 1280 px. A thing whose form changes by device gets a variant per device.
- The variants of an entry run on one made-up application. A set of ideas tried in a product (`origin: trial`) added
  to an entry that already has a variant of another origin may run on its own application, shared inside the set: each
  such variant's `keptBecause` then opens with where it runs (`In a macro player's menu bar: …`), so that the reader
  knows before a tab change that the subject changes with the idea (`DESIGN.md`, "Specimens"; the test is
  `lib/trial-variants.test.ts`). A variant whose entry is wrong moves to the entry whose name a source holds for what
  it is, and leaves a redirect from each of its old addresses.
- A static specimen (`.html`, markup and style, no script) fits a thing that is only looked at. A thing whose defining
  behaviour needs script gets a React specimen (`.tsx`).
- A specimen keeps the rules of `DESIGN.md`, "Specimens: feedback, motion and states": every `:hover` of a static
  specimen under `@media (hover: hover)`; a held-on copy of the focus `inert`; no layout property animated (a specimen
  that is about one names it with `data-layout-motion`); every control answers a mouse with a hover, a press unlike it
  and an ease; an icon beside words with 2px less on its side; no class of a static specimen that a Tailwind utility
  draws; a static specimen's title and lead stand directly under its `.sp` (the title first, the `.lead` right after it), so
  that the stage can leave them out, and inline `code`, `kbd` and `samp` take no `vertical-align` of their own; no text a
  reader is meant to read is drawn under 13px (a picture whose subject is small text says so, `data-small-text="<why>"`).
  `specimen-rules.test.ts`, `tests/site/specimen-feedback.spec.ts`, `tests/site/specimen-controls.spec.ts`,
  `tests/site/specimen-utilities.spec.ts`, `tests/site/specimen-document.spec.ts`, `tests/site/specimen-text.spec.ts` and
  `specimen-keyboard.spec.ts` fail on a specimen that repeats one of these faults.
- Every page: every action by keyboard, a visible focus, 44 by 44 px touch targets, no link inside a sentence,
  motion only under `prefers-reduced-motion: no-preference`, no horizontal overflow at 390, 768 and 1280.
- `lib/inventory.json` holds a row that names the entry (`lib/inventory.test.ts`). If none does, add a row made from
  sources: the name, its spellings and the source addresses only. Update the counts in `lib/inventory.test.ts`.
- No box of a specimen depends on a machine's own measure (`DESIGN.md`, "Specimens"; the stills are recorded on one
  machine and compared on another): a field and a select have a `width`, no length is in `ch` or `ex`, no font family
  starts with a face the page does not serve, no character is one that the served faces lack (`← → ↑ ↓ ▾ › ‹ ✓`: draw an
  icon), no text sets a `text-rendering` of its own, no `line-height` is 0 on a block, and a row of different sizes does
  not stand on its baseline. `specimens/machine-measures.test.ts` reads every specimen for the first five;
  `tests/site/stills.spec.ts` measures the rest. A page whose subject is a machine's own face or the `ch` unit says so
  in its markup (`data-machine-face`, `data-machine-length`, with its reason).
- After adding or changing a specimen: `pnpm specimens:record`, look at the stills, commit what it writes.

## Commands to run

Run the full offline verification suite before finishing a change:

```sh
pnpm verify
```

`pnpm verify` runs formatting, type-checking, linting, unit tests with coverage, content checks (`pnpm check` and
`pnpm validate`), the Playwright end-to-end suite, the state-machine walker and every fallow gate (`dupes`, `dead-code`,
`architecture` and `health`).

During development you can run the faster checks individually:

```sh
pnpm format:check     # check Prettier formatting (pnpm format to fix)
pnpm typecheck        # TypeScript check
pnpm lint             # ESLint with --max-warnings=0
pnpm exec vitest run  # unit tests
pnpm check            # Blume content and .astro type check (fails on warnings too)
pnpm validate         # Blume internal link, anchor and asset check
pnpm exec fallow      # dead-code, dupes, architecture and health checks
```

Helper commands for content and specimens:

```sh
pnpm keywords:fix     # regenerate derived search.keywords on entries
pnpm writing:fix      # apply sentence-case, straight-quote and British-spelling fixes
pnpm specimens:record # build and re-record variant stills, accessibility trees and still-looks.json
pnpm sources:links    # check external read/see URLs online (kept out of offline pnpm verify)
```

## Reporting a problem

Use the GitHub issue forms under `.github/ISSUE_TEMPLATE/` for a problem with an entry or variant, or a problem with the
site. The "Report a problem" link on every entry page opens a prefilled issue directly.

## Licences

Code is under the [MIT licence](LICENSE) and content is under [CC BY 4.0](LICENSE-CONTENT). Do not change either
licence.
