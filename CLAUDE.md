# Design World

## The core concept

**Design World is where you find the name of a design or a UI part that you have seen and cannot name.** A person
describes the thing in their own words, or sees it running, and learns its name.

People meet these things every day, on websites and in apps, whether they build software or not: the picture that moves
more slowly than the page, the three lines that open a menu, the grey shapes that stand where the content will be, the
row of boxes for a one-time code. An AI builds what a person can name, and no page says what the thing is called. This
site is that page.

The concept decides every choice. Ask: **what does this do for a person who is looking for a name?**

- The name is real: an entry's name is a word that a source holds, never one that is made up.
- The search finds an entry from everyday words, in English and in Japanese, and knows every name a thing goes by.
- A specimen looks and acts like the thing, so that a person knows it at a glance.
- Pages are quick and clear on a phone and on a laptop, and a coding agent can read a copy of each page.
- What a visitor with a mouse, a finger or a keyboard sees and feels counts. This is no public-service site: ARIA
  attributes and accessibility conformance for their own sake are not needed.

## Where things are written

| File                       | What it holds                                                                   |
| -------------------------- | ------------------------------------------------------------------------------- |
| `README.md`                | The commands, the build, the content model, the checks and the hosting          |
| `DESIGN.md`                | The design values and rules that every page and specimen is built from          |
| `CONTRIBUTING.md`          | What an entry and a specimen must hold, and the commands to run before a change |
| `ERRORS.md`                | Each content problem code (`DW…`) and how to fix it                             |
| `docs/search-ranking.md`   | How the search ranks, and what was tried and left out: read it before tuning    |
| `docs/blume-patches.md`    | Each change of `scripts/patches/`, with the tests that fail without it          |
| `docs/end-to-end-tests.md` | How the browser tests are built, and what made them fail on a loaded machine    |

## Never

- **Never open the deployed site to check anything. A design review always runs on a local build.** Each request to it
  is billed. Build and serve on this machine: `pnpm build`, then `pnpm preview --host 127.0.0.1 --port <your own port>`,
  or the project skill `verify`. `deployed-site.test.ts` fails when a workflow, a script, a skill or a browser test names
  the host.
- Never commit, change or delete `reference/` (third-party screenshots, 7.6 GB), `.gstack/` (private, all but the tracked
  `.gstack/pregate.json`, which you may change) or `Web UI/` (found designs, in the main checkout alone). Never run a
  command that walks `reference/`: name folders in every glob.
- Other people's material stays out. Every specimen is written for this site, with no real product name, text, picture
  or personal data, and no sentence of a source is copied. A variant made from a private capture names it by
  `sourceHash` only.
- Never run `vercel deploy`, and never commit `.vercel/` or `.env.local`. Never change a licence (code under MIT, content
  under CC BY 4.0).
- Never silence a check: no fallow baseline or suppression, no skipped test, no raised limit. Fix the code. A check that
  does nothing for the concept is removed whole.

## The stack and the flow

The site runs on Blume 2.3.2 (Astro 7), with React, Base UI and Tailwind in the specimens. It is a static build on
Vercel, and its one function is the MCP server.

```text
content/**/*.mdx + variants/**/*.json
  → lib/catalog.ts (the one reader, checked by lib/schemas.ts)
  → features/* (views, each with its Markdown copy) and pages/ (routes)
  → dist/ (pages, specimen pages, .md copies, search index, meaning files, registry)
```

- There are no drafts: what is written is published (`draft: true` fails the build, DW1405).
- `main` is protected. A pull request merges through the merge queue (`gh pr merge <number> --auto`), and the merge is
  the production deploy. Vercel builds no other branch (`vercel.json`).
- A wrong content file fails every command at once, naming the file, the key and a code of `ERRORS.md`.

## Layout

