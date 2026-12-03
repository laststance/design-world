# Design World

Design World is a reference site about interface design for developers who build UI with a coding agent. Each entry
names a UI pattern, gives a Prompt and checks to paste into the agent, and runs the variants it has.

The site is at [design-world-two.vercel.app](https://design-world-two.vercel.app).

The repository holds the site's frame (header, menu, theme), the content model, and the first two entries, Drawer
and Modal, both drafts. An entry page with a variant to show opens on a stage where its variants run (each one a page
of its own, framed on the stage), with the variant's Prompt, the entry's checks and a control that copies them; one
with none shows its own Prompt and checks, and the control.

## Install and run

You need Node.js 24 (`.node-version`) and pnpm 12.23.0 (the `packageManager` field of `package.json`).

```sh
pnpm install          # install the pinned dependencies
pnpm dev              # serve the site with hot reload at http://localhost:4321, drafts shown
pnpm build            # the production build: dist/, drafts left out
pnpm build:review     # the review build: .blume-review/dist/, drafts shown
pnpm build:published  # a sample of the site once part of it is published: .published-sample/dist/ (for the tests)
pnpm preview          # serve the production build at http://localhost:4321
pnpm preview:review   # serve the review build at http://localhost:4321 (it stops where the port is taken)
pnpm specimens:record # make the review build, then record each variant's still and accessibility tree
pnpm review:summary   # what waits for the owner's review, and each area and kind of site against its v1 floor
pnpm review           # the owner's review, at a terminal: one draft at a time (see "The review helper")
pnpm live production  # ask the deployed site what it answers (the Live workflow runs it after each deployment)
```

Run by hand, `pnpm preview` and `pnpm preview:review` serve at `http://localhost:4321`, which answers on `localhost` and
not on `127.0.0.1`. Only the test suite adds `--host 127.0.0.1` and a port of its own to them (8821 for the production
build, 8822 for the review build).

`pnpm specimens:record` writes each file it records into a folder of its own beside the file's place (`.recording-*`),
then moves each over its place in one step, one place after the other, and removes its folders once they are empty. It
assumes that no other writer changes the project's folders while it runs, those folders among them: it looks at the
paths and the folders on the way once, before it writes, so a folder on the way that is swapped for a link after that
look is not seen. A failed write leaves every place as it was, and so does a first move that fails. A later move that
fails leaves a set part new and part old, which the error names place by place. The tests fail on such a set only where
an old file differs from the specimen as it runs now in what they compare (a look its fingerprint reads, a tree, a
still's picture beyond its tolerance), and any other difference is not seen, so make the set whole rather than judge it
by a green suite: git gives a place the error lists as already new back what was committed or staged, one such place at
a time and no other path (`git restore -- <path>` takes back whatever was changed at any path it is given), and a
recording git never had is made again only by a new run, from the code as it is then.

The site runs on Blume 2.2.7 (Astro 7): Markdown and MDX pages live in `content/`, the theme in `blume.config.ts`
and `theme.css`, and the site's own components in `components/` (the header) and `features/` (the entry page with
its stage, the index lists, the variant files). The specimens (React, Base UI and Tailwind) live in `specimens/`, and
their one route in `pages/_specimens/[id].astro`, which the integration in `blume.config.ts` mounts only in a build
that shows a variant. `DESIGN.md` holds the design values and rules.

The build reads its public base address from `SITE_URL` (`SITE_URL=https://example.com pnpm build`), or, when that is
unset, from what Vercel gives its builds, which is how the deployed site gets its address. With an address the build
writes `sitemap.xml` and the social cards; without one it writes neither. On any other host set `SITE_URL`:
Blume finds that host's address for its own pages, but the site's Markdown copies read this one.

A build judges how long ago the owner opened each source from one moment, the same for its check of the content (a
`lastSeen` later than the day after it fails the build) and for every page and Markdown copy: the moment the command
starts, or the instant `DESIGN_WORLD_BUILD_MOMENT` gives
(`DESIGN_WORLD_BUILD_MOMENT=2026-11-30T12:00:00.000Z pnpm build:review`; set to nothing it gives none, and a day the
calendar does not have fails the command), so that a build pinned at a moment gives the same verdict on any day. The
dev server, which can run for days, takes no moment unless one is given: its check of the content and its pages judge
from the clock as each page renders, so a `lastSeen` of the day never fails a server started the day before. Once
done, a build records its moment in its runtime folder (`.blume-review/design-world-build-moment.txt` for the review
build, never published, written as a new file that takes the record's place in one step, never through a link there),
and the review tests judge from it rather than from their own clock (`lib/build-moment.ts`).

## Two builds

Every entry and every variant starts as a draft, and only the owner's review publishes it.

- **Production** (`pnpm build`, into `dist/`): Blume leaves out every page with `draft: true`, and the catalog leaves
  out every draft variant. An area or a section is live only with published entries, so with every entry still a
  draft the site is the home page alone, showing "Nothing is published yet.", and links nowhere empty: the Atlas
  index and the area indexes are left out of the build too (`content.exclude`, from the catalog). A variant gets its
  specimen page, its specimen's code, its JSON file, its still and the style rules only its specimen asks for only in
  a build that shows it, so this build has none of them yet, nor the specimen route itself.
- **Review** (`pnpm build:review`, into `.blume-review/dist/`): `blume build --preview` with
  `DESIGN_WORLD_SHOW_DRAFTS=1`, in a runtime folder of its own (`BLUME_RUNTIME_DIR=.blume-review`), so that both
  builds exist side by side. It shows every draft, for the owner to read before publishing. Blume skips its deploy
  files (`llms.txt`, the sitemap) for a build in its own runtime folder.

`pnpm dev` shows drafts too (Blume's dev server renders them; the script sets `DESIGN_WORLD_SHOW_DRAFTS=1`).

Two switches decide whether drafts show: Blume's own (`blume dev`, `blume sync`, or `--preview`) for the pages, and
`DESIGN_WORLD_SHOW_DRAFTS=1` for the variants (their specimen pages, JSON files and stills). The scripts above set
both together. Set apart, they fail the command at once with the script to run (`lib/draft-mode.ts`): a build that
left the draft pages out would otherwise still ship their specimens. `--preview` is written in one way and in one
place only (plain, after the command): any other way fails the command too.

## Content model

- **Entry**: one MDX file per pattern, `content/atlas/<area>/<entry-id>.mdx`, with `type: term`, `mode: wide` and a
  body of `<EntryPage />` only; the page is rendered from the frontmatter. The title is the entry's name and the
  description its one-sentence definition. The other keys (`area`, `otherNames`, `describedAs`, `notTheSameAs`,
  `prompt`, `checks`, `read`, `see`, and `search.keywords`) are declared in `lib/schemas.ts`; Blume checks them on
  every `type: term` page, so a missing or unknown key fails the build at the file. `describedAs` holds two to five
  phrases: the ways people describe the thing before they know its name.
- **Source**: one YAML file per outside page, `content/sources/<id>.yaml`, with its `title`, `url`, `publisher` and
  `kind`, which every page that uses it shares. A page names it under `read` or `see` by the file's name and adds what
  is its own: `lookFor`, and `lastSeen`, the day the owner last opened it (a quoted `YYYY-MM-DD`) with `reviewHash`,
  the hash of the address and of `lookFor` as they were that day. Only the review helper writes the two, together. The
  catalog joins a use with its file, fails on a use that names no file and on two files with one address, and takes
  the day away from a use whose address or `lookFor` changed since: it waits for the owner again.
- **Decision**: one MDX file per question, `content/decisions/<slug>.mdx`, with `type: decision`: its `question`, the
  two or three `variants` it compares, each by its id with `chooseWhen`, at least four sources under `read` and at
  least five `checks`, which hold whichever variant is chosen. Its article is written once, with no text of a
  variant's own, inside the one tag `<DecisionPage>`, which lays the page out around it. The catalog reads and checks
  every decision at every command. A decision is published (`draft: false`, the owner's alone) only once every variant
  it compares is checked and its entry published: the build fails otherwise, naming the decision and the variant. Its
  title is often a question, so its row in the page tree takes a label that is none (`sidebar.label`): a row there is a
  label at 14px, and a sentence is set at 16px or more.
- **Variant**: one JSON file per variant, `variants/<entry-id>/<variant-id>.json`, with the id `<entry-id>--<slug>`,
  which never changes once the owner has checked the variant: `content/checked-variants.json` lists the ids of the
  checked ones, and a build without a variant of a listed id fails, so a rename is refused. Its schema is `VARIANT`
  in `lib/schemas.ts`; a variant found elsewhere or kept from a trial names the capture or the session it came from
  by `sourceHash`, the SHA-256 of that file, which is never in the repository. Its `status` is `draft` until the owner
  checks it with the review helper, which writes `checked` with `reviewHash`, the hash of the variant's own text and
  of its own specimen file as they were then; a checked variant that has changed since is a draft again for every
  build. An entry and a variant may name the kinds of site they are for under `siteKinds` (`product-app`,
  `marketing-site`, `shop`, `editorial`, `portfolio`, `documentation`). Beside it are its still
  (`<variant-id>.png`), the still a phone's stage shows (`<variant-id>.narrow.png`, none for a mobile variant) and its
  accessibility tree (`<variant-id>.aria.yml`), all written by `pnpm specimens:record` and committed. Its optional
  `position` says where it comes among its entry's variants (1 is first); the first one the build shows is the one the
  stage opens on. The order is in the variants' files because an entry's frontmatter is published whole, in the page's
  Markdown copy, and must name no draft.
- **Specimen**: the running variant, a React component under `specimens/<entry-id>/` (Base UI and Tailwind), on a
  page of its own at `/specimens/<variant-id>`: its own document with no part of the site's frame, `noindex` (and no
  canonical link beside it). One route (`pages/_specimens/[id].astro`) renders one island, `specimens/SpecimenHost.tsx`,
  which loads the variant's specimen as a lazy chunk of its own from a registry each build generates:
  `lib/specimen-files.ts` names the file of every specimen, and the integration in `blume.config.ts` serves the host
  a module with no file (`virtual:design-world/specimen-registry`) that imports the specimens of the variants the
  build shows and no others, so a build holds no code of a specimen it leaves out; nor do its style sheets hold a rule
  only such a specimen asks for, since the integration has Tailwind leave out every file of `specimens/` that no shown
  variant runs, and the tests, the scripts, the test files and the documents at the root
  (`specimens/specimen-styles.ts`, which follows what the route and the shown specimens import as Vite finds it,
  wherever the file is, and fails the build on a link they need and on an import it does not read: a code file with a
  query, `import.meta.glob()`, an `import()` of a path not written out, a script element with a `src` (one in an HTML
  comment too), a path from the root or a subpath import, an address with a scheme (`file:`, `http:`…), a path that
  leads out of the project, a specimen the registry names outside `specimens/`, a Markdown page, a worker or
  `new URL(…, import.meta.url)`, a folder that holds a `package.json`, a path that names no file; and on path aliases
  in `tsconfig.json`, or one TypeScript cannot read whole, since it takes every bare specifier for a package). That
  list is a forecast, which Vite's own loading judges: a module a build or the dev server loads that it left out stops
  the command, and so, once a build is done, does a file it kept that the build never loaded, or a file outside
  `specimens/` that only what the build leaves out imports (the specimens it does not show, and in a build that shows
  none the specimen route with its host), unless Tailwind never reads such a file for classes (a picture, a font, a style
  sheet). The judge compares paths from the project's folder, which it takes as given and as the disk spells it, as
  Vite names its modules. The integration mounts the route
  only in a build that shows a variant (the `_` keeps Blume from mounting it in every build): a route with no page
  would still have its island bundled. `?state=open|closed` forces the state it starts in (else the variant's
  `stillState`); the stage frames it with `?token=`. Until the island is there the page holds words, which show when
  its script has not come after four seconds, and at once where no script runs, with the variant's still once it has
  one (until then they promise no picture). Sibling specimens share the fake application (`specimens/shared/`) and its
  neutral sample data; a list of classes lives in a file that only the specimens using it load, so that a build that
  shows another one holds none of its rules (`specimens/specimen-styles.test.ts` fails otherwise), and a file of
  `specimens/` named `class-names.ts` or ending in `-class-names.ts` holds such lists alone, each
  `export const NAME = '<classes>'`; a module that only specimens load lives in `specimens/` (a build that leaves them
  out stops otherwise).
- **Variant files for agents**: `/variants/<variant-id>.json` (the variant, its Prompt, the entry's checks and its
  two addresses) and `/stills/<variant-id>.png`, written by two prerendered routes that the integration in
  `blume.config.ts` injects (`features/variant-files/`), one file per variant the build shows. An agent finds them
  through the Markdown copy of the entry's page (`<page>.md`; `llms.txt` lists the published pages), which links each
  variant's file; they stay out of `/api/`, which Blume's `openapi.json` describes as its own. The integration also
  puts two inline head lines: one marks `<html>` with the variant an address names (`?variant=<id>`) and selects its
  tab, the other marks where a move inside the site stands (`lib/page-moves-line.ts`), which `theme.css` and the stage
  read.
- **Files for agents**: Blume writes `llms.txt` (the published pages), `llms-full.txt` (their Markdown in one file)
  and a Markdown twin of each page at its address with `.md` added. The integration adds a full file for each section
  a build has pages of, `<section>/llms-full.txt` (`lib/section-llms.ts`, from the twins, once the build is done), and
  `llms.txt` names those of the live sections.
- **Catalog**: `lib/catalog.ts` is the one reader of content and the one builder of addresses
  (`catalog-boundary.test.ts` lists the few other modules that open a file, take a page's frontmatter from Blume or
  write an address out, and fails on any module that is not on its list). It finds an entry by its address, its id,
  its title or one of its other names, and what leads to an entry: the entries that name it as a near entry and the
  decisions that compare its variants. It parses every entry, decision, source and variant again with the same
  schemas, applies the drafts rule, knows which areas and sections are live, and fails the build, naming the file and
  the key, when a variant or a `notTheSameAs` names no entry, when `search.keywords` differ from the words derived
  from `otherNames` and `describedAs`, when a page would be published although nobody has said so (one in the Atlas
  without `type: term`, one anywhere else without `draft`, an entry without `draft`), when two variants of an entry
  have one `position`, when an area with an entry has no index page, when a file is misplaced, or when it is a link.
  It lists every problem at once, each with the value that caused it, what to do and a code that never changes
  (`DW1208`); `ERRORS.md` explains each code under a heading of its own, and the list ends with those places.
- **Markdown copy**: Blume writes `<page>.md` beside every page. Serializers in `blume.config.ts`
  (`agents.markdownComponents`) turn the site's tags into plain Markdown there, so an entry's copy carries the whole
  entry and no component tag; each variant comes with its address on the entry and its JSON file, absolute once the
  site has a base address (`SITE_URL`).

## The decision page

A decision's page (`/decisions/<slug>`) is a page of the site's own: the route `pages/decisions/[slug].astro` renders
the decision's file through `<DecisionPage>` (`features/decision/`), in the site's frame at the whole width, with the
same top bar and no page tree beside it. The file is a content page at the same address too, so that Blume writes its
Markdown copy, its search record and its line in `llms.txt`; the route outranks Blume's own page there, which Astro
says in the build's log once for each decision ("conflicts with higher priority route").

From the top it reads: what kind of page it is, the title, the decision in one sentence, how much there is to
compare, read and check, "Copy page" and "Report a problem"; the question, with each variant and when to choose it;
the stage with the variants it compares, the Prompt of the one on show, the checks and "Copy prompt for <variant> + n
checks" (the entry page's first screen, with the decision's checks); then, beside the contents, which stay in view
from 64rem, the article, Read, each variant's Prompt with a "Copy" of its own and the way to its entry, and the
checks as cards. `?variant=<id>` opens the page on a variant, as on an entry. The Markdown copy carries the question,
each variant with when to choose it, its address, its JSON file and its Prompt, then the article, the sources and the
checks.

## The entry page

The first screen is one island rendered on the server: the stage at the left and, at the right, the copy control, the
Prompt of the variant on the stage and the entry's checks (in a window under 1264px they stack, and the copy control
is fixed to the bottom of the screen). The stage shows the variant's still first, then the specimen in a frame once
the frame reports ready with its token (after 8 seconds on the screen without it: "Could not load", "Try again"). The
frame shows the variant's window (1024 by 576, or 390 by 844 for mobile) scaled to the stage's width under a fine
primary pointer (a laptop with a touch screen too), never below 0.6; under a coarse one (a phone, a tablet) or on a
narrower stage it lays out at the stage's own width. From the page the stage is one keyboard stop, "Operate the
specimen", whose label always shows on a device with a touch screen, in a strip above the specimen; inside, an Escape
that no open overlay takes hands focus back to it, and so does the strip there, by then "Leave the specimen", a button
to assistive technology that the focus cannot reach (the focus in the frame is the one sign of being inside). A framed
specimen page keeps its own root inert until the reader enters, and again once focus is back on the entry page, and
takes the stage's word to let the reader in only while its frame is not inert: the `inert` on the `<iframe>` stops
presses and the Tab key, but not a `focus()` the specimen calls itself, as an overlay does when it opens. The frame
is of the site's own origin: it keeps the reader's keyboard out, and is no
security boundary. `?variant=<id>` opens the page on a variant and the switch keeps the address in step without adding
history. `DESIGN.md` has the rules.

### Adding an entry

1. Copy `content/atlas/components/drawer.mdx` to `content/atlas/<area>/<entry-id>.mdx` (an area from `AREA_IDS`). The
   first entry of an area needs the area's index page too, `content/atlas/<area>/index.mdx` (without `draft`: a build
   that shows none of its entries leaves it out); the build fails until it is there.
2. Fill in the frontmatter; keep `draft: true` (an entry without the key fails the build). A source under `read` or
   `see` is named by its file: add `content/sources/<id>.yaml` first for one the site does not have yet, after
   opening the page it names. Run `pnpm build` once: if `search.keywords` are out of step, the error gives the list to
   paste.
3. Add its variants as `variants/<entry-id>/<entry-id>--<slug>.json`, each with `"status": "draft"`, and give them a
   `position` when the first by title is not the one to open on.
4. Add a specimen for each variant (below), then run `pnpm specimens:record` for the stills and the trees.
5. Read it in the review build (`pnpm build:review && pnpm preview:review`).
6. Only the owner publishes: writing `draft: false`, marking a variant `"checked"` (its id goes on
   `content/checked-variants.json` in the same change), writing a source's `lastSeen`.

### Adding a specimen

1. Write the component in `specimens/<entry-id>/<Name>.tsx`, a default export that takes `SpecimenProps`
   (`specimens/specimen-state.ts`) and starts in `initialState` (`open` or `closed`). Build it on the shared screen and
   sample data in `specimens/shared/`, with Base UI and Tailwind utilities; neutral sample content only (no person, no
   address, no product, no brand, no outside picture).
2. Mark its overlay `data-specimen-overlay` (Base UI marks it `data-open` while open; a hand-made panel sets it) and
   the control focus goes to when the reader enters the frame `data-specimen-start`. An Escape while an overlay is
   open is the overlay's; the next one leaves the frame.
3. Register its file in `lib/specimen-files.ts` under the variant's id (never in `components.ts`), and add the same
   path to `dynamicallyLoaded` in `.fallowrc.json`: only the registry module each build generates loads it, which
   fallow cannot follow. A shown variant without a specimen fails the build; `lib/specimen-files.test.ts` fails on a
   registered file that does not exist, on a component in the entry's folder that no registered specimen loads, and
   on a `dynamicallyLoaded` list that differs from the registry. The list is in `lib/` because the catalog reads it
   too, for the code a review of the variant vouches for.
4. Run `pnpm specimens:record`, look at the still and read the tree's diff, and commit both.

## The frame and the tokens

Every page stands in one frame: the top bar (`components/SiteHeader.astro`), below 64rem the full-screen menu behind
"Menu" (`components/MobileNav.astro`), and Blume's footer with the licence line. A documentation page gets it through
Blume's layout, whose `Header` and `MobileNav` parts `components.ts` replaces; a page under `pages/` gets it through
`components/SiteLayout.astro`, which hands Blume's `RootLayout` the same two parts. `pages/404.astro`, the "Page not
found" page, is the first such page: it lists what is live, as the home page does. `tests/review/shell.spec.ts` opens
every page a build writes and fails on one with another bar, a second header, another footer or a second white
control.

`theme.css` holds the tokens: the palette, the radii, `--header-height` (the bar, what sticks under it and where a
heading stops all follow it), the sizes of type, the spacing scale, the durations and delays, and the one rule that
draws a pill. `style-tokens.test.ts` fails on a margin, a padding, a gap, a font size or a time written out in the
site's own style sheets, on a second rule that draws a pill, and on a transition or an animation outside
`prefers-reduced-motion: no-preference`; `design-document.test.ts` keeps the tables of `DESIGN.md` in step with the
theme.

Whether a section or an area is live is one question, `isLive(catalog, address)` in `lib/catalog.ts`: the top bar,
the menu, the lists of the home page and the Atlas and the index pages a build leaves out all ask it.

Blume's internals (four layout pieces, its frontmatter reader, a font type, `blume:data` and `blume:examples-theme`)
are each imported by one file of the site. `blume-internals.test.ts` holds that list and fails, internal by internal,
when the installed Blume no longer has one of them, or no longer writes a mark (`data-blume-*`, `--blume-*`,
`#blume-*`) the site names.

## Checks

| Check                | Command             | What runs                                                                                                                                                                                                                              |
| -------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Format               | `pnpm format:check` | Prettier with the Astro plugin                                                                                                                                                                                                         |
| Types                | `pnpm typecheck`    | `tsc` over the TypeScript sources                                                                                                                                                                                                      |
| Lint                 | `pnpm lint`         | ESLint with `eslint-config-ts-prefixer`; a warning fails it                                                                                                                                                                            |
| Unit tests           | `pnpm test:unit`    | Vitest with V8 coverage; writes `coverage/coverage-final.json`                                                                                                                                                                         |
| Content, Astro types | `pnpm check`        | `blume check --strict`, without drafts and with them: `astro check` of the components, and content diagnostics; a warning fails it too                                                                                                 |
| Links                | `pnpm validate`     | `blume validate --strict`: internal links, anchors and assets of what is published; warnings fail it (the end-to-end tests follow every link of the review build)                                                                      |
| Builds               | `pnpm build`        | `blume build`, the production build (`pnpm build:review` makes the review build)                                                                                                                                                       |
| End-to-end tests     | `pnpm test:e2e`     | Both builds and the sample of a partly published site, then Playwright (Chromium): `tests/review/` and `tests/production/`, served locally                                                                                             |
| Walker               | `pnpm walk`         | The review build, then Playwright (Chromium, Firefox, WebKit): what a reader can do, step by step, without motion and with it, against a model, and in bursts that cross each other, against the address; `pnpm walk:all` takes it all |
| Dead code            | `pnpm dead-code`    | `fallow dead-code`                                                                                                                                                                                                                     |
| Duplication          | `pnpm dupes`        | `fallow dupes`                                                                                                                                                                                                                         |
| Architecture         | `pnpm architecture` | `fallow architecture`: import cycles, the zone rules, every source file in a zone                                                                                                                                                      |
| Health               | `pnpm health`       | `fallow health`, scored from the coverage of `pnpm test:unit` (run that first)                                                                                                                                                         |
| Everything           | `pnpm verify`       | Every check above, in that order                                                                                                                                                                                                       |

The fallow checks fail on any finding at fallow's default thresholds. There are no baseline files and no suppression
comments. The zones of `.fallowrc.json` let only the specimen route import `specimens/`, and only through its public
files (the host, the document, the route's helper); the registry, the function that turns it into each build's
module and the one that lists what each build's style sheets leave out are a zone of their own, which the route and
`blume.config.ts` read. The specimens themselves are named in
`dynamicallyLoaded`: nothing imports them but the generated module.

The end-to-end tests include the lens: each specimen page's `ariaSnapshot()` must equal its committed `.aria.yml`
exactly. After changing a specimen, run `pnpm specimens:record` and review the tree's diff with the still. The
stills are compared too, the computed styles, sizes and places the test reads from the specimen's elements (not from
their pseudo-elements) exactly and the pictures beyond a tolerance for letters: a difference outside those is not
seen. The tests take their cases from the variants' files.

The production tests read from the content what is published, and the build must hold that and nothing else, so they
stay as they are when the owner publishes. One more build, the sample (`scripts/published-sample.ts`), publishes one
entry with one of its variants checked, and a test looks through every file of it for anything of the drafts beside
them, each file read as it is written, also on one line, and each page also as the browser shows it, with scripts and
without, with the rules of its style sheets as the browser writes them back, and as the browser's parser makes a
document of its file, the content of its templates and the markup of its comments and of its frames' `srcdoc` too (no
reading opens an address that holds a document in itself, `data:`, nor words a script puts together when it runs,
beyond what the page holds once it has loaded: a sentence there is found only as it is written); another reads the
build's rules for a class of each specimen in the selectors of the rules the browser parsed, of every page, with
scripts and without, and of each style sheet alone, which must hold the rules of that variant's specimen and none of a
draft's.
Each page is visited at the address a host gives it, or at its own path where that address gives another file. The
tests parse no HTML or CSS themselves. The sample also has the owner open that entry's first source to read on 2026-05-31, and no other source, and
is built at a moment of its own, 2026-11-27T12:00:00.000Z, 180 days later: its page and its Markdown copy must say
"Seen May 31, 2026", where one that judged from its own clock (any later day) would add "over 180 days ago". It
copies the project's files and stops at one that is a link or lies behind one, that is no regular file, or that
changed while it was opened or read, looking at each file's place before it reads the file and again after, at its
size and times, and at the bytes of two readings (the second to the file's end and a byte further). Node has no
`openat`: a process that swaps a folder on the way for a link and back between each of those looks could still slip a
file of the same name in from elsewhere, which the looks narrow and cannot rule out; nor a snapshot of a file, so a
change that neither the times nor the two readings show is not seen.

CI runs the same checks on every push to `main` and every pull request to `main` (`.github/workflows/`), both builds
included, plus a report-only fallow job (audit, flags, security, similar code, suppressions) that writes to the job
summary. Similar code comes from fallow's companion package (`fallow-similar-code`, a development dependency at
fallow's own release) and a local model the job downloads; `pnpm exec fallow similar-code setup --local` gets the
model on a machine, and `pnpm exec fallow similar-code` lists the candidates.

On a new machine, `pnpm test:e2e` and `pnpm walk` need the browsers once: `pnpm exec playwright install chromium
firefox webkit`.

## The review helper

Nothing is published by hand. `pnpm review` is the owner's way to publish, and the only thing that writes `lastSeen`
and `checked`:

```sh
pnpm review:summary                       # what waits; needs no terminal
pnpm review                               # review what waits, one item at a time; needs the owner at a terminal
pnpm review --take-down <variant-id>      # a published variant back to draft, with the decisions that compare it
```

- **The summary** counts the links, variants and entries that wait, gives each area its published entries against its
  v1 floor (Components 100, Layout 30, 18 in each other area that holds entries) with what waits there, and each kind
  of site its published entries and variants against its floor of ten. It also says what was reviewed before and waits
  again. The helper prints it when it starts.
- **The review** makes the review build of the checkout and serves it from a server of its own (port 8825), so that
  what the owner looks at is what the hash is taken from. For a link it shows the page, the source and what to look
  for, and opens the link. For a draft variant it runs the accessibility check on the specimen first and refuses a
  variant that fails it; else it shows the Prompt, why the variant was kept, its credit and its entry's checks, and
  opens the entry on that variant. Of a rebuild (a variant found elsewhere or kept from a trial) it asks first whether
  it still shows what the design was kept for and whether its credit says what differs from the original.
- **The answers**: `y` writes today's date and the hash of what was looked at into that use, or `checked` and the hash
  into the variant's file and the variant's id into `content/checked-variants.json`. `n` writes nothing to the item and
  keeps the reason, if one is given, in `content/review-notes.json`, by the hash of the item as it was. `s` writes
  nothing. `q` stops; each answer is written as it is given, so what was answered stays. A second yes changes nothing.
- **What a review vouches for**: a link's address and `lookFor`; a variant's own keys (all but `status`, `reviewHash`
  and `position`) and the one file of `specimens/` its specimen runs from (`lib/specimen-files.ts`). The shell a family
  of specimens shares is no part of it. When either changes, the catalog takes the item for a draft again and the
  helper lists it as waiting again; a `lastSeen` or a `checked` without its hash fails every command (DW1110, DW1111).
- **The take-down** makes a published variant a draft, without its hash, and every published decision that compares
  it a draft too, in one step: a variant made a draft alone fails the build while a published decision names it.
- **No terminal**: started by an agent, a script or a pipe, the review and the take-down stop at once with status 1
  and one sentence on standard error (DW2001): nothing was changed, a retry will not help, and the summary needs no
  terminal. A terminal shows that a person is there, not who.

The entries themselves are published by the owner's own `draft: false`; the helper never writes it.

## The spec ledger

`spec/ledger/` holds one row for each thing the design document requires of the site (the owner's document, kept
outside the repository; a row gives the section and the line it comes from), in one file per step of the document's
plan: `step-01.json` to `step-21.json`, and `step-00.json` for the rules that stand through every step. A row is in one
of three states:

- `met`: a test holds it. The row names the test (`check`: its file and its title) and says how that test was seen to
  fail while the requirement was not met (`red`).
- `open`: not met yet. `built` says how far it is: `yes` when it is built and only lacks a failure seen, `partly`, or
  `no`.
- `owner`: only the owner can do or decide it, and `owner` says what.

`pnpm spec:status` prints how far the plan is. A step is green when none of its rows is open, and the steps count in
order from the first, so an open row stops the count at its step; while a standing rule is open the count is 0.
`pnpm spec:status --open` names the open rows of every step. `spec-ledger.test.ts` fails on a row in no state, on a
row that lacks what its state asks for, and on a check that names a test the project does not have, so a test that is
renamed or deleted fails the suite until its rows follow.

## Hosting

Every specimen page is sent with `Content-Security-Policy: frame-ancestors 'self'`, so that only the site itself can
frame one, whichever way the site is deployed: `vercel.json` at the project root, which a Git-connected Vercel project
reads, carries it beside the header rules Blume writes for its hosts (Blume's deployment docs ask for a copy there);
and a build puts it into the host files Blume writes into `dist/` (`vercel.json`, which a deploy of that folder with
Vercel's command line reads, and `_headers`, which Netlify and Cloudflare read; `lib/host-headers.ts`, which reads
each file as its host does, so that a rule in a comment, or a rule for the specimen pages without the policy, does not
count). Nothing in a build says which host it will go to, so a build Blume publishes must hold both files (Blume's
default static build writes both) and stops, naming the one it lacks; a build for one host alone (a host adapter with
`output: "static"`) needs `lib/host-headers.ts` taught which host it is for. The review build, in a runtime folder of
its own, is never published and holds neither. Every rule whose address may match a specimen page counts: a later
`/(.*)` rule whose policy says
`frame-ancestors 'none'`, a first `frame-ancestors` of another value in the same policy (a browser applies the first),
or a later `! Content-Security-Policy` line (Cloudflare's) undoes the rule. A specimen page's address is
`/specimens/<variant-id>`, with a slash after it or as its folder's `index.html`, so a rule for `/(.*).html` reaches it
and one for `/(.*).svg` cannot; a source of `vercel.json` is read as path-to-regexp 6.1.0 reads it (the version Vercel
pins), where an optional parameter is left out with the slash or dot before it, and one it cannot read may match any
address; `_headers` is read both as Cloudflare reads it, which begins a rule also at a header line whose value is a full
address (`Name:https://…`), and as Netlify does, only at a path. A comma-separated list of policies counts by what they
let in together: one that lets in the site alone and one that also lets in a partner, or any page (`*`), let in the site
alone; a host name or a scheme is never read as the site. Where a host's documentation does not say which of two values
a page gets, every policy must let the site alone frame it, and a build whose host file has a rule for other pages too
that sends the specimen pages another policy fails, rather than change that rule. What the checks do not read fails
them all: a `vercel.json` with a `proxy` of any value, or with `routes` or `rewrites` that are not empty, a build's
`_redirects` with a rule that is no redirect, read by its status alone (301, 302, 303, 307 or 308, or none; any word a
host may read as a number counts as one), and a `_worker.js` or a `_routes.json` in a build's output. The hosts match
header rules against the address a request asks for, so a specimen page that a rewrite serves at another address would
arrive there without its policy; for the same reason the root guard fails on a file or folder at the project's root
through which a host can rewrite an address or answer with code (`netlify.toml`, `netlify/`, Netlify's Frameworks API
folder `.netlify/v1`, `functions/`, the `wrangler.toml`, `wrangler.json` or `wrangler.jsonc` of a Cloudflare Worker or
Pages project, `vercel.ts` and its kin in other languages, a `middleware` at the root or under `src/`), and a build
fails on the same names in its output, which can be deployed as a project of its own. A host builds a preview of every
push before CI has run, so a build checks the checkout's root too: it fails on those names there, and on a root
`vercel.json` that lacks the rule or is missing. It stops a server build as well (one of Blume's host adapters without
`output: "static"`): these checks read only what a static build writes. These are lists of the ways the hosts'
documentation names today, and a new way needs its name added; no list in a repository reaches a setting made in a
host's own dashboard, nor a `.vercel/output` written by hand (Vercel's own build writes that folder from the project
and this `vercel.json`).
`tests/production/host-files.spec.ts` fails when the root file lacks a key or a rule the build's `vercel.json` writes,
or holds one otherwise, also in an order that changes what it does (a redirect after a broader one, two rules that set
one header for the same addresses the other way round; an empty list asks nothing of it: a missing list and an empty
one give a host the same), or when a host file of the build lacks the rule as its host reads it, or when the build's
`_redirects` (none yet: a missing file counts as an empty one) holds a rule that is no redirect, or its output a
`_worker.js`, a `_routes.json` or a name the root guard refuses.

The site is deployed on Vercel, at https://design-world-two.vercel.app: the project `design-world` of the team
`laststance`, connected to this repository. A merge to `main` is the production deploy, and a push to any other branch
gets a preview, which Vercel's Standard Protection shows only to members of the team. A deployment that turns out bad
is rolled back in Vercel's dashboard (Instant Rollback) or with `vercel rollback --scope laststance`: the previous
deployment serves again while the fix is made.

Vercel reports each deployment as a status of its commit, and the Live workflow (`.github/workflows/live.yml`) then
asks the deployed site what it answers (`pnpm live production`, `pnpm live preview <branch>`; `scripts/live-site.ts`):
the production site must give its home page and its licence page under their titles, hold nothing at an address nobody
wrote, and send a specimen page's address with `frame-ancestors 'self'`; a branch's preview must send a reader who is
not signed in to Vercel's sign-in.

What the site says of a source (seen on a day, or over 180 days ago) is worked out when the site is built, so the
Rebuild workflow (`.github/workflows/rebuild.yml`) asks Vercel once a day for a new production build of `main`
(`pnpm rebuild:daily`, `scripts/daily-rebuild.ts`), through a deploy hook of the project: make one for the branch
`main` (Vercel, Settings, Git, Deploy Hooks) and keep its address as the repository secret `VERCEL_DEPLOY_HOOK`. The
address is itself the secret, and the script sends it to Vercel's deploy hooks alone. Without the secret a run asks
nobody and says so in a warning.

The project's settings live in
Vercel's dashboard, where no check of the repository's files reads them: no framework preset, `pnpm build`, the output folder
`dist`, and the variable `ENABLE_EXPERIMENTAL_COREPACK=1`, so that a build runs the pnpm that `package.json` names.
Vercel takes the Node.js release from `engines` in `package.json` before its own setting, so that field names the
major of `.node-version` and no later one (`node-version.test.ts`). The production build shows no specimen page while
every variant is a draft: until the first one is shown, the live check reads the frame rule from the answer of an
address under `/specimens/` that holds no page, and one look at the stage of a published entry is still owed.

## Licence

The owner chose two licences on 2026-12-02:

- The code is under the [MIT licence](LICENSE): the site's code, the specimens under `specimens/`, and the stills and
  accessibility trees recorded from them under `variants/`.
- The content is under [CC BY 4.0](LICENSE-CONTENT): the text of the pages under `content/` and of the variant files
  under `variants/` (titles, Prompts, reasons and credits).

The site says the same on its licence page (`content/licence.mdx`, at `/licence`), which the footer of every page
links, and `package.json` names both as one SPDX expression. `licence.test.ts` keeps the files, the page and this
section in step.
