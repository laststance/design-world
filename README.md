# Design World

Design World is a reference site about interface design for developers who build UI with a coding agent. Each entry
names a UI pattern, shows its variants running, and gives a Prompt and checks to paste into the agent.

The repository holds the site's frame (header, menu, theme), the content model, and the first two entries, Drawer
and Modal, both drafts. The variants run on the page in a later step; for now each variant is listed as text.

## Install and run

You need Node.js 24 (`.node-version`) and pnpm 12.23.0 (the `packageManager` field of `package.json`).

```sh
pnpm install          # install the pinned dependencies
pnpm dev              # serve the site with hot reload at http://localhost:4321, drafts shown
pnpm build            # the production build: dist/, drafts left out
pnpm build:review     # the review build: .blume-review/dist/, drafts shown
pnpm preview          # serve the production build
pnpm preview:review   # serve the review build
```

The site runs on Blume 2.2.7 (Astro 7): Markdown and MDX pages live in `content/`, the theme in `blume.config.ts`
and `theme.css`, and the site's own components in `components/` (the header) and `features/` (the entry page and
the index lists). `DESIGN.md` holds the design values and rules.

The build reads its public base address from `SITE_URL` (`SITE_URL=https://example.com pnpm build`). With it, the
build writes `sitemap.xml` and the social cards; without it, it writes neither. Blume's documentation describes
detecting the address on Vercel and Netlify itself (not tried here: no deploy exists).

## Two builds

Every entry and every variant starts as a draft, and only the owner's review publishes it.

- **Production** (`pnpm build`, into `dist/`): Blume leaves out every page with `draft: true`, and the catalog leaves
  out every draft variant. An area or a section is live only with published entries, so with every entry still a
  draft the site is the home page alone, showing "Nothing is published yet.", and links nowhere empty: the Atlas
  index and the area indexes are left out of the build too (`content.exclude`, from the catalog).
- **Review** (`pnpm build:review`, into `.blume-review/dist/`): `blume build --preview` with
  `DESIGN_WORLD_SHOW_DRAFTS=1`, in a runtime folder of its own (`BLUME_RUNTIME_DIR=.blume-review`), so that both
  builds exist side by side. It shows every draft, for the owner to read before publishing. Blume skips its deploy
  files (`llms.txt`, the sitemap) for a build in its own runtime folder.

`pnpm dev` shows drafts too (Blume's dev server renders them; the script sets `DESIGN_WORLD_SHOW_DRAFTS=1`).

## Content model

- **Entry**: one MDX file per pattern, `content/atlas/<area>/<entry-id>.mdx`, with `type: term`, `mode: wide` and a
  body of `<EntryPage />` only; the page is rendered from the frontmatter. The title is the entry's name and the
  description its one-sentence definition. The other keys (`area`, `otherNames`, `describedAs`, `notTheSameAs`,
  `prompt`, `checks`, `read`, `see`, and `search.keywords`) are declared in `lib/schemas.ts`; Blume checks them on
  every `type: term` page, so a missing or unknown key fails the build at the file.
- **Variant**: one JSON file per variant, `variants/<entry-id>/<variant-id>.json`, with the id `<entry-id>--<slug>`,
  which never changes once published. Its schema is `VARIANT` in `lib/schemas.ts`.
- **Catalog**: `lib/catalog.ts` is the one reader of content and the one builder of addresses. It parses every
  entry and variant again with the same schemas, applies the drafts rule, knows which areas and sections are live,
  and fails the build, naming the file and the key, when a variant or a `notTheSameAs` names no entry, when
  `search.keywords` differ from the words derived from `otherNames` and `describedAs`, or when a file is misplaced.
- **Markdown copy**: Blume writes `<page>.md` beside every page. Serializers in `blume.config.ts`
  (`agents.markdownComponents`) turn the site's tags into plain Markdown there, so an entry's copy carries the whole
  entry and no component tag.

### Adding an entry

1. Copy `content/atlas/components/drawer.mdx` to `content/atlas/<area>/<entry-id>.mdx` (an area from `AREA_IDS`).
2. Fill in the frontmatter; keep `draft: true`. Run `pnpm build` once: if `search.keywords` are out of step, the
   error gives the list to paste.
3. Add its variants as `variants/<entry-id>/<entry-id>--<slug>.json`, each with `"status": "draft"`.
4. Read it in the review build (`pnpm build:review && pnpm preview:review`).
5. Only the owner publishes: removing `draft: true`, marking a variant `"checked"`, writing a source's `lastSeen`.

## Checks

| Check            | Command             | What runs                                                                                        |
| ---------------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| Format           | `pnpm format:check` | Prettier with the Astro plugin                                                                   |
| Types            | `pnpm typecheck`    | `tsc` over the TypeScript sources                                                                |
| Lint             | `pnpm lint`         | ESLint with `eslint-config-ts-prefixer`; a warning fails it                                      |
| Unit tests       | `pnpm test:unit`    | Vitest with V8 coverage; writes `coverage/coverage-final.json`                                   |
| Astro types      | `pnpm check`        | `blume check --strict`: `astro check` of the components, and content diagnostics                 |
| Links            | `pnpm validate`     | `blume validate --strict`: internal links, anchors and assets; warnings fail it                  |
| Builds           | `pnpm build`        | `blume build`, the production build (`pnpm build:review` makes the review build)                 |
| End-to-end tests | `pnpm test:e2e`     | Both builds, then Playwright (Chromium): `tests/review/` and `tests/production/`, served locally |
| Dead code        | `pnpm dead-code`    | `fallow dead-code`                                                                               |
| Duplication      | `pnpm dupes`        | `fallow dupes`                                                                                   |
| Architecture     | `pnpm architecture` | `fallow architecture`: import cycles, the zone rules, every source file in a zone                |
| Health           | `pnpm health`       | `fallow health`, scored from the coverage of `pnpm test:unit` (run that first)                   |
| Everything       | `pnpm verify`       | Every check above, in that order                                                                 |

The fallow checks fail on any finding at fallow's default thresholds. There are no baseline files and no suppression
comments. CI runs the same checks on every push to `main` and every pull request to `main` (`.github/workflows/`),
both builds included, plus a report-only fallow job (audit, flags, security, suppressions) that writes to the job
summary.

On a new machine, `pnpm test:e2e` needs Chromium once: `pnpm exec playwright install chromium`.

## Licence

Licence: not chosen yet.