| Folder          | What it holds                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| `content/`      | The pages in MDX. An entry is `content/atlas/<area>/<entry-id>.mdx`                                         |
| `variants/`     | One JSON file for each variant of an entry, its two stills and its accessibility tree                       |
| `specimens/`    | The code of the running variants: `.tsx`, or `.html` with no script                                         |
| `features/`     | One folder for each feature: components, logic and tests together                                           |
| `components/`   | The frame of every page: top bar, menu, footer, page tree, search dialog                                    |
| `pages/`        | Routes that Blume does not make from `content/`, each inside `SiteLayout`                                   |
| `lib/`          | Pure TypeScript that several features share                                                                 |
| `api/`          | The MCP server's Vercel function                                                                            |
| `scripts/`      | Commands, one folder for each kind: `content`, `sources`, `search`, `specimens`, `qa`, `release`, `patches` |
| `tests/site/`   | Playwright, the browser suite. `tests/walk/` is the walker, `tests/verify/` the journeys of the skill       |
| `tests/guards/` | Vitest tests that read the whole project and hold its rules, with the modules they share                    |
| `reviews/`      | One file for each released version: its review findings                                                     |
| `fonts/`        | The site's own build of Albert Sans, with tabular digits (Fontsource's has none)                            |

- `.fallowrc.json` puts every source file in a zone and says which zone may import which. A new folder needs a zone and a
  rule, and a new React specimen a line in `dynamicallyLoaded`.
- A new root file or top-level folder goes into `.gstack/pregate.json`, and a new root document into `ROOT_DOCUMENTS` of
  `specimens/specimen-styles.ts`, so that Tailwind reads no class from its prose.

### The modules to know

- `lib/catalog.ts` is the one reader of content and the one builder of addresses. `catalog-boundary.test.ts` lists the
  few modules that open a file, each with its reason. Every list of links asks `isLive(catalog, address)`.
- `lib/content-problems.ts` holds the problem codes. A code never changes and never gets a second meaning.
- `lib/site.ts` holds the site's name, its purpose, `SITE_URL` and the sections.
- `lib/inventory.json` lists the world's interface names and the sources that hold them. `destinationOf` joins a row to
  the entry it names. A row is made from sources, never thought up.
- `lib/source-ledger.json` says, by hash alone, where each private capture and tried idea went.
- Each internal of Blume is imported by one file alone (`blume-internals.test.ts`).
- `blume.config.ts` loads the catalog, injects the routes of specimens and variant files, gives the specimen host its
  registry, writes the inline head lines and tells Tailwind what to leave out.
- `components.ts` is Blume's component registry. A file of `specimens/` never goes in it.

## The entry page and its stage

- The first screen is rendered on the server for every variant at once. CSS shows the one that `data-entry-variant` on
  `<html>` names, and an inline head line sets that attribute from `?variant=` before the first paint.
- A second head line marks where a move inside the site stands. Read the marks through `lib/page-moves.ts`, and never
  follow the router from an island. Both lines are generated from functions (`lib/head-line.ts`): no branch and no
  comment in them.
- Each variant runs in a frame, in a document of its own: `pages/_specimens/[id].astro`, served at
  `/specimens/<variant-id>`. `frame-bridge.ts` is the specimen's side of the protocol. A page loads the code of its own
  specimen only.
- The pieces of an exhibition run in the article itself, through `ExhibitionPieceHost.tsx`.
- A browser runs one view transition at a time, and a named element takes no press while it runs: name pictures, never a
  control. While another page is on its way, the stage switches at once.
- The project skill `entry-stage-switch` model-checks the switch of variant. Run it before you change those files.

## Specimens

- `registry-module.ts` builds the registry from the `specimen` key of each variant file. No list is kept by hand.
- Only `pages/` imports from `specimens/`, and only its public files.
- After a change of a specimen, run `pnpm specimens:record`, look at the stills and commit what it writes. The suite
  compares them, the computed styles and the accessibility tree.
- `specimen-rules.test.ts` and the specs of `tests/site/` hold the rules of `DESIGN.md`, "Specimens". Fix the specimen,
  never the test.

## Search

