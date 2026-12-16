# A specimen's own page

Every variant runs on a page of its own, `/specimens/<variant-id>`: the specimen alone, with no part of the site's
frame, `noindex`. It is what the stage frames and what "Open in a new tab" opens, and an agent can drive it directly.

## Sub-features

- `specimen-ready` marks `<html>` with `data-specimen-ready` once the specimen runs.
- `specimen-keyboard` takes every control by Tab, each stop shown with the focus mark and inside the window.
- `specimen-overlay` opens and closes an overlay (`data-specimen-overlay`, `data-open` while open); Escape is the overlay's.
- `specimen-touch` answers a tap on every control, each a 44 by 44 px target.
- `specimen-reduced` keeps still for a reader who asked for reduced motion; a variant that moves by itself waits for "Play".

## How to get to it (user POV)

- Press "Open in a new tab" on an entry's stage.
- Type `/specimens/<variant-id>` (the ids are the file names of `variants/<entry-id>/`).

## Driving it with Playwright

Preconditions:

- An instance passes `verify.sh doctor` (it opens `/specimens/drawer--overlay`). No committed journey yet.

- **Open.** `await page.goto('/specimens/drawer--push')`, then `await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')`.
- **Keyboard.** `await page.keyboard.press('Tab')` from the page's start; each stop is a control of the specimen, read the focus with `evidence.capture` (its journal line names it).
- **Overlay.** On `/specimens/drawer--overlay` the drawer is open at the start (`stillState: open`): `page.getByRole('dialog', { name: 'Release notes' })` is visible; `Escape` closes it and focus returns to the control that opened it.
- **Touch** (`iphone`). `tap()` a control; for where a finger lands use `measureHitAreas` of `tests/site/hit-area.ts`.
- **Tree.** `await page.locator('body').ariaSnapshot()` equals the committed `variants/<entry>/<variant>.aria.yml` when the specimen is unchanged (the lens of the E2E suite, recorded with Chromium).

## Gotchas

- A static specimen (`.html`) runs no script of its own, and each control it draws works or is a picture. A
  `<button popovertarget>` and the label of a check box or radio hidden with `.vh` answer a press, a tap, Space and
  Enter (the host presses such a box on Enter as Space does, `specimens/hidden-box-enter.ts`). A picture takes no
  focus: a held-on copy of the focus (`.is-focus`) is `inert`, so it is no Tab stop.
- The page has no top bar, no "Skip to content" and no site navigation: a journey of the site's frame does not apply.
- After a change of a specimen, `pnpm specimens:record` writes its stills and tree; the E2E lens and stills compare
  them. This skill proves behaviour, not the recorded files.
