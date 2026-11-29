# Design World

A reference site about interface design for developers who build UI with a coding agent, on Blume 2.2.7 (Astro 7).
`README.md` lists the commands, the two builds and the content model; `DESIGN.md` holds the design values and rules.

## Never

- Never commit, move, change or delete `reference/` (third-party screenshots, 7.6 GB) or `.gstack/` (private scratch).
- Never run a command that walks `reference/`. Name folders in every glob (Vitest, `tsconfig.json`), or exclude it as
  the scripts do (Prettier's `'!reference/**'`, ESLint's ignores read from `.gitignore`). Git, fallow and Tailwind's
  scanner skip what `.gitignore` lists.
- No licence file: the owner has not chosen a licence.
- Never publish content: everything written is a draft. Only the owner removes `draft: true`, marks a variant
  `"checked"` or writes a source's `lastSeen`.

## Layout

- `content/`: Blume's content root. `index.mdx` is the home page (`/`); `atlas/index.mdx` and
  `atlas/<area>/index.mdx` are the indexes; `atlas/<area>/<entry-id>.mdx` are the entries (`type: term`, body
  `<EntryPage />`).
- `variants/<entry-id>/<variant-id>.json`: one file per variant of an entry.
- `components.ts`: Blume's component registry. `layout` replaces Blume's `Header` and `MobileNav`; `mdx` adds the
  tags the content uses (`EntryPage`, `LiveContents`, `AtlasAreas`, `AreaEntries`). A file under `specimens/` never
  goes in it (`component-registry.test.ts` fails if one does).
- `components/`: the site's chrome. `SiteHeader.astro` (the top bar), `MobileNav.astro` (the menu below 1024px),
  `SectionLinks.astro`, and their logic in `header-links.ts` and `menu-toggle.ts`.
- `features/<feature>/`: a feature's own components, logic and tests. `features/entry/`: the entry page
  (`EntryPage.astro`, `EntryFirstScreen.astro`, `EntrySources.astro`, its view in `entry-view.ts`, its Markdown copy
  in `entry-markdown.ts`, the issue link in `report-problem.ts`). `features/indexes/`: the derived lists of the
  home page and the indexes, and their Markdown copies.
- `lib/`: pure TypeScript shared across features. `lib/catalog.ts` is the one reader of content and the one builder
  of addresses; no other module reads content or builds a site address. `lib/schemas.ts` holds the Zod schemas
  (`blume.config.ts` and the catalog both use them). `lib/site.ts` holds the site name, the repository, `SITE_URL`
  and the seven sections; a section is linked only when the catalog reports it live.
- `tests/`: Playwright specs only: `tests/review/` runs against the review build, `tests/production/` against the
  production build.
- Root: `blume.config.ts`, `components.ts`, `theme.css` (the palette and the overrides of Blume's chrome;
  `blume.config.ts` reads Blume's two colours from it), `astro-components.d.ts` (the `.astro` module type for `tsc`),
  `DESIGN.md` and `design-document.test.ts`, which keeps the two in step, and the root guard tests.
- No custom pages yet: Blume renders every page from `content/`. A `pages/` folder needs a fallow zone, a rule and
  an entry point again (`pages/**/*.astro`), and `astro:*` back in `ignoreDependencies` if it imports Astro's modules.
- Every source file must be in a zone of `.fallowrc.json` (`coverage.requireAllFiles` fails on any file outside
  one): a new folder needs a zone and a rule before fallow passes.

## Content and builds

- `pnpm build` is the production build (drafts left out); `pnpm build:review` is the review build (drafts shown,
  `DESIGN_WORLD_SHOW_DRAFTS=1`, runtime and output in `.blume-review/`). The catalog shows draft variants only when
  `DESIGN_WORLD_SHOW_DRAFTS=1`, and counts an area or section live only with entries this build shows.
- `blume.config.ts` loads the catalog when Blume loads the configuration: a wrong file fails every command at once,
  naming the file and the key. It also leaves out the index pages that would list nothing (`content.exclude`).
- A page's Markdown copy (`<page>.md`) comes from Blume; each of the site's tags has a serializer in
  `blume.config.ts` (`agents.markdownComponents`) so that no copy carries a component tag. A serializer gets the
  page's frontmatter only, so the entry's copy finds the entry by its title, which the catalog keeps unique.
- Entry search keywords are the words `deriveSearchKeywords` gets from `otherNames` and `describedAs`; the build
  fails when they differ, and the error gives the list to paste.
- Blume's article styles are `.prose :where(...)` rules that ignore `not-prose`: styles of the site's own parts
  inside an article carry their root (`[data-entry-page] ...`) to outrank them.

## Testing

- Unit tests: `pnpm test:unit`, Vitest with V8 coverage. Files are `*.test.ts` beside the code they test (the root,
  `lib/`, `components/`, `features/`, `scripts/`); DOM tests run in happy-dom (`// @vitest-environment happy-dom`).
  The run writes `coverage/coverage-final.json`, which `pnpm health` scores from.
- End-to-end tests: `pnpm test:e2e`, both builds, then Playwright in Chromium: the production build served by
  `blume preview` on 127.0.0.1:8821, the review build by Astro's preview server on 127.0.0.1:8822
  (`pnpm preview:review`; `--ignore-lock` keeps it in the foreground, which Astro otherwise drops when an agent runs
  it). Specs are `tests/review/*.spec.ts` and `tests/production/*.spec.ts`.
- Use `test`, never `it`. Name each test by observable behaviour. Arrange, Act, Assert, with those three comments.
  Hard-code expected values. Prefer descriptive, repeated setup over shared helpers. Use `toBeVisible()` for what is
  on screen.
- `pnpm verify` runs every check in order; run it before handing work over.

## Code rules

- English for code, comments and documents. TypeScript strict, no `any`, no type assertion unless unavoidable.
- Every exported function, class and component has a docstring saying why it exists, when it runs and what calls it,
  with `@param`, `@returns`, `@throws` and `@example` where they apply. Refer to workspace symbols as `{@link Symbol}`.
- A one-line comment at each branch, loop and non-obvious line.
- No logic in `.astro` files: script logic goes into a `.ts` module with unit tests (fallow scores inline scripts as
  risky, and Vitest cannot read `.astro` files). A component's frontmatter calls a view function and lays out what
  it returns.
- Never weaken a check: no fallow baseline, no suppression or disabling comments, no skipped tests, no lowered
  thresholds. Fix the code, or the configuration where it misdescribes the project.
- Before writing a helper, check that Blume or the project does not already have it. Code lives with what uses it.
- The word is "Prompt", never "Say".
