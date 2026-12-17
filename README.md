# Design World

**Design World is where you find the name of a design or a UI part that you have seen and cannot name.** A person
describes the thing in their own words, or sees it running, and learns its name. Each entry names a UI pattern, says
what it is used for, gives checks for it, and runs the variants it has.

The purpose decides every judgement on this project, the owner's and every agent's. Before a feature, an issue, a rule,
a check or a review finding is taken on, ask: **what does this do for a person who is looking for a name?**
`PRODUCT_GOAL.md` ("The purpose") holds the whole text, and `AGENTS.md` gives it to agents.

The site is at [design-world-two.vercel.app](https://design-world-two.vercel.app).

What is written is published at once: the site has no drafts and no step that waits for the owner. The goal is in
`PRODUCT_GOAL.md`. An entry page opens on a stage where its variants run (each one a page of its own, framed on the
stage), with what the entry is used for and the entry's checks.

## Install and run

You need Node.js 24 (`.node-version`) and pnpm 12.23.0 (the `packageManager` field of `package.json`).

```sh
pnpm install          # install the pinned dependencies
pnpm dev              # serve the site with hot reload at http://localhost:4321
pnpm build            # the build: dist/, everything written is published
pnpm build:hosted     # the same build with a base address, moved to .hosted-build/dist/ (for the tests)
pnpm preview          # serve the build at http://localhost:4321
pnpm specimens:record # build, then record each variant's still and accessibility tree
pnpm keywords:fix     # write each entry's derived search keywords
pnpm search:proof     # build, ask the search every question of the search proof, write lib/search-results.json
pnpm search:proof:check # after pnpm build: rank the proof again and fail when lib/search-results.json differs or the rate is under 95 in 100
pnpm search:names:check # after pnpm build: rank lib/search-names-questions.json against the built index and fail if any Japanese name is not rank 1
pnpm search:pages:check # after pnpm build: compare words-only vs meaning ranking on lib/search-pages-questions.json and fail if any non-entry page drops
pnpm search:proof:flags # --out <folder>: write the ids the proof's checks flag, and a brief for their replacement, outside the repository
pnpm names:check      # open the page of every Japanese name of an entry (`namesJa`) and check that its title, first heading, lead or the section its fragment names holds the name (weekly in CI; --cache <folder> keeps the pages)
pnpm writing:fix      # write the sentence-case titles, the straight marks and the British spelling the catalog asks for (DW3101 to DW3103)
pnpm changelog:draft  # print the next version's section for CHANGELOG.md, from the catalog and git
pnpm search:dev:prune # take from the development sets the questions that nearly repeat a question of the search proof
pnpm search:dev       # after pnpm build: rank the development questions with the search box's engine, print the top-3 rate
pnpm sources:ledger   # on the owner's machine: walk the tried ideas, hash every file, and check each file and session has a row in the ledger
pnpm sources:links    # check every distinct external source URL (read, see, galleries, picks' findIn); a bot wall's challenge passes unread, named in the log, only on a host BOT_WALL_HOSTS names (weekly in CI)
pnpm live             # ask the production site what it answers: six requests, the only ones any command makes to it (the Live workflow runs it after each production deployment)
pnpm qa:pages         # after pnpm build:e2e: Page QA, every page of a local build in three engines in four windows, 768 px both ways (weekly in CI); it asks the deployed site for nothing
pnpm qa:plan          # whether this branch changes what a page shows, and the pages its design review opens on a local build
pnpm qa:release 3     # the gate before version 3's tag: fixes merged, every workflow green on main, no open issue
pnpm qa:release 3 --round  # after pnpm build:hosted: the pages of version 3's round (PR_CYCLE.md, step 8), one to a line
```

Run by hand, `pnpm preview` serves at `http://localhost:4321`, which answers on `localhost` and not on `127.0.0.1`.
Only the test suite adds `--host 127.0.0.1` and a port of its own to it (8821).

To see a change work in the real site, an agent follows the project skill `verify` (`.claude/skills/verify/SKILL.md`):
its `verify.sh` builds, serves `dist/` with `blume preview` on 127.0.0.1 at a port of 8830 to 8899, runs a journey of
`tests/verify/journeys/` (Playwright, the suite's five devices) and keeps the video, the trace and the pictures outside
the repository.

`pnpm specimens:record` serves the build on port 8823 with `scripts/own-build-server.ts`, and refuses to start while
anything answers on that port. It writes each file into a folder of its own beside the file's place (`.recording-*`),
moves each over its place, and removes its folders once they are empty. It never removes a file. A failed write leaves
every place as it was. A later move that fails leaves a set part new and part old, which the error names place by
place: make the set whole again with git or a new run.

The site runs on Blume 2.2.7 (Astro 7). Markdown and MDX pages live in `content/`, the theme in `blume.config.ts` and
`theme.css`, and the site's own components in `components/` (the header) and `features/` (the entry page with its
stage, the index lists, the variant files). The specimens (React, Base UI and Tailwind) live in `specimens/`, and their
one route in `pages/_specimens/[id].astro`. `DESIGN.md` holds the design values and rules, `ERRORS.md` the content
problem codes.

## The one build

There is one build: `pnpm build` (`blume build`) writes `dist/`. It holds every page, variant and specimen the content
has.

The build reads its public base address from `SITE_URL` (`SITE_URL=https://example.com pnpm build`), or, when that is
unset, from what Vercel gives its builds, which is how the deployed site gets its address. With an address the build
writes `sitemap.xml` and the social cards. Without one it writes neither. `pnpm build:hosted` is the build with an
address (`https://design-world.example`), moved to `.hosted-build/dist/` so that it and `dist/` stand side by side.

Every command that loads the configuration reads all of `content/` and `variants/` first. A wrong file fails the
command at once, naming the file and the key, with a code that `ERRORS.md` explains.

## Content model

All keys are declared in `lib/schemas.ts`. Blume checks the keys of every `type: term`, `type: decision` and `type: system` page, and
the catalog (`lib/catalog.ts`) checks them again with the same schemas. A missing or unknown key fails the build at the
file.

- **Area**: the Atlas has 14 areas (`AREA_IDS`): `components`, `patterns`, `interactions`, `layout`, `typography`,
  `color`, `motion`, `effects`, `styles`, `pages`, `ux`, `accessibility`, `devices` and `systems`. Each has an index
  page, `content/atlas/<area>/index.mdx`, with the body `<AreaEntries area="<area>" />` and `search: boost: 0.5` (a
  list ranks below the entries it lists). The Atlas itself has `content/atlas/index.mdx`.
- **Entry**: one MDX file per pattern, `content/atlas/<area>/<entry-id>.mdx`, with `type: term`, `mode: wide` and a
  body of `<EntryPage />` only. The page is rendered from the frontmatter. The title is the entry's name and the
  description its one-sentence definition. The other keys:
  - `area`: the folder's name.
  - `otherNames`: other names of the pattern, each naming the whole thing; one that is only the title written another
    way ("Menus" of Menu) stays a search keyword and no page shows it.
  - `kinds`: the kinds or values of the thing that its sources name ("Multiply" of Blend mode), shown under "Kinds", kept
    as search keywords and as pointers of the A to Z index; none by default.
  - `namesJa`: the names that Japanese pages write for it (`ドロワー`), each with the address of a Japanese page that
    holds it (`name` and `url`); none where no such page is known, and then `lib/japanese-names-searched.json` names
    the pages searched and the reason. The search puts the entry first for a name typed whole. A name is never made up
    (`DW3401` to `DW3403`).
  - `describedAs`: two to twenty phrases people use before they know the name.
  - `describedAsJa`: two to twenty such phrases in Japanese.
  - `notTheSameAs`: near entries, each with `entry` (an entry id) and `difference`; none by default.
  - `usedFor`: where the thing is usually used and the job it does there (feedback, choice, navigation, waiting and so
    on), in 2 to 4 sentences of 200 to 400 characters, in the site's own words and never holding the retired word
    (`DW1112`).
  - `checks`: at least three sentences that are true or false of the result, each written once.
  - `read`: sources to read. `see`: places to see the pattern in use; none by default.
  - `search.keywords`: the words derived from `otherNames`, `kinds`, `namesJa`, `describedAs` and `describedAsJa`.
    `pnpm keywords:fix` writes them.
  - Optional: `siteKinds` (any of `product-app`, `marketing-site`, `shop`, `editorial`, `portfolio`,
    `documentation`, each once), `platform` (`any`, `web`, `desktop`, `mobile` or `terminal`) and `tier` (`1` on
    most sites and apps, `2` common, `3` special).
- **Source**: a source stands in the page's own `read` or `see` list. Each has `title`, `url` (`http` or `https`),
  `publisher`, `kind` and `lookFor`. There are no source files.
- **Decision**: one MDX file per question, `content/decisions/<slug>.mdx`, with `type: decision`: its `question`, the two
  or three `variants` it compares (each an `id` and `chooseWhen`), at least four sources under `read` and at least five
  `checks`, which hold whichever variant is chosen. Its article is written once, inside the one tag `<DecisionPage>`.
  A title that is a question takes a `sidebar.label` that is none, since a row of the page tree is a label at 14px.
  It also names `date`, the day it was published as `YYYY-MM-DD`: the Decisions index lists the newest first, and the
  decisions of one day by title. A decision with no `date` fails the build (`DW1101`).
- **Galleries page**: `content/galleries/index.mdx`, with `type: galleries`, the page at `/galleries`. Its body is
  `<GalleryRows />` and `<PickRows />`, and its frontmatter lists the `galleries` in the order the page shows them: each
  an `id` (lowercase words and digits joined by hyphens), a `name`, its `url`, `kind` (what it holds, on one line) and
  the site's own words `goodFor` and `openWhen`. The site holds a link and its own account of each gallery, never a
  screenshot, a logo or a sentence of the gallery's.
- **Pick**: one MDX file per kind of screen, `content/galleries/picks/<slug>.mdx`, with `type: pick`, `mode: center`
  and a body of `<PickPage />` only. Its keys: `lookFor` (three to six things, each a `title` and a `text`), `findIn`
  (at least two places, each a `gallery` id, a `title`, a `url` on that gallery's site and what to `lookFor` there)
  and `parts` (the names of the parts the screen is made of). The page lists the entries of the Atlas that carry
  those names, found through the catalog (`partsOf`), so no entry is listed by hand and a name no entry carries yet
  shows nothing.
- **Exhibition**: one MDX file per exhibition, `content/exhibitions/<slug>.mdx`, with `type: exhibition`: a long article
  with live pieces in it. Its keys: `kind` (`materials`, `motion`, `type`, `layout`, `colour`, `accessibility` or
  `components`), `published` (a quoted `YYYY-MM-DD`), `art` (the drawing of its tile: `glass`, `curves` or `waiting`),
  `pieces` (each an `id` that starts with the slug and two hyphens, a `title`, a `specimen` file under
  `specimens/exhibitions/<slug>/`, a `summary` and a `tryThis` sentence), `entries` (the ids of the Atlas entries it
  touches, which the page links through the catalog) and at least three `read` sources. The body is the article inside
  `<ExhibitionPage>`, one column of words, with `<ExhibitionPiece id="…" />` where a piece runs, each after a
  second-level heading. `content/exhibitions/index.mdx` is the index (`/exhibitions`), with the body
  `<ExhibitionsIndex />`: it is live while the site holds an exhibition, and its tiles stand with the newest as the lead.
- **System**: one MDX file per design system, `content/systems/<slug>.mdx`, with `type: system`: its `maker`, what it is
  (`whatItIs`) and whom it serves (`servesWhom`) in the site's own words, at least three `principles` and three `tokens`
  (each a `name` as the system's documents write it and what it `says`), at least two official pages under `read`, an
  optional `inventorySource` (the id of the source in `lib/inventory.json` that holds the system's own names for parts
  of an interface), optional `names` (names the system gives its parts, each with the page that holds it, for a system
  the inventory has no source of) and an optional `limits`, which says what no opened page could source. The body is the
  one tag `<SystemPage />`. The page finds the Atlas entries the system has a name for through the catalog and the
  inventory each time it is built and keeps no list of them. `content/systems/index.mdx` has the body `<SystemsIndex />`.
- **Variant**: one JSON file per variant, `variants/<entry-id>/<variant-id>.json`. The id is `<entry-id>--<slug>` and is
  the file's name without `.json`. The keys:
  - `id`, `entry`, `title`, `credit` and `keptBecause` (one line).
  - `origin`: `found`, `trial` or `original`. A `found` or `trial` variant names the capture or the session it came
    from by `sourceHash`, the SHA-256 of that file (64 characters of 0-9 and a-f), which is never in the repository.
    An `original` variant has no `sourceHash`. Only a `trial` variant may set `chosen`.
  - `platform`: `web`, `desktop`, `mobile` or `terminal`.
  - `movesByItself`: whether the variant moves without input.
  - `stillState`: `open` or `closed`, the state the still shows and the specimen starts in.
  - `specimen`: the specimen's file under `specimens/`, such as `drawer/Push.tsx` or `badge/dot.html`.
  - `added`: the day the variant was added, `YYYY-MM-DD`, which is the day its file first entered `main`, in Japan time
    (for a file already there, `TZ=JST-9 git log --diff-filter=A --follow --format=%cd --date=short-local -- <file>`).
    The Variants index lists the newest first, and the variants of one day by entry title and then the entry's own
    order. A file with no `added` fails the build (`DW1101`). A file whose `added` is not a day it could have entered
    `main` (its first day on `main`, or today for a file not on `main` yet: a copied file's old day, a day in the
    future) fails the unit test `scripts/check-variant-days.test.ts` (`DW1309`), which reads git's history: CI's unit
    tests check out the whole history.
  - Optional: `position` (1 is first; the first variant is the one the stage opens on; those without it follow by
    title), `chosen`, `sourceHash`, `siteKinds` and `areaCover` (`true`:
    the variant's still stands for its area on the Atlas index; one variant of each live area carries it, chosen by looking
    at the stills, and `DESIGN.md`, "A still in a tile", says how) with `areaCrop` (`{ x, y, width }`, the box of the still
    that the Atlas's tile shows, whose four edges cross nothing).

  Beside the file stand its still (`<variant-id>.png`), the still for a phone's stage (`<variant-id>.narrow.png`) and
  its accessibility tree (`<variant-id>.aria.yml`), all written by `pnpm specimens:record` and committed.

- **Specimen**: the running variant, on a page of its own at `/specimens/<variant-id>`: its own document with no part
  of the site's frame, `noindex`. One route (`pages/_specimens/[id].astro`) renders one island,
  `specimens/SpecimenHost.tsx`, which loads the variant's specimen as a chunk of its own from a registry that
  `specimens/registry-module.ts` builds from the variants' `specimen` keys (the module
  `virtual:design-world/specimen-registry`, which the integration in `blume.config.ts` serves). A `.tsx` specimen is a
  React component. An `.html` specimen is markup with an optional `<style>` block and no script, which
  `specimens/StaticSpecimen.tsx` renders. A page loads the code of its own specimen only. A variant file whose
  `specimen` names no file fails the build (DW1308).

## The About pages and the changelog

Three pages of the About section are written by hand and stand in every build (`ABOUT_PAGES` in `lib/site.ts`, which
`isLive` judges live): Principles at `/about`, For agents at `/agents` and the Changelog at `/changelog`. The top bar
links About, the footer of every page links the three and the licence (its About column), and the page tree lists them.

- **Principles** (`content/about.mdx`) says what the site is for, how an entry is made, what is published and what
  never goes in, in plain prose.
- **For agents** (`content/agents.mdx`) is a quickstart and a list of the addresses an agent can read. It describes
  only what the site answers: the MCP server at `/api/mcp` with four read-only tools (`search`, `list_pages`,
  `get_page`, `get_variant`; `features/agents/mcp-server.ts`), the files (`llms.txt`, `llms-full.txt` and each
  section's file, a page as Markdown, the JSON API under `/api/docs` with `openapi.json`, and a variant's JSON file,
  specimen page and still), and the one-line install of a variant (`npx shadcn@latest add <site>/r/<variant-id>.json`,
  a registry item that `/r/registry.json` lists; `features/registry/`). `features/agents/agent-addresses.ts` writes
  the list of files from the catalog, and `tests/site/agents.spec.ts` asks the build for every address on it.
- **Changelog** (`content/changelog.mdx`) lists each version of the site from `CHANGELOG.md` as a row, newest first,
  with filters by area and by the words of a name (`features/changelog/`). `lib/changelog.ts` parses the file and
  fails every command, with a code from `ERRORS.md` (DW2201 to DW2206), on a line that is not in its format.

`CHANGELOG.md` holds one section for each version, newest first. A section's heading is `## v1 (2026-12-06)`, and the
oldest, the state the goal started from, is `## Baseline (2026-12-03)`. Under it stand the fields Commit, Entries,
Variants, Areas (`1 of 12`) and Findings (a whole number or `not run` for each of `/design-review`, `/visual-lint`, the
web-designer agent and `/make-interfaces-feel-better`), then `### Entries by area` (`- components: 12`) and
`### Names added` (`- components: Drawer; Modal`, names split by `;`). `pnpm changelog:draft` prints the section of the
next version: the next number, the commit checked out, the counts of the catalog, and the names added since the last
tag (the newest `v1`, `v2` and so on; without one, since the commit of the newest version in the file), with the four
reviews as `not run` for whoever runs them to replace. It writes no file: the section goes to standard output (run it as
`pnpm -s changelog:draft` to keep pnpm's own line out of it) and what it counted from to standard error.

## The inventory

`lib/inventory.json` is the list of the world's interface names, from the most seen to the least (`PRODUCT_GOAL.md`,
"載せるもの 3"), alongside `unreadableSources` recording candidate galleries that blocked non-browser fetches or held no
English interface-name taxonomy. A row is one thing: its `name`, its other `spellings`, one `category` of the goal's thirteen
(`techniques`, `components`, `patterns`, `colour`, `device-optimisation`, `interaction-moments`, `layout`, `typography`,
`css-effects`, `animation`, `page-types`, `ux-laws`, `accessibility`) and the `sources` that hold it. A source of a row is
a source's id, the page there and, when the source writes the name otherwise, that name: names and addresses only, never
a definition or a sentence of a source. The rows stand in the order of how many distinct sources hold the name, then by
name. A row's destination is not stored: it is the one live entry that `destinationOf` in `lib/inventory.ts`, the one
reader of the file, picks among the entries whose title or other name matches a name of the row (`entriesCalled`; an all-caps acronym such as `CART`
matches only an all-caps name). `lib/inventory.test.ts` counts the rows,
the rows of each category and the rows with a destination, and fails on a row that names no page, on a name two rows
share, on a NameThatUI name that is no row and on a live entry that no row names.

## The ledger of destinations

`lib/source-ledger.json` is the ledger of the owner's tried ideas (`PRODUCT_GOAL.md`, "載せるもの 2", "試した案"): where
each file and each session of those folders went. It holds hashes, ids, numbers and reasons, and never a path, a file
name or a sentence of the owner's; `lib/source-ledger.ts` is the one reader of it, with the Zod schema.

- A **file row** is one SHA-256 and where the file went: into a variant (`kind: variant`), into a check sentence of an
  entry (`kind: check`, with `check` the sentence's 1-based place in the entry's `checks`), or nowhere
  (`kind: not-brought-in`, with a `reason`). Files with the same bytes share one row: the goal counts by hash.
- A **session row** is the hash of the session (the sorted, newline-joined hashes of its files, hashed), the hash of its
  manifest (its own manifest file, or the listing of the files directly in its folder), and the entry it became.
- A **`muiStorybook` row** records one of the 52 items of `laststance/mui-storybook` (30 layouts, 8 design tokens, 4
  page examples, 10 documents) and its destinations (`variant`, `entry`, `check`, `inventory-row`, or
  `not-brought-in` with reason `library-specific`).
- A reason of `not-brought-in` is one of `plumbing` (a trial's own configuration or build set-up), `fixture` (sample
  data), `shared-code` (what all ideas of a trial share), `capture-script`, `test-output`, `log`, `index-page`,
  `build-output`, `recording`, `dead-end`, `duplicate`, `product-specific` and `reference-material` (a picture or
  page the owner collected from somebody else); `NOT_BROUGHT_IN_REASONS` says what each
  means.
- A variant that came from a trial names its source by `sourceHash`: the hash of the file that stands for the idea
  (whose row sends the file into this variant), or, when the idea left no file, the hash of its session.
- `pnpm sources:ledger` runs on the owner's machine: it walks the session folders (`SESSION_ROOTS` in
  `scripts/source-ledger-walk.ts`) and the found designs (`Web UI/` in the main checkout, else `~/Pictures/Web UI`, with
  the same files and hashes: the captures, the recordings and the owner's notes beside them, each a file with a row and
  no session), hashes every file, and fails when a file, a capture or a session has no row (a capture is named by the
  first characters of its hash) or a row matches no file. In a session it leaves out `node_modules` (installed), `dist`
  (built) and `user-data` (the browser profile a trial's Electron window wrote as it ran: it changes on every launch);
  everywhere it leaves out `.DS_Store`. It prints how many files and distinct hashes went into variants, into checks
  and stayed out, for the sessions, for the found designs and for the two together, and says that every file has a
  destination only when it is so.
- CI cannot read those folders. It runs the ledger's consistency test (`lib/source-ledger.test.ts`: every variant, entry
  and check a row names exists, every `sourceHash` of a variant has a row, the rows stand in the order of their
  hashes) and `copied-files.test.ts`, which hashes every file git tracks or would add and fails when one has a hash the
  ledger records (a file under 64 bytes proves no copy: an empty file has the same hash in every project).

## The exhibitions

An exhibition (`/exhibitions/<slug>`) is a page of the site's own, in the frame of the whole width: a drawing, an
opening (the kind, the title, the sentence, how much there is to see and read, "Copy page" and "Report a problem"), a row
of pills that leads to the article's sections and floats under the top bar from 40rem, the article as one column with its
pieces as wide as the body, the Atlas entries it touches, Read, and the other exhibitions. The index (`/exhibitions`)
shows the newest exhibition as a lead tile, the next two beside it, and the rest in a grid.

A piece is a React file under `specimens/exhibitions/<slug>/` whose default export runs on the page itself. It does not go
through the specimen host: a variant is one pattern's alternative, framed in a document of its own on its entry's stage,
and a piece is part of an article that shares the page's scrolling and its Tab order. It keeps the host's two promises
all the same: the registry is built from the exhibitions' files (`virtual:design-world/piece-registry`, from
`pieceRegistrySource` in `specimens/registry-module.ts`: no list is kept by hand), and every piece is a chunk of its own,
so a page loads the code of its own pieces and no other's. `pages/exhibitions/_PieceWithHost.astro` puts the island
(`specimens/ExhibitionPieceHost.tsx`, `client:only`) in the figure of each `<ExhibitionPiece />`; a reader without
scripts keeps the piece's `summary`. A piece works by mouse, keyboard and touch, and keeps still for a reader who asked for
reduced motion while it still shows what it teaches.

Adding an exhibition: write `content/exhibitions/<slug>.mdx` (copy one), write each piece's file under
`specimens/exhibitions/<slug>/` and name it in `.fallowrc.json`'s `dynamicallyLoaded`, then run `pnpm build`. The
`DW19xx` codes of `ERRORS.md` say what is wrong with a file; `tests/site/exhibitions.spec.ts` operates every piece.

## The decision page

A decision's page (`/decisions/<slug>`) is a page of the site's own: the route `pages/decisions/[slug].astro` renders
the decision's file through `<DecisionPage>` (`features/decision/`), in the site's frame at the whole width, with the
same top bar and no page tree beside it. The file is a content page at the same address too, so that Blume writes its
Markdown copy, its search record and its line in `llms.txt`. The route outranks Blume's own page there.

From the top it reads: the title, the decision in one sentence, "Copy page" and "Report a problem"; the question, with
each variant and when to choose it; the stage with the variants it compares, beside the checks; then the article, Read,
what each entry the variants belong to is used for, with the way to it, and the checks. `?variant=<id>` opens the page on a variant, as on an entry.

## The Galleries page and the pick page

`/galleries` is a content page in Blume's own frame (the page tree beside it): the twelve galleries as rows that lead
out of the site (its name as the link, what it holds and the site it is on, then what it is good for and when to open
it), and the ten picks as rows that open a pick page. A pick page (`/galleries/picks/<slug>`) is one column in Blume's
`center` mode: the page's actions, Look for (the things to see in that kind of screen), Where to look (each gallery
with the address of its page for that screen, and what to look at there) and In the Atlas (the entries that carry the
names of its parts). No page of the section shows a picture, and none names a real product as an example. `/galleries`
is live while its page lists a gallery (`isLive`), which is what puts Galleries in the top bar.