- The search is Blume's (Orama) with the site's patch: the words first, then a meaning layer (word vectors, fetched when
  the dialog opens), then a reranker for each language. A question with a Japanese character fetches one more file.
- `search.keywords` of an entry is derived from its names and phrases: `pnpm keywords:fix` writes it, never a hand.
- `pnpm search:proof:check` ranks the frozen questions of `lib/search-questions.json` again and fails under 95 %.
  Whoever tunes the search never reads that file or `lib/search-held-questions.json`, whoever writes an entry's phrases
  opens no file of questions, and no rule names one entry.

## What agents read

- Every page has a Markdown copy (`<page>.md`). Each tag of the site has a serializer in `blume.config.ts`, so that no
  copy holds a component tag.
- `/api/mcp` is the MCP server (`features/agents/`): `search`, `list_pages`, `get_page` and `get_variant`. Each build
  bundles it into `api/_mcp-server.mjs`. `pnpm preview` serves no function.
- `/r/<variant-id>.json` is a shadcn registry item for each variant (`features/registry/`). It names the packages of
  `ALLOWED_PACKAGES` alone.

## Styles

- `theme.css` holds the tokens, and `DESIGN.md` lists each with its value: a test fails when the two differ. In the
  site's own style sheets a length, a font size and a time are tokens, never numbers.
- A control is a pill by the one rule of `theme.css`, and a page has one white control at most.
- Motion stands under `@media (prefers-reduced-motion: no-preference)`, and `:hover` under `(hover: hover)`.
- Blume's article styles are `.prose :where(...)` rules: a style of the site's own parts carries their root
  (`[data-entry-page] …`) to outrank them.
- The menu turns into the sidebar at 64rem. Use that width, never 1024px.
- The specimens are no part of this: each runs in its own document, on Tailwind's classes.

## Content and builds

- `pnpm build` is the one build, into `dist/`. `pnpm build:hosted` is the same build with a base address, which alone
  writes the sitemap and the social cards.
- A page names its sources in its own `read` and `see` lists. An entry names no variant: `position` in the variant's file
  gives the order.
- A Japanese name (`namesJa`) comes with the address of a Japanese page that holds it (DW3401 to DW3403).
- Titles are in sentence case, marks are straight and spelling is British (DW3101 to DW3103). `pnpm writing:fix` writes
  all three. The word for what an entry says of its use is "Used for".
- A file under `content/` or `variants/` is a file, never a link.

## Testing

- `pnpm test:unit` runs Vitest. A test stands beside its code, and a test that reads the whole project in
  `tests/guards/`. No unit test may take over 2 s in CI. A scan parses only the files whose text can hold what it looks
  for (`mayHold`), and one that is still slow runs in a worker thread (`lib/findings-without-coverage.ts`).
- `pnpm test:e2e` runs Playwright on five projects, one after another, each with its own report: Chrome, Firefox,
  Safari, an iPhone and an iPad. No workflow runs it: run the specs that a change touches on your machine, in every
  project they belong to. Read `docs/end-to-end-tests.md` before you write one.
- `pnpm walk` follows seeded moves of a reader in three engines. CI runs it on every pull request.
- `pnpm verify` runs every check in order.
- Ports: 8821 the suite, 8823 the recording, 8824 the walker, 8825 Page QA, 8830 to 8899 the skill `verify`.

## Code rules

`code-rules.test.ts` holds the first three.

- Every exported function, class and component has a docstring that says why it exists, when it runs and what calls it,
  with `@param`, `@returns`, `@throws` and `@example` where they apply.
- A one-line comment stands at each branch, loop and line that is not obvious.
- Use `test`, never `it`. Name a test by what a person can observe, and write Arrange, Act, Assert with hard-coded values.
- TypeScript is strict, with no `any` and no type assertion that can be avoided.
- An `.astro` file holds no logic: it calls a view function of a `.ts` module, which has unit tests.
- Before you write a helper, check that Blume or the project does not have it. Code lives with what uses it.
