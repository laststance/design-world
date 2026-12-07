# An entry's stage

An entry page (`/atlas/<area>/<entry-id>`) opens on a stage that shows the variant's still, then runs its specimen in
a frame; a row of tabs switches between the entry's variants and keeps the address in step (`?variant=<id>`); the
reader enters the running specimen to operate it, by keyboard, mouse or touch, and leaves it again.

## Sub-features

- `stage-ready` shows the still, then the running specimen once its frame reports ready.
- `stage-switch` switches variant by a press on a tab, by the arrow keys, Home and End, and from `?variant=<id>`.
- `stage-steps` scrolls a row of tabs that does not fit with its "Show N later variants" and "Show N earlier variant" steps.
- `stage-enter-keyboard` enters with "Operate the specimen", Escape hands an open overlay's close first, then leaves.
- `stage-enter-touch` enters by a tap, shows the strip "Leave the specimen" with "or press outside it", and leaves.
- `stage-tree` shows the committed accessibility tree in place of the specimen ("Accessibility tree").
- `stage-new-tab` opens the specimen's own page ("Open in a new tab").
- `stage-failed` says "Could not load" with "Try again" after 8 s of the stage on screen without a ready frame.

## How to get to it (user POV)

- Open an entry from its area's index (`/atlas/components`), A to Z (`/atlas/a-z`), the search dialog or the page tree.
- Open a variant's tile on the Variants index (`/variants`): it lands on `?variant=<id>`.
- Press a row of the entry's Variants section under the first screen.
- Type the address with `?variant=<id>`.

## Driving it with Playwright

Preconditions:

- An instance passes `verify.sh doctor`. The committed journey is `tests/verify/journeys/entry-stage.journey.ts`
  (`--project chromium` for the mouse and keyboard tests, `--project iphone` for the touch test).

- **Open.** `await page.goto('/atlas/components/drawer')`, then `await expect(page.locator('.stage-view')).toHaveAttribute('data-phase', 'ready')`. The Overlay tab has `aria-selected="true"`; the frame `iframe[title="Drawer, the Overlay variant, running"]` shows the dialog "Release notes".
- **Switch by mouse.** `await page.getByRole('tab', { name: 'Push' }).click()`. The address ends `?variant=drawer--push`, Push has `aria-selected="true"`, `data-phase` returns to `ready`; Used for and the checks (`.first-screen-side`) do not change.
- **Switch by keys.** With a tab focused, `await page.keyboard.press('ArrowLeft')` (or `ArrowRight`, `Home`, `End`). The neighbouring tab is selected and focused, and the address follows without a new history entry.
- **Open on a variant.** `await page.goto('/atlas/components/drawer?variant=drawer--inline')`. Inline is selected before the first paint; an unknown id shows the first variant.
- **Enter by keyboard.** From the selected tab press Tab until `page.getByRole('button', { name: 'Operate the specimen' })` is focused, then `Enter`. Inside the Overlay variant `page.frameLocator('iframe.stage-frame').getByRole('button', { name: 'Close' })` is focused.
- **Leave by keyboard.** `Escape` closes the drawer (the frame holds no `dialog`, focus on its "Release notes" button); the next `Escape` puts focus on "Operate the specimen" and the frame is `inert` again.
- **Enter and leave by touch** (`iphone`). `await page.getByRole('button', { name: 'Operate the specimen' }).tap()`: `.stage-view` gets `data-entered`, and the strip shows `getByRole('button', { name: 'Leave the specimen' })` with "or press outside it". Tap it, or tap the heading: `data-entered` goes and the frame is `inert`.
- **Accessibility tree.** `await page.getByRole('button', { name: 'Accessibility tree' }).click()`: the committed `variants/<entry>/<variant>.aria.yml` shows and `iframe.stage-frame` is hidden.
- **Proof.** `verify.sh run tests/verify/journeys/entry-stage.journey.ts` and `--project iphone`: pictures before and after each switch, the journal's focus on "Operate the specimen", inside the frame, and back.

## Gotchas

- `data-phase` goes from the still to `ready` again after each switch: wait for it before you act inside the frame, or
  the press lands on the still.
- The frame is `inert` until the reader enters; a locator inside it finds elements but a press does nothing. Enter
  first, by "Operate the specimen" or a press on the stage.
- An Escape inside the specimen is the open overlay's first; only an Escape that no overlay takes leaves.
- On a phone the label stands in a 60px strip above the specimen, and the stage view starts no lower than 560px at
  390 by 844: a picture taken at the page's top on `iphone` may cut the stage; capture after scrolling it into view.
- A variant that moves by itself waits for "Play" under `reducedMotion: 'reduce'`.
- Tabs that do not fit (an entry with many variants) scroll in their own track; a step press moves the row and never
  switches the stage. Drawer's four tabs fit at 1280.
- Escape on the page outside the stage does nothing to the stage; Tab past the specimen's last control leaves it.
