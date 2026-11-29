# Design World

Design World is a reference site about interface design for developers who build UI with a coding agent. Each entry
names a UI pattern, shows its variants running, and gives a Prompt and checks to paste into the agent.

For now the repository holds the foundation: the tooling, the checks, the theme and one placeholder page.

## Install and run

You need Node.js 24 (`.node-version`) and pnpm 12.23.0 (the `packageManager` field of `package.json`).

```sh
pnpm install   # install the pinned dependencies
pnpm dev       # serve the site with hot reload at http://localhost:4321
pnpm build     # write the static site to dist/
pnpm preview   # serve dist/ locally
```

The site runs on Blume 2.2.7 (Astro 7): Markdown and MDX pages live in `content/`, custom `.astro` pages in `pages/`,
and the theme in `blume.config.ts` and `theme.css`. `DESIGN.md` holds the design values and rules.

The build reads its public base address from `SITE_URL` (`SITE_URL=https://example.com pnpm build`). With it, the
build writes `sitemap.xml` and the social cards; without it, it writes neither. Blume's documentation says it detects
the address itself on Vercel and Netlify (not tried here: no deploy exists).

## Checks

| Check            | Command             | What runs                                                                         |
| ---------------- | ------------------- | --------------------------------------------------------------------------------- |
| Format           | `pnpm format:check` | Prettier with the Astro plugin                                                    |
| Types            | `pnpm typecheck`    | `tsc` over the TypeScript sources                                                 |
| Lint             | `pnpm lint`         | ESLint with `eslint-config-ts-prefixer`; a warning fails it                       |
| Unit tests       | `pnpm test:unit`    | Vitest with V8 coverage; writes `coverage/coverage-final.json`                    |
| Build            | `pnpm build`        | `blume build`                                                                     |
| Astro types      | `pnpm check`        | `blume check --strict`: `astro check` of the pages and components, and content    |
| Links            | `pnpm validate`     | `blume validate --strict`: internal links, anchors and assets; warnings fail it   |
| End-to-end tests | `pnpm test:e2e`     | Builds, then runs Playwright (Chromium) on the production build, served locally   |
| Dead code        | `pnpm dead-code`    | `fallow dead-code`                                                                |
| Duplication      | `pnpm dupes`        | `fallow dupes`                                                                    |
| Architecture     | `pnpm architecture` | `fallow architecture`: import cycles, the zone rules, every source file in a zone |
| Health           | `pnpm health`       | `fallow health`, scored from the coverage of `pnpm test:unit` (run that first)    |
| Everything       | `pnpm verify`       | Every check above, in that order                                                  |

The fallow checks fail on any finding at fallow's default thresholds. There are no baseline files and no suppression
comments. CI runs the same checks on every push to `main` and every pull request to `main` (`.github/workflows/`),
plus a report-only fallow job (audit, flags, security, suppressions) that writes to the job summary.

On a new machine, `pnpm test:e2e` needs Chromium once: `pnpm exec playwright install chromium`.

## Licence

Licence: not chosen yet.
