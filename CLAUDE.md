# Design World

A reference site about interface design for developers who build UI with a coding agent, on Blume 2.2.7 (Astro 7).
`README.md` lists the commands; `DESIGN.md` holds the design values and rules.

## Never

- Never commit, move, change or delete `reference/` (third-party screenshots, 7.6 GB) or `.gstack/` (private scratch).
  One file there is tracked: `.gstack/pregate.json`, the policy of gstack's pre-gate (which root files and folders
  `/gstack-ship` expects, and which findings of its secret scan are known to be harmless), shared as in the owner's
  other repositories.
- Never run a command that walks `reference/`. Name folders in every glob (Vitest, `tsconfig.json`), or exclude it as
  the scripts do (Prettier's `'!reference/**'`, ESLint's ignores read from `.gitignore`). Git, fallow and Tailwind's
  scanner skip what `.gitignore` lists.
- No licence file: the owner has not chosen a licence.

## Layout

- `content/`: Blume's content root (Markdown and MDX pages).
- `pages/`: custom `.astro` pages. `pages/index.astro` wins over `content/index.mdx` at `/` (Astro warns about the
  shadowed route at build time; the Markdown copy `/index.md` is still written).
- `components/`: shared `.astro` chrome. `SiteLayout.astro` is the shell of every custom page; no page uses Blume's
  `PageLayout` or `RootLayout`, which bring Blume's header.
- `lib/`: pure TypeScript shared across features. `lib/site.ts` is the single source of the site name, the base
  address (`SITE_URL`) and the seven sections with their `live` flags.
- `features/<feature>/`: a feature's own components, logic and tests. `scripts/`: build scripts. Neither exists yet.
- `tests/`: Playwright specs only.
- Root: `blume.config.ts`, `theme.css` (the palette; `blume.config.ts` reads Blume's two colours from it),
  `DESIGN.md` and `design-document.test.ts`, which keeps the two in step.
- Every source file must be in a zone of `.fallowrc.json` (`coverage.requireAllFiles`): a new folder needs a zone and
  a rule before fallow passes.

## Testing

- Unit tests: `pnpm test:unit`, Vitest with V8 coverage. Files are `*.test.ts` beside the code they test (the root,
  `lib/`, `features/`, `scripts/`). The run writes `coverage/coverage-final.json`, which `pnpm health` scores from.
- End-to-end tests: `pnpm test:e2e`, Playwright in Chromium against the production build, which the command builds
  and serves on 127.0.0.1:8821 itself. Specs are `tests/*.spec.ts`.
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
  risky, and Vitest cannot read `.astro` files).
- Never weaken a check: no fallow baseline, no suppression or disabling comments, no skipped tests, no lowered
  thresholds. Fix the code, or the configuration where it misdescribes the project.
- Before writing a helper, check that Blume or the project does not already have it. Code lives with what uses it.
- The word is "Prompt", never "Say".
