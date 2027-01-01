# The patches of Blume and Astro

`scripts/patches/` changes three packages the site is built with (`patchedDependencies` in `pnpm-workspace.yaml`): Blume
2.3.2, Astro and `@astrojs/react`. An upgrade of a package needs its patch made anew, and the tests named below fail
without it. Blume's patch also holds the search, which `docs/search-ranking.md` describes.

## Blume, the folders it looks through

On every build Blume globs the project root for `*.tsx`, `*.jsx`, `*.md` and
`*.mdx` (to detect React and math) and no setting of its own excludes a folder: `scripts/patches/` patches it to leave
`reference/` out (`patchedDependencies` in `pnpm-workspace.yaml`). An upgrade of Blume needs the patch made anew;
`scripts/patches/blume-patch.test.ts` fails without it.

## Astro's router and Astro's React renderer

Two more patches stand in `scripts/patches/`. Astro's router: a navigation that a newer one called off before its page
came changes nothing (no swap, no history entry of its own), and a transition the browser skips is no error. An
upgrade of Astro needs that patch made anew; `tests/walk/moves.spec.ts` fails without it. Astro's React renderer:
React reports a root that a page swap unmounts while it still hydrates as error #424, and the patch has nothing
reported for such a root. An upgrade of `@astrojs/react` needs that patch made anew;
`scripts/patches/react-renderer-patch.test.ts` and `tests/walk/moves.spec.ts` fail without it.

## Blume, the page tree

The same Blume patch holds a fifth change, to the page tree (`src/components/layout/NavTree.astro`): in the `group`
display Blume put a link to the group's own page inside the group's `<summary>`, a control inside a control and two
stops of the keyboard for one row on every page. The patch keeps the summary link-free and shows the group's own page
as the first row inside the group, "Overview". An upgrade of Blume needs it made anew;
`scripts/patches/blume-page-tree-patch.test.ts` and `tests/site/page-tree.spec.ts` fail without it.

## Blume, the social cards

The same Blume patch holds a sixth change, to the social cards (`DESIGN.md`, "Social cards"). `truncate` of
`src/og/card.ts` cuts a card's sentence at the last whole word, where Blume cut inside a word (#427). Blume keeps the
cards in `node_modules/.cache/blume/og`, which Vercel restores between builds, under a key that held Blume's version
and not the patch, so production kept the old cards (#494): the patch gives the key `getOgCardVersion`
(`dist/cli/chunk-yt2pprya.js`, used by the build in `dist/cli/chunk-tpfvcprg.js`), Blume's version and a digest of
every file of `src/` (the card's code in `src/og/` and what it imports), so that a patch of how a card is drawn draws
every card again; a patch of another file of `src/` does too, which costs a build a few seconds. An upgrade of Blume
needs it made anew; `scripts/patches/blume-patch.test.ts` and `social-cards.test.ts` fail without it.

## Blume, the `:hover` rules

The same Blume patch holds a seventh change, to Blume's `:hover` rules: each stands inside `@media (hover: hover)`, so
that a tap on a touch screen leaves nothing lit, as `DESIGN.md` ("Feedback: hover, press and focus") holds the site's
own rules. It wraps the theme's rules (`src/theme/entry.ts` and its copy in
`dist/cli/chunk-tpfvcprg.js`: the heading anchor, the code block's expand button, the lines of a block with focused
lines), the twoslash styles (`guardHoverRules` in `src/theme/twoslash.ts` and in the same chunk), the tooltip
(`src/components/content/Tooltip.astro`), the page actions' menu (`src/components/layout/PageActions.astro`), the
narration player (`src/components/layout/NarrationPlayer.astro`) and the assistant's links
(`src/components/islands/assistant.tsx`). An upgrade of Blume needs it made anew; `scripts/patches/blume-patch.test.ts` fails
without it.

## Blume, `agents.omitFrontmatter`

The same Blume patch holds an eighth change, an option of its own: `agents.omitFrontmatter` names the front matter
keys that the agent-facing Markdown leaves out (the `.md` mirror, so "Copy page", the JSON API's `markdown` and the
MCP server's `get_page`; the `.mdx` mirror stays the source as written). `blume.config.ts` names `search`,
`describedAs` and `describedAsJa` (#539): 7 to 11 KB of an entry's copy that only the search reads, and the search
index reads them from the pages themselves. It stands in `src/ai/markdown.ts`, `src/core/schema.ts`,
`src/core/config-input.ts`, their copies in `dist/cli/chunk-9cegneh7.js` and `dist/types/`. An upgrade of Blume needs
it made anew; `scripts/patches/blume-patch.test.ts` and `tests/site/agents.spec.ts` fail without it.

## Blume, a CSS name in a page's lede

The same Blume patch holds a ninth change, to the page's lede (`src/astro/templates.ts` and its copy in
`dist/cli/chunk-2bdj8dre.js`): each run of a page's `description` between two spaces that holds a word joined by
hyphens stands in a `<span class="whole-word">`, which `features/entry/entry-page.css` draws as a box that moves to
the next line whole on an entry page (`WHOLE_WORD` of `lib/code-spans.ts` is the same pattern), so that a phone never
breaks a CSS name of a definition at its hyphen (#1103). An upgrade of Blume needs it made anew;
`scripts/patches/blume-patch.test.ts` and `tests/site/frame-fit.spec.ts` fail without it.
