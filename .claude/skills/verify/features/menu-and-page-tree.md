# The menu and the page tree

Below 64rem the top bar's sections move behind a "Menu" pill that opens a full-screen menu: the sections at its top
and, under them, the page tree, every group a disclosure that opens where the reader needs it. From 64rem the same tree
is the sidebar beside the page.

## Sub-features

- `menu-open` opens the menu with the "Menu" pill (it then reads "Close", named "Close menu") by press, tap or Enter.
- `menu-close` closes it with "Close", Escape, or a section's link; focus returns to the pill.
- `tree-group` opens and closes a group (`<details>`) with a press on its row, Enter or Space; its rows load then.
- `tree-here` scrolls the page's own row into view under the stuck names of its group and area when the menu opens.
- `tree-landscape` puts the sections beside the tree on a phone on its side (844 by 390).
- `tree-sidebar` shows the tree as the sidebar from 64rem, with "you are here" on the page's row.

## How to get to it (user POV)

- Below 64rem (a phone, a tablet, a narrow window), press or tap "Menu" in the top bar.
- From 64rem, read the sidebar at the left of a documentation page (an entry, an area's index).

## Driving it with Playwright

Preconditions:

- An instance passes `verify.sh doctor`. The committed journey is `tests/verify/journeys/menu.journey.ts`
  (`--project chromium` drives a 720 by 900 window, `--project iphone` a phone).

- **Open by keyboard.** `await page.setViewportSize({ width: 720, height: 900 })`, `await page.goto('/atlas/components/drawer')`, focus `page.getByRole('button', { name: 'Menu' })` and press `Enter`. `getByRole('button', { name: 'Close menu' })` has `aria-expanded="true"`.
- **Open a group.** `const layout = page.locator('[data-blume-nav-drawer] summary').filter({ hasText: /^Layout$/u, visible: true })`, `await layout.focus()`, `Enter`. Its `<details>` (`layout.locator('xpath=..')`) has `open`, and its first link (a Layout entry) is visible.
- **Close by Escape.** `Escape`. The pill reads "Menu" with `aria-expanded="false"` and has the focus.
- **Open and close by tap** (`iphone`). `await page.getByRole('button', { name: 'Menu' }).tap()`, then `getByRole('button', { name: 'Close menu' }).tap()`.
- **Proof.** `verify.sh run tests/verify/journeys/menu.journey.ts` and `--project iphone`: the menu open, the group open, the menu closed, and the focus line on the pill at the end.

## Gotchas

- The page holds the tree twice (the sidebar's and the menu's): filter to `visible: true` or the locator is ambiguous.
- An area's row lies a hundred Tab stops down the open Atlas; the journey focuses it directly, standing for those presses.
- The menu exists only below 64rem: in a 1280 window the pill is not there and the tree is the sidebar.
- The rows of a closed group are not in the page: they arrive from a fragment when the group opens, so wait for a row,
  not for `open` alone, before you read them.
- The menu fades in and out over `--dur-answer` and `--dur-leave`: a picture right after the press can hold it
  half drawn; capture after the pill's name has changed.
- The page behind the menu does not scroll while it is open; a wheel over the page scrolls nothing.
- Below 360px "GitHub" leaves the bar for the menu's last row.
