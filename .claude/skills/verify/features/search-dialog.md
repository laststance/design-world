# The search dialog

The top bar's "Search" opens a dialog named "Search Design World" that asks "Search or describe a UI". Before a word
is typed it lists the areas under "Browse by area"; a name, a word or a description in English or Japanese lists the
pages that match, with a preview; a query that finds nothing shows "0 results for" with the areas as cards.

## Sub-features

- `search-open` opens by the bar's Search field or button, by ⌘K or Ctrl K, and by a tap on a touch screen.
- `search-browse` lists "Browse by area" before a word is typed, the live areas only.
- `search-name` puts the entry first for its name typed whole, in English or as a Japanese name (`ドロワー`).
- `search-describe` finds the entry for a description, in English and in Japanese; the meaning layer reorders once
  `search-meaning.bin.gz` arrives.
- `search-keys` chooses a row with the arrows, opens it with Enter; Tab takes the focus to a row, which becomes current.
- `search-miss` shows "0 results for" the query, the advice, and the areas as cards that open their index.
- `search-close` closes with Escape, "Close" (touch) or a press outside.

## How to get to it (user POV)

- Press the "Search" field of the top bar (a 44px button between 64rem and 72rem).
- Press ⌘K on an Apple device, Ctrl K elsewhere, anywhere on a page.
- On a phone or a tablet, tap "Search" in the top bar.
- On the "Page not found" page, its own search field presses the same button.

## Driving it with Playwright

Preconditions:

- An instance passes `verify.sh doctor` (it checks that `/search-meaning.bin.gz` answers). The committed journey is
  `tests/verify/journeys/search-dialog.journey.ts` (`--project chromium` and `--project iphone`).

- **Open by keyboard.** `await page.keyboard.press('ControlOrMeta+k')`. `page.getByRole('dialog', { name: 'Search Design World' })` is visible with its `combobox` focused and "Browse by area" listed.
- **Open by tap.** `await page.locator('[data-blume-header]').getByRole('button', { name: 'Search' }).tap()`. The same dialog, as wide as the window, with a "Close" pill in place of the Esc key cap.
- **Wait for meaning.** Start `page.waitForResponse((response) => response.url().endsWith('/search-meaning.bin.gz'))` before opening and await it after: the order on screen is then the one a reader keeps.
- **Describe.** `await dialog.getByRole('combobox').fill('a panel that slides in from the side of the screen')`, then wait for `dialog.getByRole('group', { name: 'Results' })` and read the rows' pages: `results.getByRole('option').evaluateAll((rows) => rows.map((row) => row.getAttribute('href')))`. `/atlas/components/drawer` is among the first three, with whole words marked.
- **Describe in Japanese.** Fill `画面の端から出てくるパネル`. Drawer is among the first three rows (the question is asked in English as well, and the English words it was asked as are marked).
- **Open a row.** `await dialog.locator('[role="option"][href="/atlas/components/drawer"]').click()`, or the arrows and `Enter`. The dialog closes and the address is `/atlas/components/drawer`.
- **Miss.** Fill a query that matches nothing (`qwzxv`). `dialog.locator('[data-blume-search-miss]')` shows "0 results for" the query and the area cards; no `option` stands.
- **Proof.** `verify.sh run tests/verify/journeys/search-dialog.journey.ts` and `--project iphone`: a picture and the dialog's tree for each question, and the titles of the first three rows in the test.

## Gotchas

- The areas of "Browse by area" are `option` rows too: wait for the group "Results", not for the first `option`, or
  the journey reads the areas. Before the next question, empty the field and wait for "Results" to go, or the rows
  read are the answer to the question before.
- A typed query is answered once the field rests for 150 ms: wait for the rows, never for a time.
- A row's accessible name is its title and its excerpt; its page is its `href`.
- Rows reorder once when the meaning file arrives, only while the question is under a second old and the reader has
  not moved: wait for the file before you read an order, or read the order twice.
- On a Mac, Playwright's Chromium takes `Meta+k` and `Control+k` alike; `ControlOrMeta+k` is the portable key.
- The dialog opens and closes in one frame (no fade): a picture right after the key holds it whole.
- The marks never stand on a little word ("the", "a", "of"); "the a of an" finds nothing, by design.
- On a touch screen the strip of key hints is gone and every control is 44px.
