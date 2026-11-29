# Design World: design

The values and rules every page of Design World follows. The values come from the approved mockups' `site.css`
(measured on the reference pages). `theme.css` declares the same tokens, and `design-document.test.ts` fails when a
colour or a radius in this file differs from it.

## Rules

- One dark scheme: there is no light scheme and no theme toggle.
- Pills are for controls only. Names (an entry's other names, its near entries) are plain text.
- One white control on a screen, for the page's main action. The top bar has no white pill.
- No text is set on key art or any other picture. No announcement banner, no floating button.
- The word is "Prompt", never "Say".
- Links, lists and chips show only what is live: nothing links to a section or an area with nothing published. A list
  with nothing published reads "Nothing is published yet."
- The site's own frame may move (page transitions) only under `prefers-reduced-motion: no-preference`; under reduced
  motion nothing animates.
- Text to read is 16px or more, and no label is under 13px.
- Text contrast is at least 4.5:1; marks of state are at least 3:1 and never colour alone.
- Controls are at least 44px on touch screens.
- The focus mark is a double ring: 2px of black against the element, then 2px of white.

## The frame

- **Top bar** (`components/SiteHeader.astro`, 64px high): the site's name at the left, then the live sections as text
  links, then at the right the search field (Blume's search button shown as a field) and a dark grey "GitHub" pill.
  The current section has heavier type and a 2px white bar under it.
- **Below 1024px** the section links move behind a "Menu" pill, which opens Blume's navigation drawer: the section
  links, then the page tree.
- **Sidebar**: Blume's page tree. "You are here" is a 2px white bar beside the row and heavier type, on top of the
  row's shade.

## The entry page

An entry page uses Blume's `wide` mode (sidebar and title, no contents column). From the top: the entry's name (the
documentation title step), its one-sentence definition (17px, white), "Also called" with the other names as plain
text, "Not the same as" with one to three near entries, each linked with its difference in a few words, and the
page's actions at the right ("Copy page", a dark grey pill, and a "Report a problem" link). Then the first screen
(the variants; the running stage takes its place later), then the sections Read, See (left out when empty), Prompt
and Check, each under a 26px heading with its count beside it. A source's state is a 13px tag whose words carry it
("Not yet opened by the owner"). A Prompt is set in Geist Mono at 16px in a block of its own.

## Colours

| Token      | Value     | Use                                                |
| ---------- | --------- | -------------------------------------------------- |
| `--bg`     | `#000`    | Page background; the inner ring of the focus mark  |
| `--fg`     | `#fff`    | Text; the one white control; the outer focus ring  |
| `--fg-2`   | `#b6b6b6` | Secondary text                                     |
| `--fg-3`   | `#8c8c8c` | Tertiary text: hints, counts                       |
| `--line`   | `#262626` | Dividers and card borders                          |
| `--line-2` | `#3a3a3a` | Borders of chips, keys and fields                  |
| `--s1`     | `#101010` | Surface 1: cards, code                             |
| `--s2`     | `#181818` | Surface 2: panels, the stage, banners              |
| `--s3`     | `#222`    | Surface 3: the search field, segmented controls    |
| `--s4`     | `#2e2e2e` | Surface 4: secondary pills, tags                   |
| `--ok`     | `#3ccb7f` | State: the right way ("do"), always with a sign    |
| `--no`     | `#ff5d52` | State: the wrong way ("don't"), always with a sign |

Contrast of each text colour on each surface (WCAG 2 ratio). Below 4.5:1 a colour is not used for text on that
surface: `--fg-3` and `--no` stay off `--s4`. `--line` (1.39:1) and `--line-2` (1.85:1) are under 3:1 on `--bg`, so a
border alone never marks a state.

| Text \ surface | `--bg` | `--s1` | `--s2` | `--s3` | `--s4` |
| -------------- | ------ | ------ | ------ | ------ | ------ |
| `--fg`         | 21.00  | 19.03  | 17.76  | 15.91  | 13.58  |
| `--fg-2`       | 10.36  | 9.38   | 8.76   | 7.85   | 6.70   |
| `--fg-3`       | 6.25   | 5.66   | 5.28   | 4.73   | 4.04   |
| `--ok`         | 10.04  | 9.10   | 8.49   | 7.61   | 6.49   |
| `--no`         | 6.94   | 6.29   | 5.87   | 5.26   | 4.49   |

Black text on the white control: 21.00:1.

## Type

| Step      | Size | Line height                       | Tracking | Weight | Use                                 |
| --------- | ---- | --------------------------------- | -------- | ------ | ----------------------------------- |
| Display   | 64px | 1                                 | -0.03em  | 500    | The page's one headline             |
| Heading 2 | 48px | 1.16                              | -0.03em  | 500    | Section headlines                   |
| Doc title | 40px | 1.1                               | -0.03em  | 500    | A documentation page's title        |
| Doc part  | 26px | 1.2                               | -0.02em  | 500    | A documentation page's sections     |
| Heading 3 | 30px | 1.2                               | -0.02em  | 500    | Article headings, large tile titles |
| Heading 4 | 22px | 1.3                               | -0.015em | 500    | Sub-headings                        |
| Lead      | 17px | 1.65 for reading, 1.4 for heading | -0.01em  | 400    | Text to read; small headings (500)  |
| UI        | 14px | 1.4, or 1.6 for meta lines        | -0.01em  | 400    | Labels, links, meta lines           |

Text to read is set at the 17px step. The 14px step is for labels and controls only; nothing goes below 13px.
Documentation pages (the entries and the indexes) take their title and section sizes from the approved mockups'
`site.css` (`.doc h1`, `.doc h2`). `theme.css` raises Tailwind's smallest step, which Blume's chrome uses for small
print, from 12px to 13px.

## Typefaces

| Role           | Family      | Faces served                     | Package                         |
| -------------- | ----------- | -------------------------------- | ------------------------------- |
| Text, headings | Albert Sans | 400, 400 italic, 500, 600, Latin | `@fontsource/albert-sans` 5.3.0 |
| Code, Prompts  | Geist Mono  | 400, 500, Latin                  | `@fontsource/geist-mono` 5.3.0  |

`blume.config.ts` points Blume's font configuration at the woff2 files of these packages, so the site serves the
fonts itself and the build fetches nothing from a font service.

Licences, read from the installed packages on 2026-11-30 (the `license` field of each `package.json`, `pnpm view`,
the package's `LICENSE` file and its `metadata.json`):

- **Albert Sans**: SIL Open Font License 1.1 (`OFL-1.1`). "Copyright 2021 The Albert Sans Project Authors
  (https://github.com/usted/Albert-Sans)". No Reserved Font Name is declared.
- **Geist Mono**: SIL Open Font License 1.1 (`OFL-1.1`). "Copyright 2024 The Geist Project Authors
  (https://github.com/vercel/geist-font)". No Reserved Font Name is declared.

The OFL lets the site use, bundle and serve both fonts. The fonts may not be sold by themselves, and a copy that is
passed on keeps its copyright notice and the licence.

## Radii

| Token       | Value   | Use                                                   |
| ----------- | ------- | ----------------------------------------------------- |
| `--r-media` | `8px`   | Key art, images, video                                |
| `--r-card`  | `14px`  | Cards, code blocks, callouts, fields (Blume's radius) |
| `--r-panel` | `22px`  | Panels and the stage                                  |
| `--r-pill`  | `999px` | The pill: controls only                               |

## Focus and motion

- `theme.css` draws the focus mark on `:focus-visible`: `box-shadow: 0 0 0 2px var(--bg)` for the black ring and
  `outline: 2px solid var(--fg)` with a 2px offset for the white ring.
- Under `prefers-reduced-motion: reduce`, `theme.css` stops every view-transition animation (`::view-transition-group`,
  `-old` and `-new` of every name), so page changes are instant, and cuts every other transition and animation to
  0.01ms (Blume's menu slide and colour fades included; 0.01ms rather than none, so that code waiting for a
  transition's end still gets it).
