# An exhibition and its live pieces

An exhibition (`/exhibitions/<slug>`) is a long article at the page's whole width with live pieces that run in the
article itself, sharing the page's scrolling and Tab order; `/exhibitions` lists them, the newest as the lead tile.

## Sub-features

- `exhibitions-index` lists the exhibitions as tiles (`.exhibition-tile`), each a link to its page.
- `exhibition-track` floats a row of pills under the top bar from 40rem that leads to the article's sections.
- `exhibition-piece` runs each piece (`[data-piece="<piece-id>"]`) by mouse, keyboard and touch.
- `exhibition-reduced` keeps a piece still under reduced motion while it still shows what it teaches.

## How to get to it (user POV)

- Press "Exhibitions" in the top bar or the menu, then a tile.
- Open `/exhibitions/five-ways-to-wait`, `/exhibitions/easing-twelve-curves` or `/exhibitions/liquid-glass-layer-by-layer`.

## Driving it with Playwright

Preconditions:

- An instance passes `verify.sh doctor`. No committed journey yet. The pieces of an exhibition are its file's
  `pieces` (`content/exhibitions/<slug>.mdx`), each with a `tryThis` sentence that says what a reader does.

- **Open.** `await page.goto('/exhibitions/five-ways-to-wait')`, then `await expect(page.locator('astro-island[ssr]')).toHaveCount(0)`.
- **Find a piece.** `const piece = page.locator('[data-piece="five-ways-to-wait--five"]')`, `await piece.scrollIntoViewIfNeeded()`.
- **Operate.** Press the piece's own controls by role inside `piece` (its `tryThis` names them), by `click`, `keyboard.press` or `tap`.
- **Sections.** `page.getByRole('navigation', ...)` holds the pills; `getByRole('link', { name: 'Read', exact: true })` scrolls to Read.
- **Proof.** Capture the piece before and after each press, with `piece` as the part.

## Gotchas

- A piece is no specimen: it is not framed, so its controls are in the page's own Tab order and a page-level Escape
  can reach them.
- The pieces load as chunks of their own after the page: wait for the islands, not for the page's `load`.
- Under `reducedMotion: 'reduce'` a piece shows states, not motion: judge motion with the default and the video.