## The front doors

The home page (`/`) and the Atlas index (`/atlas`) are the first pages a reader meets. Each is a content page for Blume
(`content/index.mdx`, `content/atlas/index.mdx`, whose body is one tag, `<HomePage />` or `<AtlasAreas />`, so that the
page's Markdown copy, search record and `llms.txt` line are written) and a route under `pages/` that outranks it
(`pages/_front-doors/index.astro` and `atlas.astro`, mounted by the integration of `blume.config.ts`) and renders the same tag in the site's frame at the whole width. Each opens
with the shared opening (`features/page-opening/`): a headline, a lead, the facts (counts from the catalog) and one white
main action. The home page runs a stage of its own, "Try the parts", six native controls named from their Atlas entries as the reader
reaches them (`features/home/`, no still and no React), then the areas as rows with a sentence each under "Atlas", and the
newest decisions; the Atlas shows one tile for each area (a still, its name,
its count and its sentence). The sentence of each area is `AREA_DESCRIPTIONS` in `lib/schemas.ts`, which each area's index
page repeats as its `description`. `DESIGN.md` ("The opening of a front door") has the rules.

## The index pages

Three pages list what the content holds. Each is a page of the site's own, a route under `pages/`, in the site's frame
at the whole width with its own first heading, and each is live (linked from the top bar and the Atlas index) only while
it has something to list (`isLive` in `lib/catalog.ts`):

- **Decisions** (`/decisions`, `pages/decisions/index.astro`): a calm dated list of every decision, the newest first, each
  row the day and what the decision compares and checks at the left and its question with its sentence at the right.
- **Variants** (`/variants`, `pages/variants/index.astro`): every variant as a tile, the newest first (a still, a title and
  one meta line in one link that opens the entry on that variant, `?variant=<id>`). Filters by origin, platform and
  area stand above the tiles, and each offers only the values a variant has. They are one island
  (`features/variants-index/VariantFilters.tsx`) that keeps the choice in the address (`?origin=original&area=layout`),
  so a filtered address reloads to the same list and Back from an entry returns to it. The tiles are the page's own HTML:
  a page without script lists every variant, and the island hides the tiles that do not match.
- **A to Z** (`/atlas/a-z`, `pages/atlas/a-z.astro`; the design review's D19 and D24): every published entry by name, each
  other name listed as a pointer to its entry ("slide-over", then Drawer), under the letters that have a name. The Atlas
  index links to it with "Browse all entries".

## The system pages

The Systems section is live while one system is written (`isLive` of `lib/catalog.ts`). `/systems` is a grid of named
cards (`features/system/SystemsIndex.astro`), one for each system. A system's page (`/systems/<slug>`) is rendered by the
route `pages/systems/[slug].astro` through `<SystemPage>` in the frame at the whole width: its opening, a floating
navigation of pills (Overview, Principles, Tokens, Atlas, Read) that sticks under the top bar, what the system is and
whom it serves, its principles and its tokens, the Atlas entries it has a name for, and its official pages. A page has no
logo, no picture and no sentence of the system's. The opening of the decision page, the system page and the systems'
index is one stylesheet, `features/page-opening/page-opening.css`.

## The entry page

The first screen is one island rendered on the server: the stage and, beside it, what the entry is used for and the
entry's checks (the same whichever variant is on the stage). The stage shows the variant's still first, then the specimen in a frame
once the frame reports ready with its token. After 8 seconds without that, the stage says "Could not load" and offers
"Try again". From the page the stage is one keyboard stop, "Operate the specimen". Inside, an Escape that no open
overlay takes hands focus back to it, and so does "Leave the specimen". The frame is of the site's own origin: it
keeps the reader's keyboard out and is no security boundary. `?variant=<id>` opens the page on a variant, and the
switch keeps the address in step. `DESIGN.md` has the rules.

### Adding an entry

1. Write `content/atlas/<area>/<entry-id>.mdx`: copy `content/atlas/components/drawer.mdx` and change it. The area is
   one of `AREA_IDS`, and the area has its index page (`content/atlas/<area>/index.mdx`).
2. Write each variant as `variants/<entry-id>/<entry-id>--<slug>.json`, with the keys above.
3. Write the specimen file of each variant under `specimens/` (below).
4. Run `pnpm keywords:fix`, which writes `search.keywords` into the entry, and `pnpm writing:fix`, which writes the
   title in sentence case, the straight marks and the British spelling (`DESIGN.md`, "The site's words").
5. Run `pnpm build`. Run `pnpm specimens:record` for the stills and the trees, look at them, and commit them with the
   rest.

No registry file is edited: the catalog finds the entry and the variants, and `registry-module.ts` finds the specimens.

### Adding a specimen

1. For a React specimen, write `specimens/<entry-id>/<Name>.tsx`, a default export that takes `SpecimenProps`
   (`specimens/specimen-state.ts`) and starts in `initialState` (`open` or `closed`). Build it on the shared screen and
   sample data in `specimens/shared/`, with Base UI and Tailwind utilities. Use neutral sample content only: no
   person, no address, no product, no brand, no outside picture. For a static specimen, write
   `specimens/<folder>/<name>.html`: markup with an optional `<style>` block, no script and no event-handler
   attribute.
2. Mark an overlay `data-specimen-overlay` (Base UI marks it `data-open` while open; a hand-made panel sets it), and
   the control that takes focus when the reader enters the frame `data-specimen-start`. An Escape while an overlay is
   open is the overlay's. The next one leaves the frame.
3. Name the file in the variant's `specimen` key. Add a `.tsx` file to `dynamicallyLoaded` in `.fallowrc.json`: only
   the generated registry module imports it, which fallow cannot follow. Never add a specimen to `components.ts`.
4. A class list that several specimens share stands in a `class-names.ts` file or a file that ends in
   `-class-names.ts` (`specimens/shared/class-names.ts`, `specimens/drawer/class-names.ts`).
5. Run `pnpm specimens:record`, look at the still and read the tree's diff, and commit both.

## The frame and the tokens

Every page stands in one frame: the top bar (`components/SiteHeader.astro`), below 64rem the full-screen menu behind
"Menu" (`components/MobileNav.astro`), and the site's footer (`components/SiteFooter.astro`: columns of links to the
live sections, the About pages and the repository, then the licence line). A documentation page gets it through
Blume's layout, whose `Footer`, `Header` and `MobileNav` parts `components.ts` replaces. A page under `pages/` gets it
through `components/SiteLayout.astro`. `pages/404.astro` is the "Page not found" page (`features/not-found/`): a search
field that opens the search dialog and one pill for each live section. `tests/site/shell.spec.ts` opens every page a
build writes and fails on one with another bar, a second header, another footer or a second white control.

`theme.css` holds the tokens: the palette, the radii, `--header-height`, the sizes of type, the spacing scale, the
durations and delays, and the one rule that draws a pill. `style-tokens.test.ts` fails on a margin, a padding, a gap, a
font size or a time written out in the site's own style sheets, on a second rule that draws a pill, and on a
transition or an animation outside `prefers-reduced-motion: no-preference`. `design-document.test.ts` keeps the tables
of `DESIGN.md` in step with the theme.

Whether a section or an area is live is one question, `isLive(catalog, address)` in `lib/catalog.ts`: the top bar,
the menu, the lists of the home page and the Atlas and the index pages a build leaves out all ask it.

Blume's internals are each imported by one file of the site. `blume-internals.test.ts` holds that list and fails when
the installed Blume no longer has one of them, or no longer writes a mark (`data-blume-*`, `--blume-*`, `#blume-*`)
the site names.

## The search proof

`PRODUCT_GOAL.md` asks that a person who does not know a name can still find the thing: at least one question for every
three live entries, half in English and half in Japanese, each a vague description that copies nothing of the entry's
text, and at least 95 in 100 of them with the right entry among the first three results of the site's own search.

- `lib/search-questions.json` holds the questions: `entry` (an entry id), `language` (`en` or `ja`) and `text`. A
  question whose entry is not on the site yet is pending and is not asked; it turns active when the entry is live, so a
  batch of entries can bring its questions in its own pull request, or after them. A question whose entry was merged
  into another or taken out (its page's address is the source of a redirect of `vercel.json`) would wait for ever, so
  `lib/search-proof.test.ts` fails on it, naming its entry and language: the pull request that merges or retires an
  entry points the entry's questions to the entry that takes it in.
- `lib/search-proof.test.ts` fails when a question shares four words (English) or eight characters (Japanese) in a row
  with a text of its entry (name, other names, both kinds of phrase, definition, "Used for", checks), when a question is
  only a name, when the live entries have fewer than one question in three, or when the languages differ by more than
  one. Write the questions before you look at a result, and never copy a question's words into an entry.
- `pnpm search:proof` builds the site, asks every active question of Blume's own search the way the search box does once
  its dialog has fetched the meaning layer (`readBuiltSearch` of `lib/blume-search.ts` reads `dist/blume-search.json` and
  `dist/search-meaning.bin.gz`, and `searchRoutes` builds the Orama index with Blume's `buildOramaIndex` and ranks with
  `queryOramaFused`: the same two calls, on the same files, as `pnpm search:dev`) and writes `lib/search-results.json`:
  how the questions were ranked (`ranking`, which the unit test requires to be `words and meaning`), the SHA-256 of the
  questions ranked, for each question its entry, its language, the rank of its entry and the first three pages, and the
  totals. The file and the script's output hold ids, ranks and pages and no word of a question. Run it after a change of
  an entry, a question or the search.
- The questions are frozen: `lib/search-proof.test.ts` holds the SHA-256 of the file's questions, so that a question
  reworded, added, removed or moved fails until the hash is changed on purpose, which takes a new measure and the reason
  in the pull request (`readQuestions` of `lib/search-proof.ts` says so), and the results must carry that hash.
- The pull-request check "Search proof" (the second job of `.github/workflows/build.yml`, after Build) runs
  `pnpm search:proof:check` (ranks the questions again from the build and fails when `lib/search-results.json` differs
  from the fresh ranking, naming each difference by an id, a rank and the pages, or when the rate is under 95 in 100)
  and `pnpm search:names:check` (ranks `lib/search-names-questions.json` against the same built index and fails when any
  Japanese name does not put its entry at rank 1), followed by `pnpm search:pages:check` (checks `lib/search-pages-questions.json`
  and fails if the meaning layer lowers any kind of non-entry page below its words-only rank).
- The copy check of the questions reads the texts the development sets read (an entry's page, its sources, its variants
  and its Japanese names), and a name check flags a question that is a name of its entry, holds its title or another name
  as whole words, holds a Japanese name (after the search's fold of width, spaces and marks), or holds Japanese words
  that the site's vocabulary turns into a name (`lib/search-proof-guards.ts`). No question of the development sets may
  nearly repeat a proof question; `pnpm search:dev:prune` takes such a question out of the development sets, never out of
  the proof.
- **The 22 replacements (2026-12-06, #357, #358).** An audit of the proof found its copy check narrower than the
  development sets' and no check for a question that holds the entry's own name. When both were widened
  (`lib/search-proof-guards.ts`) they flagged 22 of the 180 questions: 16 Japanese ones that held Japanese words which
  the site's vocabulary turns into a name of the entry, 5 English ones that held the entry's title or another name, and 1
  English one that copied a run of the entry's texts. Those 22 were replaced, by entry and language, and nothing else of
  the file changed (the other 158 are byte-identical to the frozen file). The replaced ones are
  `alert:ja`, `blog-post:ja`, `border-radius:ja`, `breakpoints:ja`, `checkbox:ja`, `pointer:ja`, `profile-page:ja`, `serif-typeface:ja`, `tag:ja`, `video:ja`, `landmark-regions:ja`, `accent-color:en`, `neutral-colors:ja`, `primary-color:en`, `icon:ja`, `image:en`, `floating-action-button:ja`, `hud-panel:ja`, `font-weight:en`, `body-text:ja`, `sans-serif-typeface:en`, `pill:en`.
  - Who wrote them: one writer, an agent other than the one that tuned the search, who saw for each question only the
    entry's title, its area's title and the language (`proof-replace-brief.json`, outside the repository), and no text of
    the entry, no other question, no result and nothing of how the search works. The branch's author (who tuned the
    search) never read a question's words: scripts read the file, and the author read ids, rules and counts.
  - Four rounds, each checked by the widened rules before the next: round 1 replaced the 22 and 11 were still flagged
    (7 Japanese by the vocabulary, 3 Japanese and 1 English by a copied run); round 2 rewrote the 11 and 2 were still
    flagged (`pointer:ja` by the vocabulary, `profile-page:ja` by a copied run); round 3 rewrote the 2 and `pointer:ja` was
    still flagged; round 4 rewrote `pointer:ja` with one more key in its brief, `avoid`: 15 words, the entry's title, its
    other names and its Japanese names, the 8 keys of the site's vocabulary of Japanese words and the 3 words of a synonym
    group that fold to them, because the writer said it was unsure what the thing was and could not know which everyday
    word the vocabulary turns into the entry's name. The brief held names and vocabulary keys only, no definition, phrase
    or check. Round 4 flagged nothing.
  - Then, and only then, the list of flagged questions that the unit test holds was emptied, the development sets were
    pruned of the questions that nearly repeat a new proof question (2 more were taken out), the hash was set, and the
    proof was run once: **170 of 180 (94.44 %)**, English 85 of 90 and Japanese 85 of 90. The 22 replacements found their
    entry in the first three 19 times (the 22 questions they replaced, 21 times); the 158 kept questions 151 times, as
    before. The proof is under the 171 it needs, and the test of the 95 % rate says so: it was not changed, and nothing was
    tuned, rewritten or run again after the number was known.
- **Round 8 (2026-12-06, #361).** The proof was asked with a filter that kept the counts alone, by an author who never
  read it: 170 of 180 on the search as it is, as #358 measured. A variant of the fusion (the words' value to the power
  0.7) was asked once more, 169, and was taken out because its gain on the read sets (3 of 917) was the noise of choosing
  one of sixty variants, not because of that count. Round 9 (#361) kept nothing either (a stronger meaning model, and
  phrases added to the entries nearest another, each under the bar of 9 more of the scored half), so the proof was not
  asked again. Round 10 (#361) stopped at its pilot (ten more phrases of each language on 60 entries lowered the scored
  half from 833 to 821) and kept nothing. Round 11 (#407) kept nothing either: a family kept together, a late
  interaction over the meaning table and a reranker fitted on 1,249 questions written for it gave the scored half 834,
  840 and 841, each under the 842 it needed, so the proof was not asked again. Round 12 (#410) judged round 11's
  reranker on English questions alone, by a rule written before a new set of 829 questions was scored: English rose
  from 316 to 331 of 382 with every Japanese row in place, so the dialog reorders an English question's first 30 rows
  by it. The proof, asked once with it: 170 of 180 (English 85, Japanese 85). Round 13 (#417) gave a Japanese question
  a reranker of its own, which also reads a second table of word vectors (`hotchpotch/static-embedding-japanese`) that
  the dialog fetches the first time a question holds a Japanese character, judged by a rule written before a new set of
  815 questions was scored: Japanese rose from 374 to 386 of 426 with every English row in place. The proof, asked once
  with it: 172 of 180 (English 85, Japanese 87), over the 171 it needs; `CLAUDE.md` (rounds 8 to 13) says what was
  tried. When 106 entries were written again in the site's own words (#518), the proof, asked once, gave 173 of 180
  (English 86, Japanese 87).
- **A question moved to the entry that took in its own (2026-12-11, #722).** When Input placeholder became one entry
  with Placeholder (#726), the Japanese question of `placeholder-text` waited for an entry that will not come back: the
  proof ranked 179 questions (172 in the first three) and counted one as waiting. A worker who tuned nothing and wrote
  no phrase changed that question's `entry` to `placeholder` and nothing else: its words, its language and its place in
  the file stay, and no other question changed. With the hash set anew, the proof, asked once, gave 173 of 180
  (96.11 %; English 86 of 90, Japanese 87 of 90), none waiting, and the question found its entry first.
- `tests/site/search-proof.spec.ts` types each active question into the search box of the build, in a browser, once the
  box has fetched the meaning layer, and fails when the rows differ from the file, so a results file that is out of date, or that the box would not give, fails the
  end-to-end run. The unit test of the file fails below 95 in 100.

## Checks

| Check                | Command             | What runs                                                                                            |
| -------------------- | ------------------- | ---------------------------------------------------------------------------------------------------- |
| Format               | `pnpm format:check` | Prettier with the Astro plugin                                                                       |
| Types                | `pnpm typecheck`    | `tsc` over the TypeScript sources                                                                    |
| Lint                 | `pnpm lint`         | ESLint with `eslint-config-ts-prefixer`; a warning fails it                                          |
| Unit tests           | `pnpm test:unit`    | Vitest with V8 coverage; writes `coverage/coverage-final.json`                                       |
| Content, Astro types | `pnpm check`        | `blume check --strict`: `astro check` of the components, and content diagnostics; a warning fails it |
| Links                | `pnpm validate`     | `blume validate --strict`: internal links, anchors and assets; warnings fail it                      |
| Builds               | `pnpm build`        | `blume build`, the one build                                                                         |
| End-to-end tests     | `pnpm test:e2e`     | `pnpm build:e2e`, then Playwright (five projects, in parallel) on `tests/site/`, served on port 8821 |
| Walker               | `pnpm walk`         | `pnpm build`, then Playwright (Chromium, Firefox, WebKit) on `tests/walk/`, served on port 8824      |
| Dead code            | `pnpm dead-code`    | `fallow dead-code`                                                                                   |
| Duplication          | `pnpm dupes`        | `fallow dupes`                                                                                       |
| Architecture         | `pnpm architecture` | `fallow architecture`: import cycles, the zone rules, every source file in a zone                    |
| Health               | `pnpm health`       | `fallow health`, scored from the coverage of `pnpm test:unit` (run that first)                       |
| Everything           | `pnpm verify`       | Every check above, in that order                                                                     |

In CI the unit tests run in shards (`.github/workflows/test.yml`): each shard runs a share of the test files with
coverage and keeps its blob, and one job merges the blobs into the one `coverage/coverage-final.json` and runs
`pnpm health` from it. A shard takes its total from the matrix (`strategy.job-total`): when the test files grow, add a
number to the matrix. A shard runs two workers, one for each core of the runner (`VITEST_MAX_WORKERS`: its 4 CPUs are
2 cores of 2 threads, and a third worker shared a core and stretched the tests that read the whole project), and
restores the parse cache that the Fallow workflow keeps (`.fallow/`), so that `fallow suppressions` in a test parses
only the files a change touched. Every test process, in CI and locally, first parses a short document with js-yaml
(`frontmatter-parser-warm-up.ts`, `execArgv` in `vitest.config.ts`), before V8's coverage starts: the parser then reads
every page's frontmatter in a read of the catalog without block counts that no report reads. Locally `pnpm test:unit`
and `pnpm verify` run the suite whole.

**How the run is split.** Measured on a machine of 16 cores in Chromium, each row once or twice:

| Set-up                                                                | Tests | Time         | Failed  |
| --------------------------------------------------------------------- | ----- | ------------ | ------- |
| A rule of every page as one test, `fullyParallel` off, half the cores | 785   | 811 to 830 s | 0 to 1  |
| The same with `fullyParallel` on                                      | 785   | 298 to 299 s | 0       |
| The same with three quarters of the cores, or all of them             | 785   | 279 to 333 s | 7 to 8  |
| A rule of every page as one test for each ten pages, half the cores   | 968   | 218 to 228 s | 0       |
| The same with three quarters of the cores: the local setting (#1110)  | 968   | 157 s        | 0       |
| The same with every core                                              | 968   | 134 s        | 0       |
| The same in two `--shard` processes at once, 4 or 8 workers each      | 968   | 211 to 235 s | 8 to 16 |
| The same in four `--shard` processes at once, 2 workers each          | 968   | 383 s        | 17      |

A local run takes three quarters of the cores and no shard (`workers` in `playwright.config.ts`). On the release Mac (12
performance cores of 16) every core stretched the heaviest tests of the five projects past their own limits, and twelve
workers held the four measured under half of theirs (#1110; the measures stand beside the number in the config). A shard
pays where it is a machine of its own, so CI runs each project in jobs of its own (`E2E_SHARD`). A job runs 2 workers,
half the 4 cores of GitHub's runner; the Chromium jobs name the number (`E2E_WORKERS` of `.github/workflows/e2e.yml`),
so that a step to more is one line. Measured on that runner, on 4 parts of 36 of the Chromium project, each part twice
under each setting (run 48485986899, issue #621):

| Workers of a job                           | Time of a part | Share of the time of 2 workers | Failed runs | Cores idle |
| ------------------------------------------ | -------------- | ------------------------------ | ----------- | ---------- |
| 2, `trace: retain-on-failure`: the setting | 670 to 843 s   | 1.00                           | 0 of 8      | 54 to 66 % |
| 3                                          | 478 to 566 s   | 0.68 to 0.78                   | 0 of 8      | 38 to 52 % |
| 4, one for each core                       | 375 to 528 s   | 0.57 to 0.64                   | 1 of 8      | 22 to 39 % |
| 2, no trace                                | 645 to 717 s   | 0.90 to 0.98                   | 1 of 8      | 66 to 71 % |

The whole Chromium project in CI, one run each (the pull request of #621): 36 jobs of 2 workers took 25,960 s of test
steps (run 48471533639), 20 jobs of 4 workers 15,841 s and 15,240 s, the longest job 969 s of its limit of 1,200 (runs
48509112451 and 48527368822), and 30 jobs of 3 workers 18,449 s, the longest job 763 s (run 48534096814). But more
workers stretch a test's own time, 1.7 to 2.7 times at 4: in three runs of 4 workers (those two, and the first one's 17
failed jobs run again) six tests failed on their own time limits and wall-clock windows, and in the run of 3 workers one
of them, the bottom sheet's mouse drag (#637). A pull request merges only when every job is green, so the jobs stay at 2
workers, and #624 measures the step up again once those tests hold under load. Under GitHub Free the account ran 20 jobs
at a time: 15 of the 36 jobs waited for the first wave to end, and the run took 1,961 s. Since 2026-12-10 the
organisation is on GitHub Team, which runs 60 jobs at a time, so the Chromium jobs start beside a pull request's 26
other jobs. In 36 jobs the slowest took 17.1 of its 18 minutes on pull request #859 and the median about 14.4, so the
project ran in 40 from #861. In 40 the slowest of the five daily runs of 2026-12-13 to 2026-12-16 took 13.6 minutes and
39 of the 200 took over 12, two thirds of the 18, so the project runs in 48 since #1082: 74 jobs, of which 14 wait at
most for the quick checks to end (`ci-workflows.test.ts` counts them), and the run's wall time is the longest job's
and the wait, not two waves'. Its jobs install Chromium's headless shell
alone (`playwright install --only-shell`; 26 to 33 s where the full browser took 36), which a headless run with no
`channel` starts: no test opens a window or names a channel (`ci-workflows.test.ts` holds both).
One test that opened every page alone set the time of the whole run,
whatever the workers: a rule of every page is one test for each ten pages or fewer, each of the same number of pages give or take one, so that no test is left with one page and the time of one (`pagesInParts` in `tests/site/built-pages.ts`).

The jobs of CI take about the same time because the tests are dealt out to them one by one (`tests/site/shard-reporter.ts`,
`lib/e2e-shard.ts`), not cut into ranges: Playwright's own sharding gives each job a range of the tests in file order,
and the slow tests (the touch sweep, the keyboard sweep, the rule tests of every page) lie side by side, so on 209
entries one range took 3087 s of tests and another 2 s. Each test is in exactly one job (`E2E_SHARD=3/12` and
`playwright test --list` list a job's tests), and a job takes its total from the matrix: each project has its own (a
WebKit job is about eight minutes of tests and a Chromium or Firefox job less: each project has the
jobs its time asks for), and when the entries grow, raise the total of a project and add its jobs in
`.github/workflows/e2e.yml`, never the limit of a job's tests: 18 minutes, the limit of their own step, which is what a job's old 20 left them. The browser's
install before them has 10 minutes of its own (Walk's three browsers 30), so that a slow download of its system packages fails that step and no
longer eats the tests' time (#717; it took 42 s at the median and up to 18 minutes in the daily run 48604049706).
Inside those minutes each try of the install but the last stops at 150 s, `pkill` stops, as root, the `apt-get` that
Playwright started with `sudo` and the stopped try left running, and the next try takes up what it fetched (#1005: in
the daily run 49356223523 eight runners fetched at 55 to 340 kB/s, six of them at about 60, for the whole 10 minutes,
while others fetched the same 220 MB in seconds). A second try on such a runner went no faster: on the ten runners that
ran into the limit on 2026-12-14 and 2026-12-15, the archive sent its packages at 55 to 340 kB/s through every try, its
lists at 7 to 11 MB/s and GitHub's cache at 42 to 65 MB/s. So each job restores, from GitHub's cache, the packages that
the daily run kept for each browser it installs and puts them into apt's own cache before the first try (#1050): apt
still chooses each version from the archive's lists and takes that version's file from its cache when its size is the
list's (the archive never issues a second file under a version), so the cache changes where the bytes come from and
never which package apt installs.

The fallow checks fail on any finding at fallow's default thresholds. There are no baseline files and no suppression
comments. The zones of `.fallowrc.json` let only the specimen route import `specimens/`, and only through its public
files (`SpecimenHost.tsx`, `SpecimenDocument.astro`, `specimen-pages.ts`). The registry module and
`specimen-styles.ts` are a zone of their own, which the route and `blume.config.ts` read.

The end-to-end tests include the lens: each specimen page's `ariaSnapshot()` must equal its committed `.aria.yml`
exactly. The stills are compared too: the computed styles, sizes and places the test reads from the specimen's
elements exactly (with the fingerprints in `tests/site/still-looks.json`), and the pictures beyond a tolerance for
letters. After changing a specimen, run `pnpm specimens:record` and review the tree's diff with the still. The tests
take their cases from the variants' files and the entries' files.

CI runs the quick checks on every pull request to `main` and every merge group of the merge queue, and on no push ("The
merge queue") (`.github/workflows/`: Format, Lint, TypeCheck, Test, Build and Fallow), plus a report-only fallow job (audit, flags, security, similar code, suppressions)
that writes to the job summary; the similar-code vectors are cached between runs, so that the job embeds only the
functions that changed. Fallow also runs every day at 02:00 UTC, so that `main` holds its caches fresh: a pull request
and a merge group restore `main`'s caches, and only a push, a schedule or a run by hand may write them (GitHub's
"Dependency caching"). E2E (its Chromium project) and Walk run on every pull request to `main`, on every merge group
and on demand (`gh workflow run e2e.yml --ref <branch>`, `gh workflow run walk.yml --ref <branch>`): in each of
their jobs the browser download runs beside the builds (`parallel` steps). A pull request merges only when every one of
those jobs is green ("The branch rule of main"). The Source links workflow (`.github/workflows/source-links.yml`) runs
`pnpm sources:links` on a weekly schedule and on demand to verify every distinct external source URL in the catalog. The
Live workflow is in "Hosting".

The end-to-end tests run in five Playwright projects: `chromium` (Desktop Chrome), `firefox` (Desktop Firefox), `webkit`
(Desktop Safari), `iphone` (iPhone 15) and `ipad` (iPad Pro 11). To run one after the builds exist: `pnpm
test:e2e:built --project=firefox`. In CI the E2E workflow makes the builds once, then runs each project as a matrix of
jobs (the Chromium project 48 jobs, Firefox 43, WebKit 57, the iPhone 38 and the iPad 30, each of 2 workers, so that each project's slowest test step stays under two thirds of its 18 minutes, #1082; the tests dealt out to it, a blob
report for each; "How the run is split"), and a report job merges each project's blob reports into an HTML report of
its own, one merge after another: one merge of the five projects' 50,024 tests needed more heap than Node gives it on
the runner (#1127). A pull request to `main` and a merge group run the Chromium project alone; the five projects run every
day at 03:00 UTC and on demand (`gh workflow run e2e.yml --ref <branch>`, or before a version is tagged): the other four
projects' 168 jobs of ten minutes on every pull request would hold the account's runners, which run 60 jobs at a time
(GitHub Team, since 2026-12-10).
Each kind of run (one pull request, one merge group, the schedule, a run by hand) has a concurrency group of its own: a
newer run of one kind calls off its older run, and never a run of another kind.
A run by hand names the projects it wants (`gh workflow run e2e.yml --ref <branch> -f projects=firefox`, all five by
default): each project has a job of its own, and the jobs of a project that is not named are skipped, so a run for one
project costs the jobs of that project only. The Walk workflow runs the walker's three engines in two halves.

On a new machine, `pnpm test:e2e` and `pnpm walk` need the browsers once: `pnpm exec playwright install chromium
firefox webkit`.

## The PR cycle

Every pull request follows `PR_CYCLE.md`, a chain of skills: `/spec` files the issue, the plan reviews read it
(`/plan-eng-review` always, the others where their rule holds), `/pstack:poteto-mode` implements it from `DESIGN.md`,
the reviews of a local build judge the branch (`/design-review` on the pages `pnpm qa:plan` lists when the branch
changes what a page shows, `/open-code-review-delegate`, `/qa`, and last the CodeRabbit CLI on the branch's commits,
`coderabbit review`), `/gstack-ship` opens the pull request that closes the issue, with its checklist
(`.github/pull_request_template.md`) and screenshots at 390, 768 and 1280 px; then merge once every check of its CI is
green ("The branch rule of main") and the diff is read. The CodeRabbit bot reviews no pull request on its own
(`.coderabbit.yaml`). Every review reads a local build of the commit, never the deployed site: each request to it is
billed (over 40 dollars by 2026-12-15), and nothing judges the deployed pages after a merge. A finding that is a class
of fault changes `DESIGN.md` in the pull request that fixes it.

Page QA is the mechanical check of every page: `pnpm qa:pages`, after `pnpm build:e2e`, serves the build on its own
port and opens every address of the hosted build's sitemap and every specimen page in Chromium, Firefox and WebKit in
four windows (390 px as a phone, 768 px as a tablet and as a narrow desktop window with a mouse, 1280 px), and fails on
an answer that is not 200, horizontal overflow, a console error or a page error. It runs no axe (#794). It asks the
deployed site for nothing: its `--origin` takes a server of this machine alone, and a page's request to the deployed
site fails the page. The Page QA workflow (`.github/workflows/page-qa.yml`) builds the commit once and runs it once a
week and when started by hand, before a version.

Before a version's tag, `pnpm qa:release <version>` fails while the version's file `reviews/v<N>.json` has an open
finding or a `fixedBy` that is no merged pull request, a workflow of `.github/workflows/` is not green on `main` (the
eight of the merge queue by their runs of `main`'s head, the others by their newest run on `main`; E2E's whole run of the
five projects counts on its own, the schedule's or a run by hand, a green one once its jobs say that each project ran
and a red one whatever it ran, and the newest runs of Page QA and of the link check must be 7 days old at most), an
issue is open, the version's file lacks a page of its round (`pnpm qa:release <version> --round` lists them, from the
sitemap of the local hosted build), or `main`'s head does not follow the round's commit, Page QA's newest run and a
green whole run of E2E with the version's record alone between them (`PR_CYCLE.md`, step 8). It cannot see
`pnpm verify`, and says so.

## The branch rule of main

A pull request merges into `main` only when every job of its CI is green (the owner, 2026-12-10). A branch rule on
`main`, a setting of GitHub, holds it (on since 2026-12-11 00:35 JST): it requires the checks below and lets nobody
merge past it, an administrator neither. A required check matches a job by its name alone, so each name below is the
`name` of one job of `.github/workflows/` that a pull request and a merge group run:

| Required check        | Workflow        | What it is                                     |
| --------------------- | --------------- | ---------------------------------------------- |
| `Build`               | `build.yml`     | The build, `pnpm check` and `pnpm validate`    |
| `Search proof`        | `build.yml`     | The search proof ranked again, after Build     |
| `TypeCheck`           | `typecheck.yml` | `pnpm typecheck`                               |
| `Lint`                | `lint.yml`      | `pnpm lint`                                    |
| `Format`              | `format.yml`    | `pnpm format:check`                            |
| `Unit tests`          | `test.yml`      | The unit tests' shards, coverage and health    |
| `Fallow dupes`        | `fallow.yml`    | `pnpm dupes`                                   |
| `Fallow dead-code`    | `fallow.yml`    | `pnpm dead-code`                               |
| `Fallow architecture` | `fallow.yml`    | `pnpm architecture`                            |
| `Report`              | `e2e.yml`       | E2E: `E2E build` and the Chromium project jobs |
| `Walk (1/2)`          | `walk.yml`      | The walker's first half, in three engines      |
| `Walk (2/2)`          | `walk.yml`      | The walker's second half, in three engines     |

A job of shards is required through the job that stands for it (`Report`, `Unit tests`): a shard's own name holds the
number of shards, which changes when the tests are dealt out anew. `Fallow analyses (report only)` judges nothing, so it
is not required. `PR_CYCLE.md` (step 6) holds the same table, and `ci-workflows.test.ts` fails when the two differ, when
a name is not the name of exactly one job a pull request runs, or when a job a pull request runs is neither required,
nor needed by a required job, nor report only. A pull request that renames, adds or removes a required job changes both
tables, and the branch rule on GitHub with them. A new check goes into the rule after the merge. A check that is renamed
or removed changes in the rule just before the merge, because the rule would otherwise wait for a check that the pull
request no longer runs.

### The merge queue

A pull request merges through the merge queue of `main` (#625), a ruleset of the repository (`Merge queue of main`).
The branch rule asked first for a branch up to date with `main`, so that what lands is what was tested, and each merge
sent every other open pull request back through E2E (#625 counts the runs). The queue tests each pull request once
more on top of `main` and of the pull requests ahead of it, as a merge group, and nobody updates a branch: the rule no
longer asks for it.

- An agent puts a pull request in the queue with `gh pr merge <number> --auto` once its checks are green, or before,
  and names no merge method (`PR_CYCLE.md`, step 6, which also says what a failed group means).
- The queue squashes each pull request into one commit, as every commit of `main` is; merges one pull request at a time
  (chosen when Production QA, gone since 2026-12-15, reported to the pull request of each deployed commit); builds two
  groups at once, since one group's CI is about 60 jobs, the 60 the account runs at once; asks every group to be green,
  not only the last; and waits 120 minutes for a check to report.
- Every workflow of a required check runs on `merge_group`, on the group's branch (`gh-readonly-queue/main/pr-<n>-<base>`),
  whose concurrency group no other run shares (`ci-workflows.test.ts`). The report-only fallow job skips a group.
- The queue moves `main` to the commit of the group it tested, and the push of that commit runs no workflow (#728): the
  eight workflows of the required checks run on no push, so that a commit is tested once, as its group, and a flaky
  test is not drawn twice. `pnpm qa:release` reads their runs of the commit at `main`'s head
  (`gh run list --commit <sha>`), the group's among them, and fails when the head has none, has a red one or one still
  going. No commit reaches
  `main` another way: the branch rule asks every commit for the twelve checks and lets nobody past it, an administrator
  neither, and the queue's ruleset has no bypass; a commit that got in anyway would have no run of Build, Format, Lint,
  Test, TypeCheck or Walk, which run on nothing else, and the gate would fail. No review starts from a deploy.
- A group that the queue removes loses its branch, and GitHub calls off none of its runs (#727): `merge_group` has one
  activity type, `checks_requested`, so no workflow is told that its group left. The E2E workflow's job
  `Watch the merge group`, in a group's run alone, asks once a minute whether the group's branch still stands
  (`git/matching-refs`). At the second answer in a row that it is gone, it asks whether `main` holds the group's commit
  (`compare/<sha>...main` answers `identical` or `ahead`): a group that merges loses its branch too, and then nothing is
  called off, so that `main`'s head keeps every run that says something. Otherwise the queue removed the group, and the
  job calls off every run of its commit that is still going (`actions/runs/<id>/cancel`), its own last and only while
  another of its jobs goes. A question GitHub does not answer cuts nothing, and the job stops asking after 125 minutes (the queue waits 120 for a group's checks). It is
  the one job of any workflow that may write to Actions, and it runs none of the group's code (`ci-workflows.test.ts`
  runs its script against a fake `gh`).
- Vercel deploys no branch but `main` (`vercel.json`, "Hosting"), the queue's among them: it deploys no commit twice, so
  a preview of the group's commit would leave `main`, which the queue moves to that commit, with no production build
  (#699).

## Hosting

Every specimen page is sent with `Content-Security-Policy: frame-ancestors 'self'`, so that only the site itself can
frame one, whichever way the site is deployed. `vercel.json` at the project root carries the rule, beside the header
rules Blume writes for its hosts: a Git-connected Vercel project reads it. A build puts the rule into the host files
Blume writes into `dist/` too (`vercel.json`, and `_headers`, which Netlify and Cloudflare read). `lib/host-headers.ts`
reads each file as its host does, so that a rule in a comment, or a rule for the specimen pages without the policy,
does not count. Nothing in a build says which host it will go to, so a build Blume publishes must hold both files
(Blume's default static build writes both), and it stops, naming the one it lacks. The build also stops on a rewrite, a
function or a proxy that could serve a specimen page without its policy, and on a server build: the checks read only
what a static build writes. The one function, `api/mcp.ts` (the MCP server), answers under `/api/` alone, never at a
specimen page's address (`vercelFunctionAddressesIn` of `lib/host-headers.ts`), and every build bundles its server
into `api/_mcp-server.mjs` (`features/agents/mcp-bundle.ts`), since Vercel compiles a function's own TypeScript but
not the TypeScript Blume ships. `host-headers.test.ts` and `tests/site/host-files.spec.ts` hold the rules. No check in
the repository reaches a setting made in a host's own dashboard.

The site is deployed on Vercel, at https://design-world-two.vercel.app: the project `design-world` of the team
`laststance`, connected to this repository. A merge to `main` is the production deploy, and `main` is the one branch
Vercel deploys: `git.deploymentEnabled` in `vercel.json` turns every branch off (`"**": false`, a minimatch pattern that
crosses the `/` of `fix/…` and `gh-readonly-queue/main/…`) and `main` on (`"main": true`; a branch that matches a rule
of `true` is deployed, Vercel's documentation, "Git Configuration"). A pull request is judged by CI on the runner and by
its reviews of a local build before its merge, and nobody opened a preview, which cost about two builds of three (#793). The merge
queue's branches were off before (#699): Vercel deploys no commit twice, and the queue moves `main` to the commit of the
group it tested, so a preview of the group would leave `main` with no production build. `ci-workflows.test.ts` reads
the rule with Node's `path.matchesGlob` and holds `main` on and every other branch off. Vercel's settings are in its
dashboard: no framework preset, `pnpm build`, the output folder `dist`, and the variable
`ENABLE_EXPERIMENTAL_COREPACK=1`, so that a build runs the pnpm that `package.json` names. Vercel takes the Node.js
release from `engines` in `package.json`, which names the major of `.node-version` (`node-version.test.ts`).

Vercel reports each deployment as a status of its commit, and the Live workflow (`.github/workflows/live.yml`) then
asks the production site what it answers (`pnpm live`; `scripts/live-site.ts`), for a commit of `main` alone. The
production site must give its home page and its licence page under their titles, hold nothing at an address nobody
wrote, send a specimen page's address with `frame-ancestors 'self'`, and serve the search meaning files within their
budgets. These six requests are all that any workflow, script or step asks the deployed site, and they review no page:
every review reads a local build, since each request to the deployed site is billed (`PR_CYCLE.md`).

## Licence

The owner chose two licences on 2026-12-02:

- The code is under the [MIT licence](LICENSE): the site's code, the specimens under `specimens/`, and the stills and
  accessibility trees recorded from them under `variants/`.
- The content is under [CC BY 4.0](LICENSE-CONTENT): the text of the pages under `content/` and of the variant files
  under `variants/` (titles, reasons and credits).

The site says the same on its licence page (`content/licence.mdx`, at `/licence`), which the footer of every page
links, and `package.json` names both as one SPDX expression. `licence.test.ts` keeps the files, the page and this
section in step.
