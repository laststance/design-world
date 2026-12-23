# Contributing to Design World

**Design World is where you find the name of a design or a UI part that you have seen and cannot name.** Every change
answers one question first: **what does this do for a person who is looking for a name?** Work that does nothing for
such a person is not needed here, however good a practice it is elsewhere, and it is declined with the purpose as the
reason ([PRODUCT_GOAL.md](PRODUCT_GOAL.md), "The purpose").

See [README.md](README.md) for the content model, [DESIGN.md](DESIGN.md) for visual tokens and rules,
[ERRORS.md](ERRORS.md) for content problem codes, [PRODUCT_GOAL.md](PRODUCT_GOAL.md) for the product goal and
[PR_CYCLE.md](PR_CYCLE.md) for the pull request workflow.

## Drafts and publishing

- **There are no drafts.** Under `PRODUCT_GOAL.md`, everything written in the repository is published in the single
  production build (`pnpm build`). A page with `draft: true` fails the build (`DW1405`). Earlier owner-only draft gates
  (`checked`, `lastSeen` and the review helper) were retired.
- **Who publishes.** Merging a pull request into `main` publishes directly to production
  ([design-world-two.vercel.app](https://design-world-two.vercel.app)). There is no separate staging branch or manual
  release step between merge and deploy: a pull request merges once every check of its CI is green (a branch rule on
  `main` requires them) and its diff is read. Its reviews ran before the merge, on a local build of the branch, and
  nothing reviews the deployed pages after it: each request to the deployed site is billed (`PR_CYCLE.md`).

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
  defaults, no baseline, no suppression, no skipped test). A check that does not serve the purpose is removed whole, in
  a pull request whose issue names the purpose as the reason. Never add a fallow baseline or suppression, an
  `eslint-disable` comment, a skipped test or a raised timeout. Fix the code instead.
- **Keep the site's words consistent.** Use sentence case for titles (`DW3101`), straight quotes `'` and `"` (`DW3102`)
  and British spelling (`colour`, `centre`, `behaviour`, `licence`; `DW3103`).
- **Keep private folders out of git.** Never commit or modify `reference/`, `.gstack/` (except `.gstack/pregate.json`)
  or `Web UI/`. If you add a root file or top-level folder, add it to `.gstack/pregate.json` (`strays.allow`), and add
  any new root Markdown document to `ROOT_DOCUMENTS` in `specimens/specimen-styles.ts`.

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
