# The Variants index and its filters

`/variants` lists every variant as a tile, the newest first: its still, its title and one meta line, in one link that
opens the entry on that variant. Filters by origin, platform and area stand above the tiles, keep the choice in the
address (`?origin=original&area=layout`) and say how many variants are left.

## Sub-features

- `variants-list` shows every variant once as a tile (`[data-variant-tile]`, `data-variant-id`).
- `variants-toggle` narrows by origin and platform with toggles (`aria-pressed`), each named with its count ("Mobile 12").
- `variants-area` narrows by area with the list "Area" (a native select drawn as a pill).
- `variants-address` writes the choice into the address, opens on it, keeps it on reload and on Back from an entry.
- `variants-none` says "0 variants" and offers "Clear filters" when nothing matches.
- `variants-open` opens the entry on the variant (`?variant=<id>`) from a press or a tap anywhere on the tile.

## How to get to it (user POV)

- Press "Variants" in the top bar (or in the menu below 64rem).
- Follow a link that carries filters (`/variants?platform=mobile`).

## Driving it with Playwright

Preconditions:

- An instance passes `verify.sh doctor`. No committed journey yet: write one in `.claude/verify/journeys/`.

- **Open.** `await page.goto('/variants')`, then `await expect(page.locator('astro-island[ssr]')).toHaveCount(0)` (the filters' island has hydrated).
- **Toggle.** `await page.getByRole('button', { name: /^Mobile/u }).click()`. Only mobile tiles stay visible (`[data-variant-tile]:visible`), the address is `/variants?platform=mobile`, the toggle has `aria-pressed="true"`, and the status reads "<n> variants of <all>".
- **Area.** `await page.getByRole('combobox', { name: 'Area' }).selectOption('layout')`. The tiles of the Layout entries stay; the address gains `area=layout`.
- **Keyboard.** Tab to a toggle and press `Space` or `Enter`; type a letter on the list "Area" to pick the area that begins with it.
- **Clear.** `await page.getByRole('button', { name: 'Clear filters' }).click()`. Every tile is back and the address has no query.
- **Back.** Open a tile, then `await page.goBack()`. The list stands with its filters kept.
- **Touch** (`iphone`). `tap()` on a toggle, on "Clear filters" and on a tile.

## Gotchas

- The tiles are the page's own HTML and the island hides the ones that do not match: count `:visible` tiles, not all.
- Each control offers only the values a variant has; a value the page does not offer in the address is dropped, so a
  mistyped link shows every variant.
- The counts change with every variant added: read them from the page, never hard-code the total in a journey.
