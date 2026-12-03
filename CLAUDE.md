# Design World

A reference site about interface design for developers who build UI with a coding agent, on Blume 2.2.7 (Astro 7).
`README.md` lists the commands, the two builds and the content model; `DESIGN.md` holds the design values and rules.

## Never

- Never commit, move, change or delete `reference/` (third-party screenshots, 7.6 GB) or `.gstack/` (private scratch).
  One file there is tracked: `.gstack/pregate.json`, the policy of gstack's pre-gate (which root files and folders
  `/gstack-ship` expects, and which findings of its secret scan are known to be harmless), shared as in the owner's
  other repositories.
- Never run a command that walks `reference/`. Name folders in every glob (Vitest, `tsconfig.json`), or exclude it as
  the scripts do (Prettier's `'!reference/**'`, ESLint's ignores read from `.gitignore`). Git, fallow and Tailwind's
  scanner skip what `.gitignore` lists. On every build Blume globs the project root for `*.tsx`, `*.jsx`, `*.md` and
  `*.mdx` (to detect React and math) and no setting of its own excludes a folder: `scripts/patches/` patches it to leave
  `reference/` out (`patchedDependencies` in `pnpm-workspace.yaml`). An upgrade of Blume needs the patch made anew;
  `tests/production/published.spec.ts` fails without it. Astro's router is patched too: a navigation that a newer one
  called off before its page came changes nothing (no swap, no history entry of its own, which left the address and
  the page apart), and a transition the browser skips is no error. An upgrade of Astro needs that patch made anew;
  `tests/walk/moves.spec.ts` fails without it. Astro's React renderer is patched as well: React reports a root that a
  page swap unmounts while it still hydrates as an error (#424), though its page is gone, and the patch has nothing
  reported for such a root. An upgrade of `@astrojs/react` needs that patch made anew;
  `scripts/react-renderer-patch.test.ts` and `tests/walk/moves.spec.ts` fail without it.
- The licences are the owner's choice (2026-12-02): code under MIT (`LICENSE`), content under CC BY 4.0
  (`LICENSE-CONTENT`). `content/licence.mdx` (`/licence`), the footer's line (`LICENCE_LINE` in `lib/site.ts`),
  `package.json` and the README say the same, and `licence.test.ts` fails when one of them does not. Never change a
  licence.
- Never publish content: everything written is a draft. Only the owner writes `draft: false`, marks a variant
  `"checked"` or writes a source's `lastSeen`. One page is published with the owner's leave (2026-12-02):
  `content/licence.mdx`, and that leave covers no other page.

## Layout

- `content/`: Blume's content root. `index.mdx` is the home page (`/`); `atlas/index.mdx` and
  `atlas/<area>/index.mdx` are the indexes; `atlas/<area>/<entry-id>.mdx` are the entries (`type: term`, body
  `<EntryPage />`).
  `sources/<id>.yaml` are the outside pages the content cites, one file each, which a page names by the file's name
  under `read` or `see`; `decisions/<slug>.mdx` are the decisions (`type: decision`, body the article inside
  `<DecisionPage>`; a title that is a question takes a `sidebar.label` that is none, since a row of the page tree is
  a label at 14px); `checked-variants.json` lists the ids of the variants the owner has checked, so that none is
  renamed afterwards (the owner's change that marks a variant `"checked"` adds its id there).
- `variants/<entry-id>/<variant-id>.json`: one file per variant of an entry, with its still (`<variant-id>.png`), the
  still for a phone's stage (`<variant-id>.narrow.png`) and its accessibility tree (`<variant-id>.aria.yml`) beside
  it, all written by `pnpm specimens:record`.
- `components.ts`: Blume's component registry. `layout` replaces Blume's `Header` and `MobileNav`; `mdx` adds the
  tags the content uses (`EntryPage`, `DecisionPage`, `LiveContents`, `EntryPageDirections`, `AtlasAreas`,
  `AreaEntries`, `LicenceLinks`). A file
  under `specimens/` never goes in it (`component-registry.test.ts` fails if one does).
- `components/`: the site's chrome. `SiteHeader.astro` (the top bar), `MobileNav.astro` (the full-screen menu below
  64rem, the width at which Blume's drawer becomes the sidebar; use that width, never 1024px, for what goes with it),
  `SectionLinks.astro`, their logic in `header-links.ts` and `menu-toggle.ts`, and `SiteLayout.astro`, the page shell
  of a page under `pages/`: Blume's `RootLayout` with the site's `Header` and `MobileNav`, the two parts
  `components.ts` replaces for the documentation pages. Every page has this one top bar and no other
  (`tests/review/shell.spec.ts` opens every page a build writes): a new page under `pages/` stands in `SiteLayout`,
  never in a layout of Blume's own. `SiteLayout` has two frames (`site-frame.ts`): beside the page tree, as a content
  page stands, and the whole width, for a page with a layout of its own (a decision), which then writes its own first
  heading and has no second `<header>`.
- `features/<feature>/`: a feature's own components, logic and tests. `features/entry/`: the entry page
  (`EntryPage.astro`, `EntryFirstScreen.astro`, `EntryVariants.astro`, `EntrySources.astro`, `EntrySection.astro`,
  `PromptBlock.astro`, its view in
  `entry-view.ts`, its Markdown copy in `entry-markdown.ts`, the issue link in `report-problem.ts`, the inline head
  line in `variant-address-line.ts`); `features/entry/stage/`: the first screen's island (`EntryStage.tsx`: the stage,
  its bar, the frame and its protocol, the Prompt and checks) with its logic in `.ts` modules; `features/entry/copy/`:
  the copy control. `features/indexes/`: the derived lists of the home page and the indexes, the home page's
  directions about an entry page (given only while its list links an area), and their Markdown copies.
  `features/variant-files/`: the JSON file and the still of each shown variant (two prerendered routes).
  `features/licence/`: the licence page's links as rows (`LicenceLinks.astro`, `licence-links.ts`).
  `features/decision/`: the decision page (`DecisionPage.astro`, the tag a decision's file wraps its article in; its
  view in `decision-view.ts`, its Markdown copy in `decision-markdown.ts`, the page's contents in
  `article-sections.ts`, read from the article as it was rendered, and the route's pages in `decision-pages.ts`). It
  shows the entry page's first screen and sections with a decision's variants and checks; each of those parts stands
  in a block that carries the entry page's root (`data-entry-page`), which their styles hang from, and the article
  stands outside them, with Blume's article styles. `features/page-actions/`: "Copy page" and "Report a problem"
  (`PageActionsRow.astro`, the one file that imports Blume's page actions). A link inside a
  sentence is no 44px target on a touch screen (`tests/review/touch.spec.ts` fails on one), so a page's links stand as
  rows or controls.
- `specimens/`: the running variants (React, Base UI, Tailwind). `specimens/<entry-id>/` holds an entry's specimens,
  `specimens/shared/` the fake application and the sample data they share, `registry-module.ts` the text of the
  registry module the host imports, built from `lib/specimen-files.ts` (the file of each specimen by its variant's id:
  data, no import, kept in `lib/` because the catalog reads it too)
  (`virtual:design-world/specimen-registry`: a lazy import of each variant the build shows; `specimen-registry.d.ts`
  is its type), `SpecimenHost.tsx` the one island that runs one, `SpecimenBoundary.tsx` what it shows when that one
  cannot load (the route's fallback says so when the host itself has not come), `SpecimenDocument.astro` the bare
  document with Blume's examples theme (imported nowhere else), `frame-bridge.ts` the specimen's side of the frame
  protocol (same origin, no security boundary: nothing but a specimen goes in the frame), `escape-key.ts` what an
  Escape of the page's own is. A drawer that stands in the layout (Push, Inline) is a plain panel
  (`drawer/PanelParts.tsx`, `row-panel.ts`): Base UI's portal keeps Tab going round it. Only `pages/` imports from
  `specimens/`, and only those public files (`.fallowrc.json`); `registry-module.ts` and
  `specimen-styles.ts` (the paths a build's style sheets leave out) are a zone of their own, which `blume.config.ts`
  reads too. Nothing imports a specimen but the generated module, so
  `.fallowrc.json` names each specimen's file in `dynamicallyLoaded`, in step with `lib/specimen-files.ts`
  (`lib/specimen-files.test.ts` fails otherwise); a specimen never goes in `components.ts`. A file of `specimens/`
  re-exports nothing (the guard of shared class lists fails on one). A new specimen gets its lines in
  `tests/production/specimen-texts.ts`: a text only its code has, which the production tests look for in a build, and a
  class only it asks for, whose rule they look for in the rules the browser parsed of a build's style sheets. A build's
  style sheets keep every class
  of each file a shown specimen loads, so a file holds only classes every specimen that loads it uses:
  `shared/class-names.ts` those of every specimen, `shared/modal-class-names.ts` those of the modal ones,
  `drawer/class-names.ts` those of the drawers, and one specimen's classes stay in its own file
  (`specimen-styles.test.ts` fails otherwise, reading a list through `as const`, `as`, `satisfies` and parentheses). A
  file of `specimens/` named `class-names.ts` or ending in `-class-names.ts` holds lists alone, each
  `export const NAME = '<classes>'` (the test fails on any other statement there). A file outside `specimens/` that only
  what a build leaves out imports (the specimens it does not show, and in a build that shows none the specimen route and
  the host) belongs in `specimens/` (such a build stops otherwise, unless Tailwind never reads the file for classes: a
  picture, a font, a style sheet), and a class written in a module the site loads too (a `lib/` module the stage
  imports as well) gets its rule in every build, whatever uses it: a specimen's classes belong in a file of
  `specimens/`.
- `pages/404.astro`: the "Page not found" page, in the site's frame through `SiteLayout.astro`, with the home page's
  list of what is live as a way on. Blume mounts a page under `pages/` whose name starts with no `_` at its path, and
  writes none of what it would generate there itself: of `/404` its own page with that page's Markdown and JSON
  copies, so a build has `404.html` and neither `404.md` nor `404.json`. The page imports from `components/`,
  `features/` and `lib/`, which the `pages` zone of `.fallowrc.json` allows.
- `pages/decisions/[slug].astro`: the decision route, one page for each decision the build shows
  (`features/decision/decision-pages.ts` lists them), which Blume mounts in every build. A decision's file is a
  content page at the same address, so that Blume writes its Markdown copy, its search record and its line in
  `llms.txt`; the route outranks Blume's own page there, and Astro's build log says so once for each decision
  ("conflicts with higher priority route"): that warning is expected.
- `pages/_specimens/[id].astro`: the specimens' page, one specimen page for each variant the build shows
  (`specimens/specimen-pages.ts` lists them). The integration in `blume.config.ts` mounts it (its path is
  `SPECIMEN_ROUTE` of `specimens/specimen-styles.ts`, which reads what it imports) at
  `/specimens/<variant-id>`, and only in a build that shows a variant: a route with no page still has its island
  bundled, so the `_` keeps Blume from mounting it in every build. A route of its own outside `content/` needs
  `pages/**/*.astro` as a fallow entry point, which `.fallowrc.json` has.
- `scripts/`: `record-specimens.ts` (run by `pnpm specimens:record` with `jiti`, after the review build) writes each
  variant's stills, their looks' fingerprints and its accessibility tree from its specimen page, once the last one is
  taken, in four steps (`putInPlace` in `specimen-recording.ts`): it looks at the paths (one that leaves the project,
  a folder on the way that is a link, or a place that holds anything but a file stops it before it writes anything); it
  writes each new file into a folder it makes for itself in the file's own folder (`.recording-*`, which git ignores);
  it moves each file over its place in one step, one place after the other; and it removes its folders once they are
  empty, naming any that is not. It never removes a file. It assumes that no other writer changes the project's folders
  while it runs, its own among them: it looks at the paths and the folders on the way once, before it writes, so a
  folder on the way that is swapped for a link after that look is not seen, and it looks for no other writer in its
  folders or at a place between its steps. Every file it writes can be made again from the code, so it has no way back
  of its own: git gives back what was committed or staged, and a recording git never had is made again only by
  recording, from the code as it is then. A failed write leaves every place as it was, and so does a first move that
  fails; a later move that fails leaves a mixed set, which the error names place by place, saying that git is asked for
  one place it lists as already new at a time, and for no other path, whose changes git would take back. The tests fail
  on a mixed set only where an old file differs from the specimen as it runs now in what they compare (a look its
  fingerprint reads, a tree, a still's picture beyond its tolerance), and any other difference is not seen: after a
  failed run the set is made whole (git, or a new run), not judged by a green suite. It refuses to start while anything
  answers on its port (8823), and records only a server that hands out the file it has put into this checkout's build.
  `build-published-sample.ts` (run by `pnpm build:published`; what the sample is: `published-sample.ts`) builds the
  site with one entry published and one of its variants checked, for `tests/production/published.spec.ts`, twice:
  first with a base address, into `.published-sample/hosted/dist/` (only such a build writes a sitemap, which a test
  reads for the pages it lists), then into `.published-sample/dist/`, which every other test of the sample reads.
  The sample
  also has the owner open that entry's first source to read 180 days before the moment its build is pinned at
  (`DESIGN_WORLD_BUILD_MOMENT`), and no other source of any entry, whatever the real files say: seen from that moment,
  stale from any later clock, so a page or a Markdown copy that judged from a clock of its own fails the tests. It
  stops at a file of the project that is a link or is reached through one (a folder on its way that is a link), which
  it would otherwise copy as a file the link leads to, at one that is no regular file, and at one that changed while it
  was opened or read: it opens each file once, never through a link, then finds its path leading to its place through
  real folders and the file at that place to be the one it opened, before the read and again after it, checks and reads
  it twice through that one descriptor (the second time to its end and a byte further, however many reads that takes),
  and compares the two readings, the descriptor's size and times before and after them, and the bytes read with that
  size. Node has no `openat`: a process that swaps a folder on the way for a link and
  back between each of those looks could still slip in a file of the same name from elsewhere; the looks narrow that,
  they do not rule it out. Node gives no snapshot of a file either, so a change that neither the times nor the two
  readings show is not seen.
  `check-content.ts` (run by `pnpm check`) runs Blume's check without drafts and with them, and fails on any diagnostic
  and any warning (`content-diagnostics.ts`), which Blume's `--strict` does not.
  `review.ts` (run by `pnpm review`; `pnpm review:summary` for the summary alone) is the review helper, the only thing
  that writes `lastSeen` and `checked`: `review-command.ts` reads how it was started and refuses a review or a
  take-down without a terminal (DW2001; the codes are in `lib/review-errors.ts`), `review-items.ts` lists what waits,
  `review-summary.ts` counts it against the v1 floors, `review-session.ts` asks one item at a time and takes a variant
  down, and `review-writes.ts` holds every text a review writes (`catalog-boundary.test.ts` fails when anything but
  the session and the sample loads it). The sample of a partly published site is published through those writers
  (`sampleReviewWrites`). `own-review-server.ts` serves a checkout's review build from a server of the script's own,
  for the recording (port 8823) and the helper (8825). Never run `pnpm review` for the owner, and never write what it
  writes by hand: a `lastSeen` or a `checked` without the hash the helper records fails every command.
  `check-live-site.ts` (run by `pnpm live production` or `pnpm live preview <branch>`; its rules in `live-site.ts`)
  asks the deployed site what it answers; the Live workflow runs it on the `status` event, once Vercel reports a
  deployment of a commit as done (Vercel posts commit statuses, no GitHub deployments). `daily-rebuild.ts` (run by
  `pnpm rebuild:daily` in the Rebuild workflow, once a day) asks Vercel for a new production build through the
  project's deploy hook, the repository secret `VERCEL_DEPLOY_HOOK`; without it a run asks nobody and says so.
  A script is named in `.fallowrc.json`
  as an entry point, one by one. `scripts/patches/` holds the patches of Blume (`blume-patch.test.ts`), of Astro's
  router (`tests/walk/moves.spec.ts`) and of Astro's React renderer (`react-renderer-patch.test.ts`).
- `lib/`: pure TypeScript shared across features. `lib/catalog.ts` is the one reader of content and the one builder of
  addresses; no other module reads content or builds a site address (`catalog-boundary.test.ts` lists the few modules
  that open a file, take a page's frontmatter from Blume or write an address out, each with its reason, and fails on a
  module that is not on its list: add one there only for a reason of that kind). `lib/schemas.ts` holds the Zod
  schemas (`blume.config.ts` and the catalog both use them).
  `lib/content-problems.ts` holds the codes of the problems the
  content can have (`DW1208`), how the list of them is written and how a schema's issue becomes a problem with the
  value quoted. A code never changes and never gets a second meaning; a new kind of problem gets a new code there and
  a heading that is the code alone in `ERRORS.md` (`errors-document.test.ts` fails when the two differ), and a rule of
  a schema names its code with `problemOf`. `lib/site.ts` holds the site name, the repository, `SITE_URL`
  and the seven sections. Whether a section or an area is live is one question, `isLive(catalog, address)` of the
  catalog: every list asks it (`liveAreas` for the home page and the Atlas, `unpublishedIndexPages` for the index
  pages a build leaves out, `liveSectionLinks` of `components/header-links.ts` for the top bar and the menu), and a
  new navigation list, chip or list of links asks it too, never the entries themselves. `lib/blume-data.ts` is the
  one file that imports `blume:data`, Blume's snapshot of the site (`blume-modules.d.ts` declares its type for `tsc`):
  each internal of Blume the site uses is imported by one file, and `blume-internals.test.ts` holds the list, with a
  test for each that fails when the installed Blume no longer has it, and one for the marks of Blume the site names
  (`data-blume-*`, `--blume-*`, `#blume-*`). A new import of `blume/…` or `blume:…` goes behind one file and into that
  list. `lib/page-moves-line.ts` is the
  inline head line that marks where a move inside the site stands, `lib/page-moves.ts` what reads its marks (an island
  imports only the reader, so that the line is not bundled with it). `lib/page-source.ts` reads a page's frontmatter
  apart from Blume and the catalog, and writes one key of it, for the sample of a partly published site, the review
  helper and the production tests alone (`yaml` is a development dependency). `lib/review-hash.ts` gives the hash of
  what a review vouches for: a link's address and `lookFor`; a variant's own keys (all but `status`, `reviewHash` and
  `position`) and its own specimen file, never the shell it shares. The catalog compares it with the recorded
  `reviewHash`: a use that changed since has no `lastSeen`, a variant that changed since is a draft, and each is marked
  `changedSinceReview`. `lib/specimen-accessibility.ts` runs axe on a specimen's own page for the review helper, in a
  page of a browser context (axe opens one of its own there), and `tests/review/review-accessibility.spec.ts` runs the
  same function on the review build; `lib/page-files.ts` says which files under `content/` are pages Blume builds (no part
  of the path starting with `_` or `.`), for the catalog and `lib/page-source.ts` alike. `lib/head-line.ts` turns a
  function's source into an inline head line, keeping its line breaks (the code writes no semicolons).
  `lib/section-llms.ts` writes a full file for each section a build has pages of (`<section>/llms-full.txt`, from the
  Markdown twins, once the build is done) and gives llms.txt the sentence that names them.
  `lib/host-headers.ts` puts the specimen pages' `frame-ancestors 'self'` into the host files Blume writes into a build
  (`vercel.json`, `_headers`); the site's integration calls it once a build is done. Nothing in a build says which host
  it will go to, so a build Blume publishes stops unless it holds both (Blume's default static build writes both),
  naming the one it lacks: a build for one host alone (a host adapter with `output: "static"`) needs the module taught
  which host it is for. A build in a runtime folder of its own (the review build) is never published, holds neither and
  passes. It reads each file as its host
  does: a rule for the specimen pages counts only when it holds for every request and its Content-Security-Policy lets
  the site alone frame them, a `_headers` comment never counts, and every rule whose address may match a specimen page
  (`/specimens/<variant-id>`, with a slash or as its folder's `index.html`: `/(.*).html` reaches one, `/(.*).svg`
  cannot) counts for what the page gets (a browser applies the first `frame-ancestors` of each policy, and each policy
  of a comma-separated list, so a list counts by what its policies let in together: `'self'` or `*` lets the site in,
  a host name or a scheme never does; Cloudflare's `! Name` line takes a header off). A `vercel.json` source is read as
  path-to-regexp 6.1.0 reads it (an optional parameter is left out with its prefix; one it cannot read may match
  anything), and `_headers` as both hosts read it (Cloudflare also begins a rule at a header line whose value is a full
  address, Netlify only at a path). Where a host's documentation does not say which of two values a page gets, every
  policy must let the site alone frame it, and a rule for other pages too whose policy does not fails the build. So
  does what these checks do not read, since a rewrite can serve a specimen page at an address its frame rule does not
  cover: a `vercel.json` with a `proxy` of any value, or with `routes` or `rewrites` that are not empty, a build's
  `_redirects` with a rule that is no redirect (by its status alone), and the files and folders through which a host
  can rewrite an address or answer with code (Netlify's configuration, functions and Frameworks API folder
  `.netlify/v1`, Cloudflare Pages' Functions and the Wrangler configuration of a Worker or a Pages project, Vercel's
  configuration written as code and its middleware), at the checkout's root and in a build's output, which can be
  deployed as a project of its own and holds no `_worker.js` or `_routes.json` either (one function gives the names for
  both). The build checks the checkout's root too (those names, and a root `vercel.json` with the rule), since a host
  builds a preview of every push before CI runs, and it stops a server build: these checks read only what a static
  build writes. Those names list the ways the hosts' documentation names today, and a new way needs its name added: it
  is a list, not a proof. No list in a repository reaches a setting made in a host's own dashboard, nor a
  `.vercel/output` written by hand, so a first deploy needs one look at what a specimen page's address answers. The
  production tests and the root guard judge the files with the same reading.
  `lib/build-moment.ts` takes the moment a command judges the sources' states from, once
  and before the content is read (Blume loads the configuration twice; the environment carries it,
  `DESIGN_WORLD_BUILD_MOMENT`, which can also be given: set to nothing it gives none, and a day the calendar does not
  have is refused), for the catalog's check of every `lastSeen` (outside a command the check judges from the clock, and
  so does the dev server, which can run for days and takes none unless it is given one, for its check and its pages
  alike), every page and every Markdown copy, and records it in the build's runtime folder once the build is done
  (`.blume-review/design-world-build-moment.txt`, a new file moved over the record, never written through a link there):
  the review tests judge from it, never from their own clock.
- `spec/ledger/`: the spec ledger, one row for each thing the design document requires, one file per step of its plan
  (`step-00.json` holds the rules that stand through every step). `lib/spec-ledger.ts` reads and judges it,
  `scripts/spec-status.ts` (`pnpm spec:status`, `--open` for every open row) prints how far the plan is, and the root
  guard `spec-ledger.test.ts` fails on a row in no state, a row that lacks what its state asks for, and a check that
  names no test of the project. A row is `met` only with a test that was seen to fail while the requirement was not
  met: write the test first, or break the code and watch the named test fail, and say which in `red`. Never write
  `met` for a check nobody saw fail, never delete a row to make a step green, and leave a row of state `owner` to the
  owner. A step is green when none of its rows is open.
- `tests/`: Playwright specs only: `tests/review/` runs against the review build, `tests/production/` against the
  production build. A spec imports no module that imports `blume/core/*` (Node cannot strip types inside
  `node_modules`); the lens reads the committed trees with `node:fs`, and the specs take their cases from the
  variants' and the entries' files (`recorded-variants.ts`, `content-state.ts`), never from a list written by hand.
- Root: `blume.config.ts` (with the integration that injects the variant files' routes, the specimen route and the
  two head lines, and serves the specimen host its registry module, built from the variants the build shows),
  `components.ts`, `theme.css` (the tokens, the overrides of Blume's chrome and the page transition;
  `blume.config.ts` reads Blume's two colours from it), `astro-components.d.ts` (the `.astro` module type for `tsc`),
  `vercel.json` (the specimen pages' `frame-ancestors 'self'` beside the header rules Blume writes for its hosts: a
  Git-connected Vercel project reads this file and never the build's, and `tests/production/host-files.spec.ts` fails
  when it lacks a key or a rule the build writes, or holds one otherwise, also where another rule changes what it does
  for their order; an empty list asks nothing of it),
  `DESIGN.md` and `design-document.test.ts`, which keeps the two in step, `style-sheets.ts` (reads the rules of the
  site's own style sheets, each with the at-rules it stands under: `theme.css`, the features' style sheets and the
  style blocks of the components, the features and the pages, never the specimens) and `style-tokens.test.ts`, which
  holds those rules to the theme, and
  the root guard tests (`host-headers.test.ts` for `vercel.json`, and for the files and folders at the root through
  which a host can rewrite an address unread, `specimen-files.test.ts` for the committed stills and
  trees, `package-scripts.test.ts` for the scripts that build what the tests read, `build-dependencies.test.ts` for the
  packages `blume.config.ts` and the modules of the project it loads import, read by TypeScript's parser, each of
  which a build needs in `dependencies` (`typescript` too, the parser of the styles' scan), `blume-config.test.ts` for
  the moment the configuration takes before it has the content checked, and the none the dev server takes, on a
  fixture's content, never the checkout's, and that Blume checks an entry with the schemas the catalog parses it
  with, `errors-document.test.ts` for `ERRORS.md`, which explains each code of a
  content problem, `content-errors.test.ts` for the status and the standard error of a command that a content
  problem stops, run as a command of Blume's on a fixture, and `catalog-boundary.test.ts` for what the catalog alone
  does).
- Every source file must be in a zone of `.fallowrc.json` (`coverage.requireAllFiles` fails on any file outside
  one): a new folder needs a zone and a rule before fallow passes.

## Styles

- `theme.css` holds the tokens, and `DESIGN.md` lists each with its value (`design-document.test.ts` fails when the
  two differ): the palette, the radii by role (`--r-media`, `--r-card`, `--r-panel`, `--r-pill`), `--header-height`
  (the top bar, what sticks under it and where a heading stops all follow it), the sizes of type (`--type-*`), the
  spacing scale (`--space-*`), the durations and delays (`--dur-*`, `--delay-*`).
- In the site's own style sheets a margin, a padding or a gap takes its lengths from the spacing scale, a font size
  is a step of the type scale, and a time of a transition or an animation is a duration or a delay of the theme: none
  is written out (`style-tokens.test.ts`). A heading set at a step of the type scale takes that step's line height
  and tracking from `DESIGN.md`'s type table. A value the scale lacks gets a token and a row in `DESIGN.md`, not a
  number in a rule.
- A control is a pill by the one rule of `theme.css` (the class `pill`; the three controls Blume renders, its search
  button, "Copy page" and "Skip to content", are named in that rule): no other rule gives a control the pill's radius,
  and a page has one white control at most, its main action.
- Every transition and animation stands under `@media (prefers-reduced-motion: no-preference)`; the theme's block for
  `reduce` only stops motion.
- The specimens are no part of this: each runs in a document of its own, on Tailwind's classes.

## Content and builds

- The site is deployed on Vercel, at https://design-world-two.vercel.app: the project `design-world` of the team
  `laststance` (`--scope laststance`), connected to this repository. A merge to `main` is the production deploy; a push
  to any other branch gets a preview that only the team sees. Its settings are in Vercel's dashboard (README,
  "Hosting"), and no check of the repository reads them. `vercel link` writes `.vercel/` and `.env.local` (a token),
  which git ignores: never commit them, and never run `vercel deploy` from the checkout, which walks `reference/`.
  Vercel takes the Node.js release from `engines` in `package.json`, which names the major of `.node-version`
  (`node-version.test.ts`).
- `pnpm build` is the production build (drafts left out); `pnpm build:review` is the review build (drafts shown,
  `DESIGN_WORLD_SHOW_DRAFTS=1`, runtime and output in `.blume-review/`). The catalog shows draft variants only when
  `DESIGN_WORLD_SHOW_DRAFTS=1`, and counts an area or section live only with entries this build shows. Blume has a
  switch of its own for draft pages (`blume dev`, `blume sync`, `blume translate`, `blume version <id>`, or `--preview`); `loadCatalog` fails the command when
  the two disagree (`lib/draft-mode.ts`), so run the scripts, which set both, and never one switch alone.
- `blume.config.ts` loads the catalog when Blume loads the configuration: a wrong file fails every command at once,
  naming the file and the key. It also leaves out the index pages that would list nothing (`content.exclude`), and
  the decisions, whose page no build has a template for yet; an area with an entry must have its index page, without
  `draft`.
- Blume publishes every page that does not say `draft: true`. So every page in the Atlas's folders but the indexes is
  an entry (`type: term`) and says `draft: true` or `draft: false`, and so does every page anywhere else. An entry's
  frontmatter names no variant: it is published whole, in the Markdown copy, so the order of an entry's variants is
  `position` in the variants' own files.
- A file under `content/` or `variants/` is a file, never a link: a link would publish a file of the machine that
  builds the site.
- A page's Markdown copy (`<page>.md`) comes from Blume; each of the site's tags has a serializer in
  `blume.config.ts` (`agents.markdownComponents`) so that no copy carries a component tag. A serializer gets the
  page's frontmatter only, so the entry's copy finds the entry by its title, which the catalog keeps unique.
- Entry search keywords are the words `deriveSearchKeywords` gets from `otherNames` and `describedAs`; the build
  fails when they differ, and the error gives the list to paste.
- Blume's article styles are `.prose :where(...)` rules that ignore `not-prose`: styles of the site's own parts
  inside an article carry their root (`[data-entry-page] ...`) to outrank them.
- Specimen pages, the specimens' code, variant JSON files and stills exist only for the variants a build shows: the
  production build has none while every variant is a draft (`tests/production/drafts.spec.ts` reads every file of
  `dist/`, as written, as a browser shows it (every character reference HTML has, read by `entities`, a development
  dependency) and as JSON or a script gives it, each also on one line, and asks the browser the rest, parsing no HTML
  or CSS itself: each page's `innerText`, whatever the case of its letters, and the `textContent` of its title and its
  body, with scripts and without, the text of every text node of the document the browser's parser (`DOMParser`) makes
  of the page's file, in the content of its templates however deep, in its comments and in its frames' `srcdoc`, whose
  markup the parser reads once more, three levels deep, and the rules of its style sheets and of each style sheet file
  alone as the browser writes them back (no reading opens an address that holds a document in itself, `data:`, nor
  words a script puts together when it runs, beyond what the page holds once it has loaded: a sentence there is found
  only as it is written), for the drafts' addresses and ids, the texts of their specimens' code (a shown specimen's
  is looked for in the build's scripts alone), and each sentence of their definitions, Prompts and reasons that nothing
  published gives readers; and the build's rules for a class only a draft's specimen asks for, in the selectors of the
  rules the browser parsed, with scripts and without, whatever their condition, once the walk has found style rules
  and, among those the home page's own document loads, one for a class it bears; the browser gets a build's files from
  disk at the addresses a host gives them, and visits each page there, or at its own path where that address gives
  another file; the search file and the agents' files are read at their own addresses, with no redirect, JSON as JSON
  and the two text files as text (sent as `text/plain`, and not beginning as a page of HTML); the sample of a partly
  published site is read the same way, and its style sheets must hold the rules of the variant it shows). The specimen
  host's registry is a module with no file, which the integration in `blume.config.ts` builds from the catalog's shown
  variants for each build, so a specimen the build leaves out is not bundled; a build that shows no variant has no
  specimen route, so not even the host is bundled.
  Nor do its style sheets hold a rule that only a left-out specimen asks for: the integration hands Tailwind, as Vite
  loads Blume's two generated style sheets (found by their paths from the project's folder, as the judge below compares
  paths), an `@source not` for each file or link of `specimens/` no shown variant
  runs (all of it in a build that shows none) and for the tests, the scripts, the spec ledger (`spec/`), the test files
  and the documents at the root (`README.md`, `CLAUDE.md`, `DESIGN.md`, `ERRORS.md`), which name classes
  (`specimens/specimen-styles.ts`). What a shown variant
  runs is what the specimen route and the shown
  specimens import, however deep and wherever the file is (a helper of the route under `pages/` is read like a file of
  `specimens/`; only the choice of the files that get an `@source not` keeps to `specimens/`), read by TypeScript's
  parser (an `import`, an `export … from`, an `import()` of a path written out; a type's import, a comment or a string
  brings nothing in; of an Astro component its frontmatter and its script elements, one in an HTML comment too) and
  found as Vite finds the file
  (its extension, a folder's `index`, a script's TypeScript source; a style sheet or an asset imported with a query is
  a leaf, its query taken off and its text never read). What the scan does not read fails the build, naming the file
  and the construct, rather than leave out a file a shown specimen runs: a code file imported with a query (`?raw`,
  `?url`, `?worker`, `?inline`, any other) or a fragment, `import.meta.glob()`, an `import()` of a path not written
  out, a script element of an Astro component with a `src`, one in an HTML comment too (or a start tag that may hide
  one: an expression, a spread, a quote left open at its first `>`), a path from the project's root (`/…`) or a
  subpath import (`#…`), an address with a scheme (`file:`, `data:`, `http:`, `https:`), a relative path that leads
  out of the project, a path of `lib/specimen-files.ts` that leads out of `specimens/` (naming the variant), a
  Markdown or MDX page (its own imports are not read), `new URL(…, import.meta.url)`, `new Worker(…)` and
  `new SharedWorker(…)`, a relative path that names a folder holding a `package.json` (Vite reads that file before the
  folder's `index`), and
  a relative path that names no file. The scan takes every bare specifier for a package, so every build stops while
  the project's `tsconfig.json` (else its `jsconfig.json`), read by TypeScript with its `extends`, holds `paths` or
  `baseUrl` (through which Blume gives Vite aliases) or cannot be read whole (the error names the `extends` or the
  file TypeScript could not read). The error says what to do: write the import plainly (of a configuration with
  aliases, take `paths` and `baseUrl` out; of one TypeScript cannot read, install what its `extends` names where
  TypeScript finds it, or take that `extends` out), or teach the scan to read it. The walk reads
  every module the route loads, `lib/` among them, so a construct it refuses there stops every command that loads the
  configuration: it fails closed, as intended. A link under `specimens/` is listed as itself and never followed, and a
  file the route or a shown specimen loads that is a link, or lies behind one, fails the build, naming it. A style sheet
  asked for as a script (`?raw`, `?url`, `?worker`) is left alone, as Tailwind leaves it, and every path is compared
  and written in Vite's form (slashes, on Windows too). A shown variant with no specimen in `lib/specimen-files.ts`
  fails the build. The scan is a forecast, and Vite's own loading judges it (`scanJudge`, in the integration's plugin,
  comparing paths from the project's folder, taken as given and as Vite spells it, its real path in the disk's spelling
  (`realpathSync.native`, the call Vite names its modules with, on Windows with the drive letter as given), so that a
  checkout reached through a link or by another spelling, another letter case or Unicode form, is judged as a plain
  one): a module a build or the dev server loads that the scan left out stops the command (an import it does not
  follow), and once a build is done so does a file it kept that the build never loaded (an import it read that the build
  does not run, as in an HTML comment) and a file outside `specimens/` that only what the build leaves out imports (the
  specimens it does not show, and in a build that shows none the specimen route, the host and what they import), that
  it never loaded and that Tailwind reads for classes (`NEVER_READ_FOR_CLASSES` copies the kinds the installed scanner
  never reads: pictures, fonts, films, archives, style sheets); the review build, which shows every variant, holds the
  walk of every specimen to what Vite loads.
- After changing a specimen, run `pnpm specimens:record`, look at the stills and commit what it writes: the lens test
  fails on any difference of the tree, `tests/review/stills.spec.ts` on a difference in what it compares (the computed
  styles, sizes and places it reads from the specimen's elements, not from their pseudo-elements, also styles that
  change a shape or a paint and leave the box as it was, exactly with the fingerprints in
  `tests/review/still-looks.json`; the picture beyond a tolerance for letters, which Linux draws differently; a
  difference outside those is not seen), and `specimen-files.test.ts` on a missing file.
- The entry's first screen is rendered on the server for every variant at once, and CSS shows the one the `<html>`
  attribute `data-entry-variant` names, which the inline head line sets from `?variant=` before the first paint; the
  attribute is also what the stage's own store reads, and the address follows it. The other head line marks `<html>`
  with where a move inside the site stands: whether another page was asked for, and the path of the page on screen (on
  Back the address is the other page's before that page is there). Read the marks through `lib/page-moves.ts`; never
  follow the router from an island, which misses what came before it. Keep both head lines free of branches and comments
  (they are generated from `markVariantFromAddress` and `markPageMoves`); each statement keeps its own line
  (`lib/head-line.ts`). A third line stands right after the first screen and has the first one select the address's tab
  there: the end of the page comes only after every script. Back or Forward calls off a switch still on its way, also
  when the entry it goes to shows the variant already on the stage (`historyMovesSoFar` in `variant-address.ts`); a
  link to a place on the page, whose new entry has no state yet, does not. A press is taken for such a link only where
  it can move this tab (the main button, no modifier key, no `download`, a target that is this tab: none, `_self`, or
  in the top window `_top` and `_parent`, in any case, or the tab's own name, in its own case, whatever its `rel` says),
  and only until its move can have come: the browser moves to the fragment in the task of the press (Chromium, WebKit)
  or in a task the press posts (Firefox), so the mark ends with the task after the press's, and with the press's own
  where a script took the press (Astro's router moves this tab at once) or called it off, the router hands the link
  over, or the browser follows the press in another tab: a link without a target of its own takes the document's
  `<base target>`, as the browser reads it, where no script takes the press (the router takes it into this tab whatever
  that says), and a link opened in another tab otherwise marks nothing; a mark left over would take a later Back for
  the link's move.
- An element that takes part in a view transition takes no press while it runs. Name only what has to be a picture
  (the content the reader leaves, "you are here", a shared title's words, the stage's view), and never a control; move
  the rest as itself (`live-switch.ts`). `tests/walk/press.spec.ts` looks at every control in every frame. A browser
  runs one view transition at a time: while another page is on its way the stage switches at once, since a transition
  of its own would end the router's (`variant-switch.ts`, `isPageAsked`).

## Testing

- Unit tests: `pnpm test:unit`, Vitest with V8 coverage. Files are `*.test.ts` (or `*.test.tsx` in `features/` and
  `specimens/`) beside the code they test (the root, `lib/`, `components/`, `features/`, `specimens/`, `scripts/`);
  DOM tests run in happy-dom (`// @vitest-environment happy-dom`). The run writes `coverage/coverage-final.json`,
  which `pnpm health` scores from: a component with branches needs a test, or its CRAP score fails `pnpm health`.
- End-to-end tests: `pnpm test:e2e`, both builds (and the sample of a partly published site), then Playwright in
  Chromium: the scripts clear `SITE_URL` and `VERCEL` for every build the tests read, which would otherwise give the
  files a host's addresses (`package-scripts.test.ts`); the production build served by
  `blume preview` on 127.0.0.1:8821, the review build by Astro's preview server on 127.0.0.1:8822
  (the suite adds `--host 127.0.0.1 --port <port>` to `pnpm preview` and `pnpm preview:review`; run by hand, each
  serves at http://localhost:4321, which answers on `localhost` and not on `127.0.0.1`; `--ignore-lock` keeps the
  review server in the foreground, which Astro otherwise drops when an agent runs it). Specs are `tests/review/*.spec.ts` and `tests/production/*.spec.ts`. Nothing else may hold port 8822 when
  they start: Playwright starts its own servers. Before acting on an island, wait for it to hydrate (the stage's
  `data-phase`, or an `astro-island` without `ssr`).
- The walker: `pnpm walk` (about three minutes, in `pnpm verify`, and in CI in two halves at once) follows a seeded
  sample of what a reader can do (sixteen actions: tabs, skip links, Back, Forward, links, copies the browser accepts,
  refuses or answers late, entering and leaving a specimen) in Chromium, Firefox and WebKit, each walk without motion
  and with it, and compares the page with a model after every action, once nothing on it, the specimen in the stage's
  frame included, has moved for a quarter of a second, a document (the page's, or the frame's) counting its start and
  its load as movements and its loading as one that goes on, so that what it starts once a slow resource has let it
  load is waited for, and so does a navigation of a frame, from the moment it is asked for (the frame put into the
  page, or its document sent elsewhere) for as long as the network says its request is on its way, the end of a
  request ending that request alone (one called off before it asks the network has none): the frame shows its old
  document, long loaded, all the while (`SETTLED_MS`: a movement that begins a moment after the page was still, as the
  hover Firefox gives what a scroll carried under the pointer, has its time; one that does not end within seconds is
  itself a broken rule);
  `pnpm walk:all` takes every sequence of three and many longer ones (over an hour). Another commit's server is walked
  with `WALK_URL`, which the two scripts clear. It is `tests/walk/` and `playwright.walk.config.ts`. A new action or a
  new promise of the stage belongs in its model, and whatever the walker waits for is also a rule it checks. A walk
  waits for each step to arrive; `cross.spec.ts` takes seeded bursts (`walk-burst.ts`) of the same actions without
  waiting (pauses of 0 to 400ms), each burst in a page of its own, where no model can say which step wins, and judges
  the page once it has come to rest (no page asked for, no switch of the stage under way, the document loaded, no
  scroll and nothing else that ends still moving) by the rules that need no model: the page, its stage, its copy
  control and its history entry agree with its address, a page whose address has no stage holds no part of one (not
  even one the page before it left behind: its view, whatever it says of where it stands, its frame, its bar, its tabs,
  the Prompt beside it, nor any control of them left alone: "Skip the specimen", a tab, a tool of the bar, "Operate the
  specimen", "Play", "Try again", the accessibility tree, the copy control, the link to the rest of the checks, the
  strip at the top of the view, above the specimen, with its "Leave the specimen" and its words; `STAGE_PARTS`), and a
  page Back took out of the
  site shows nothing of it (`addressViolations`). A burst that never
  comes to rest is reported with what it never reached, and a step fails its burst unless its control was not there
  (none, hidden, of no size, taken out of the page) or still on its way (a scroll or an animation carried it, which
  Playwright does not press), its time ran out before Playwright found anything in its way (a browser that draws
  slowly keeps it waiting), or its page went away: a step whose control something else lay over fails it, naming what
  lay there, as does one whose control was not enabled, inert, or out of the window, or did not get the key of a
  keyboard press (another element took the focus, at once or a moment later, and with it the key): the walker hears
  the key first, on the window in the capture phase, from a listener its init script adds before any script of the
  page (`walk-page.ts`), counts only a key the browser itself delivers, and judges by the control as it was when the
  key came, naming both elements as they were then; a key that never reaches the control's window fails the step too.
  The window hands that note to the runner as the key comes, through a function the walker exposes to the page
  (`walkKeyNoted`), so a key that goes astray and loads another document is told as such too, whatever became of the
  document it was noted in. So a press of the walker aims at what takes a press
  while
  pages change: as a page arrives its title is a picture of the transition for a moment, which takes no press, and
  "press outside" presses the words under it. Every console error is reported with the steps of its burst. The walker
  reads the specimen from the frame's own document (its path and token: history can bring another one in under an
  unchanged `src`), compares the specimen's open overlay (`data-specimen-overlay` with `data-open`) with the model, and
  counts what moves in that document as the page's motion: the frame notes its motion in the page, which outlives each
  of the frame's documents (`walk-page.ts`). `rules.spec.ts` builds pages that are wrong in one way each and expects
  the walker to report them; `stillness.spec.ts` holds the walker's own waits to what a page with motion does. What
  must hold in the three engines and is no walk stands beside them: `press.spec.ts` (a press reaches every control while
  things move, no control the window showed loses its box, and on a touch screen "Leave the specimen" answers a press
  held on it as every button does) and `moves.spec.ts` (moves that cross each other, with
  motion too, a page that comes back by a full load, a page left before React has hydrated its stage, the keyboard
  through a specimen).
- The walker names an element by its tag and its whole class list (`button.copy-button.pill`), and
  `tests/review/stage.spec.ts` reads the class list of what has the focus: a class added to a control, or taken from
  one, changes the names those tests expect (`tests/walk/rules.spec.ts`, `tests/walk/stillness.spec.ts`).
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
