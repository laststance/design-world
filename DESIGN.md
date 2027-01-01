# Design World: design

The values and rules every page of Design World follows. The values come from the mockups' `site.css`
(measured on the reference pages). `theme.css` declares the same tokens, and `design-document.test.ts` fails when a
token in this file (a colour, a radius, a size of type, a step of the spacing scale, a time or the top bar's height)
differs from it. `style-tokens.test.ts` fails when a style sheet of the site writes a spacing, a size of type or a
time out instead of taking its token.

## Rules

- One dark scheme: there is no light scheme and no theme toggle.
- Pills are for controls only. An entry's other names are plain text. One rule draws the pill ("The pill", below); a
  control's own rule adds only what sets it apart.
- One white control on a screen at most, for the page's main action. The top bar has no white pill, and an entry page
  has none, since it has no main action of its own. The home page and the Atlas index each have one ("The opening of a
  front door").
- No text is set on key art or any other picture. No announcement banner, no floating button.
- The word is "Used for": it is what an entry says of where the thing is usually used and the job it does there.
- The site's own words follow three rules, which the catalog holds every page and variant file to ("The site's words"): a title in sentence case, the straight marks of quotation, British spelling in a sentence.
- Links, lists and chips show only what is live: nothing links to a section or an area with nothing published. A list
  with nothing published reads "Nothing is published yet.", and no words above it invite the reader in: the home
  page's list stands under "Atlas", the one name the top bar, the footer, the 404 and the Atlas index give the list of
  areas, a name that holds with rows and without. Words that lead into a list name the step it leads to: the home
  page's rows open areas, so they stand under "Choose an area to find a pattern."
- No page is wider than its window on a phone, measured as a phone (a window 390px wide with a touch screen): a long word
  breaks where it must and a row of controls scrolls inside its own box ("Text and controls fit a phone", below).
- Directions hold at every width: words that send the reader to a part of a page name the part ("the sources under
  Read"), never the side of the screen it stands on, since the Used for text and the checks stand beside the stage only
  in a wide window. They name the page they are about first, promise only what every such page gives (an entry page always
  has its Used for and its checks; its stage comes only with a variant the build shows, and Read only with sources), and
  stand only where the reader can reach that page: the home page's directions, "On an entry page, read what the thing is used for and
  its checks.", show only while its list links an area, in the one paragraph that leads into the list ("Choose an area to
  find a pattern. On an entry page, read what the thing is used for and its checks."); with nothing published the home
  page says so and no more.
- A sentence stands under the heading of its section. Above the first heading stand only the opening (the headline, the
  lead and the facts) and the stage of the home page ("Home's parts"); every other sentence of a front door is inside a
  section that has a heading, never loose between two blocks (`tests/site/front-doors.spec.ts` walks the home page for a
  paragraph outside them).
- The site's own frame moves, and shows it: a page arrives block by block, a title travels between an index row and
  its page, the stage slides from one variant to the next (a press that can be repeated quickly, such as a tab or a
  held arrow key, takes 240ms at most), a control answers the press. All of it only under
  `prefers-reduced-motion: no-preference`, on one easing (`--ease-out`, fast away from the start, then a long
  settle); a single movement takes 150 to 620ms and a page has arrived within a second. Under reduced motion nothing
  of it animates, but a press still shows: its shade is a state, not a movement ("Feedback: hover, press and focus").
  A specimen keeps its own motion: it is the thing shown. A part that stands still under reduced motion is said in
  words as still: the spinner card of Five ways to wait said "The ring turns" over a ring that stood (#975, the reviews'
  `v1-dr-502`; `tests/site/five-ways-to-wait-presses.spec.ts` reads its line both ways).
- Text to read is 17px (16px in Geist Mono), and no label is under 13px.
- A run of text to read stands at most 75 characters to a line: its measure is `--measure` ("Measure", below). Rules,
  rows and blocks go to the column's right edge; the words inside them stop at the measure.
- A page says each thing once: what the first screen holds (the checks) is not set again lower, and why a variant was
  kept is said in its row of Variants, not under the stage as well.
- Text contrast is at least 4.5:1; marks of state are at least 3:1 and never colour alone.
- Controls are at least 44px high and 44px wide on a device with a touch screen (`any-pointer: coarse`, so a laptop
  with a touch screen counts), and at least 40px each way with a mouse ("Hit areas", below): the site's own, Blume's
  rows and links, and the buttons inside a specimen (a specimen has no mouse rule of its own; the buttons of the
  specimens' dialogs, `DIALOG_BUTTON_SHAPE_CLASS`, and the bulk action bar's list buttons are 40px since the review's
  `pr218-vl-3`, the shared 36px of the other lists waits for #299). A specimen
  keeps that size in its own window; where the stage scales the window (a fine primary pointer, as on such a laptop)
  its controls are drawn scaled with it, never under 0.85 of their size (37px), and "Open in a new tab" shows them at
  full size.
- The size is the area where a finger lands on the control (`tests/site/hit-area.ts`), not the control's box. A row
  link may stretch its `::after` over the whole row, and the row is then its target; a control that another element
  lies over (a bar, a pill) has only what is left of it; the corners that a round border cuts from a button's box are
  its press. A word that is shorter than 44px (a breadcrumb, a section of the top bar) reaches 44px with `min-width` or
  an `::before` that draws nothing. A link inside a sentence is never a target: links stand as rows or controls.
- The focus mark is a double ring: 2px of black against the element, then 2px of white. No frame cuts it: a Tab stop that
  fills a box which cuts what reaches past its edge draws the ring inside its own edge (`outline-offset: -4px`, the black
  ring inset), as a code block's scrolling text does (`pre.astro-code > code`, `theme.css`); `tests/site/site-rules.spec.ts`
  holds it on every page.
- A review finding becomes a rule in one of three ways (`PR_CYCLE.md`, step 7). This document is what the next
  implementer builds from, so a lesson that is not written here is learnt again:
  - `fixed`: a one-off fault. A pull request fixes the code, and this document stays as it is.
  - `fixed-with-rule`: a class of fault. The pull request that fixes it also changes this document: a token in its
    table, a rule under the section it belongs to, or a pattern under "Patterns". Where the rule can be measured, the
    pull request adds a test, as `style-tokens.test.ts` measures the scales. The record of the finding names the heading
    and the test.
  - `declined`: the finding stays as it is, with the reason written in its record.

## The frame

- **Top bar** (`components/SiteHeader.astro`, as high as `--header-height` says: 4rem, 64px): the site's name at the
  left, then the live sections, then at the right the search field (Blume's search button shown as a field, from 640px
  with the key that opens it at its end: ⌘K, or Ctrl K off an Apple device; it says what it takes, "Search or describe a
  UI", which is also its name, 256px wide; from 64rem to 78rem it is the 44px button alone, since the seven sections,
  the field and "Connect your agent" need more of the bar than it has there), a dark grey "Connect your agent" pill to
  the page For agents (design review D14; #490) and a dark grey "GitHub" pill. **"Connect your agent" stands in the bar
  at every width where the menu does not hold it, from 64rem** (#789): its page is how a reader hands a name found here
  to a coding agent, and a 1280px laptop, the most common desktop window, had no way to it in the frame. Beside the seven
  sections, the field and "GitHub" it fits from 84rem (1,344px) alone, so from 64rem to 84rem "GitHub" gives way to it,
  as it gives way to Menu below 360px: where the bar is short of room, the part that the site's purpose needs least
  leaves first, and the footer links GitHub at every width. Meanwhile the pill takes 12px of side, as the bar's pills do
  below 400px. Below 64rem "Connect your agent" is a link of the menu after the sections: on a phone held upright from
  360px it stands at the end of their last row, in the room their one column leaves, so that it takes none of the tree's
  height (as a row of its own it left a touch screen of 390 by 844 a tree that no longer held the first level whole with
  an About page's row, #853), and elsewhere it is a row under them. The current section has
  heavier type and a 2px white bar at the bar's lower edge, under its words. **Every control of the bar is a pill** ("The pill"): the name and the sections are pills with no ground of
  their own (`pill pill-bare`: transparent, 12px of side that a negative margin gives back, so that the bar's words
  stand where plain links would), so that one shape is the focus mark of the whole bar, a capsule 40px high at 12px
  from the window's top, never cut by it, and one answer to the pointer: a shade (`--s4`, `--line-2` on the dark
  pills) that fades in over `--dur-hint`, on the name too. A section's link reaches the bar's whole height all the
  same (a part that draws nothing). What sticks under the bar follows that one value: the sidebar, the contents
  column, the menu, the place where a heading stops when a link scrolls to it, and the edge below which a change of
  page is drawn. Every page has this bar and no other: the documentation pages through Blume's layout, a page of the
  site's own (the "Page not found" page) through `components/SiteLayout.astro`, which hands the same parts to the same
  layout.
- **The bar's room.** No two controls of the bar are nearer than 4px, no two hit areas overlap, and no control's words
  wrap onto a second line, at any window width from 320 to 1920. 4px is the reach of the focus mark (2px of black
  against the box, then a 2px white outline at a 2px offset): a neighbour nearer than that, whose ground is drawn over
  it, cuts the mark. A flex `gap` is measured
  between margin boxes, and a bare pill's negative margin takes its 12px of side back, so its box stands 12px nearer a
  neighbour than the gap says (24px nearer a second bare pill): a gap beside one is the sides given back and the 4px.
  Below 64rem Menu stands 16px from the end of the name's words (the bar's gap, 12px and 8px below 400px, and Menu's
  own margin for the rest), which leaves 4px between the name's box and Menu's; from 64rem the bar's gap is 16px and
  the name's margin 12px more, which keep 40px between the name's words and the first section's (16px between their
  boxes), the sections' own 32px leave 8px between two, and the last section's box stands at least 4px from the
  search's (25px at 1024, where "Connect your agent" leaves the least room). The bar holds its parts at their natural
  width: a list of sections that is squeezed makes its pills overlap (they did, by 10px at 1024, when the seven sections
  and the 210px field needed 1,119px of window), so a part that does not fit gives way (the search field to its button
  from 64rem to 78rem, "GitHub" to "Connect your agent" from 64rem to 84rem) and is never squeezed. **The room is
  counted with a classic scrollbar's room taken:** the widths are the window's, and a browser that keeps a scrollbar's
  room (Chrome on Windows and Linux, WebKit on Linux; `scrollbar-gutter: stable`, "The scrollbar's room stays at rest")
  lays the bar out 15px narrower. With a gap of 24px "Connect your agent" squeezed the sections to 6.1px apart at 1024
  there; with 16px and the pill's 12px of side, 6px are left (#789). `tests/site/header-clearance.spec.ts` measures the
  gap of every neighbouring pair, the lines of every control's words and the window's edge at every width where the
  bar's layout changes (320, 360, 375, 400, 640, 64rem, 78rem, 84rem) and at a step of 8px between them, up to 1920,
  and again from 1024 to 1104, at 78rem and at 84rem in Chromium with its classic scrollbar; `tests/site/agents.spec.ts`
  reads "Connect your agent" at 1024, 1280 and 1343.
- **Below 64rem** (1024px, or more for a reader whose browser has larger letters: the width from which Blume shows
  its navigation drawer as the sidebar) the section links move behind a "Menu" pill, which opens the full-screen
  menu: it covers the whole window under the top bar, edge to edge, and has two parts. At its top stand the sections,
  in a grid of rows 48px high at the sub-heading step (22px), as many to a row as the width holds (two at 390px, so
  four rows), and they stand still; under them the page tree is the one part that scrolls ("The page tree"). While the
  menu is open the pill reads "Close" (its name is then "Close menu"), the page behind it is out of reach and does not
  scroll, and "Close" or Escape puts the menu away. It is Blume's navigation drawer, laid out anew in `theme.css`;
  nothing is left of the page for a press outside it to land on. Where the window keeps room for its scrollbar, that
  room stays, empty, while the menu is open, so that nothing moves: the menu reaches as far as a page can draw.
  **A phone on its side** (a window under 30rem high and from 36rem wide, 844 by 390) has the sections and the tree side
  by side, since the sections above the tree would leave it two rows: the sections stand still in a column of 13rem at
  the menu's start (seven rows of 44px, which a window of 390px holds whole; a lower one scrolls the column inside its own
  box), a line ends them, and the tree is the one box that scrolls, as it is in portrait, with its names stuck at the
  very top of the menu. The reader on a phone on its side needs two things, and has both without a scroll: the page's row
  in view under the names of its group and area when the menu opens, and every section one press away. The menu's own box
  does not scroll there. **A window that is short and narrower than 36rem** (two columns would leave the tree under 140px)
  keeps the whole menu scrolling, the sections with it; its padding sits on the sections and not on the box, so that no
  row shows above the stuck names there either (`tests/site/page-tree.spec.ts`: nothing shows between the menu's top and
  the first stuck name, in both).
- **Below 400px** the tools sit closer (8px apart, 16px from the edges under 375px), and no part is ever squeezed.
  **Below 360px** the "GitHub" pill leaves the bar and is the last row of the menu, so that the bar fits a 320px
  screen; where no script runs, and the menu cannot open, it stands in the bar in the Menu pill's place.
- **The scrollbar's room stays at rest.** The root keeps the room of a classic scrollbar whether the page scrolls or not
  (`theme.css`: `scrollbar-gutter: stable` on `:root`), so that the frame and the column do not move sideways between a
  short page and a long one, or when a dialog stops the page from scrolling. A scrollbar that overlays the page takes no
  room, and the rule changes nothing there. Test: `tests/site/page-sides.spec.ts` reads it on three pages.
- **"Skip to content"** (Blume's link, the first stop of the keyboard) shows once the keyboard is on it: a pill 8px in
  from the window's corner, over the start of the top bar. The site's name and "Menu" are not painted while it shows,
  so that no part of them shows beside it; both keep their place and still take the keyboard, so the next Tab reaches
  the name.
- **Sidebar**: Blume's page tree ("The page tree", below). "You are here" is a 2px white bar beside the row and
  heavier type, on top of the row's shade.
- **The page's height.** A page is at least the window high, with its footer at the foot, and it scrolls only when its
  own words are longer: the footer is never what makes a short page scroll, whatever the footer's height. The page is a
  column (`body`: the bar, the grid of the sidebar, the article and the contents, the footer) whose grid takes what the
  window leaves; the sidebar and the contents column are as high as their words and no higher than the window under the
  bar. Blume gave each the window's height under the bar, which put the footer under it, one footer below the fold, on
  every short page (`/changelog`: 865px in a window of 800).
- **A stuck list is never drawn behind the top bar, and never out of reach.** Every box that sticks under the top bar
  inside a container that ends before the page does meets the end of its container at the page's end: Blume's contents
  column ("On this page", its aside from 1280px on every documentation page with headings: About, For agents, the
  Galleries page and the Licence; on an area index the aside holds the page's actions alone), the page tree from 64rem
  ("The page tree"), the decision page's column from 64rem and its band below ("The decision page"), and the section
  track ("Section track") of an exhibition and of a system from 40rem. Where the page's foot is taller than the window
  below the box, the container's end comes up into the box's place before the page ends and pushed the box up behind
  the bar, its links faint through the glass and deaf to a press there, a press on a pill's top opening the bar's link:
  Blume's column at -191px on About at 1280 by 720px, the decision page's column at -93px, its band at 10..84px on a
  phone, the section track at 40..94px on an exhibition and a system at 1280 by 720px (#883, #981, #1011, #1067, #1075).
  Hiding such a box whole (#1043) took its links out of the Tab order, dropped a focus on one of them to the page's body
  and took "Scroll to top" and "Copy page" from a mouse (#1065). So nothing is hidden, and each box keeps one of two
  shapes:
  - **A row of links holds whole at the bar's foot** (every `.section-nav`: the section track, the decision page's
    band): it rides up into the gap under the bar at most and stays there to the page's end while the page's foot passes
    under it, so its pills are whole and take a press at the page's end. Its container is given the room it lacks at its
    end (`data-stuck-room`, `--stuck-room`: padding at the foot of the container's last part that the container's own
    negative margin takes back, `theme.css`), so that nothing on the page moves and the browser's own sticky positioning
    holds the row in the frame of the scroll. At the very end of the page a held row covers what follows its container
    where the window is short: with a mouse at 768 by 700px a track covers the pager's padding (96..118px) and none of
    its cards, the band its cards' padding (122..134px, their words from 135px); in a touch window of 768 by 700px, and
    on a phone of 342 by 740px, the pager's first card comes up under it (its label, at 342 by 740px most of the card),
    which a scroll back of a line brings out, as it brings out anything the bar's own band covers.
  - **A column of links is cut at the bar's foot, line by line** (Blume's column, the page tree, the decision page's
    column): it rides up with its container's end, and each line of it (a link, a control, a line of words) that the
    bar's foot crosses or that stands above it is cut away whole (`data-stuck-cut`, `--stuck-cut`: `clip-path`, so it is
    neither drawn nor pressed), the rest drawn; a column with no line left is cut whole. Only its top is cut: what it
    draws past its sides and its foot (a focused link's ring, the decision page's "you are here" bar 12px left of the
    column) stays drawn. Every link keeps its place in the Tab order: End, Page Down or a wheel leave the focus on a
    link where it was, and a Tab onto a cut link brings it into view whole, 8px clear of the cut (the page's scroll
    padding), the focused link's ring never cut, and the line above it whole under the bar or cut away whole: the lines
    stand with no gap between them and the ring reaches 4px into the line above, so the page comes down until that line
    stands under the bar, never with its foot alone drawn. At the end of About at 1280 by 720px the column shows its
    last links, "Scroll to top" and "Copy page".
    One module, `components/stuck-contents.ts`, installed by the top bar's script on every page, gives the rows their
    room when a page arrives, when the window changes size and once a frame while the page scrolls (written only when it
    changes), and cuts the columns once a frame while the page or a box of it scrolls (the page tree's own list moves
    its lines), when the focus moves and when the router brings a page (no observer of the page's sizes, which the stage
    of a decision page forbids, "The stage"). The cut is written a frame after the scroll, so for that frame a line that
    reaches the bar's foot is drawn behind it, at most one frame's scroll of it. It also brings a focused link into view
    when it, its ring or the line its ring reaches into stands partly behind the bar, by scrolling the page back as far
    as they lack: Firefox leaves such a link where it is when the keyboard reaches it, and its `scrollIntoView` moves no
    page for a line of a sticky box (About at 1280 by 900px: at 45px, under a bar of 0..64px). It does so only for a box
    whose top stands behind the bar, and for a box that sticks no farther than its container's end pushed it up: a box
    in its place does not move with the page, and a scroll would only jump the words beside it (a press on the page
    tree's stuck name, a row of its own list scrolled up under the name, scrolled the page 24px); a section track below
    40rem scrolls with the page and comes down with it as far as its pill lacks. Only a focus the keyboard gave
    (`:focus-visible`) moves the page, and an outline of style `none` is no ring, whatever width a browser reports for
    it: Chromium focuses a link at a press, and a page moved before the press ends slides the link from under the
    pointer, so that the click goes to the line above (as on the section tracks, #989). A new box of either
    shape joins the module's selector (`STUCK_ROWS` or `STUCK_COLUMNS`) and nothing else. Proof:
    `tests/site/stuck-boxes.spec.ts` finds every box that sticks under the bar by its computed style alone, on every
    page of the build (of a folder of more than ten pages, its first and its last), at 1280 by 700, 768 by 700 and 390
    by 844px at the page's end, and fails on any part drawn above the bar's foot, a link drawn in part, a hidden box or a
    row not whole, so that no box of the kind is left out; it walks the columns of About, For agents, the Galleries page
    and the Licence with Tab and back up with Shift+Tab (no link of a stuck box drawn in part at any stop), presses their
    actions, takes their pages to the end by End, Page Down and a wheel with a column's link focused, and presses every
    pill of the section tracks at the end in the low windows, presses the middle of each pager card's title at the end of
    every exhibition, system and decision at 768 by 700px with a mouse (the held row covers none of it, #1118), and
    reads a focused link's ring whole at a decision page's end.
    `tests/site/contents-column-at-the-end.spec.ts` and `tests/site/scrollspy-row-at-the-end.spec.ts` read the columns
    and the band against the bar at the end, and `components/stuck-contents.test.ts` holds the cut and the room.

## The page tree

Blume's navigation: the sidebar from 64rem and the menu below it, one panel (`[data-blume-nav-drawer]`). Every group of it
is a disclosure, so that a tree of 430 entries and more is a list of a few rows that the reader opens where they need it,
and not a list of every row on every page (the review's C1: 788 links in a page, a menu 20,000px tall).

- **A group opens and closes.** `navigation.sidebar.display` is `group` (`blume.config.ts`): each group is a native
  `<details>` with a `<summary>`, so its state is the element's own, named to a screen reader without an attribute of
  ours. Tab reaches the summary; Enter and Space open and close it. A group is open when it holds the page on screen, and
  closed otherwise, the Atlas and an area as every other group (`content/atlas/meta.ts` hands Blume the order of the
  areas and no `collapsed`). A page that is no part of the Atlas (About, a decision, an exhibition) so opens on its own
  group and its own row, with the first level in view whole: an Atlas held open there put fourteen areas, about 650px,
  between the top of the tree and the reader's row (the review's FD3: the tree opened in the middle of the Atlas). The
  Atlas is one press away from anywhere by its own name in the tree, by "Atlas" in the top bar, by the search and by A to Z.
- **A page carries the rows of the area it is in.** The rows of a closed group are not in the page: Blume fetches them
  from a prerendered fragment (`/blume-nav/current/default/<id>`) when the group opens, and when the pointer or the
  keyboard reaches its row. A closed group whose fragment cannot load closes again. Every page names the base of the
  fragments, the pages of `pages/` too (`components/SiteLayout.astro`: Blume keeps a group's rendered rows in one cache
  for the whole build, and a page that rendered a group in full filled it for the pages after it, so that 34 pages
  carried the whole tree). Without scripts a closed group shows no rows; every page stays reachable from its area's
  index, A to Z, the sitemap and the pager.
- **A summary is one control.** Its label and its chevron are the whole of it: a press anywhere on the row, or Enter and
  Space on it, opens or closes the group, and goes nowhere. The group's own page is the first row inside the group,
  named "Overview" (`scripts/patches/blume@2.3.2.patch`: Blume put a link to that page inside the summary, which is a
  control inside a control on every page, and two stops of the keyboard for one row). A group has such a row only where
  it has an own page (an area's index, the Atlas), and
  "you are here" stands on it when that page is on screen. The chevron turns a quarter turn over `--dur-hint` (`rotate`
  is in the control transition list of `theme.css`: a transition that names no `rotate` turns it in one frame, which
  the first version did), only under `prefers-reduced-motion: no-preference`; nothing else in the tree moves. A change of Blume that the patch no
  longer applies to fails `scripts/patches/blume-page-tree-patch.test.ts`.
- **Each level has a rank of its own** (`components/page-tree.css`), so that a group, an area and an entry are told apart
  by more than their place:

  | Level                                   | Type                | Colour   | Place                         |
  | --------------------------------------- | ------------------- | -------- | ----------------------------- |
  | A group of the first level (Atlas, ...) | UI step, weight 600 | `--fg`   | At the panel's edge           |
  | An area (a group inside a group)        | UI step, weight 500 | `--fg`   | 12px further in, a 1px guide  |
  | An entry or a page                      | UI step, weight 400 | `--fg-2` | 12px further in than its area |
  | "You are here", at any level            | UI step, weight 600 | `--fg`   | A 2px white bar at the row    |

- **A row is 40px high** with a mouse (`--hit-mouse`) and 48px on a touch screen (the menu's row, above the 44px a finger
  asks for), a summary and a link alike, whatever its level, and as wide as the panel.
- **One order of areas.** `AREA_IDS` (`lib/schemas.ts`) is the order every list of the areas takes: the home page, the
  Atlas index, the search dialog's "Browse by area", the Variants filter and this tree (`content/atlas/meta.ts` hands
  Blume `pages: [...AREA_IDS]`, where Blume would sort the folders by name). A new list of areas takes `liveAreas` or
  `AREA_IDS`, never a sort of its own.
- **A group's name stays in view** (`components/page-tree.css`): the name of a group of the first level (the Atlas)
  sticks at the top of the box that scrolls the tree, and an area's name sticks under it, each on the panel's own
  ground (`--bg`), so that the rows scroll under them. Deep in a list of 178 entries the reader still reads which area
  they are in, and a press on its name closes the area (the name then stays in view, `components/tree-scroll.ts`) and
  shows the other areas. Two names stack and no more: the tree has no group of a third level. A row that the keyboard
  or a script brings into view stops below them (`scroll-padding-block-start`, on the sidebar's panel and on the menu's tree
  box, whichever is the scroller), and the box has no padding above
  them, where rows would show as they scroll: the menu's tree box has none, and the menu on a short window (above, "The
  frame") puts the padding on the sections and not on the box that holds the names. The height of a name is `--tree-row`
  (`--hit-mouse`, 48px on a touch screen), the one length the names stack by.
- **A name's opaque ground never takes away the answer of what stands under or beside it.** A stuck name paints an
  opaque ground, so that rows can scroll under it, and an opaque ground over a hover or a focus mark hides it (the review's
  FD2). A name answers a hovering pointer with the shade of a row (`--s2`, opaque), and the row or name that has the
  keyboard stands above the names (`z-index` 3 over their 2 and 1), so that its double ring, which reaches 6px past the
  row, is whole above and below even where the row is the first under a name and the last above the next.
- **No row is cut through its words under the names, in any frame.** A row is drawn while only the room above its words
  (`--tree-row-room`, its padding: 10px with a mouse, 14px on a touch screen) lies under the foot of the stuck names.
  From the moment the foot reaches its words until the whole row has gone under the names, the stuck name of its group
  draws a cover of the panel's ground (`--bg`) under itself, from the names' foot down to the row's foot: the cover
  follows the row's foot as the content scrolls and is gone at once when the row has gone, so that the tree shows whole
  rows under its names however it is scrolled (by the wheel, a finger, the keyboard, Blume's script that centres the
  page's row or the site's own). The cover is the name's `::after` (`components/page-tree.css`), and its height comes
  from keyframes on the scroll of the box the name sticks in (`animation-timeline: scroll(nearest)`), which
  `components/tree-covers.ts` writes from where the group's rows stand, into a style element of the page's head: once
  right after the tree's markup, by an inline line, before the first paint (Blume's own inline script scrolls the tree
  to the page's row there), after each change of page, and whenever a list of the tree changes size (a group opens or
  closes, its rows arrive, the menu opens, the window's width or pointer changes). The keyframes follow from where the
  rows stand and not from where the tree is scrolled, so no script runs on a scroll: the browser draws such an animation
  with the scroll itself, on the thread that scrolls, in Chromium, Firefox and WebKit. Every way the tree did it before
  drew a row cut for a frame or more under a wheel or a finger, which only a film shows: a script that marked the row
  on each scroll (`data-cut-by-names`, until the reviews of #564, `pr564-mi-102`), and a view timeline on each row
  (`opacity: 0` from the moment the foot reached its words, until the reviews of #610: `pr610-dr-102`, `pr610-mi-102`,
  `pr610-vl-101`, `pr610-wd-102`), which the browsers run apart from the scroll (its opacity alone did no better) and
  which made every change of page cost the main thread twice as much (#643: two hundred animations in each copy of the
  tree, against one for each open group now). A row of the first level stands under no name: it goes out at the top
  edge of the box that scrolls the tree, under the top bar or the menu's sections, and from the moment that edge
  reaches its words until it has gone it draws a cover of its own over the whole of itself (a link's `::after`, a
  group's name's `::before`), which the box clips at its edge, from keyframes on the same scroll timeline (a handful of
  rows; a view timeline on each of them was drawn a frame late too, #708). A cover never ends on the edge it hides the
  words at: its top stands at the row's top, above the box's edge. A cover as tall as the part of the row under the edge
  left the foot of the words in the box's first line of pixels whenever the rows were drawn a fraction of a pixel off
  the place the cover's height was worked out for, which Chromium does once a finger or a wheel leaves the tree between
  two whole pixels ("Decisions" under the menu's sections at rest after a swipe, #901). A press on such a row while it
  is covered opens nothing, and the cover shows no hand. A cover is no fade: a tree at rest would often hold a row halfway through
  one, whose words read under 4.5:1 ("Rules"). The row keeps its place, its size and its look, so nothing else in the
  tree moves, and it stays in the page for the keyboard and a screen reader. The cover starts right of the group's 1px
  guide, which goes on down the panel through it. The band a cover draws is no part of the name above it: a press there
  opens and closes nothing and gives nothing the focus, the pointer there is no hand and gives the name no shade
  (`tree-covers.ts`; a press on the empty band opened the hidden row, a page the reader could not see, and showed a hand
  there: `pr564-mi-103`, `pr564-wd-103`). It holds in the frame of a scroll too, before the browser has moved a cover
  there (WebKit draws a cover's new height from the next frame on, and a tap in the menu at 390px reached the hidden
  row "Drawer", #773): a press on a row that its group's stuck names cut through its words opens nothing and takes no
  focus, read from where the row stands. The band is pressed on the row the window draws, in the sidebar and in the
  menu, with a mouse and with a finger on iPhone and iPad (#773: the sidebar's band was once worked out from the menu's
  copy of the tree, which is not drawn at 1280px, and fell on no row), and a page with its covers taken away lets the
  press reach "Drawer". A row that has the keyboard stands above the names and the covers. A 16px fade
  under the area's name left the foot of the words readable ("Comment" under "Components", the review's `v1-dr-12`,
  #526), and a fade as high as a row would dim the first whole row under the names as well. `tests/site/page-tree.spec.ts`
  films the sidebar under a wheel (with motion and without) and the menu at 390px under a finger, frame by frame as
  Chromium paints them, and reads that no frame holds a row's words right under the names' foot (the films of `main`
  before the covers held eight to fifteen such frames each); it scrolls the sidebar and the menu's tree through two
  rows' height in steps and reads, in three engines and in the first frame after each step, that no row whose words the
  foot crosses takes a press there; and it presses the empty band under the names, with a mouse at 1280px and in the
  menu at 390px, and reads that the press reaches no row, opens and closes no group, gives nothing the focus, shows no
  hand and shades no name. The cost of a change of page has a budget of its own, which no machine's speed moves
  (`tests/site/page-change-work.spec.ts`): once the next page has arrived, its tree runs no more animations than the
  covers it draws, one for each open group's name and each row of its first level (9 of 9 from Drawer to Modal at
  1280px; with an animation on each row, as `main` had it at d6d70d06, 225). A budget of the main thread's time in
  parses of the page's markup read 70.2 to 164.8 on `main` at 2a219c43 across GitHub's runners, and 142.6 to 252.9 at
  d6d70d06: no budget of time tells the two apart (#752).
- **A row that the keyboard reaches is whole and clear of the names.** A row that Tab or Shift+Tab reaches under the
  stuck names is scrolled out from under them, in every engine: `installTreeScroll` brings a row that has the keyboard
  below the names wherever the browser scrolled it (Firefox scrolled a row that Shift+Tab reached only as far as its
  words, so that its ring stood over the foot of "Components": `pr610-wd-105`). Its double ring stays inside the box that
  clips it: the menu's tree box reaches 4px past its rows on both sides, as far as the ring does, and the rows stay where
  they were (its rows reached the box's edges, and the ring was cut on the right: `pr610-wd-104`; the sidebar's panel
  leaves 16px). `tests/site/page-tree.spec.ts` presses Shift+Tab onto a row under the names of the 390px menu, and reads
  the ring's reach against the box's edges, in every project.
- **The reader's row shows its name whole.** The row of the page on screen is heavier (600), a pixel or two wider than the
  same name at the regular weight of the rows around it, and Blume's `truncate` ended "Recognition rather than recall"
  in an ellipsis on its own page, where every other page shows it whole. The reader's own row is never cut: a name wider
  than the row goes on to a second line (`components/page-tree.css`; `tests/site/frame-fit.spec.ts`).
- **The reader's row is in view.** When a page loads, after a change of page and each time the menu opens, the tree
  scrolls to the page's own row and puts it in the middle of what the stuck names leave, unless it is in view already
  (`scrollTopToReveal`). In the sidebar Blume's own script centres the row first; this moves it only where it lies
  under the names. A long area is read by its current row, with its siblings (alphabetical, as every list of entries
  is) around it: it has no letter headings, since a closed area's rows come from Blume's fragments and would carry
  none, and finding an entry by its name is the search's work (the bar's field, ⌘K) and A to Z's.
- **A change of page leaves every row of the tree where it stood in the window.** "You are here" slides from the row the
  reader left to the row they opened, and the rest of the tree stands still. The sidebar is sticky, and at the pager the
  footer pushes it up out of its place (289px at the pager's first sight); the router scrolls the window to the top as the
  next page is swapped in, so the sidebar is back in its place, and Blume's script gave it the scroll position it had:
  every row jumped by as much as the sidebar had been pushed up, and "you are here" crossed eight rows instead of one
  (330px against 41; the review's `pr339-wd-108`). `installTreeScroll` takes where the sidebar stands as the page leaves
  and, as the new page is swapped in (before the browser takes the picture of it), scrolls the sidebar by as much as its
  place changed (`scrollTopToKeepRows`); a row that is then out of view is brought in once, as above. A move that has no
  tree to keep (a front door, a closed menu) changes nothing. `tests/site/page-tree-move.spec.ts` reads the rows' places
  at the swap, in three engines, with and without motion, and the picture's place at five moments of its 480ms.
- **The menu's order** is where the reader is, then where they can go: the sections stand still at the top (the
  section the page is in marked; at the side of the tree on a phone on its side), and the tree under them opens with the
  Atlas and the page's area stuck at its top,
  the page's row in view with its siblings around it, the other areas under the area's list (a press on its stuck
  name closes it), and the other groups after those. A menu that opened at the top of one scroller, as the first
  version did, put the row of an entry 4,000px below the window's foot; one that put the tree first would put the
  sections as far away. `tests/site/page-tree.spec.ts` reads where the row stands when the menu opens.
- **One order of sections** (`components/site-tree.ts`, `siteTree`): the first level of the tree takes the order of
  `SECTIONS` (`lib/site.ts`), the one the top bar and the menu take, where Blume sorts the folders by name. The pages
  that stand loose at the root and belong to the About section (Principles, For agents, the Changelog and the Licence,
  in the footer's order) are filed in a group "About", the last section, closed unless the page is in it; the home
  page has no row (the top bar's name is its link, and it is no About page). A page that is none of those stays above
  the groups, where Blume puts it. Blume's breadcrumbs keep Blume's own tree; the pager does not ("The pager", below). The tree is rendered through
  `components/SiteNavTree.astro`, the one import of Blume's `NavTree`, as the layout's `Sidebar` part and inside the
  menu.
- **Proof.** `tests/site/page-tree.spec.ts` reads the built tree: the rows a page carries, the order of the sections and of
  the areas against the Atlas index's, a press and the keys on a summary, the rank of each level, the chevron's turn
  frame by frame, the menu's first screen (the sections in view, the page's row in view below the stuck names; on a phone
  on its side, 844 by 390, 667 by 375 and a short narrow window, with nothing between the menu's top and the first stuck
  name), the names that stay in view in a long area and after it closes, the keyboard's ring on the row under a name and
  a name's answer to the pointer (pixels), the tree on an About page, the rows' hit areas with a mouse (a finger's are
  `touch.spec.ts`'s), the films of a wheel and a finger, the band under the names and the keyboard's row under them.
  `components/site-tree.test.ts` holds the order of the first level and the About group,
  `components/tree-scroll.test.ts` the scroll that brings a row out from under the names,
  `components/tree-covers.test.ts` the covers' keyframes, their inline line and the band's press, and
  `content/atlas/meta.test.ts` the order in the folder's meta.

## The footer

Every page ends with the site's own footer (`components/SiteFooter.astro`, registered as the layout's `Footer` and
handed to `components/SiteLayout.astro` too; its lists come from `components/footer-view.ts`). It is quiet: columns of
small grey links under small grey headings, then the licence line. It carries the mark `data-blume-footer`, which
`theme.css` gives the page's sides (`--page-side`), so that its words start where the top bar's name and the page's
text start ("The page's sides").

- **Columns.** Browse: each section that is live, in the top bar's order, **except About** (`browseSections` of
  `lib/site.ts`, which asks `isLive`; a section with nothing published is not linked). About: the pages of the About
  section that are live, Principles first, then For agents and Changelog, then Licence. Project: "GitHub", the
  repository, and "Issues". The two of Project lead outside the site and carry the attributes of the top bar's "GitHub"
  pill (none: they open in the same tab). A column with no link is left out whole, heading and all. **An address stands
  once in the footer**: the About section's own page is the About column's first link, so Browse does not list it again
  (a link "About" under a heading "About" read as two doors to one room), and the "Page not found" page's pills equal
  Browse.
- **Width.** Three columns at every width, in one row: on a phone (under 40rem) `1fr` each, 16px apart (103px at 390: it
  holds "Exhibitions" down to a 320px screen, and a word wider than its column breaks), 32px between rows; from 40rem each
  at most 12rem wide and 48px apart, at the left edge of the page's side. The footer of a phone with a touch screen is at
  most 480px high (664px when the third column stood alone in a second row). Nothing in it is fixed to the screen.
- **Type.** A heading is 13px (the label step, `--type-label`) in `--fg-3`, weight 400, with 12px under it. A link is
  14px (the UI step, `--type-ui`) in `--fg-2` on a line of 1.5, each in a row as high as a mouse's target (`--hit-mouse`, 40px), one under another with no gap. Under a pointer that hovers
  (`@media (hover: hover)`) a link is white and underlined 3px under its words, never colour alone; the keyboard has the
  page's double focus ring. A link is a control of the press ("Feedback: hover, press and focus"): its colour fades over
  `--dur-hint`, its line is drawn at rest and clear and arrives as a colour (a line that appears from `none` cannot be
  faded), and a press darkens it, which a hover does not (the review's FD5: hover and press were the same pixels in the
  three engines).
- **Licence line.** "Design World · content CC BY 4.0 · code MIT" (`LICENCE_LINE`), 13px in `--fg-3`, 48px under the
  columns and 24px under a 1px `--line` rule that reaches from side to side; 32px of room under it. It says both
  licences in one line, whatever else changes.
- **Touch.** On a device with a touch screen (`any-pointer: coarse`) each link is a row 44px high and wide: the footer's
  one rule for its rows lives in the component, beside the links it sizes.
- **Proof.** `components/footer-view.test.ts` holds what is live, the order, the column left out and that About is not in
  Browse (`lib/site.test.ts`, `browseSections`); `tests/site/footer.spec.ts` reads the columns, their places, that no
  internal address stands twice, the footer's height on a phone, the type and the hairline at 390, 768 and 1280px;
  `tests/site/shell.spec.ts` holds that every page of the build has the same footer, that each internal link leads to
  a page of the build and that the other two lead to the repository; `tests/site/touch.spec.ts` holds the 44px.

## Search

The search dialog is Blume's (Orama), worded and drawn for this site (`components/search-dialog.ts`,
`components/search-dialog.css`, `components/SearchMissPanel.astro`, `components/SearchClose.astro`) with the small
patch of Blume in `scripts/patches/` that gives it a slot for each of the last two and marks whole words. The top bar's
field is named by the words it shows, "Search or describe a UI" (`SEARCH_PROMPT` of `lib/site.ts`, "The frame").

- **Words.** The dialog names itself "Search Design World" and asks "Search or describe a UI"; Blume's words for
  documentation ("Search docs", "Search documentation…", "Popular") are not heard. Before a word is typed it offers
  three example descriptions under "Try a description" (a press, or Enter, asks one in the field; each puts its entry
  first: Drawer, Toast, Breadcrumbs), then lists the areas that have an entry, under "Browse by area", and nothing else:
  it links to no area with nothing published (`isLive`, through `liveAreas`), and with no entry it offers no example.
  Those lists need no index, so they stand in the frame the dialog opens in: the first open is never a blank panel while
  the client and the index arrive (350ms on a fast line, 2.8s on Slow 4G, about 14s at 500 kbit/s), and only a word
  typed meanwhile waits for them. In its place the dialog says "Loading the search… On a slow connection this can take
  some seconds." in a status that is in the page before it has words, so that a screen reader hears them (#536). The
  client and the index start on their way when the search button takes the hover or the focus, so most readers never
  see the wait. That is the download alone: the index is built when the dialog opens, since its build is one long task
  that a press landing during it would wait for, and the meaning layer waits for the dialog to open ("Meaning"). A page that sits in no group of the
  page tree is filed under "About", the site's own section: no filter chip says "Docs".
- **Every counted result is a row.** The list holds every page the filter chips count, up to the 48 of the search's
  pool, and a chip's count is the number of its rows: "All 48" lists 48 and "Components 33" lists 33. The list showed
  the first twelve under chips that counted 48, so that a pressed chip never reached the rest it counted (#807, the
  reviews' `pr743-mi-102`, `pr743-vl-103`). The rest is more rows of the one list, not a "Show more" row or a link: the
  box scrolls already and fades at its foot while more lies below ("Scrolling"), and a reader goes on down it by the
  wheel, a finger or the arrow keys, which reach every row and Enter opens it, as before. A first answer draws its
  first twelve rows at once and the rest once those are on screen, and each row's words are made only when it is drawn,
  so that it comes as fast as twelve did (from the key, the first rows in the page at 164.0ms on `main` and on the
  change, the frame that paints them with the preview at 168.0 and 167.8ms: medians of three rounds of 48 questions,
  alternated, in Chromium; the 150ms rest of "Typing" is in both); a refine of the meaning layer replaces the whole
  list in one step, as "Meaning" asks.
- **The end of every list.** Every list of results, whatever its length, ends with a row "Browse the areas of the Atlas"
  that opens the Atlas index (`/atlas`), for a reader whose thing is not in the list (design review D7; its words name
  what it opens, MISS-W1). It is a row of the list, which the arrows reach as any other ("One current row"); while it
  is the current row the preview says where it leads, so that the pane keeps its place and the list does not widen
  under the reader. With no area published it is not drawn.
- **A search that cannot answer** (its client or index does not load, or the search rejects) puts a panel in the place of
  the results: "Search is not available right now.", a "Try again" pill that loads the search once more and answers the
  field, and a pill "Browse the areas of the Atlas" (design review D22). Blume's "Something went wrong. Please try
  again." is not heard. Its first line is heard as the miss state's is.
- **Ground.** The dialog is a panel: the second surface (`--s2`), the panel's corners (`--r-panel`) and no blur. The
  row the keys or the pointer are on is the fourth surface (`--s4`), a key cap the third (`--s3`). What lies behind is
  dimmed by black (`--bg`) at 0.72 where a mouse is the pointer and the window is 64rem wide or more: a laptop's page
  stays a dim context beside the dialog. Below 64rem, and wherever the main pointer is a finger, the dialog is as wide
  as the window and the page's rows stand under it and in its margins: there the scrim is black at 0.92, so that the
  page's brightest text reaches 1.3:1 against its ground at most and no row of it can be read (at 0.72 it read at 2.2:1).
  The field is a field: `--r-card` corners (so the double focus ring has a field's corners, between the round "Close"
  pill and the panel's) and `--space-12` at its sides.
- **Size.** The dialog's own sizes are two tokens of `components/search-dialog.css`, which `search-dialog-style.test.ts`
  holds to this table:

  | Token                    | Value   | Use                                                                  |
  | ------------------------ | ------- | -------------------------------------------------------------------- |
  | `--search-dialog-height` | `48rem` | The tallest the dialog grows where a mouse is the main pointer       |
  | `--search-dialog-share`  | `94dvh` | The share of the window it takes at most, so that it stays inside it |

  Where a mouse is the main pointer (`pointer: fine`) and the window is 40rem wide or more, the dialog is as tall as
  `min(--search-dialog-height, --search-dialog-share)` (752px in a window of 800px, 768px in one of 1024px), so that the
  list shows at least six whole rows above its fade at 1280 by 800, with the chips and the strip of key hints under it.
  In a window of 600px the browser's own limit for a modal dialog (the window less 38px) is reached first. Below 40rem
  Blume's 8vh margin above the dialog and a taller box would leave the window, and a finger as the main pointer keeps
  Blume's 480px: a soft keyboard covers the lower part of its window, and a foot under it would hide the chips. The
  dialog stays inside the window at 390 by 844, 768 by 1024, 1280 by 800 and 1280 by 600 (`tests/site/search-dialog.spec.ts`).

- **Appearance.** The dialog and its scrim open and close in one frame, with no fade, on purpose: it is a tool that a
  key opens many times in a session and that must answer at once, and the half-faded dialog of a fade is what the walker
  and the touch measure would read. The menu (below 64rem) is a place the reader goes to, and it fades in and
  out over `--dur-answer` and `--dur-leave`. If the dialog ever fades, it stays under those two times and only under
  `prefers-reduced-motion: no-preference`.
- **Names.** A name typed whole puts its entry first: the title in English, and in Japanese a name the entry holds in
  `namesJa` (`ドロワー`, `パンくずリスト`), which the build writes among the entry's search keywords. A name typed alone
  (one English word, or one Japanese name that stands for one English word, "ダイアログ" for "dialog") has three more
  tiers under that first one, four in all, each above every page that only holds the word: the pages it is another name
  of (the line "Also called: Modal dialog, Dialog." of the entry's copy), then the pages whose title holds it ("Alert
  dialog"), then the pages whose title begins with it, three letters or more, a name still being typed ("drawe" for
  Drawer; search round 15 measured it on the first letters of every entry's name). A name a design system gives the
  entry (a line of the part "In design systems" of the entry's copy, "Atlassian Design System: Flag"), typed whole, of
  one word or more, has a tier of its own below the entry's own names and above the pages whose title holds it: "Flag"
  lists Toast first, where it stood 15th of 17 under pages that hold the verb "flag" (#842, the reviews'
  `pr836-dr-101`, `pr836-mi-101`, `pr836-vl-101`, `pr836-wd-101`), and "Snackbar" and "Dialogs" keep Toast and Modal
  first. A name that is an entry's own stays with its entry ("Label" lists Form label, which goes by it, before Tag,
  which Primer calls so), and where two systems give one name to two entries ("Alerts") both stand first. Of the 239
  system names of `pnpm search:dev --system-names` the entry stood first for 203 and in the first three for 223, and
  stands first for 230 and in the first three for all 239; no question of round 8's halves moves. A name
  written in Katakana alone lists the pages that write it, or the English words it stands for, and no page that holds
  only a pair of its letters: such a row carries no mark and gives the reader nothing to read; a name no page writes
  keeps the pages it matches by pairs, as a description does. The question and
  each Japanese keyword are compared with the width of the letters, the spaces, the middle dot and every mark folded,
  so "ドラッグ・アンド・ドロップ" and "ドラッグアンドドロップ" are one name; only a name can equal a question, since a
  phrase of `describedAsJa` is a sentence. No page shows `namesJa`: the entry page, its Markdown copy and the dialog's
  preview say what they said before. A name is one that a Japanese page holds (its `url` is beside it): a name that is
  made up, a sentence or a name in Latin letters alone is no entry of the list (`DW3401` to `DW3403`). For a question
  that finds nothing the search gives the question as the pages' names spell it (`suggestion` of its result, for "Did
  you mean"): each word of five letters or more that no page holds becomes the nearest word of a page's title
  or "Also called" names within two edits (a swap of two letters side by side counts as one): the fewest edits first,
  then the word most pages hold ("accordion" for "accordian", "tooltip" for "tooltp"). When a nearest name keeps the
  shape of the typed word (its length and its consonants in the same order: only vowels differ or two letters are
  swapped, the way a reader who half knows a name gets it wrong), the names that keep the shape come first, and of
  those the word that names the most pages, the pages whose title or other names hold it: "modle" gets "modal", two
  edits away, before "model", one edit away and of the same shape but naming fewer pages, and "mode", which is a
  letter short (#808, the review's `pr743-vl-101`). A consonant dropped or mistyped leaves no nearest name of the
  word's shape, so the fewest edits decide ("scoll" gets "scroll", never "scale"). Each of #532's eleven misspellings
  gets the name it misses. Measured on misspellings made from the entries' names, the name they were made from is
  offered for 15,449 of 15,830 with a vowel changed, dropped or added or two letters swapped (15,409 for the fewest
  edits alone) and 21,141 of 22,052 with a consonant dropped, doubled or hit by its neighbouring key (21,152); what
  is lost are pairs where both names fit ("onlne" and "anner" get "inline" and "inner"). It ranks nothing: a question
  that finds a page keeps its rows, misspelt or not.
- **Phrases.** An entry's `describedAs` and `describedAsJa` hold two to twenty phrases each, the words a person says
  before the name is known. The first ten are the vague descriptions of someone who does not know the name; each
  phrase after the tenth brings words that no other field of the entry holds yet: another noun the person calls the
  thing by, another verb for what it does, the moment one meets it, what one would say to a colleague or type into a
  search box when the name is gone, in the same voice and, in Japanese, in plain spoken words. A phrase never names
  another entry's thing as its own and never carries the words of a question of the development set: the writer sees
  the entry's title, area, description and phrases only. `pnpm keywords:fix` writes the keywords from them. A search
  miss is first a word that no field of the entry holds, so a miss is answered by a phrase and not by a rule.
- **Meaning.** The words answer first and at once. The dialog fetches `search-meaning.bin.gz` beside the index when it
  first opens, once the index is built (no page loads any of it before: a page weighs what it weighed), and when the file
  has arrived it puts the pages the words found in an order that counts their closeness in meaning too: a page's value is
  0.6 of its words' value (divided by the largest of the question) and 0.4 of the page's closeness in meaning (the
  mean and the best of the cosines of the question's vector with the page's three vectors, scaled from 0 at the 20th
  best entry to 1 at the best entry and clamped to `[0, 1]`). Published non-entry pages (decisions, systems,
  exhibitions, galleries, picks, about and index pages) also carry three vectors of their own (title and description,
  plus structured catalog prose in the second bag), while scaling uses Atlas entries alone so entry-vs-entry order does
  not shift (`pnpm search:pages:check` guards against lowering any kind of non-entry page; #353). The pages the question names stay first. The layer lists no page that no word of the question found: of the
  1,835 questions read while tuning, none had its entry in the first twelve by the meaning alone, and the rows that the
  first design brought in were noise ("drawer" listed a window, a data table and a tree grid below the pages that hold
  the word). A question that no word found finds nothing ("the a of an" is still a miss: the layer never answers
  alone). The list on screen is put in the fused order when the file arrives only while all four guards hold, and the
  new list replaces the old in one step, with no empty frame between, so that no row blinks or moves:
  1. the focus is in the field (`document.activeElement` is the input): a Tab to a row or to a pill puts the focus
     inside the list, and replacing the rows would drop it to the page;
  2. the reader has not moved in the list: an arrow or page key, the wheel, a finger, a press, or a `pointermove` over
     the list that moved (`movementX` or `movementY` is not 0). A row that slides under a pointer at rest fires
     `mouseenter` with no movement and no such `pointermove`, so it is no move, and a pointer that moved onto a row
     before the file arrived keeps that row under it;
  3. the question was asked less than a second ago (`REFINE_WINDOW_MS`, 1000, read from `performance.now()`): later the
     reader, or a screen reader's cursor, is already in the list, and a slow line must not move the rows under them;
  4. no newer query waits for the field to rest.

  A list that one guard keeps stays as the words made it, and a question typed after the file has arrived is answered in
  the fused order at once. The file is 3.5 MB over the wire (the table of word vectors of `potion-multilingual-128M`,
  cut to the pieces the catalog's text uses, in int8, the entries' vectors, and the pieces of the entries' texts that
  the reranker reads, 0.2 MB of it; `features/search-meaning/meaning-budget.test.ts` holds the table at 3.7 MB and the
  pieces at 0.3 MB, and `tests/site/search-meaning.spec.ts` the whole at 4.6 MB). The notices that the model's licence asks for, and the corpus its card names, are served
  at `/search-meaning-licence.txt` and linked as a row of `/licence`.

- **Reranker.** The first thirty rows of the fused order are put in the order of a linear reranker over what the
  dialog holds: the words' value and place, the cosine of each of the entry's three vectors with the question's, a late
  interaction of each of the entry's three texts with the question (each piece of the question matched with the closest
  piece of the text, weighted by the length of its vector, and averaged), each scaled as the closeness in meaning is
  (`rerankFused` in the patch's `src/search/meaning.ts`). The pages the question names stay first, and the rows below the
  thirtieth keep their places. Each language has its own weights, each fitted once on questions read while tuning and
  judged once, on a set nobody had scored, by a rule written down before:
  1. a question with no Japanese character: round 11's weights, with a weight for a page that is no entry (round 12:
     English 316 to 331 of 382 on its set C, Japanese as before);
  2. a question that holds a Japanese character: round 13's weights, which also read the cosine and the late interaction
     of each text in a second table, `hotchpotch/static-embedding-japanese` (MIT, the first 512 numbers of each row, cut
     to the catalog's pieces, in int8; its model reads a text in lower case, and so does the reranker); a page that is no
     entry keeps its place and the entries take the others, since no question taught a weight for such a page (round 13:
     Japanese 374 to 386 of 426 on its set D, every English row as before).
     The Japanese table is its own file, `/search-meaning-ja.bin.gz` (4.2 MB over the wire), fetched the first time a
     question holds a Japanese character and never for a reader who asks in English alone; until it has arrived a Japanese
     question keeps the fused order, and its arrival refines the list on screen under the same four guards as the layer
     (`tests/site/search-meaning.spec.ts` counts the requests and holds it at 4.4 MB, `meaning-budget.test.ts` the table at
     3.7 MB). Its notices are served with the first model's at `/search-meaning-licence.txt`. A change of the weights, of
     the rows or of the languages is a new candidate, judged the same way on a set of its own. Late interaction runs in
     an inline 766-byte WebAssembly Fixed-Width SIMD kernel (4-way blocked `i32x4.dot_i16x8_s` and branchless
     `f32x4.pmax`, with a scalar JS fallback) that preserves the exact ranking on every development and proof question
     (#413). Measured in Chromium (rolldown bundle, 5 alternated rounds, load average 3 to 6): at 1x CPU an English
     reorder takes median 3.0 ms (p90 3.4 ms, down from 60.3 / 70.3 ms) and a Japanese reorder 6.1 ms (p90 6.9 ms, down
     from 113.9 / 133.1 ms); at 4x CPU slowdown English is 12.5 ms (p90 14.4 ms, down from 291.1 / 340.6 ms) and
     Japanese 24.6 ms (p90 28.8 ms, down from 478.1 / 583.6 ms); at 6x CPU slowdown English is 19.2 ms (p90 22.7 ms,
     down from 481.3 / 562.5 ms) and Japanese 39.2 ms (p90 44.7 ms, down from 864.6 / 1007.8 ms). The Japanese file is
     fetched and read in about 21 ms from a local server; on a slower line the first Japanese question keeps the fused
     order when the file arrives more than a second after it was asked.
- **Marks.** A mark stands on a whole word that the index matched, in white (`--fg`) on `--line-2` (11.4:1): never on
  a little word of a question ("the", "a", "in", "that"), never on a direction or a joining word the index reads
  ("on", "off", "up", "out", "over", "to", "one", "something", "between", "after"; a word still being typed that
  begins with one, "over" for "overlay", marks the longer word), nor on the letters inside another word. A question typed in Japanese is asked in English as well (the site's vocabulary of Japanese words and their
  English words), and the English words it was asked as are marked like the words of an English question, each whole,
  so that a result found through them shows its reason in its row and in its preview. The last word of the
  query, still being typed, marks the word it begins, even when its letters spell a little word and it is the whole
  query ("an" marks "animation", never "an"); every other word marks that word alone, a plural folded to its
  singular, an American spelling to the British one and a verb form to its stem ("hovering" marks "hovered") as the
  index folds them. A window of text shown under a result's title or in the preview begins and ends
  between words: never inside a word that its hyphen or apostrophe joins ("signed-in", "person's") or a token that a dot
  or colon joins ("4.5:1", "llms-full.txt"), and the `…` that
  fences it stands only where the text goes on in the middle of a sentence: none after a full stop or before a line, and
  none before a sentence's first word. The count in a filter chip is `--fg-3` on an unselected chip and the chip's own black on the selected
  one, with no opacity: Blume's count, the chip's grey at 0.6 of its strength, was 4.05:1.
- **A row's line.** The design review agreed that a result shows the entry's definition (D15). A row shows instead the
  line of the entry that holds the match, with the match marked ("Excerpt"), and the preview opens on the definition:
  a description asks in words the definition rarely holds, so its line is the row's reason for being in the list, and a
  row of definitions would read alike for near entries (a drawer and a sheet, a toast and a snackbar) while their lines
  tell them apart. Below 48rem, where no preview stands, the entry's page opens on its definition.
- **Excerpt.** The excerpt under a result's title is cut from one part of the entry: the first line of the page's plain text
  that holds the match and says something about the thing (its definition, a near entry, its used-for text, a variant's
  line), and not the line of its other names ("Also called: …"), a line of what a design system calls it ("Apple Human
  Interface Guidelines: Buttons", which stood under Button for "button": #843, the review's `pr836-wd-102`), a credit or
  a citation ("… Look for: …") unless only such a line holds the match ("Atlassian Design System: Flag" under Toast for
  "flag"), never across
  the end of one part into the next ("…lets the reader dismiss it sooner Used for Dialogs…" ran two parts into one run of
  words). A line that is a label standing alone ("Used for", "Variants") goes on into the line under it, so that no row
  shows a bare label. The window follows the rules of "Marks": it begins and ends between words, opens on the part's
  first word when the match is near it, closes on the part's last word when the part ends inside the window, and carries
  `…` only where the part goes on in the middle of a sentence.
- **Mouse.** With no touch screen (`@media not (any-pointer: coarse)`) every control of the dialog is a 40px target
  (`--hit-mouse`, "Hit areas"): the field (the header has 8px above and below it), the filter chips, and the rows of
  results and of areas (a row of one line centres it).
- **Chips.** The filter chips are one row that moves sideways, under a mouse as under a finger, and fades out at its end
  while more chips lie beyond: the fade is the row's last item, stuck to the box's end (`--space-32` wide), so that at the
  end of the row it stands after the last chip and covers none. A box that wrapped them in rows and scrolled down showed
  two rows and the top of a third, cut through its words, and hid the areas after it (UX, Devices, Pages) with no sign
  that it scrolled (#537); a box that wrapped them all took three to five rows from the list, which then showed five
  whole rows at 1280 by 800 instead of six. Once the row has moved it fades at its start as well (`--space-32`, the
  row's first item, stuck to the box's start, which takes back its width and the gap beside it so that no chip moves
  for it): the start edge cut a chip through its words with no cue ("evices 1", "ecisions 2"; the reviews'
  `pr564-mi-101`, `pr564-dr-101`, `pr564-vl-101`, `pr564-wd-102`). The start fade comes in over the first 32px the row
  moves, on a scroll timeline of the row ("Focus and motion"). Each fade starts at the row's own edge: a box sticks its
  items inside its padding, so each is pulled out by the row's 12px of padding (`--space-12`, written by the site and
  no longer Blume's `px-3`); stuck 12px inside, the fades left the letters of a cut chip at full ink in the outer 12px
  ("rn" of Patterns, "cc" of Accessibility; the reviews' `pr610-dr-101`, `pr610-mi-101`, `pr610-wd-101`). A chip that
  the Tab key, Shift+Tab or a press brings into view stands whole, its double ring clear of the fade: the row's
  `scroll-padding-inline` is the fade's 32px and the 4px the ring reaches past a chip, so that a chip stands 36px from
  the edge and its ring ends where the fade ends (the fades reached 44px in while a ring stopped 32px from the edge:
  `pr610-vl-102`). Blume's scroll to the chosen chip after a press keeps it, and `components/search-chips.ts` moves the
  row to it for the keyboard (`scrollLeftToRevealPill` of `components/section-track.ts`), since Chromium and WebKit
  leave a control where it is once 32px of it shows, whatever the row's `scroll-padding-inline`, and so left every third
  chip under the end fade with its ring cut (`pr564-wd-101`).
  It moves for the keyboard alone (`:focus-visible`): a chip that a mouse presses stays under the pointer, since
  Chromium focuses a button on the press and a row that moved before the release would send the click to the row.
  The row is no Tab stop of its own (`tabindex="-1"`): Firefox makes a box that scrolls one, and stopped on the row with
  no name between the results and the first chip (`pr564-wd-106`). A wheel that runs up and down moves the row sideways
  while it can, as the stage's tabs do (`moveRowByWheel` of `lib/sideways-wheel.ts`), so that a mouse with no sideways
  wheel reaches every area; at the row's ends the wheel is the dialog's. A box of controls that scrolls shows a fade
  wherever more lies, at its start as at its end, never a row cut with no cue, and the keyboard brings each control whole
  into view.
- **Preview.** The preview shows each part of an entry (its definition, its other names, its near entries, what it is
  used for, its variants) on a line of its own: the search index ends each heading, paragraph and list item with a
  line break. A label (a few words with no stop in them, alone or before a colon: "Also called", "Not the same as",
  "Used for") is set apart from its text, white and weight 500 over the grey text, and never with a colon, so that all
  labels read alike; a label that stands alone heads the part under it with 12px above it. What a page's copy holds
  for a coding agent, a label and an address alone on a line or at its end, is left out of the preview and of a row's
  line alike, since the page shows none of it: an entry's "Address" and "Data", a decision's "Layout of this article"
  (whose later layout a row showed as its raw address for "accordion": #808, the review's `pr747-mi-101`), the
  Variants index's "JSON index" and the "Data" that ends each of its lines. A row's line is then words of the page's
  own, and a decision's later layout is not listed, since the index holds no page of it. A line with a stop in it, or
  a line a window cut (it carries `…`), is text. It does not scroll: what does not fit fades out at its foot, since the
  keyboard cannot scroll a region that holds nothing it reaches, and the arrow keys belong to the results. Its window
  holds 3,000 characters from where it opens (`PREVIEW_LENGTH`), more than the
  pane shows at its largest (26 lines of about 93 characters at 62.5rem by 48rem, 1,803 at most on the site's pages),
  so that the pane's fading foot is where a part is cut, never the window: the window of 600 characters ended
  "Used for / Help centres, product pages with…" above an empty half of the pane (#808, the reviews' `pr743-mi-103`,
  `pr743-vl-105`). An entry's Used for stands whole wherever the pane has room for it, and where it has none it goes
  on under the fade. While it has nothing to show (before a word is typed, or while no hit stands in it) it is
  not drawn and the list takes the dialog's whole width; the pane comes back with the first hit. The pane opens on
  the first word of a line, never on the tail of one: where the window around the first match would open inside the
  definition, it opens on the definition's first word instead, while the match keeps a third of the window after it
  (Split view's pane under "drawer" began "…shows." above "Also called": the review's `pr350-wd-101`; the patch's
  `matchSnippet(…, opensOnLine)`). The pane always opens on the page's first line, an entry's definition, and goes on to
  the part that holds the first match: where that part begins more than 200 characters (a third of the window's place,
  `PREVIEW_RADIUS`) past the definition, the lines between are left out and the pane goes on at the label that heads
  the part ("Not the same as", "Used for"), and where the match's line stands as far below that label, from the label
  at that line (`previewWindow` of the patch). The window opened 200 characters before the match, so a match in Used
  for opened Close button's pane on "Chip: a pill that holds a value…", in the middle of "Not the same as" with its
  label cut off and no definition (#843, the review's `pr824-wd-101`). Below 48rem, where no pane stands, the entry's
  page opens on its definition. A row's excerpt is one part of the entry and opens as it did.
- **One current row.** The row with the focus ring is the row that is filled, previewed and opened by Enter. The
  arrows choose a row while the focus stays in the field; the Tab key then takes the focus to a row of the list, and
  that row becomes the current one, so that the ring never stands on one row with the fill and the pane on another
  (the review's `pr350-wd-102`: the ring on the first row and the fill on the third). The list is one Tab stop, its
  current row (`tabindex` 0, every other row -1): the arrows go through the rows, and the Tab key goes from the current
  row on to the chips. With every counted result a row ("Every counted result is a row"), a Tab stop for each row put
  49 stops between the field and the chips, where twelve rows had put 13. The list's box is no Tab stop of its own
  (`tabindex="-1"` on `data-blume-search-results`): Firefox makes a box that scrolls one, and the Tab key from the field
  put a ring round the whole list before it reached the current row (#843, the reviews' `pr824-mi-101`,
  `pr824-vl-101`, `pr824-dr-101`), as it did on the row of chips ("Chips").
- **A key acts on the control that has the focus.** Enter in the field opens the current row, and Enter on a row that
  has the focus opens that row, whichever row the arrows chose since; on any other control of the dialog (a filter
  chip, an area or a pill of the miss state) Enter is that control's own, as Space is. Enter on a chip chooses its area
  and the page stays; it opened the last row the Tab key had passed and left the page (#639, the review's
  `pr610-wd-103`).
- **Typing.** A typed query is answered once the field has rested for 150ms, and an emptied field at once: the word
  being typed matches by its first letters, so a list that follows every key flashes entries that have nothing to do
  with the question (the first row changed 17 times in 43 keys). Enter and the arrows wait for the answer to the words
  typed, so that Enter opens the first result of them and never of the list before. The filter chips stand at the foot of
  the list's column, under the list in the page as well as on the screen, so that the first key typed leaves the list
  where it started (only its foot gives way) and the Tab key meets them where the eye does.
- **Scrolling.** A box of the dialog that scrolls (the list of results or of areas, the miss state) fades out at its
  foot while there is more under it, as the preview does, so that its last visible row never looks like the last; at
  the end of the box the last row stands above the fade, and so does the row the arrow keys select (`scroll-padding`). A
  sticky bottom fade inside a scrolling box sits flush against the scrollport's bottom edge (`padding-block-end: 0` on
  `[data-blume-search-results]`), never leaving an unmasked bottom padding strip where a scrolled row can reappear at
  full brightness. The fade is 64px, about twice the gap between the letters of two rows (some 34px under a finger,
  whose rows have 12px above and below their words, and 20 to 28px under a mouse), so that wherever the list stands
  the letters of a row are in it, faded and still seen. A fade of 32px fell in that gap at about half the places the
  list could stand, and the list ended on a row whole and white, as if it were the last: at 390 by 844 the list of
  areas before a word is typed ended on Interactions, Layout hidden whole (#807, the review's `pr743-wd-101`), and 48px
  still left it at 768 by 1024 on a row faded by a tenth. Counted at each pixel the list scrolls, the places where a
  row's letters stand between a fifth and four fifths covered, with 32, 48 and 64px: under a mouse at 1280 by 800, 50,
  74 and 97 of the 97 places of the list of areas and 125, 146 and 161 of the first 161 of a list of results, at 768
  by 1024 40, 63 and 81 of 81 (#821); under a finger at 390 by 844, 81, 121 and 158 of the first 161 places of the
  list of areas and 109, 130 and 149 of a list of results, where a few places between two rows of results remain. Six
  whole rows still stand above it at 1280 by 800 ("Size"). The chips are one row that moves sideways and fades out at
  its end in the same way ("Chips").
- **A search that finds nothing** puts a panel in the place of the results, at the dialog's whole width: "0 results
  for" and the query between straight double quotes (the lead step, 17px, white; a long query wraps), "Nothing in the Atlas is described with these
  words yet. Try other words, or browse instead." (the compact step, `--fg-2`, `text-wrap: balance`, so that its last
  line is more than a word in every engine), "Browse by area" (the UI step,
  `--fg-3`) and the areas that have an entry as links, each a card (`--r-card`, a border of `--line-2`) at least 44px
  high and 13rem wide, with its name and its number of entries. No card stands alone on the last row, whatever the
  number of areas (13 stood 4, 4, 4 and 1, and 2 a row and 1 at 768: the reviews' `pr300-dr-101`, `pr350-wd-103`): the
  panel is a grid of twelve columns and each row holds as many cards as the rows can share evenly (`components/area-tiles.ts`:
  4, 3, 3 and 3 where four fit, 3, 3, 3, 2 and 2 where three do, and a card that has a row of its own, with two to a
  row, takes the whole row, as the "Page not found" page's odd pill does); the widths of the panel that change the
  count are 27, 40 and 53.5rem of its own width (a container query), and a phone has one column. With no area published the advice reads "Try other
  words." and neither the label nor a list stands. Under the advice one sentence names the areas that are not open yet,
  in words and never as links ("The Motion area is not open yet."; design review D16), and none stands once every area
  is open. An area is open while it holds an entry or while a section of the top bar of its name is live (`isLive`):
  Systems holds no entry of the Atlas, and its systems stand at `/systems`, which the top bar and the Atlas's last tile
  link, so the sentence said it was closed on every page (#807, the reviews' `pr743-dr-101`, `pr743-mi-101`). When a
  word of five letters or more matches no page and lies one or two edits from a word of an entry's name, a pill offers
  the nearest names ("Did you mean "accordion"?"), which a press asks in the field (#532); it is a control of its own,
  never a link inside the advice. A screen reader hears the panel's first line ("0 results for
  "…""): the panel enters the page with its words in one step, which a live region often does not announce (NVDA,
  JAWS, VoiceOver at times; #741), so the panel is no live region and its line (`data-blume-search-miss-line`) is
  written into a status of the dialog that is in the page before it, unseen (`data-blume-search-miss-status`), and
  emptied when the panel goes. **A status is in the page before its words**: a line that a screen reader must hear is
  never shown in the same step as its words (the loading words are the same rule; test:
  `tests/site/search-dialog.spec.ts`). None of the three keys
  of the strip of hints does anything there (the arrows and Enter belong to the list of results, "Preview" to the pane),
  so the strip and its row are not drawn.
- **Touch.** On a device with a touch screen (`any-pointer: coarse`) every control of the dialog is a 44px target: the
  field, the filter chips (one row at the foot that moves sideways, never a strip that cuts a row in two), the rows of results and
  of areas, and a "Close" pill (the pill's rule), which stands where the "Esc" key cap stood. Where the main pointer is a finger (`pointer: coarse`) the strip of key hints is gone as well:
  it names keys that a finger has not.
- **Proof.** `tests/site/search-dialog.spec.ts` opens the dialog with a mouse, with the keyboard and by touch, on a
  word with results, a long question and a query that finds nothing, at 390, 768 and 1280 px; it measures where a finger
  lands on every control of the dialog; and it reads the dialog's ground, its corners,
  its scrim and its marks. It also measures the page's brightest text under the scrim on a phone and on a tablet (at most
  1.3:1), that the first open has its list in the first frame with the index held back, that no fade stands on the
  dialog, that a press shades a row, and what the dialog's boxes do at their foot. With a mouse at 768 and 1280 it asks
  the browser where a press lands on every control of the dialog in each state (before a word is typed, a word with
  results, a long question, a query that finds nothing) and wants 40px each way; it counts the rows of the areas (40px),
  the chips (40px, one row whose end fade shows while more chips lie beyond and goes at its end, which the wheel reaches,
  whose start fade shows once a wheel has moved it and not at rest, and no Tab stop on the row itself), the
  whole rows of the list above its fade at 1280 by 800 (six), and that the dialog stays inside the window at four
  sizes; and it reads every row's excerpt against the page's text, so that none runs two parts together. It holds the
  states of the design review: the three examples before typing (each puts its entry first), the link that ends every
  list, the sentence of the areas not open yet, the "Did you mean" of a misspelt name, the failure state with "Try
  again" (the index aborted, then mended), the words while the search loads (the index held back) and the fetch of the
  index on the hover or the focus of the search button with no meaning file before the dialog opens, a row's marked
  line, and Enter on a chip that chooses its area and leaves the page where it is. It holds what #807 and #808 asked:
  every result that "All" and an area's chip count is a row, the arrows reach the last and Enter opens it; the sentence
  of the areas not open yet names no section the top bar links; "modle" is offered "modal"; no row's line holds an
  address of the site; the preview shows Accordion's Used for whole and runs on past the pane's foot; "Flag" lists Toast
  first and "Snackbar" and "Dialogs" Toast and Modal (#842); Button's line for "button" is no design system's name, and
  under "drawer" the panes of Close button and Bottom sheet open on their definitions at 768 and 1280 (#843); one Tab
  from the field reaches the current row, Firefox's included (#843); on a phone and a
  tablet the list of areas before a word is typed ends on a row faded through its letters; and under a mouse, at
  every fourth pixel the list of areas and a list of results scroll, a row's letters stand half faded (#821). At 390,
  768 and 1280 px it
  photographs the row of chips with both fades painted red (`paintedPictureOf`, with the scroll timeline left to run)
  and reads the red columns: each fade's box starts at the row's edge, at rest, once moved and at the row's end, where
  the end fade stands after the last chip; and every chip that Tab, Shift+Tab or a press on a cut chip brings into view
  has its ring clear of the red. It also opens "Copy page" on an entry with the clipboard refused, and with the
  Markdown refused ("The pill").
  `lib/blume-search.test.ts` holds the rules of the marks, the windows, the excerpt and the preview,
  `scripts/patches/blume-search-patch.test.ts` what the patch gives the dialog, `components/area-tiles.test.ts` the rows of the
  miss state's areas, and `search-dialog-style.test.ts` what the dialog's style sheet holds, tokens included.

## The decision page

A decision page stands in the site's frame at the whole width (`components/SiteLayout.astro`, frame `whole-width`):
the same top bar, no page tree beside it and no path above it, a body up to 1180px wide in the middle of the window,
and the site's footer. Its opening is set in the middle: "Decision" (14px, the second grey), the title as the page's
one headline (the display step from 64rem, the documentation title step below), the decision in one sentence (17px,
at the measure), how much there is to compare, read and check (14px, the third grey), then "Copy page" and
"Report a problem". Under it, at the left edge of the body: the question (the sub-heading step) and a table of two
columns, "Choose" and "When", one row to a variant (17px; hairlines between the rows; the table is as wide as a
quarter for "Choose" and the measure for "When", so that no line of "When" is over 75 characters). Then the entry
page's first screen with the decision's variants and all of its checks (below), 40px under the table. The checks stand
there and nowhere else on the page.

The reading part follows 64px lower: from 64rem the contents ("On this page", 14px links, the second grey) stand in a
column 200px wide beside a column of text 760px wide, and stay in view while the page scrolls, 24px under the top bar.
Below 64rem the same links stand as a section track ("Patterns", "Section track") above the text, which sticks right
under the top bar on a band of the top bar's own ground (black at 0.86, blurred, 8px above and below the capsule) that
the article passes under and that takes a press, and the column is not drawn: a list above the text scrolled away with
the page, so its mark moved where no reader could see it (#844, the review's `pr832-dr-102`). The row's marked link is
the pill of the current place, lighter (`--line-2`), white and underlined, as the switch's current pill is, never told
by its colour alone and no heavier, so that no pill of the row moves; as the mark moves the row scrolls sideways to keep
it in its middle (`scrollLeftToCentreMark` of `features/decision/decision-contents.ts`), and again when the window
changes size. While the row stands, the page's own `scroll-padding-top` takes the band in (80px more than the theme's),
so that a heading or the switch that a link or an address brings up, and a link the keyboard's focus reaches, lands
under the band and never behind it (a scroll margin on the headings alone left a focused link at 72px, under the row:
the review of the pull request); the scrollspy reads the same line. The band is never drawn behind the top
bar: it sticks inside the reading part, and on a phone the page's foot under that part (the pager and the site's
footer, 760px at 390px) is taller than the window below the band, so the part's end comes up into the band's place
before the page ends and pushed the band up behind the bar, its pills faint through the glass and, in WebKit, deaf to a
tap (#883, the reviews' `pr848-wd-102`, `pr848-mi-101`: 10..84px under a bar of 0..64px). The band is a row of links:
it holds whole at the bar's foot to the page's end, and its pills take a press there ("The frame", where it was gone
on a phone and out of reach of a reader at Used for, the last part it names). `tests/site/scrollspy-row-at-the-end.spec.ts`
reads the band against the bar at the page's end at 342, 390 and 768px, with motion and without, and presses each pill
near the end. The column "On this page" from 64rem sticks 24px under the bar inside the reading part, the page's foot is
taller than the window below it, and at the page's end it stood at -93px under a bar of 0..64px at 1280px in the three
engines, its title and first links under the glass (#981, the reviews' `v1-mi-403`). It is a column of links: it is cut
at the bar's foot line by line while the part's end pushes it up from its place, every link kept in the Tab order, and
whole again once the reader goes back into the article; `tests/site/contents-column-at-the-end.spec.ts` reads it at
the end of each decision page at 1024 by 768, 1280 by 720 and 1280 by 900px. The contents are a scrollspy, as Blume's own "On this page" is: the link of the
part on screen is `aria-current="location"`, white, weight 600 and with the page tree's white bar of 2px beside it, 12px
left of the column, never told by its colour alone (`features/decision/decision-contents.ts`). A part is on screen once
its heading has come up to the line a press on its link scrolls it to (the page's `scroll-padding-top` and the heading's
own `scroll-margin-top`: Read and Used for land 96px lower than the article's headings, so a line of 72px alone left
the mark on the part before them); before any has, the first part is, and at the end of the page the last. A press on a
link marks it at once and holds the mark while the page scrolls there, so that the mark does not run through the parts
in between, until the heading arrives at its line or the reader's own wheel, finger, key or Back takes over. The end
of a scroll (`scrollend`) ends no hold: WebKit on Linux sent the end of the scroll from before the press 300px short of
the part while the press's own scroll went on, and the mark ran through the parts between; a page that stops at its end
before a short last part comes up to its line still shows the part the reader asked for. An end only has the parts read
again a frame later: in the task of a scroll's end WebKit drew Read's section 27px low, and the mark went to the part
above for a frame (#881, `features/decision/decision-contents.test.ts`). The wheel, a finger and the keyboard
move the mark as they scroll, and nothing of it moves but the mark itself. The page decision names its first layout "Scrollspy",
and its contents were a column that marked nothing (#813, the review's `pr747-dr-101`): a page that is its own specimen
shows the thing its switch names. `tests/site/decision-page.spec.ts` scrolls the page with a wheel, a finger and the
keyboard and presses a link, at 1280 and 390px, and at 390 and 768px reads the row stuck under the top bar, its marked
link in view as the page scrolls, a link the keyboard's focus brings up shown whole, and a pressed link's heading under
the row. The text is the article as Blume sets any article (its paragraphs and lists at
the measure; its tables, whose words stand in columns, at the column's width, their cells at 17px like any text to
read), then the entry page's sections: Read and Used for (each entry the variants belong to, once, with its name,
which leads to the entry, and what it is used for).

A page decision is a decision whose own page is its specimen (`PAGE_DECISIONS` of `features/decision/article-layouts.ts`,
the one table that names one): it sets its article in one layout for each variant it compares. Its own address shows
the first layout, the contents beside the article as above; each other layout stands at `/decisions/<slug>/<variant
id>` (`pages/decisions/[slug]/[variant].astro`), the same page with its reading part set another way, which asks a
search engine not to list it, so that no sitemap, search record or line of `llms.txt` names it; the decision's Markdown
copy names each layout's address under its variant. The folded layout has no contents: the text is one column 760px
wide in the middle, and each second-level section is a native disclosure, closed, whose summary holds the section's
heading at its step with a chevron at its end that points right while the section is closed and down while it is open,
a hairline under each. Above the article of either layout stands the switch: "Layout of this article" (14px, the second
grey) and a dark pill for each layout, named by the entry its variant belongs to. The pill of the page on screen is
`aria-current="page"`, lighter (`--line-2`) and underlined, never told by its colour alone; each pill leads to its
layout's address with the fragment `#article-layout`, so that the next page opens on the switch.

## The Galleries page and a pick page

- The Galleries page (`/galleries`) is a documentation page in the frame beside the page tree, as the Atlas index is: the
  title, the sentence, two short paragraphs, then two lists under 26px headings, Galleries and Picks. The galleries are
  the site's rows of links (the row under the pointer or the keyboard is lifted, with an arrow at its end). A gallery's
  row holds its name as the link out, what it holds and the site it is on (the second grey), then two lines led by "Good
  for" and "Open it when" in the text colour. Above the galleries a row of pills filters them by kind ("All", then each
  kind a gallery is of: Screens and flows, Landing pages, Motion, Components, Templates, Visual ideas; each gallery's
  `category`), the pressed pill a shade lighter and underlined, with a line that says how many show ("3 galleries of
  12"); the row is hidden where no script runs, and the page then lists every gallery
  (`features/galleries/gallery-filter.ts`). The picks are tiles, two across on a phone: each its key art and its title
  in one link, its sentence under it. A pick's key art (`features/galleries/PickArt.astro`) is a schematic drawing of
  that kind of screen, white paper and black ink over a soft gradient, drawn for the site in SVG, as an exhibition's is:
  no text, never another site's screen. Words above each list say where its rows lead and stand only above a list that
  holds a row. The page shows no outside picture: the site holds no screenshot, logo or image of another site.
- A pick page (`/galleries/picks/<slug>`) is one column in Blume's `center` mode, with no page tree: the title and the
  sentence, "Copy page" and "Report a problem", the pick's key art as a band (16 by 6) 32px under them, then the entry
  page's sections at their measure of 760px. Look for: each
  thing under a sub-heading (22px) with its sentence at the compact step. Where to look: the gallery and "Gallery" at the
  left, each address as a link out with "Look for" under it, as an entry's Read section is. In the Atlas: the entries
  that carry the names of the screen's parts, as rows of links, left out while no entry carries one.
- Neither page names a real product as an example, and a link in a row is the whole row's target (44px on a touch
  screen).

## The exhibitions

An exhibition's page stands in the whole-width frame like a decision's, and its drawing, an opening and a row of pills
come before one column of words. The tile of an exhibition is key art (a soft gradient with a drawing of the subject, no
text on it) over its title and one meta line (kind, day, number of pieces); the whole tile is one link.

- **The opening** is set in the middle: "Exhibition · Kind" (14px, the second grey), the title as the page's one headline
  (the doc title step, the heading 2 step from 64rem), the sentence (17px, at the measure), the day and the number of
  pieces, entries and sources in one line (14px, the third grey), then "Copy page" and "Report a problem".
- **The pills** are the site's pills (`pill`), one for each section of the article and one each for "In the Atlas" and
  "Read", in the section track ("Patterns", "Section track"): one capsule on the third surface, which never wraps. From
  40rem the track floats 12px under the top bar; below it the track stands where it is. A window too narrow for every
  pill scrolls the track inside itself.
- **The article** is one column at the measure (512px) in the middle of the body. A piece is as wide as the body: a panel (the stage's
  corners, the second surface) with the piece in it, and under it the piece's number, its title (the sub-heading step)
  and "Try:" with the sentence that asks the reader to try it. A second-level heading comes before every piece.
- **What comes after the article stands in its column.** "In the Atlas" and "Read" (their headings, rules and rows) are
  as wide as the article, in the middle of the body, where the article's words are: at 1280px they started at the
  body's edge, 250px to the left of the words they follow (the scan's `v1-scan-P03-13`). "Keep looking" is a grid of
  tiles, as wide as the body, as a piece is.
- **A piece** is made of the site's own parts: the pill for a button, the focus mark of the page, 16px for a sentence, 13px
  or more for a label, a 44px target on a touch screen. A state that is on or pressed shows a check and a ring, never the
  shade alone. A piece that moves does it only for a reader who has not asked for less motion, and for one who has it
  keeps still and still shows what it teaches: a trail of the positions, a range that moves the dots by hand, the same
  states in words.

## The index pages

Decisions (`/decisions`), Variants (`/variants`) and A to Z (`/atlas/a-z`) stand in the frame at the whole width, like a
decision. Each opens the same way, at the left: the page's one headline (the documentation title step, the display step
from 64rem) and one sentence under it (17px, the second grey, at the measure): the opening of every page of the whole
width (`features/page-opening/page-opening.css`), set at the left (`page-opening-start`). With nothing published a page says
"Nothing is published yet." in the place of its list, and the top bar links to it only while it has something to list.

- **A list that names its order shows each row's key of it.** An index whose sentence says how it is ordered ("the
  newest first") gives every row what it is ordered by. On a page a day is written one way, "Dec 6, 2026" (`dayLabel` of
  `features/indexes/decisions-index.ts`), in a `<time>` that carries the day for a machine (`2026-12-06`), which is how
  the pages' Markdown copies write it. The
  Variants index said "the newest first" and no tile showed a day, so its next day began at A again with nothing to say
  why (the reviews' `pr554-dr-101`, `pr554-wd-101`, `pr554-mi-101`). A day stands on each row, not as a heading over a
  day's rows: a filter and "Show more" hide rows one by one, and a heading would have to go with the last of them.
  `tests/site/variants-index.spec.ts` reads every tile's day at 390, 768 and 1280px.
- **Decisions**: a calm dated list under a hairline. A row has the day (14px, the second grey) with what the decision
  compares and checks under it (the third grey) at the left, and at the right the question as a heading (the 22px
  step) that is the row's link, with the decision in one sentence under it (17px, the second grey). From 48rem the day
  stands in a column 14rem wide beside the question; below it, above. A row under the pointer or the keyboard is lifted
  as an index row of the Atlas is, and the whole row is the link's target. Its rules, over the list and under each row,
  end at the text column as the rules of every list of link rows do ("Link rows"), and the page has no pager ("The
  pager"), so its last row keeps the rule under it.
  A row's rule never paints over its own ring: the rule lies over the row's box, so it is not drawn while the row is
  lit, and the ring's foot is one colour from end to end (the review's `pr599-dr-101`;
  `tests/site/decisions-index.spec.ts` reads the foot's pixels at 390, 768 and 1280px).
- **Variants**: the controls stand under the opening, then the tiles. Origin and platform are rows of pills that
  toggle (the chosen one is lighter and underlined, never colour alone), each with the number of variants it shows;
  area is a list to pick from, since a dozen areas do not fit a row. Each offers only the values a variant has. While
  anything is chosen a "Clear filters" pill stands beside the count ("12 variants of 150"; "150 variants of 148
  entries" while nothing is). The choice is kept in the address, `?origin=original&platform=web&area=layout`. A tile is
  a still on a ground of the first surface (shown whole, never cropped, with the image outline), a title of two lines
  (16px: the entry's name in weight 500, and under it the variant's in the second grey, weight 400, with no separator
  between them, so that none can end a line), one meta line (14px, the second grey: area, origin, platform; a trial that
  was chosen says so) and under it, on a line of its own and in the same type, the day the variant was added. The meta line
  wraps between its parts and never inside one, and a separator ("·") stands only between two parts on one line, drawn
  by each part's own gutter and clipped where the part starts a line (`tests/site/still-pictures.spec.ts` measures it at
  390, 768 and 1280px); there is no card round it. Two tiles across below 40rem, as many as fit from there. A filter that matches nothing says
  "No variant matches these filters." with "Clear filters". Where the script did not come, one line says that the filters
  may not answer, as on an entry page.
  - **The island takes the tiles over only once the parser has read the whole list.** It stands above the tiles, and
    `client:load` can start it while a long page is still arriving: until `DOMContentLoaded` the head line's marks on
    `<html>` hide the tiles the address rules out, those still to come too, and the island hides none and holds "Show
    more" back. An island that hid the tiles read so far and took the marks off left every later tile on screen,
    unfiltered (#710). An island that works on the page's own HTML below it waits the same way.
    `tests/site/variants-index.spec.ts` holds the parser halfway down the list and reads the tiles there and once the
    rest has come.
  - **The controls and the tiles agree at every moment of the arrival** (#730). A filter pressed while the list is
    still arriving writes the address's filters into the same marks (`markFiltersFromSearch`), so that the page's style
    hides at once what the press rules out, the tiles still to come too. Until the island renders the address's filters
    (`data-filters-live` on its root) its controls are the server's, "All" with every variant's count: wherever a mark
    hides tiles, the page's style hides those controls, their room kept, so that no control says what the tiles under it
    do not show ("All 635" stood over 45 trial tiles for 13 seconds on a slow line). `tests/site/variants-index.spec.ts`
    holds the list halfway and presses a filter, and holds the island's module back on a filtered address.
  - **A control that looks ready answers from the moment it is drawn** (#882). The server draws the chips and the list
    of areas seconds before the island's script has come on a slow line (a phone at 200 KB/s: the chips at 2.3s, the
    island at 5.8s), and a press then did nothing. Each control carries the query of the address its filter asks for
    (`data-filter-search`), and an inline line right after the island's markup (`EARLY_PRESS_LINE`,
    `keepPressesUntilTheIslandComes`) writes a press made before the island into the address and the marks: the tiles
    show the filter at once, the server's controls hide as on a filtered address, and the island comes with the
    filter chosen. As the island's own write does, the line writes nothing once Back has put another page's address in
    the bar before the router swaps that page in (#892: a tap then wrote `?origin=trial` over an entry's
    `?variant=`). A link to the filter's address was not taken: the tiles are filtered by script alone, so with no
    script a link reloads the same whole list, and with script it reloads the page on a slow line where the line answers
    at once. `tests/site/variants-early-press.spec.ts` holds the island's module back and presses Trial, and picks an
    area.
- **A to Z**: pills of one letter (44px wide) link to the groups of the letters that have a name, then each letter as a
  heading (the 30px step) over its names in columns that read down. A column is in order: the first holds the group's
  first names down to its last row and the next goes on with the name after it, so that a reader who knows a name
  and runs a finger down a column finds the alphabet. The width of the list gives the columns, not the window's: one
  below 55rem, three from it (17rem a column, 32px between two).
  - **A column is a list of its own, so that a row is as high as its own words need.** A name that wraps (its area
    drops under it) makes its own row taller and never its neighbours' (the review's H2-10: one grid shared its row
    tracks, and 33 of the 50 rows of 70px at 1280 stood so for a neighbour's wrap, among 45px rows).
    `features/indexes/a-to-z.ts` splits a group's names, in their order, into at most three lists, as even as they can
    be with the longer first (7 names stand 3, 2, 2) and none empty; the names are never CSS columns and never one grid
    with `grid-auto-flow: column`. Below 55rem the lists stand one after another, which reads as one column.
  - **Why not CSS columns:** WebKit's scroll to a link and to the focus ignores where a CSS column breaks, so a link of
    the second column was left under the top bar, out of reach of a finger and of a key (#37). A list keeps each link
    where the browser can find it, and the markup is in the order of the columns, so Tab goes down the first column,
    then the second.
  - **A rule ends where its row ends:** the link carries the hairline and fills its row, so that the row's whole height
    is the target. The hairlines of two columns meet only where their rows happen to be as high as one another, and
    need not.
  - A row is one link, the whole row its target: an entry's name in white with its area at the end, another name in
    the second grey with an arrow and the entry it points to ("slide-over", then Drawer). The Atlas index links to it
    with its white "Browse all entries" pill ("The opening of a front door"). `tests/site/a-to-z.spec.ts` reads the
    largest group down each column at 390, 768 and 1280, holds a row's height to its own words (no row is taller for a
    neighbour's wrap, and one-line rows are all one height) and every link to its row's bottom.

## The opening of a front door

The home page (`/`) and the Atlas index (`/atlas`) are the pages a reader meets first. Each stands in the frame at the
whole width, like a decision (`components/SiteLayout.astro`, frame `whole-width`: no page tree beside it, which the menu
below 64rem still holds), and opens as the decision page, the system page and the systems' index do, with the shared opening
of `features/page-opening/page-opening.css`, set in the middle. Blume's own page at each address stays in the build, so that
the page's Markdown copy, its search record and its line in `llms.txt` are written; the route outranks it and renders the
same tag (`<HomePage />`, `<AtlasAreas />`), so that the copy and the page cannot say different things.

- **The opening** holds, from the top: where the page has a section to name, the eyebrow ("Atlas"; 14px, the second grey);
  the page's one headline (the doc title step, the display step from 64rem, at most 880px wide); one sentence (17px, the
  second grey, at the measure, balanced with `text-wrap: balance` so that no last line is a word or two: a centred lead is
  always balanced); a line of facts (14px, the third grey, a dot between facts, and no dot at either end of a line: four
  facts or more stand one to a line below 40rem and have no dot, since a centred line that wraps would start its second
  line with one; `tests/site/frame-fit.spec.ts`); the search field, where the page has
  one; and the page's actions, pills 12px apart in a row in the middle, **one white pill at most**.
- **The search field** (`features/page-opening/SearchField.astro`, shared by the home page and the "Page not found" page):
  a button in the shape of a field that says what the search dialog's own field says and opens that dialog, by the mouse,
  by Enter and Space, and by a tap. On the home page it stands 32px under the facts, in the middle, at most 36rem wide (the
  whole column on a phone), on the third surface, with the pills 24px under it (`features/home/home.css` says where it
  stands; the field's look is its own style sheet). It is no white control.
- **The order of the home page** is the headline, the lead, the facts, the field, the pills, the worked example (40px
  under the pills, the last block of the opening), the stage ("Home's parts", 48px under the example), the section "Atlas"
  (its heading, the one paragraph that leads into its rows, then the rows), the section "Decisions" and the panel for
  agents.
- **The worked example** (#483, the owner's choice B of 2026-11-30) shows what the field does before a reader types: the
  label "For example" (14px, the third grey), a description in straight quotes (17px, the second grey), the name it returns
  (22px, weight 500) and the still of one of the entry's variants, shown whole, in the box with the image outline, as wide
  as the field (36rem at most). The description is the entry's own first `describedAs` phrase and the name its title, read
  from the catalog; the page writes out the label alone. **Each visit shows another example** (#1157, the owner,
  2026-12-31): an inline script right after the example's markup picks one of the 24 variants of
  `WORKED_EXAMPLE_VARIANT_IDS` (`features/home/home-view.ts`) before the first paint, on a load and on a return by a link
  (`features/home/random-example.ts`). A variant is on the list because a person saw that its still, at the example's
  width, shows what the phrase says: most stills are sheets of states whose text is too small there. The first of the list
  is what the server draws, for a reader with no script and for the page's Markdown copy. The list stands as JSON before the
  example's markup and the script after it is short, so that a slow line, which brings the page in parts, does not show the
  first example before the picked one; and the still is lazy until the script has written the picked address, so that a
  visit pays for one still (two only where the line stops in the few hundred bytes between the picture and the script's end). The whole example is one link, to the entry opened on that variant: the name is the link's
  words, its box
  spans the four rows (a subgrid), so that the keyboard's ring surrounds all of it, and its stretched `::after` takes the
  press. The still's alternative text is empty, since the name says what it is. A variant that is not
  published, or has no still, is left out, and with none left the example is not drawn.
- **The panel for agents** closes the home page: a panel on the first surface with a 1px `--line` border and the panel
  radius, 64px under the decisions, holding the heading "For agents" (the page's own title, `ABOUT_PAGES` of `lib/site.ts`),
  one sentence of what the page offers an agent (balanced, as a centred line is) and a dark pill of the same words to
  `/agents`, all set in the middle. The page keeps its one white control in the opening.
- **The facts come from the catalog**: how many entries in how many areas, how many variants, how many decisions. No number
  is written out. With nothing published the facts go, and so does every pill that would lead to an empty place (each asks
  `isLive`); the page says "Nothing is published yet." in the place of its lists.
- **The main action** is the white pill ("The pill"): "Browse the Atlas" on the home page, "Browse all entries" (the A to Z
  index) on the Atlas, which no longer has the link at the foot of its list. A second pill beside it is dark grey ("See
  every variant"). Home says what the site is for in its headline, never the site's name alone: the tab says the name.
- **Home's words say the purpose** (`PRODUCT_GOAL.md`, "The purpose", #797). The headline is the question of a person
  who has seen a thing and cannot name it ("What is that thing called?"), and the lead says what they do here, to every
  visitor and never "for developers": describe the thing in their own words and find the name to give a coding agent.
  The lead is the site's sentence (`SITE_DESCRIPTION` of `lib/site.ts`), so the page, its description, its card and
  `llms.txt` say the same words (`features/home/home-view.test.ts`, `tests/site/home.spec.ts`). It was chosen from
  three candidates drawn at 390, 768 and 1280px: the headline stands on one line at 768 and 1280px and on two balanced
  lines at 390px, and the lead ends no line on a lone "a".
- **The picture is made of the site's own material**: the recorded stills of variants (`variants/<entry>/<variant>.png`),
  never another site's picture and never text laid over a picture. A still is a picture and loads nothing of another page's
  specimen. It stands in a tile, as the Variants index draws it: the still on the second surface (`--s2`) in
  the media corners (`--r-media`) with the image outline ("Image outline"), the entry's name and the variant's under it
  as two lines ("The index pages"), then the area, origin and platform (14px, the second grey); the whole tile is one
  link that opens the entry on that variant. The Variants index shows the still whole, the Atlas the centre of it ("A
  still in a tile"). The tile's picture is no control, and its alternative text is empty, since the
  link's words name it. The first pictures, the ones in the first screen, load at once; the others as the page scrolls.
  - **The home page** is the exception: its main picture is a piece that runs, the stage "Try the parts" ("Home's parts"),
    and it holds one still, the worked example's, which shows one answer of the field and loads at once. A recorded window
    scaled to a third showed nothing of what the parts do, so no still stands for the stage.
  - **The Atlas** shows one tile for each live area, in the Atlas's order, then a tile for Systems while a system is
    published, in a twelve-column balanced-row grid (`features/indexes/atlas-view.ts`, `atlas.css`) so no trailing tile
    stands alone as an orphan: one across on a phone, rows of 2 and 3 from 40rem (13 areas and Systems stand 2, 3, 3, 3
    and 3), and rows of 3 and 4 from 64rem (3, 3, 4 and 4), keeping the first rows wider and every still within its scale
    bounds. Its picture is the still of the variant that
    carries `areaCover` (one mark for each live area, chosen by looking at the stills), shown as the part of it that
    `areaCrop` boxes, in the box with the image outline ("A still in a tile"); where an area has no mark, the first wide
    still of the entry that has the most variants (a rule over the catalog, never a list of names, so that a new entry
    is considered at once), shown whole. The tile holds the picture, the area's name as the link (22px, weight 500), the
    number of entries (14px, the third grey) and the area's sentence (17px, the second grey, at the measure). The link's
    box is the whole tile, so that the keyboard's ring and the pointer's answer surround all of it ("Feedback: hover,
    press and focus").
  - **Systems** is the twelfth area of the design: it holds system pages and not entries, so its tile links `/systems`
    (the top bar's own link to the section) and counts systems ("8 systems", the count the systems' index gives itself),
    while the facts still count the areas that hold entries. Its picture is the part of the still of `color-token--accent`
    (`SYSTEMS_COVER_VARIANT_ID`) that the variant's `areaCrop` boxes: a token's three tiers written out (a primitive, the
    semantic token that points at it, the component token that asks for that), how a design system names what it hands
    a team, on the dark ground of every tile. The variant carries no `areaCover`, since its entry stands in Colour, whose
    cover stays, and its crop is held to the rules of every cover (`area-cover-crops.test.ts`). It was the light shopping
    form of `design-tokens--sets`, the one white picture of the grid and nothing of a system (#814, the reviews'
    `pr747-dr-102`, `pr747-wd-101`). Its title shares no name with another page's (#482).
- **The reading paths** stand under the Atlas's tiles, before its decisions, under the heading "Reading paths" and one
  sentence: four jobs, each a heading (22px, weight 500) with the number of its entries and its entries in order, as an
  ordered list of rows (#487). A row is the step's number (14px, the third grey, no part of the link) and the entry's name
  as its link (17px, weight 500, underlined); the link's `::after` makes the whole row its target, 45px high, and a row is
  lit under the keyboard and a hovering pointer as a row of "Link rows" is, with its rules inset to the words. The paths
  stand one under another on a phone, two across from 48rem and four from 80rem. They are a typed table of entry ids
  (`READING_PATHS` of `features/indexes/reading-paths.ts`), each found through the catalog: an entry not published is left
  out and the rest numbered without a gap, and a path left with fewer than three is not drawn. The Atlas's Markdown copy
  lists them as numbered lists.
- **An area is a name, a sentence and a count** wherever a list shows one: the home page's "Atlas" list (rows, in two
  columns from 48rem: "Link rows"), the Atlas's tiles and the lead of the area's own index page. The sentence is
  `AREA_DESCRIPTIONS` of `lib/schemas.ts`, written once in the site's own words, and each area's index page says the same
  sentence as its `description` (`lib/area-descriptions.test.ts` fails when one differs, when an area has none and when two
  share one). The count stands as "127 entries", never as "Atlas · 127 entries".
- **The decisions are found from both pages**: a "Decisions" section under the areas lists the newest three decisions as
  rows (the question as the link, its sentence, then its day and what it compares and checks), and an "All decisions" pill
  under them while there are more. No section stands while no decision is published. An entry page links the decisions that
  compare it ("The entry page").
- **Proof.** `tests/site/front-doors.spec.ts` opens both pages at 390, 768 and 1280px and holds the headline and its step,
  the one white pill, the worked example, the stage and the panel for agents on the home page, the stills, the Systems
  tile and the reading paths on the Atlas, the sentence of each area, the link to the decision and the page's width;
  `tests/site/shell.spec.ts` counts the white controls of every page of the build; `features/home/home-view.test.ts` and
  `features/indexes/atlas-view.test.ts` hold what the catalog gives each page.

## Home's parts

The stage of the home page (`features/home/HomeParts.astro`): a piece of the home page's own that runs under the opening, so
that the first screen of the site shows parts working and not a picture of them. It is plain markup with native controls
and one small script. It is no specimen: it loads nothing from `specimens/` and no React, and a specimen's code stays
on the page of its own entry ("Each page loads the code of its own specimen only").

- **The form.** A made-up form of seed packets, "Seed packets" (nothing of a real product), in a panel on the first surface
  (`--s1`) with a 1px `--line` border and the panel radius (`--r-panel`). Its six parts stand in two columns from 40rem and
  in one on a phone: a Segmented control (Packet size: Small, Medium, Large), a Stepper (How many, 1 to 9), a Slider
  (Water per week), a Switch (Reminders), a Checkbox (Gift note) and a Progress bar ("n of 5 parts tried"). Each part is
  a block: the form's own label at the left, the part's name in the Atlas at the right as a link to its entry (14px, the
  third grey and underlined, white while the part is the one named; a target 40px high and wide with a mouse, 44px with a
  finger, its words at the end), and the control under them.
- **Names come from the entries.** A part's name, its one-sentence definition and its address are the entry's
  (`features/home/home-parts-view.ts` reads them from the catalog by entry id); the page writes out only the form's own
  words. A part whose entry is not published is not drawn, the Progress bar is not drawn while no other part is, and with
  no part published the stage is not drawn at all. The count says "n of m parts tried" for the m parts that are drawn.
- **The caption** stands under the parts, over a 1px `--line` rule. It holds the intro, "Try the parts. Each one is named as
  you reach it.", and for each part its name (the 22px step) and its definition (17px, the second grey, at the measure),
  all in **one cell of a grid**: the tallest sets the height, the others are `visibility: hidden`, so that nothing moves
  as the caption changes. A part is reached by a mouse's pointer passing over it, by the keyboard's focus, by a press and
  by a tap; it is then marked `data-active` and its caption is the one that is drawn. The caption stays on the part last
  reached when the pointer leaves, so that it never blanks between two parts. Without a script it stays at the intro.
- **The count.** The Progress bar fills by the number of different other parts the reader has changed (`data-tried` on
  each), a part counting once however often it is changed, and its label says so in words.
- **Controls.** Every control is native and answers the mouse, the keyboard (Tab, the arrow keys, Space) and a finger: radio
  buttons, two buttons round an `output`, `input[type=range]`, `input[type=checkbox][role=switch]`, `input[type=checkbox]`
  and `progress`. The stepper's buttons are `disabled` at 1 and at 9, and the one that reaches its end hands the keyboard's
  place to the other. A radio, a switch and a checkbox are an `input` laid, unseen (`opacity: 0`), over the whole of its
  control, so that a press, a tap and a key land on the input itself and the target is 44 by 44px or more; the face beside
  it is what the reader sees, and the page's double focus ring is drawn on the face (`input:focus-visible ~ .home-face`).
- **State is never colour alone.** The chosen segment is lighter and underlined; the switch's knob moves from one end to the
  other, the track turns light and the word says "On" or "Off"; the checkbox holds a mark and says "Added" or "None"; a
  button at its end is dimmed and disabled; the bar is as long as the count and says it.
- **Tokens.** The panel and the controls take the site's greys: the track and the box `--s3`, the button and the lifted
  segment `--s4` and `--line-2`, marks and the knob `--fg-2`; no control is white (`tests/site/shell.spec.ts` counts the white
  controls of every page). The radii are `--r-card` for a track and `--r-media` for what stands on it: no control takes the
  pill's. Every margin, padding and gap is a step of the spacing scale, every size of type a step of the type scale and every
  time a duration of the theme.
- **Feedback.** A hover shows only under `@media (hover: hover)`; the press shade, `filter: brightness(var(--press-brightness))`,
  stands outside the motion block, and the stepper's buttons and the six part names (links to their entries, which
  answered a hover and nothing more while they were pressed, `pr251-mi-1`) take it from the theme's list of controls. The knob's
  slide, the caption's fade and the bar's fill stand under `prefers-reduced-motion: no-preference`; under reduced motion
  every state still shows.
- **Script.** One module, `features/home/home-parts.ts`, bundled for the home page alone, with its listeners on the
  document and all its state in the page's own marks (`data-active`, `data-tried`, the stepper's value and the bar's value),
  so that a stage that a swap of the client router brings is answered with no second call. Home's script grows by 4 KB at most,
  and its one image is the worked example's still ("The opening of a front door"). Where no script runs (`@media (scripting: none)`) the radios, the slider, the switch and the
  checkbox still work and the stepper and the count, which need it, are not drawn.
- **Proof.** `features/home/home-parts-view.test.ts` holds what the catalog gives the stage, `features/home/home-parts.test.ts`
  the marking, the count and the stepper, `tests/site/home-parts.spec.ts` each part by mouse, by keyboard and by touch,
  the caption that moves nothing, the count, reduced motion and the page's width, and `tests/site/front-doors.spec.ts`
  the home page's order and that no sentence stands outside a heading.

## The system page's library

A system whose design a library builds in code introduces that library in a section of its own, after Tokens: on
`/systems/material-design`, MUI (#486; the owner's answer A4). The section's words, the parts of the library's theme and the
ids of its rebuilt screens are a typed table keyed by the system's id (`SYSTEM_LIBRARIES` of
`features/system/system-libraries.ts`), so that no other code names a system; a system with no row has no section and no
pill.

- **What it holds**: the section's pill in the page's navigation, its heading (the library's name) with the number of its
  screens, then what the library is and its theming in the two columns of the overview ("What MUI is", "Theming and
  tokens"), the parts of its theme as name cards (the tokens' cards: `palette`, `typography`, `spacing`, `breakpoints`,
  `cssVariables`, `sx`), the screens rebuilt from its examples and the library's own pages.
- **The screens** are still tiles, each as a tile of the Variants index is drawn (`VariantTileLink.astro`: the still whole
  on the second surface with the image outline, the entry's name over the variant's, the meta line and the day), one
  link to the entry opened on that variant; one across on a phone, two from 40rem, four from 64rem. A screen whose variant
  is not published, or has no still, is left out. They are rebuilt on the site's own stack, so the page loads no MUI.
- **The library's own pages** are the system's `read` rows of the library's publisher (`MUI`), drawn as link rows (their
  kind, then "Look for"); the Read section keeps the rest and counts its own rows, so the weekly link check reads them
  with the system's other pages.
- **Pictures**: a system page holds no picture but the site's own stills of its rebuilt screens, and never a logo, an icon
  outside a button or another site's picture. `tests/site/systems.spec.ts` holds the seven other systems to none and
  Material Design to the four stills it names.
- **Proof.** `features/system/system-view.test.ts` and `system-markdown.test.ts` hold the section, its screens and the
  split of the sources; `features/system/system-libraries.test.ts` fails when a screen names no published variant with a
  still; `tests/site/systems.spec.ts` opens the page.

## The "Page not found" page

The page a host gives for an address the site does not have (`pages/404.astro`, `features/not-found/`) stands in the
site's frame at the whole width: the same top bar and footer, no page tree beside it, and its own first heading. The
answer is 404, the tab reads "Page not found - Design World" and a search engine is told not to list it. It is a front
door for a reader who is lost, so it offers two ways on, a search and the sections, and nothing else: no list of areas
(the home page's "Pattern library" is gone from it) and no white control, since it has no main action of its own.

- **The opening** is the one the decision page and the systems' index share (`features/page-opening/page-opening.css`),
  set in the middle: "404" (the kicker, 14px, the second grey), "Page not found" as the page's one headline (the doc
  title step, the display step from 64rem) and a lead (17px, the second grey, at the measure): "The address may have
  changed when a page was renamed or moved. Search for what you were looking for."
- **The search field** stands 32px under the opening, in the middle. It is a button (`pill`, `type="button"`), not a
  text field: a press, Enter or Space, or a tap opens the site's search dialog, which Blume draws in the top bar, by
  pressing Blume's own search button (`features/page-opening/SearchField.astro` and `search-opener.ts`, one listener on the
  document, so it works after a move by the client router too; the home page uses the same field). It takes the pill's shape and size (36px high, 44px on a touch screen,
  fully round) and adds what sets it apart, as the top bar's field does: the third surface (`--s3`) for its ground, the
  second grey for its words, weight 400, left-aligned, at most 36rem wide (the column between the page's sides on a
  phone). From its start: a magnifier (18px), the words the dialog's own field asks, "Search or describe a UI"
  (`SEARCH_PROMPT` of `lib/site.ts`), and at its end the key that opens the dialog (13px, `--fg-3`, plain text: ⌘K, or
  Ctrl K where Blume's script wrote that chord into its button's tooltip mark, the one place the platform is read). A
  finger has no key, so the hint is gone where the main pointer is coarse. Under a pointer that hovers the ground is
  the fourth surface (`--s4`), the words white and the hint the second grey, since the third grey is not read on that
  ground. Its name is its words (a name that holds the visible words, so that voice control can say them), and it
  names its shortcuts (`aria-keyshortcuts`). Where no script runs it would look as if it answered and would not, so it
  is not drawn (`scripting: none`) and the pills stay.
- **The sections** stand 32px under the field: the words "Start from a section." (17px, the second grey: a sentence is read at the reading step; they name
  the step the pills lead to, and stand only above a row that holds a pill), 12px lower the pills, one for each
  section that is live (`browseSections` of `lib/site.ts`, which asks `isLive`, in the top bar's order: the footer's
  Browse column, so About, whose pages the footer lists, has none), 12px apart. They are the dark pill of "The pill"; a
  section with nothing published has none. On a phone they stand two to a row, each half the column wide (165px at
  390), so that no pill is alone in a row; an odd one out takes the whole row. From 40rem they are a row that wraps,
  in the middle.
- **Room.** 32px above the opening's own 32px and 64px under the last row, before the footer.
- **Proof.** `features/not-found/not-found-view.test.ts` and `features/page-opening/search-opener.test.ts` hold the words, the
  pills and the opener; `tests/site/not-found.spec.ts` opens a missing address at 390, 768 and 1280px and holds the answer, the one
  headline, the search field by mouse, keyboard and touch, the pills against the footer's Browse column, their two to a row on a phone, that every
  link answers 200, no white control and no sideways scroll; `tests/site/page-sides.spec.ts` holds the field's
  place on a phone, and `tests/site/touch.spec.ts` the 44px targets.

## Social cards

A link to the site shows a card: the page's title and, under it, one sentence (`/og/<page>.png`, which Blume draws at
build time, with `SITE_URL` set). A sentence longer than 140 characters is cut at the last whole word before the 140th
and ends with "…" (`truncate` of Blume's `src/og/card.ts`, as the repository's patch has it: Blume itself cut inside a
word), so a front door's sentence is written to fit whole.

- **The sentence fits.** The site's sentence (`SITE_DESCRIPTION` of `lib/site.ts`, the card's subtitle where a page has
  none, and the line under the site's name in `llms.txt`), which is also the home page's lead, and the Atlas index's
  description are each at most 139 characters, so that Blume has nothing to cut. `social-cards.test.ts` holds them.
- **Every page has a card with its own sentence, and its head names it.** Blume draws the card of a content page from
  the page's own sentence, and the card of a page it finds under `pages/` from the site's one subtitle (such a page has
  no frontmatter to read). Every page of `pages/` that a search engine may list stands in for a content page at the
  same address (the two front doors, `/decisions`, `/exhibitions`, `/systems`, `/variants`, A to Z, and each decision,
  exhibition and system), so the patch of Blume's card endpoint (`scripts/patches/blume@2.3.2.patch`) has such a page
  take that content page's title and sentence: 17 pages showed "A Z" or "Decisions" over the site's subtitle, and their
  heads named no card at all (#535). Blume's layout writes the head of a card (`og:image`, its size, `og:url`, the
  canonical link, `twitter:card` "summary_large_image") only on its own pages, so `components/SiteLayout.astro` names
  them for every page of `pages/` that may be listed (`socialCardOf`), and the "Page not found" page names neither.
  `tests/site/agents-files.spec.ts` reads every page of the hosted build's sitemap for its card, its file and its own
  address, and `scripts/patches/blume-patch.test.ts` the card endpoint's titles and sentences.
- **No mark.** A card has nothing at its top left (`seo.og.logo: false` in `blume.config.ts`): the site has no mark of
  its own (the top bar names it in words), and Blume's stand-in, a tile of the accent with the site's initial in white,
  drew a blank white square on the site's white accent, the brightest shape of every card (the reviews' `pr549-wd-101`,
  `pr549-dr-101`, `pr549-mi-101`, `pr564-wd-104`, `pr564-mi-106`). `blume-config.test.ts` draws a card with the
  configuration and reads that square.
- **One measure for the sentence.** A card's sentence stands at most 680px wide (`DESCRIPTION_MEASURE` of Blume's
  `src/og/card.ts`, as the patch has it: about 50 characters of the 30px text). Blume set it at 900px and balanced its
  lines, so a sentence of two lines (100 to 128 characters: `/decisions`, the home page) ran 62 characters to a line,
  nearly the card's width, while a sentence of three balanced to about 47 (the review's `pr564-vl-102`). A sentence of
  140 characters still takes three lines. `scripts/patches/blume-patch.test.ts` draws three cards and reads where their ink
  ends.
- **A cut sentence ends on a whole word.** An entry's definition is often longer than 140 characters (the entry's own
  `description` is its card's sentence), and its card shows it up to the last whole word, with "…": "… content and
  the…", never "… and the s…". `social-cards.test.ts` cuts every page's description with Blume's `truncate` and fails
  on a sentence that stops inside a word.
- **A change to how a card is drawn draws every card again.** Blume keeps the cards it has drawn in
  `node_modules/.cache/blume/og`, which Vercel restores from the build before, under a key of the card's words, fonts and
  colours and a version. Blume's version alone missed the patch's change of `truncate`, and production kept the cards
  cut inside a word (#494). The patch makes that version Blume's version and a digest of every file of Blume's `src/`
  (`getOgCardVersion`), the code the card endpoint compiles: the card's layout in `src/og/` and what it imports, such as
  `src/theme/palette.ts`. A patch of any of them gives every card a new key, and the next build draws them all again
  (512 cards took about 2 seconds more than reusing them); a build that changes none of them takes its cards from the
  cache. `scripts/patches/blume-patch.test.ts` fails when the key does not follow those files. The key holds the card's options
  too, so a change of the configuration's card (`seo.og`, such as its `logo`) draws every card again as well.

## The site's icon

Every page's head names Blume's mark as the site's icon, written into the link's address: black dots for a light
browser and white ones for a dark one, chosen by the colour scheme. A client that reads no colour scheme takes one
picture alone, so that picture stands on a plate of its own.

- **`/favicon.ico` reads on a light and on a dark ground.** It is one picture of 48 by 48px: the head's white mark, every
  pixel of it, in the middle of a black disc (the site's ground, `--bg`), its corners empty
  (`features/site-icon/site-icon.ts`, made at build time: the project keeps no picture file). Before, it was the head's
  black mark on nothing, which all but vanished on a dark tab strip (the reviews' `pr564-dr-102`, `pr564-wd-105`,
  `pr564-mi-104`). 48px is the size Google asks of a favicon, and it holds the 32px mark as it is, with no pixel
  resampled. `features/site-icon/site-icon.test.ts` lays the picture on a white and on a dark strip and wants 4.5:1 at
  least between the middle dot and the disc; `tests/site/agents-files.spec.ts` reads the built file.
- A new icon a client takes without a colour scheme (an apple-touch icon, an icon of `public/`) stands on a plate the
  same way, or carries a ground of its own.

## The entry page

An entry page uses Blume's `wide` mode (sidebar and title, no contents column). From the top: the entry's name (the
documentation title step), its one-sentence definition (17px, white, at the measure), then the first screen (below),
which holds what the entry is used for and its checks. Under the first screen, in one block: "Also called" with the
other names as plain text (each name one unit: a line breaks between names, and inside one only when the name is wider than the column), "Kinds" with the kinds or values its sources name, set the same way ("The site's words", a name leads to one thing), "In design systems" with
what each design system the site introduces calls the thing, each name a row (the name, which leads with the arrow of an outside link to that system's
own page for the thing, and the system's name in the second grey; the whole row is the target, as in "Not the same
as"; the entry's Markdown copy lists the same rows, each name linked to its page, so that the search and an agent hold
them too, #828; then, for an entry looked for in every system the inventory reads whole, a row for each such system
that has no equivalent, the system's name and "No equivalent" in the second grey, with no link, as the copy says it:
#833, `features/entry/entry-view.test.ts` and `tests/site/entry-page.spec.ts`), "Not the same as" with
one to three near entries, each a row (its title, which leads to the entry, and its difference in a few words; the
whole row is the target), and the page's actions at the right ("Copy page", a dark grey pill, and a "Report a
problem" link). The facts stand under the first screen because their length is not bounded (up to five names and
three rows), and the specimen must start high on a phone whatever they are. A label stands 4px from its own words
and at least twice that from the pair above it (24px), so that a pair reads as one thing. Then the section Variants (one row per
variant: its name linking to `?variant=<id>`, its credit, why it was kept), then the sections Read and See (left out
when empty), each under a 26px heading with its count beside it. The sections' rules go to the column's right edge,
the edge of the first screen and of the pager; the words in a row stop at the measure. There is no Check section: the
checks stand once, on the first screen, all of them. What the entry is used for is set there, under its label "Used
for" (14px, the second grey), at the reading step (17px) in the text colour: 2 to 4 sentences of 200 to 400
characters (`DW1112`).

- "Not the same as" stands under the first screen, with the other names, and every entry fills it: one to three near
  entries. Decided on 2026-12-10 (#489): the design review of 2026-11-29 (D15) put it directly under the definition,
  and it moved below the first screen so that the stage starts at 560px or above on a 390 by 844 phone for every entry,
  whatever the length of the facts ("The first screen", `entry-layout.spec.ts`); the audit of version 1 kept that
  place. What it lost was filled instead: 51 entries had no near entry (#489) and 17 named four or five (#638), and
  `lib/near-entries.test.ts` fails on an entry with none or with more than three. A near entry is the one a
  reader most likely takes for this one (a sibling of the area, a part, the thing it is mixed up with, a name that
  sounds alike); a looser neighbour stands in the entry's own text, not in the list. Its difference says first what the
  near thing is, then what this one is.
- A source's line under Read or See ("Look for") names what the reader finds on that page: a section, a rule, a figure,
  a list, a table or an example, in the site's own words, with a heading or a name or two in quotes at most. A line
  that names only a heading ("the heading "Button Pattern" and the text under it", or the bare "the heading "Frutiger
  Aero"") gives the reader the page's title and no fact to check there: 157 lines on 65 entry pages had that form in
  version 1 (#595, from the findings `pr561-wd-101` and `pr561-mi-103`), and 16 lines on 14 more had the bare form (#967,
  `v1-vl-300`). `lib/read-lines.test.ts` fails on one in an entry, a decision, an exhibition or a
  system. The line is written with the source open and shares no run of six words with it ("The site's words").
- An entry whose variants a decision compares has a section Decisions below its Variants and above Read
  (`features/entry/EntryDecisions.astro`), so that a reader of the entry finds the page that helps them choose
  between its variants. It is a section with its count ("1 decision", "2 decisions"). A row is one decision: its
  title (22px, weight 500, the one link of the row, an `h3`) and under it the decision's one sentence (17px, `--fg-2`,
  at most the measure, `text-wrap: pretty`). The link's `::after` is stretched over the row, so the whole row is the
  target (44px on a touch screen), as a near entry's row is; under a pointer the sentence brightens with the title,
  and a tap leaves nothing lit. The rows come from the catalog (`backlinksOf`, in the order of its decisions) and
  their addresses are the decisions' own, never written out. An entry that no decision compares has no such section,
  no heading and no count, and its Markdown copy has no `## Decisions` block (the copy lists the same rows between
  Variants and Read, each title linked by its absolute address, then its sentence).

### The first screen

- The stage, and with it what the entry is used for and the entry's checks, all of them, as a numbered list (a numeral
  is no control; a ring beside each check looked like one). Each item of `.first-screen-checks` is a two-column grid
  (`24px` numeral, `minmax(0, 1fr)` text) and wraps its whole prose — plain text and every inline `<code>` or
  `.code-punct` span — in one grid-item element (`.first-screen-check-text`) in column 2, so inline code never
  auto-places into the 24px numeral column (`features/entry/stage/SidePanel.tsx`, `tests/site/entry-layout.spec.ts`).
  The stage and the side column stand beside each other
  only where the page's column is at least 1156px wide: 872px for a stage that keeps 0.85 of a 1024px window (870.4px,
  and a little more, so that no rounding takes it under), 260px for
  the side column and 24px between (a window of 1516px beside the entry page's sidebar, 1220px on a decision page,
  which has none). The page's column is what is asked, not the window (a container query on the first screen's
  frame). Narrower, the stage takes the whole column and Used for and the checks stand under it, side by side from a
  column of 640px. Nothing on the first screen is fixed to the screen. The words are the entry's, whichever variant is
  on the stage, so nothing in the column moves at a switch. A decision's first screen has the checks only: it is no
  thing with a use, and the entries it compares say theirs lower on the page.
- On a phone the stage comes straight after the definition: at 390 by 844 the stage's view starts no lower than 560px
  for every entry, so that at least 284px of it, a third of the window, is on the first screen. That is why the facts
  (other names, near entries) and the page's actions stand under the first screen: their length is not bounded, and
  the definition's is bounded by the measure (five lines at most). A device with a touch screen puts the label's
  strip (60px) at the top of the view; the strip counts in the 560px. The five lines are measured: at 390 px
  `entry-layout.spec.ts` counts the lines of every entry's definition and fails on a sixth. A definition of about 200
  characters fits; one of 233 or 241 took six lines in every engine (`pr551-mi-104`), so a longer one is cut to the
  one fact that tells the thing apart, and the rest goes to Used for.
- The stage is as wide as the page's column allows and is never drawn smaller than 0.85 of its window, so a
  specimen's text is read in place. Without a touch screen at 1280 by 800 the stage is 936px wide (0.914 of its
  window), its view starts at 304px (the bar above it is 40px, as high as a pill) and is 527px high: the whole stage
  is in the first screen from 831px high, and at 720px high the top 79% of it is. The page scrolls to the rest: the first screen is not narrowed to fit a short
  window, since a narrower stage would draw the specimen's text smaller. Under a coarse primary pointer (a tablet) the
  window is not scaled and keeps its height at any width: the view is 636px high (the 576px window under the label's
  strip), and the whole stage is in the first screen from 977px high at 768 wide. These figures are of the Drawer's
  definition set in two lines. It stands at the edge between two lines and three (132 letters in 512px), and the letters
  of a Linux runner, a little wider than a laptop's, set it in three: the stage then stands 28px lower and every height
  above is 28px more. The tests of the first screen (`first-screen.spec.ts`, `touch-laptop.spec.ts`,
  `touch-tablet.spec.ts`) add the lines beyond two that the machine sets (`definitionExtraPx` of
  `tests/site/entry-definition.ts`).
- A mobile variant's 390 by 844 window is 844px high at any width (904px under a touch screen's label strip), and
  stands in the middle of the stage at its own size, which the scale of a fine primary pointer leaves and a tablet lays
  out unscaled. The specimen runs on below the first screen; the layout does not shrink it to fit.
- The sections below the first screen (Variants, Read, See) go to the column's right edge, as the first screen does;
  the words in their rows keep the measure, whatever the width of the first screen.
- When the page's script does not come, and from the start where scripts are off, one line above the first screen says
  so: its controls look as if they answered. It asks the reader to load the page again. A specimen's own page says the same of itself.
- Every variant's still is in the page's HTML; `?variant=<id>` names the one shown, and one line
  of script in the head marks it before the first paint and selects its tab as soon as the tab is there. Without
  scripts, and for an unknown id, the page shows the first variant. Switching keeps the address in step without adding
  history.

### Rows, headings and rings in a specimen

What a specimen's rows, headings and introductions do when the window is narrow or a control is pressed. Held by
`tests/site/settings.spec.ts`, `dashboard.spec.ts`, `recurring-event.spec.ts`, `bulk-action-bar.spec.ts` and
`reading-progress.spec.ts`, with the measures of `tests/site/static-specimen-measures.ts`.

- **A row that cuts an item says so.** A row of tabs, chips or segments that does not fit scrolls inside its own box,
  fades its end edge (with end padding as wide as the fade) and shows one item half seen; a state card that shows "too
  many" shows that cut.
- **A mark placed from a row's end stands in a row that spans its list** (#876). A current page's dot, a count or a
  chevron placed from the row's right edge lies over the row's words when the row is only as wide as its words: the pill
  bar's Menu sheet set its rows as inline boxes inside their list items, and the dot 16px from the end of "Home" stood on
  its "e". The row spans the list, as the picture of the open sheet draws it, and its spec measures the mark's box
  against the words' box (`tests/site/floating-navbar.spec.ts`).
- **A heading that is pressed stays under the pointer.** Sections fold open independently, and an opened section changes
  only what lies below its heading.
- **A focus ring is never cut by a clipping ancestor.** A control that runs to an `overflow: hidden` edge draws its ring
  inside it (`outline-offset: -3px`), or the edge has the room.
- **A specimen's introduction is at most 38rem wide and at least 8px under its title.** A column of tracks ends at one
  x: the last column of the grid is as wide as its widest label, tabular.
- **A toolbar that swaps its content keeps its height:** the row is the same height in each of its states at 342, 390,
  768 and 1280px, and what stands under it moves by at most 1px when something is ticked, ticked more or cleared.
- **A band that says a page is finished reads the count:** it says "complete" only when every block is read, and
  otherwise says how many are unread.

### The stage

- A bar on top: the variants as tabs (Left, Right, Home and End move between them, once while a key is held; with a
  modifier they are the browser's), "Accessibility tree" (the committed tree in
  place of the specimen), "Open in a new tab" (the specimen page) and "All variants" (the Variants index, `/variants`:
  the design review's D6, #488). The selected tab is the raised segment with a
  white line under its name, as the top bar marks the current section. The tab of the variant that a trial's product
  chose carries the word "Chosen" after its name, in the label's step and the second grey, and every tab of a trial is
  described for assistive technology by its choice ("Chosen in the product", "Not chosen in the product", "No choice
  was recorded"), which the variant's Markdown copy (`Choice:`) and JSON file (`choice`) say too (#479;
  `trialChoiceOf` of `features/variant-files/variant-record.ts`). Tabs that do not fit the stage's width stay in
  one row that scrolls sideways inside its own track, and never wrap or widen the page ("Text and controls fit a
  phone"). The stage has no caption: the variant's credit and why it was kept are in its row of Variants, once.
- **A track of tabs that do not fit says that it scrolls, and how far.** Each end of the track that holds tabs out of
  sight has a step: a small pill in the capsule, over the track's end, with a chevron towards those tabs and their
  number on it, named after it (`Show 3 later variants`, `Show 1 earlier variant`: the digit is in the name). The number
  counts the tabs a reader cannot read whole: the one the edge cuts, those past it and those under the step. A step is
  as high as a tab (32px, with a 40px press through its `::after` under a mouse; 44px each way on a touch screen), and
  draws only on a side that holds tabs. A press on it takes the row a page on (the first tab out of sight becomes the
  first clear one), and never switches the stage. Out of sight means one thing for the number and the press, the
  step's own box or the edge (`tabsOutOfSight`, `scrollLeftForStep`): a press that chose its tab by the 56px a revealed
  tab keeps brought in a tab the number did not count, and the bulk action bar's step at 768px said 3 before a press and
  3 after it (#1066). The steps follow the tab list in the Tab order, so that a keyboard
  reader can look at the other tabs without switching the stage (the arrow keys of the tab list select as they move); a
  step that goes, because the end of the row is reached, hands its focus to the selected tab when that tab lies whole
  in the track and clear of the step that remains, and else to the step at the other end of the track, which is in sight
  and takes the reader back (`focusAfterStepGone`), so that the focus is never lost to the page and never left on a tab
  that nobody can see (the review of #244, `pr244-mi-1`: after three presses of "Show 7 later variants" the selected tab
  lay 1331px left of the track and the row did not move). The row fades into the capsule's ground at an end that holds tabs, over `--space-56`, the room a step
  takes: a tab brought into view stops that far from the edge (`TAB_REVEAL_MARGIN_PX`), and so does the track's
  `scroll-padding`. The fades are the track's own sticky first and last items, tied to its scroll by the browser (a
  scroll timeline, "Focus and motion"): the start's comes in over the first 16px the row moves, the end's goes over the
  last 16px, before a tab's words reach the edge, so that under a wheel or a finger no frame shows a tab cut with no
  fade (#611; a script's marks drew them a frame late). The steps keep the script's marks, since they count the tabs, and
  a step comes in with its number from its first frame: the number is drawn before the mark that shows the step (#645:
  the earlier step said "0" for a frame when the row first moved; `features/entry/stage/StageBar.test.tsx`). A count alone could not be pressed and an arrow alone does not say how far, so the step is both. It
  stands over the track and takes no width from it: a step that took width as it appeared would change which tabs are out
  of sight, and flicker at the boundary. A wheel over the track that runs up and down moves it sideways while it can still
  move that way, so that a mouse with no sideways wheel reaches the tabs; at its ends, for a wheel that runs along the
  row (the browser moves that by itself) and for a pinch it is the page's, so that a reader is never held by the row.
  The steps ease in and out over `--dur-hint`, only under `prefers-reduced-motion: no-preference`; under
  reduced motion they are states. The fades follow the scroll itself, for every reader. `tests/site/stage.spec.ts` reads the number against the tabs, a wheel in the middle and
  at the end, the keyboard through every page of tabs to the end, the 40px and 44px targets, the easing and the presses
  of the later step (the bulk action bar's at 768px under a mouse says 3, then 1, and goes at the row's end: #1066,
  #1117); `features/entry/stage/tab-scroll.test.ts` holds the arithmetic.
- **The tools keep one place.** "Accessibility tree", "Open in a new tab" and "All variants" stand at the bar's right
  edge, in the tabs' row, from a stage 640px wide (the width where Used for stands beside the checks); the tabs shrink
  and scroll in what is left. Under 640px they are one row of their own under the tabs, at the left. "All variants" is
  a square pill at every width (a grid of four tiles, a mouse's 40px, a finger's 44px), named by its words, which
  assistive technology reads and a resting pointer shows (`title`): under 640px the row of tools holds one more pill of
  that size and no more (in that row the tools stand 8px in from their sides and 6px apart, so that the three stay one
  row on a phone of 360px), and a third row would take a phone's stage under 560px; beside the tabs, its words would take
  75px from them, and the Modal's three tabs, which fit the 936px stage of a 1280px window, would scroll (#488). The rule asks the stage's width
  and never the number of tabs: a bar that set the tools beside the tabs while they fit and under them when they did not
  moved the stage's start by 76px from one entry to the next (the review's `pr184-wd-2`: three tabs at the right, six
  under). `tests/site/stage.spec.ts` stands entries of one, three, six and nine variants at 1280, 768 and 390px.
- The stage shows the variant's window: 1024 by 576 for web and desktop, 390 by 844 for mobile. Under a fine primary
  pointer (a mouse or a trackpad, also on a laptop with a touch screen) the window is scaled to the stage's width (never
  above 1, never below 0.85) and the stage takes the scaled height; otherwise, and where the stage is narrower than
  870.4px (0.85 of 1024px), the specimen lays out at the stage's own width, unscaled, so that no text of it is ever
  drawn under 0.85 of its size: a specimen's 13px text (the floor, "Specimens: feedback, motion and states") is drawn at 11px at the least. The scale follows the window.
- The still shows first, and the whole pattern is in it at every screen, never cropped: the one at the variant's
  window, or the one taken at a phone's stage (342 by 576) on a screen under 663px. The running specimen replaces it
  once its frame reports ready, fading in over 200ms where motion is welcome. **Two copies of the specimen never stand
  over each other.** In the scaled layout the still is the running specimen's own picture, so the specimen fades in over
  it and the still goes once the fade is over. Where the specimen lays out at the stage's own width (unscaled), the
  still is another layout at another scale: the window's picture drawn smaller, or a phone's that another engine wraps
  otherwise. There the specimen takes the still's place whole in the frame the still goes, with no fade (the review
  of #564, `pr564-mi-105`: at 768px the data grid's and the drawer's small desktop still lay under their larger running
  specimen for 300ms in three engines, and at 390px WebKit and Firefox doubled the words of the Chromium still). **No
  frame shows the view's empty ground between the two:** a specimen that faded in over the ground once the still had
  gone made every stage blink out and in on a phone's arrival (#696, `pr604-wd-101`). `tests/site/stage.spec.ts` films
  the arrival on its own timeline at 390, 768 and 1280px, and fails on a picture with the still gone and the specimen
  not yet whole. After 8 seconds without a
  ready frame: "Could not load", "Try again", "Open in a new tab"; only the time the stage is on the reader's screen counts, all of
  it together, so a tab opened in the background or a page opened further down never gives up, and a reader who looks
  away and back does not wait again. A button that goes once it is pressed ("Play", "Try again") leaves focus on the
  stage's view. For a
  reader who asked for reduced motion, a variant that moves by itself waits for "Play", each such variant for itself.
  While the accessibility tree shows, neither that notice nor "Play" lies over it.
- The view is a part of the specimen, and says so while more of the specimen lies below. Once the frame is ready the stage
  reads the running specimen's document (the frame is of the same origin) — and, where the document itself fits its
  window, the app screen's own scrolling `main` (`AppScreen`) — while either is taller than the window it shows, and not
  scrolled to its end, the view fades into its own ground (`--s2`) over its lowest `--space-64`, as a window onto
  something taller does (`data-more-below` on the view). The fade is a picture, over the frame and under the buttons, and
  takes no press. It is gone for a specimen that fits its window (neither its document nor an app screen's `main` scrolls
  past the view), once a reader inside has scrolled the specimen to its end, and under the accessibility tree, and it is
  not drawn before the frame is ready, since the still does not know the specimen's height. It eases in
  as the running specimen fades in over its still (`--dur-fade`, the same time) and out when the reader has scrolled to
  the end, where motion is welcome, and is a state under reduced motion. Its lowest 24px are the ground itself, so that
  words stand on it. A count of what lies below is not used: it is a number that changes with every state of the
  specimen, set over a picture. Nor is "Operate the specimen" moved to the cut: its place is the stage's keyboard stop
  and its strip. What stands at the cut is a sentence that is the same at every state of every specimen: a chevron and
  "Press the stage to scroll it", in the second grey at the label step, centred 8px above the view's foot, for a wheel
  over the stage scrolls the page until a press has let the reader in. It is a picture: no press, no focus, no stop of
  its own, and no screen reader reads it where it stands (`aria-hidden`); it is the description of "Operate the
  specimen" (`aria-describedby`) while the fade shows, so that the button's name stays what it was. It shows with the
  fade, gives its place to the label of "Operate the specimen" where that shows at the same place (under a pointer, and
  on the keyboard's focus), and is gone once the reader is inside, under the accessibility tree, and for a specimen that
  fits. On a touch screen the label stands in its strip at the top, so the two never meet. A fade that said "more" with
  nothing to say how to see it was the review's `pr189-wd-1`.
  `tests/site/stage-more-below.spec.ts` holds the mark against the frame's own document at 390, 768 and 1280px, the
  fade's size and its easing, the sentence (its place, its description, its one stop), and End and Home inside the
  specimen.
- **The fade marks only what a reader can scroll to.** An app screen that a modal drawer or dialog holds back (`inert`
  on the screen while the modal is open, `AppScreen`'s `inert`) has nothing more below: nobody scrolls it, and the
  view's fade lay over the dialog's foot and washed out its last buttons (the review of #562, `pr562-mi-102`: in the
  342px stage the cookie modal's Accept and the dialog of choices' Save choices stood in the fade). The stage reads the
  `inert` of a part inside the frame's body, never the root's own, which is the stage's hold on a page the reader has not
  entered; and it reads again whenever an `inert` attribute changes in the frame, since a modal that opens or shuts
  changes no size (`hasMoreBelow` and `useMoreBelow` of `features/entry/stage/`). Proof:
  `features/entry/stage/frame-scroll.test.ts`, `features/entry/stage/use-more-below.test.tsx` and
  `tests/site/stage-more-below.spec.ts` (the cookie modal's page at 390px: no fade while the dialog is open, the fade
  again once it is answered).
  **A layer pinned to the frame's foot is no more to scroll to either** (#653). A layer that no scroll of the page moves
  (`position: fixed`, as every popover and modal dialog of the top layer is, or `sticky` by its bottom edge: a docked
  notice, a panel fixed to the window's foot, an open sheet, a status bar, a popover that opens down into the foot)
  stood under the fade for good, on arrival, once the reader was in and at every scroll, and the fade and "Press the
  stage to scroll it" washed out its last row: the cookie bars' "Manage cookies" and "More options", each the only way
  to refuse, nearly vanished, the corner cards' buttons, the check answers panel's last line and Close link, the open
  bottom sheet's Parking row and the HUD settings' last rows dimmed (the reviews' `pr601-dr-101`, `pr601-mi-101`,
  `pr601-vl-101`, `pr601-wd-101`, `pr607-vl-101`, `pr631-dr-102`). So while a line of words or a control of such a
  layer lies in the fade's band (its 64px of the page, in the frame's own pixels where the frame is drawn scaled), the
  view has no fade and no words at its cut: the layer is the frame's foot, and the page that goes on behind it shows
  that it goes on. A layer that holds neither (a scrim, a box that only places a layer, an empty region for messages)
  holds nothing a fade could wash out, and a part the page hides or that has no box does not count, nor a part that a
  box of its layer clips out of the band: the HUD settings card, which scrolls inside itself and ended 360px above the
  foot of the phone's stage, kept the fade away with the rows its own scroll hid there, though the specimen went on
  2,400px below (#840; proof: the card's case in `features/entry/stage/pinned-layer.test.ts`, and
  `tests/site/stage-more-below.spec.ts` with the card and the menu open on a phone). The stage reads
  again whenever an element is added or taken away in the frame, an attribute other than `style` changes, a popover or a
  `<details>` toggles, the address's fragment changes (a panel shown by `:target`) and a transition or an animation ends
  (once at the next frame for all the ends that come before it) (`isFootHeldByPinnedLayer` of `features/entry/stage/pinned-layer.ts`, called by `useMoreBelow`).
  A layer that a portal mounts is placed by its own script a moment later, by its `style` alone, which the stage does
  not hear at other times (a part that moves on every frame sets it): so from an element added or taken away until the
  next frame a change of `style` is heard too, the frame is read once more at that frame, and a read that a scroll, a
  size or a layer brings is rendered at once (`flushSync`), so that the fade follows the layer in the frame the layer is
  drawn in (#775: in WebKit on the Linux runner the fade stood over the open Edit menu's "Text size" for two frames).
  Proof:
  `features/entry/stage/pinned-layer.test.ts`, `features/entry/stage/use-more-below.test.tsx` and
  `tests/site/stage-more-below.spec.ts`, which reads every variant whose specimen pins a layer to its foot (the 23 a
  survey of the 634 variants found on arrival, and the check answers panel and the HUD's card, menu and panel, which a
  press opens) at 390, 768 and 1280px: on arrival, once the reader is in, with the layer open and with the page scrolled
  half way, no part of the layer lies under the fade or its words.
- **The stage lets a reader in only where there is something to do inside** (#636). Once the frame is ready the stage
  reads the running page (`specimenReachOf`, `features/entry/stage/specimen-reach.ts`): where something in it takes the
  focus (a control outside what is inert, hidden or disabled) it offers "Operate the specimen"; where nothing does but
  the page or a box of it scrolls (a drawing taller than its window, whose lower part is seen only by scrolling inside),
  it offers "Scroll the specimen", the same keyboard stop and press, whose keys then move the page; where neither is so it
  offers nothing and says "Nothing to operate in this variant" where the label stands (at the view's foot, in the
  label's strip on a touch screen). It reads the page, not a list: a variant made later is read the day it runs.
  `tests/site/stage.spec.ts` enters every variant whose recorded tree names no control and fails on one let in with
  nothing to focus (or, offered to scroll, nothing to scroll).
- **No observer of the page's sizes runs while the stage's frame loads its specimen page** (#542, #776). Firefox lays
  out every document of the tab, the loading frame's too, before each turn of any `ResizeObserver` of the page, so a
  page that kept one running laid the specimen page out before its style sheet had loaded ("Layout was forced before the
  page was fully loaded"), unstyled. The stage lets its own observers go while its view's phase is `loading`
  (`useElementWidth` and `useScrollingTabs` of `features/entry/stage/stage-hooks.ts`), and so does the page tree's
  covers (`installTreeCovers` of `components/tree-covers.ts`, which follows the stage view's `data-phase`): #729 gave the
  covers an observer that ran on every entry page, and Firefox warned for each specimen again. A new observer of a page
  that holds the stage does the same, and takes the boxes again once the frame has loaded, when the observer reports
  their sizes at once. Proof: `tests/site/stage.spec.ts` (in Firefox, the drawer's specimen on arrival and after a
  switch: a warning that names a document or a script of the site; one that the harness's own code forces, the trace's
  copy of the markup or Playwright's agent, names its own file) and `components/tree-covers.test.ts`.
- **A stage whose own script could not start says so, after one reload** (#467, the rest of #65). When a deploy takes
  the stage's script away while a page is open (the host answers its old address with a page of words, or not at all),
  Astro tells the page (`astro:hydration-error`), and the line in the head (`markPageMoves`) loads the page again once,
  with a specimen page's own guard (`SpecimenBoundary`: a key of `sessionStorage` for the path, once in 30 seconds, a
  quarter of a second later, not while the page is being left and not while the browser is offline, where a reload
  would give the reader the browser's offline page), for the error of a module that did not load alone.
  Where that does not help, the stage's view shows a specimen page's words, "This specimen could not load. Reload the
  page to fetch the latest version.", and "Reload page", in the look of "Could not load": they are in the server's HTML
  and shown by the mark on the island, and the button is answered by the head line, since no script of the stage runs.
  The line above the first screen stays for a page read without scripts. `tests/site/stage.spec.ts` answers the script
  with a page of words and with nothing.
- From the page the stage is one keyboard stop, "Operate the specimen", preceded by a "Skip the specimen" link, whose
  target (the side column) shows the focus mark when the link takes the reader there; the
  frame stays inert until the reader enters it (that button, or a press on the stage), and so does the specimen
  page's own root, so that an overlay that opens with the specimen cannot take focus from the page; the page lets the
  reader in only while the stage holds its frame open, so a word to come in that arrives once they have left again
  changes nothing. Inside, a ring
  marks the stage, and an Escape that no open overlay takes hands focus back to "Operate the specimen". Entering
  puts focus on the open overlay's close control, or on the first row of the list when nothing is open. The frame's
  title names the variant. Its label shows on hover and focus, and always on a device with a touch screen
  (`any-pointer: coarse`, so a laptop with a touch screen counts, its window scaled all the same), where it stands in a
  strip of its own at the top of the stage (the 44px label with 8px above and below), above the specimen, so that it
  hides nothing of it; the whole stage still takes the press. While the reader is inside, the strip is a control named
  "Leave the specimen", its label in the place of the other, with "or press outside it" beside the label (a press
  anywhere outside the frame leaves it): a press anywhere on the strip is the control's, which leaves the specimen on
  its click and hands focus back to "Operate the specimen", as Escape does, so that a screen reader or voice control
  has an action to name, and without scrolling the page, so that the reader keeps their place though most of that
  button may be below the screen's edge. The control is a button to assistive technology that the focus cannot reach
  by any way, neither the Tab key nor a script (no native button, no `tabindex`): the reader is inside exactly while the
  specimen holds the focus, which stays the one sign of being inside, and a control beside it that could hold the
  focus would make a third state, in which the stage and the specimen disagree. A press on it takes no focus from the
  specimen, which keeps it until the click, so a press called off (dragged away) leaves the reader inside a specimen
  that still answers. The specimen stays where it stood, and the keyboard goes as on a desktop: Tab past the
  specimen's last control goes on to the page, Shift+Tab past its first one back to the bar, and either leaves it, as
  Escape does. Without a touch screen there is no strip: nothing lies over the specimen, and the control is not in the
  accessibility tree either. While the accessibility tree shows, the label is gone with its strip: the tree fills the
  stage from its top.
- The accessibility tree is Geist Mono text at the compact step. Its lines wrap at the box's edge, a wrapped part
  hanging two characters further in than the line's own words, so that nothing is cut and nothing scrolls sideways
  (the box scrolls downwards only, and the keyboard reaches it).

### Sizes, states and words in a specimen

What a specimen draws, names and says agrees with what it is. Held by `tests/site/mui-tokens-pages.spec.ts`,
`mui-layouts-columns.spec.ts`, `mui-layouts-b.spec.ts` and `specimens/responsive-layout/width-names.test.ts`.

- **A drawn bar, column or frame never leaves its card.** A width that comes from a value is a share of the column
  (`min()` against it), and the bars keep their proportions, which the words say where a narrow window shrinks the scale.
- **A control and the state the page names agree.** A frame never draws another count than the checked choice; a box that
  cannot hold the choice scrolls, as a labelled Tab stop. What a card tells the reader to do names the control that is
  there: a check box is pressed or ticked, a button is pressed. A word that the page says has help behind it opens
  that help when pressed, as a static popover at the word (the underline style's dotted "What is net 30?" opened nothing:
  #970, `v1-vl-304`, `tests/site/specimen-shares-and-hints.spec.ts`).
- **A button's label stands on one line wherever the page lays its buttons out, and a sample of a state is drawn as the
  page draws the part** (the review of #229, `pr229-vl-3`, `pr229-wd-4`, `pr229-vl-4`). A layout that puts cards side by
  side starts its columns at the width where the narrowest button holds its longest label with room to spare: the
  platform cards stand one above the other until 960px, since a button of 173px at 768px broke "Download for laptop" over
  two lines where 1280px held it on one. The key of states puts a sample in a cell as wide as the part is in the page,
  so that the announcement pill stands in as many lines in the key as in the hero (the key has two columns from 840px).
  Measured as the lines of each label's words and the heights of the two pills at 390, 768 and 1280px:
  `tests/site/download-specimens.spec.ts`.
- **A pinned sample shows what its marks judge, and a row shows what its words name** (the review of round 3). A sample
  of a state is made from the value it judges, and every part of it that stands for that value follows it: a masked
  password sample draws one dot for each character of its value, so that "Partly met" never shows the 13 dots of "All
  met" beside an unmet length rule. A row whose words name another thing shows that thing: the Auto row of a palette
  menu says "draws Blue here" and its swatches are the Blue ramp, the same five colours as the Blue row, never the
  Colourful hues. The words and the colours come from one function of the model (`autoNoteOf`, `swatchesOf` with the
  chart's segments), never a literal beside a computed swatch. Proof: `specimens/inline-validation/named-states.test.tsx`
  (each sample's dots against its length rule) and `specimens/donut-chart/PaletteDonut.test.tsx` (the Auto row's words,
  its swatches and the named row's, in the menu and in the key).
- **A placeholder is a hint that the field is empty, never a value** (the review of #548, `pr548-wd-101`). It never
  shows, as it stands, a value that the specimen itself writes into that field (its example, a preset, the value it
  starts with): once a change empties the field, the grey words read as that value kept. The property filter's fields
  showed the example query's own words ("design system", "@ana", and the whole line in the empty query line), so a
  field the query line emptied seemed to keep the old query beside the new one. A hint that names an example follows
  "e.g." (the placeholder entry's Filled sample holds "Spring launch" under the hint "e.g. Spring launch"). Proof:
  `specimens/property-filter/search-state.test.ts` (each hint follows "e.g." and holds no word of the example line) and
  `tests/site/advanced-search.spec.ts` (the hints of the fields the query line empties, and of the empty line).
- **A number in a specimen's words that names a measure of the specimen** (a width, a count) equals the measured one;
  where the window changes the measure, the words change with it, in real text and never a character. A share of an area
  is the part drawn in that colour as a reader sees it, the dark bars on it left out, within 3 points at every width:
  the 60-30-10 specimen's "Rare, about 10" painted 3 to 5 percent of its small screen and "On half the screen" 68 (#968,
  `v1-vl-301`), so the rare accent's two parts grew to a tenth, each a share of its column's width, and the loud chip
  says "about 70". `tests/site/specimen-shares-and-hints.spec.ts` measures each choice at 342, 390, 768 and 1280px.
- **Words that tell a reader what to do, or what a part draws, are true at the reader's width** (#1015, #1026). Where a
  narrow window folds a control away or lays a part out otherwise, the words name what that window shows: the inset
  bar's States line sent a phone's reader to Product, which a bar folded into Menu does not show (`v1-wd-803`; the line
  now reads whether Menu shows, `isBarFolded` of `specimens/floating-navbar/InsetBar.tsx`), and the Z pattern's zigzag
  line said the eye crosses from side to side where a phone stood the two rows in one column (`v1-vl-653`; the rows keep
  their two sides at every width), and the profile page's cell "At 1280 px" said three columns of posts where a window
  under 40rem drew two (#1056; its note now says the two that window draws, from the query that draws them). Proof:
  `tests/site/floating-navbar.spec.ts` reads the line against the bar at 390 and 1280px,
  `tests/site/scan-and-corner-specimens.spec.ts` the rows' sides against their line at 342 to 1280px, and
  `tests/site/profile-page-states.spec.ts` the cell's columns against its note at 342 to 1280px.
- **A part that leaves another whole keeps it whole in every state** (#1030). What tells an ornament from a toolbar is
  that it leaves its window the whole width and covers none of it (the entry's check 3): the leading strip that widened
  to show its labels took 53px from its window, at rest 208px and widened 155px at 1280px (`v1-dr-850`). The strip
  stands at the end of a column as wide as the strip with its labels (each label one width, 3.5rem), against its window,
  and widens away from it into room the column keeps; the strip that travels with a moving window keeps to its icons, as
  no room of its card holds its labels beside the window, and the window it travels with stays inside its room at
  every place (in a phone's stage it ran 16px past the room at Right: the assembly is 90% wide there and travels a
  twentieth of its card). Proof: `tests/site/ornament-window.spec.ts` reads the window's width and the strip's overlap
  at rest, under the pointer, with the focus and after a tap, the held copy against its own strip at rest, and the
  travelling window 13px or more inside its room at Left, Centre and Right at 342 and 390px.
- **A short title stands whole in a drawn bar, and only a sample whose subject is a long title ends in an ellipsis**
  (#1029). In a phone's stage of 342px the drawn phone left the app bar's title 64px and cut "Inbox" to "Inb…", so the
  base form looked like the Long title case (`v1-vl-750`). A drawn bar too narrow for a short title folds an action into
  the overflow before it cuts the title, as a real bar does: under 19.5rem the app bar's second action folds, the open
  overflow lists it, and the Long title's bar, whose subject is a bar that keeps all its icons, still cuts. Proof:
  `tests/site/app-bar-titles.spec.ts` reads each title's drawn width against its own at 342 and 390px.
- **A set of N equal items stands in a count of columns that divides N** (four contrast pairs: one row, two by two, or one
  column, never three and one).
- **A disclosure shows whether it is open or closed by a drawn marker** (an inline SVG or a CSS-drawn chevron, never a
  character) that differs between the two and turns only under `no-preference`; its whole name stays a 44px target.
- **A box inside a rounded box takes the outer radius minus the distance between their edges** (padding plus border),
  never under 2px. Read the other way for a key's sample: the box that holds a control or a tile has the held thing's
  corners plus its padding (a sample of 16px padding that holds a tile of 10px corners has 26px corners, and its card,
  9px of padding and border further out, 35px; the pill of 999px is its own shape). Held for the confirmation pages'
  keys, the saved ways to pay of the express checkout, the counts of the trace viewer, the swatch and the samples of
  the inspector and the launcher's page by `tests/site/found-review-fc.spec.ts`.
- **A target of a specimen is 40px each way with a mouse and 44px with a finger.** A row that holds the target is as high
  as the target: a neighbour's target lies over the one beside it and takes its part away, so a log's line number, a
  diff's plus button and a half hour of a week grid make their rows 40px (44px under a finger) and do not overlap.
  Measured where a press lands (`tests/site/hit-area.ts`): `tests/site/found-review-fc.spec.ts` holds the diff viewer, the
  job log and the week grid; every other specimen page is swept by `tests/site/specimen-mouse-targets.spec.ts`
  ("Specimens: feedback, motion and states").
- **In a picture of a state, the part that marks the state stands at 3:1 or more against what it stands on** (it never
  rests on colour alone), and the picture says its state in a word.
- **One name per window width across specimens:** `responsive-layout` takes the names of `breakpoints` (phone, tablet,
  laptop from 1024px, desktop from 1360px), and a unit test reads both.
- **A button's label of five words or fewer stands on one line at 342, 390, 768 and 1280px, on every specimen page** (the
  review of round 3, `pr218-wd-102` and `pr251-wd-102`: "BUY THE" over "TAPE" at 390px, "Show the suggestion again" on two
  lines at 1280px). A button is a `button`, an element with the role of a button or a tab, or a link drawn as a button (a
  box with a ground, an edge or a ring of shadow); its label is the words it holds. The lines are counted in each box that
  starts lines of its own, so a title over its figure (two flex or grid items) is two boxes of one line each, and a title
  that sets `line-clamp` says it takes more than one. A label that stacks on purpose says so: `data-stacked-label="<why>"`
  on the button itself (the equal-height state of `button-group`, whose subject is a label that wraps). A label keeps its
  line by `white-space: nowrap` and by room, never by a letter under 13px: a row that wraps, tracks of `minmax(0, 1fr)` in
  the card, and a button that gives up padding, spacing or size under 30rem. The read opens each folded disclosure to read
  the buttons in it. Proof: `tests/site/specimen-fit.spec.ts` opens every specimen page at the four widths (`readBrokenLabels`
  in `tests/site/specimen-fit.ts`) and is proved on pages that are wrong in one way each.
- **No word of a specimen breaks inside itself at any width, in any text a reader sees** (the review of round 3,
  `pr264-vl-101` and `pr268-vl-102`: "color.action.prim" and "ary" in the token tree, "Statio" and "n" in a sample table,
  whole at 390, 768 and 1280px but broken in the stage's 342px). The read covers every text, a name in code and a cell of a
  table as well as a control or a link, and the text inside each folded disclosure once it is open. A token of more than 24
  characters, a word broken at a hyphen, a word the browser hyphenates (`hyphens: auto`, which marks the break) and Hangul,
  kana and han (a line breaks between their letters) are no fault in a sentence (a token of code is held whole whatever
  its length and its hyphens: the next rule); a box whose subject is where a word breaks says so
  (`data-breaks-words="<why>"` on it or on the box that holds it: the `break-all` box of `word-break`). A slash is no
  place to break a short name: Firefox breaks a path after its `/` where Chromium and WebKit do not, so a path of 24
  characters or fewer in a line of text stands whole (`span.whole`, the `code.whole` pattern below; the code blocks'
  log lines). A cell's
  `overflow-wrap: anywhere` is a net for a long address and never what decides where a word breaks: the box grows, stacks
  its parts or scrolls in a labelled region, so that a name and a value keep one line (`white-space: nowrap`), a table that
  cannot hold its longest word stands its rows as a stack, and a card too narrow for a name and its tier side by side puts
  the tier under the name by its own width (a container query: the token tree). A name that stands alone in its box (a
  file name in a row, the label of a switch, a state word: one run of 24 characters or fewer with no space, the only words
  of the box that holds its lines) stands whole as a token of code does, and breaks at no hyphen: the collapsible
  sidebar's "pier-" over "plan.sketch" read as two names in the stage's 342px window, and Windows Aero's "Auto-" over
  "remind" (#663). Its row gives it the room: the size wraps under the file's name, the state word under the switch's
  label, two swatches stand one over the other. The words a rule draws with `content` (a state word on `::after`) are
  read as the page's text, by a span that stands in for the pseudo-element while the read measures it: Windows Aero's "On"
  stood one letter to a line, which a read of the text nodes never met. Proof: `tests/site/specimen-fit.spec.ts`
  (`readBrokenWords`), proved on pages that are wrong in one way each.
- **A code token stays whole on its line** (the visual reviews after the audit of version 1, `pr555-dr-101`,
  `pr555-vl-102` and `pr548-vl-101`, #583: the job log's "checks/" over "slots.spec.ts:22:3" in Firefox and
  "checks/slots.spec.ts:2" over "2:3" in the stage's 342px, the Wrapped state's "--" over "include-paid", the query line's
  help "-" over "word" and "min-" over "shares:3"). A token of code is a run of characters with no space in a `code`, a
  `pre`, a `kbd`, a `samp` or a text set in a fixed-width face (a log's lines): a path with its line number, a flag, an
  operator of a query, a value. A reader types or copies it whole, so a line breaks between tokens and never inside one:
  not after a slash (Firefox breaks there, Chromium and WebKit do not), not after a hyphen or a flag's two dashes (every
  engine breaks there before a letter), not in the middle of a number. Unlike a word of a sentence, a token has no length
  under which it may break and no hyphen at which it may. A token that holds a slash or a hyphen is marked whole:
  `span.whole` (`white-space: nowrap`, an inline box with no box of its own, in a log's line and inside `pre-wrap` code
  alike), or a `code` with `whitespace-nowrap` in a sentence, its line height under its line's (`HINT_CODE_CLASS` of the
  property filter: 13px Geist Mono, `leading-none`, in a 16px line). In a line that is a flex box (a log's `.tx`) the
  words and their tokens stand in one span, or each token would be a flex item of its own. The box gives its lines the
  room for its longest token at 342px, the stage's width: below 40rem the job log's number column is 3.5rem and its lines
  end 12px short, so that a 25-character reference (195px) has a line of 203px, where it had 179px with a touch screen
  and broke. A token that no line can hold at 342px (a long address) goes in a box that scrolls, or in a box that says its
  subject is where a word breaks (`data-breaks-words`). An identifier that no phone's line can hold is written as two
  tokens in its sentence (the picture-in-picture page's "the `requestWindow()` of `documentPictureInPicture`", 312px of
  code in a line of 236px). Proof: `tests/site/specimen-fit.spec.ts` reads every specimen page with
  `readBrokenCodeTokens` (`tests/site/specimen-fit.ts`, which gives each broken token's width and its line's) at 342 and
  390px in a phone's window and at 768 and 1280px in a desktop's, in Chromium, Firefox and WebKit, and is proved on a
  page that is wrong in one way each: the first run over every page found tokens broken on 23 specimens (#592: CSS values
  at a hyphen, `cubic-bezier(0,`, `aria-setsize="`, `initial-scale=1">`, a comment's `-->`, a service's name), each now
  whole. A CSS name that a heading or a sentence writes in words is a token too, and takes `span.whole`: anchor
  positioning's heading "anchor() and anchor-size(): as wide as the field" stood "anchor-" over "size()" in the stage's
  342px (`v1-mi-202`, #955), where no `code` held it. `readBrokenFunctionNames` (`tests/site/specimen-fit.ts`) reads, at
  the same widths, every name of a CSS function written in words outside code (words joined by hyphens and a pair of
  brackets) that breaks inside itself. A property or a value has no brackets, and no read of every page met it: the
  word break page's heading stood "word-break: break-" over "all chops every word" in the stage's 342px (`v1-mi-700`,
  #1020), and its names of properties and values are marked whole and read by `tests/site/word-break-specimen.spec.ts`
  at 342, 390, 768 and 1280px. So are the reading flow page's: its box's label stood "Apply reading-flow: grid-" over
  "rows" there (#1041), and `tests/site/reading-flow-specimen.spec.ts` reads every name its headings and label write.
  In a label or a line that is a flex box, the words and their names stand in one span.
- **A name of several words keeps them on one line** (the review of round 3: "CSS Color" over "4 method" in the colour
  gamut's mapped chip). A name whose words mean nothing apart, a standard and its level above all ("CSS Color 4"), joins
  them with no-break spaces (`&nbsp;`), in every sentence of the specimen that holds it, so that the line breaks before
  or after the name and never inside it. Proof: `specimens/color-gamut/triangles.test.ts`.
- **A name of code that a sentence writes in words stands whole on its line** (#1072: the sortable data table's key stood
  "its header says aria-" over "sort ascending" at 390px). An ARIA attribute's name (`aria-sort`, `aria-current="page"`)
  and a CSS name are tokens of code wherever a heading or a sentence writes them, and each is marked whole: `span.whole`
  in a static specimen, `whitespace-nowrap` in a React one. A CSS name is what the complete source says it is
  (`lib/css-names.ts`, "Type" below), and a word of CSS that English writes too ("a full-width row", "right-to-left
  text") is one only where its sentence speaks of CSS: elsewhere it breaks at its hyphen as any sentence may. Every state key holds its ARIA names whole by
  itself: `StateKeyList` draws each sentence through `heldRunsOf` (`specimens/shared/hold-figures.ts`), as it holds a
  figure to its unit. Proof: `tests/site/specimen-fit.spec.ts` reads every specimen page with
  `readBrokenHyphenatedWords` (`tests/site/specimen-fit.ts`) at the widths of `readBrokenCodeTokens`, keeps the names of
  code among the broken words (`brokenCodeNamesOf`), and is proved on a page wrong in one way each. Read so in the three
  engines before the rule, ARIA names stood broken in the keys of ten specimens and in the notes of the figure and the
  icon button, and `object-fit` in the aspect ratio box's: each is whole now.
- **A choice changes no chip's width or place: the dot of a chip is drawn on every chip, an empty ring at rest and a filled
  one on the chosen chip** (the review of round 3, `pr264-vl-102`, and #403: the chosen chip of the token tree, the column
  rules and 56 other specimens took a leading dot, tick, weight or caption and moved its neighbours on every choice;
  `color-ramp--steps` draws both and keeps one width). What a chosen chip gains (a dot, a tick, a heavier weight, a wider
  label) takes its room on every chip at rest, so choosing any chip leaves every sibling in the same parent at the same
  width and place. The ring is the chip's edge colour (3:1 against the chip) and the filled dot the chosen colour. A control
  container whose own resize or fold is the specimen's subject says so in its markup (`data-width-changes="<why>"` on the
  container: the folding toolbar pill, the save panel's name row, the collapsible sidebar header, the top-shelf app band).
  Proof: `tests/site/specimen-chips.spec.ts` chooses every live chip on every specimen page at 342 and 1280px and fails on
  any sibling width or position shift beyond 1px (proved on a synthetic page with an unreserved chosen dot);
  `tests/site/specimen-fit.spec.ts` also checks mouse, arrow-key and touch choices on the token tree and column rules at 342,
  390, 768 and 1280px.
- **A surface inside a surface is under its holder's radius, and concentric where the gap is narrow** (the reviews of
  #218 and #272, `pr218-mi-101`, `pr272-mi-102`). A surface is a box with a fill (a colour or a picture; an `img`, `video`
  or `canvas` is one) or a border on all four sides and a rounded corner; its holder is the nearest box above it that is
  such a surface. The corners are read as the browser draws them (a radius over half a side is cut to half, and two corners
  that ask for more than their side shrink together). At each corner, where the least distance between the two boxes'
  edges (padding plus border) is under the holder's radius, the held corner is at most the holder's radius less that
  distance and never under 2px (a box that fills its holder takes the holder's own corner, no more); where the distance is
  as wide as the radius, the held corner is under the holder's radius, never equal to it. The holder grows to the held
  corner, and a sample's radius is never made smaller to fit it; a frame of the specimen's own (a window, a panel, a stage)
  may take the smaller one instead. A static specimen's state cell (`.cell`) is such a holder and keeps its card (a
  border, a ground and a corner): #425 took the card off 14 pages and cut four samples' corners so that the read had
  nothing to compare, and #497 gave both back, each cell's corner grown to what it holds (16px over samples of up to
  15px, 17px in; concentric beyond, as the HUD's 43px round a stage of 26px). Left out of the read: a capsule or a circle (every corner as round as its smaller side
  allows: its own shape), a box that lies outside its holder (a badge on a corner), a holder with square corners (the next
  rounded box above holds), a pseudo-element, a ring or an outline that `box-shadow` or `outline` draws, and what lies
  inside an `svg`. One exemption, `data-own-shape="<why>"` on the element (an empty reason exempts nothing): the outer frame of a drawn device (a phone, a
  tablet, a watch, a television) keeps the device's own corner, so does an app icon's mask (its corner is a share of the
  icon's own size, the subject of `app-icons`), and so does the bad example of a specimen whose subject is the fault
  (`border-radius`, "pinch"); what the box holds is still held to it. Measured on every specimen page at 342,
  390, 768 and 1280px in parts of ten, with pages that are wrong in one way each (as round, rounder, off the concentric
  corner, a box that fills its holder, under the floor of 2px, inside a device) beside the right ones:
  `tests/site/specimen-shapes.spec.ts`. The first read of 2026-12-07 named 318 of 631 pages.
- **A disclosure's marker is a drawing that differs between open and closed, and turns only where motion is welcome**
  (the review of #264, `pr264-wd-101`). Every shown `summary` of every specimen page is opened and shut (its `details` put
  back as the page arrived) and shows the browser's own triangle, an inline `svg`, a box with a border or a ground and no
  words, or a pseudo-element that draws a border, a ground or a mask; a character is none of them (`content: '+'`), and a
  summary with `display: flex` or `list-style: none` and no drawing of its own has lost the triangle and says nothing. The
  marker's shape (its content, box, turn, borders and picture; never its colour alone) differs between the two states, and
  in a window that asks for reduced motion no part of it has a transition or an animation with a time: the turn is
  written under `@media (prefers-reduced-motion: no-preference)`. A summary that looks like a button (a menu, a chip, a
  round button) takes a marker as well (a chevron, or a plus that turns into a cross). Measured on every specimen page at
  342, 390, 768 and 1280px with the transitions the toggle starts finished at once, and with pages that are wrong in
  one way each (no marker, a character, the same marker in both states, a turn under reduced motion) beside the right
  ones: `tests/site/specimen-shapes.spec.ts`.

### Specimens

- A specimen is a page of its own: no part of the site's frame, Blume's examples theme, React with Base UI and
  Tailwind. The stage frames it from the same origin: the frame keeps the reader's keyboard out until they enter, and
  is no security boundary (a specimen is the site's own code; nothing else may ever be put in the frame). It shows neutral sample content only: no real person, no e-mail address, phone number or street address,
  no real product's copy, no brand name, no outside picture.
- **A specimen names no real product, and says a platform by its form** (the review of #229, `pr229-wd-1`). What a
  reader sees or hears of a specimen holds no real operating system, device, browser, package manager, store, toolkit,
  company, service, font or payment brand: not in its text, its `aria-label`, `alt`, `title` or `placeholder`, the words
  a rule paints with `content`, the strings and data files of a script specimen, or the title, the reason and the
  credit of its variant's file. The words say what the thing is to the reader: "Download for laptop", "the desktop
  app", "a phone", "a tablet", "the command line", "one browser and another", "a rounded-square mask", "an adaptive
  icon in layers", never the maker's name. A made-up product keeps its made-up name. A name that is also an ordinary
  word (`chrome`, `windows`, `stripe`, `zoom`, `linear`) is no fault in its ordinary use, and the few places that
  would trip the check carry their reason in `ALLOWED_WORDS`. A code comment, a CSS name and an API name that code
  needs (`-webkit-`, `backdrop-filter`) stay: no reader sees them as words. The citation of a source stays on the
  page that names its sources whole, and an entry's own name is a word that a source holds. Held by
  `specimens/real-names.test.ts`, which reads the files a reader sees (only the files that can hold a name are
  parsed), lists the names by kind, proves itself on one wrong specimen of each kind, and fails on an allowance that
  no longer finds its words. A new name goes in its list.
- **A specimen names no real person either** (the review of #235, `pr235-dr-1`). A colour specimen that states the
  method of a published simulation says what the method is ("a published physiologically-based model of colour-vision
  deficiency, 2009, at full severity, applied in linear sRGB") and never the surnames of the paper's authors: the paper
  is cited whole where sources stand, in the entry's `read` list, and a code comment keeps its citation
  (`lib/colour-vision.ts`). Held by `specimens/real-names.test.ts` (the kind "author of a published method": Machado,
  Oliveira, Fernandes); a new paper's authors go in that list.
- Sibling variants share one fake application (`specimens/shared/`) and its sample data, so they differ only in the
  pattern itself. One exception: a set of ideas tried in a product (variants of `origin: trial`) that joins an entry
  which already has a variant of another origin runs on its own made-up application, shared inside the set. A tab
  change there changes the subject as well as the idea, so each such variant's `keptBecause` opens with where it runs
  (`In a list of finished jobs: …`), which the entry's Variants row shows before the reader switches
  (`lib/trial-variants.test.ts`). Its name stays two or three words that say the idea, never the product, so that the
  stage's tab row stays short.
- A variant that moves to another entry (a wrong home found after it was published) changes its id, since an id holds
  its entry's id. Each address the old id had (its specimen page, its JSON file, its two stills) stays a permanent
  redirect to the new id's in `vercel.json`, and `lib/trial-variants.test.ts` lists the move. A `?variant=` link on the
  old entry's page names an id that is gone, and an unknown id shows the entry's first variant: the reader lands on the
  page they asked for, at its first variant.
- **A specimen page opened on its own links its entry** (#492). A person who lands on a specimen page sees the thing and
  reaches its name: under the specimen, after it in the page's order, a band holds one pill, an arrow and the entry's
  title, which opens the entry's page on the same variant (`?variant=<id>`). The band takes none of the specimen's room:
  it stands after the specimen, so the specimen keeps its place, its first Tab stop and its window, and a short static
  sample ends 76px above the window's foot, so that the pill stands in the first window. The band is a `nav` named
  "Design World".
  - **The pill lies over no layer of the specimen, and where both cannot be seen the layer wins** (#886). The band is
    drawn in the page's flow, under every layer of the specimen, so that no dialog, sheet or bar fixed to the window ever
    has the pill drawn or pressed over one of its controls. And it leaves the page (`hidden`, so no Tab stop and no
    room) while a layer holds the page, its scroll locked as an open dialog locks it, or while a layer fixed to the
    window stands where the pill would stand at the page's end (`watchEntryLinkRoom` of `specimens/entry-link-room.ts`,
    which reads the page again at each change of it): a pill under a layer is a target no finger or key can reach.
    Gone, the band adds no room either: in Firefox, which scrolls a control at the window's foot into its padded window,
    the 76px of the band had let a press on "Manage cookies" lift the cookie specimens' top bar out of the window and
    bring the pill, then drawn over every layer, under the dialog's "Save choices". A page drawn as the stage
    frames it (a token or `?framed`: the stage's frame, the stills and their trees) has none of it, since the entry page
    says the name above the stage: the specimen host renders it only on a page opened on its own (`SpecimenEntryLink.tsx`).
    A Tab out of an open popup lands on Base UI's focus guard, which hands the focus on to the pill inside its own focus
    event: the Tab key's reveal (`revealFocusedElements` of `specimens/focus-reveal.ts`) brings in only the element that
    still holds the focus, since bringing the guard in afterwards scrolled the page away from the pill. The pill is the
    site's, 44px high as every control of a specimen page is in every window, a shade lighter under a pointer, darker
    pressed, with the double ring of the focus mark. `tests/site/specimen-entry-link.spec.ts`.
- A specimen's overlay animates under `motion-safe` only, as the pattern would in a product.
- **A phone's stage has a still of its own width, for every variant** (the review of #133, `pr133-dr-3`, and #143, `V9`).
  The stage of an entry lays a specimen out at its own width on a 390px screen (342px) and never scales the window down,
  so a still taken at the variant's window (1024 by 576, or 390 by 844 for a mobile variant) would be drawn smaller than
  the specimen that replaces it, which then grows and changes its line breaks: the stage jumps. Every variant has
  `<variant-id>.narrow.png` beside its still, taken at `narrowWindowOf(platform)` (342 by 576, 342 by 844 for a mobile
  variant: `lib/specimen-window.ts`) and written by `pnpm specimens:record`. Tests: `specimen-files.test.ts` (a narrow
  still beside every variant file, a mobile variant's too), `lib/specimen-window.test.ts` (the window each platform
  gets) and `scripts/specimens/specimen-recording.test.ts` (the recorder takes both pictures of a variant).
  **The narrow still is taken as a phone** (the visual review of #186, `pr186-vl-2`): the stage shows it only to a reader on
  a phone, whose pointer is coarse, and the specimen that replaces it lays out with a finger's 44px targets
  (`any-pointer-coarse:`). Taken with a mouse's 40px, the content of the still stood 8 to 24px away from the content of the
  frame (132 of the 159 elements of `action-sheet--note-actions`, 151 of 211 of `app-shortcut--home-screen`), and the page
  moved when the specimen came in. A variant's own still is taken with a mouse in its own window, as a laptop shows it;
  its narrow still with a touch screen (`narrowStillContextOf`, `lib/specimen-window.ts`: `isMobile`, `hasTouch`), by the
  recorder and by `tests/site/stills.spec.ts` alike. Proof: `tests/site/narrow-still-phone.spec.ts` holds the box of every
  element of the specimen page opened as the recording opens it to the box in the stage's live frame on a phone (no box
  more than a pixel apart) for six variants, and finds the fault on a still taken with a mouse.
- **A Tab stop lies whole inside the window.** Every element of the specimen's document has a scroll padding of 64px, in
  every engine (`SpecimenDocument.astro`: `:where(*) { scroll-padding: 64px }`). A browser scrolls a focused control
  into view only until part of it shows; the padding makes it count only what lies inside the padding, so a control at
  an edge comes in whole (64px clears a stop up to 96px high, a text area). No engine has a larger band of its own (#433
  took out the one Firefox alone had). Two specimens whose stop is taller than a laptop's window (a table's scrolling
  region of 553px, a phone's screen of 544px: `comparison-table/plans.html`, `landing-page/phone.html`) set
  `html { scroll-padding-block: 64px }` in their own style, the same 64px. `tests/site/specimen-keyboard.spec.ts` holds
  it: every stop lies inside the window. A box with a bar stuck at its top or its foot is the one exception (#929,
  #959): its scroll padding on that side is the bar's own inset, since a browser scrolled a stuck bar's control out of
  the 64px and the page went back under the bar, and a stop the bar could cover takes the rest of the 64px on that
  side as its scroll margin (`scroll-margin-top` under a top bar, `scroll-margin-bottom` over a foot bar: 64px less the
  bar's inset), so that it comes in where it did. A larger margin is a larger band, and a band over 64px scrolls the
  page for a stop in view (the next rule). Two boxes keep the 64px for now (#959): with the padding changed at all,
  WebKit's Tab scrolled a stop that stood at the band's edge, the confirmation page's Roadmap 44px and the docs' code
  block 52px.
  `tests/site/stuck-bars.spec.ts` reads the box's `scrollTop` before and after a Tab and a Shift+Tab on each control of
  each stuck bar, and a press and a tap on one of them.
- **A box of a specimen that scrolls is no Tab stop of its own, and a row that a key brings into it stands whole** (#885).
  Firefox makes a box that scrolls a Tab stop: the feed's box (`tabIndex={-1}` now, as `AppScreen`'s `main`) took the
  Tab that the specimen's words send to the first article, and Page Down then scrolled the box past every article.
  Firefox also scrolls a focused row only until part of it shows, whatever the scroll padding, so the fourth article
  rested 29px under the box's foot fade: a row that a key moves the focus to is focused with `preventScroll` and brought
  in by `scrollIntoView({ block: 'nearest' })`, which counts the 64px padding in every engine. The focus a key moves goes
  through `handFocus` ("A focus that a script hands on says whose it is"): after a press on an article, Firefox gave a
  plain `focus()` the press's lack of a ring. `tests/site/feed.spec.ts` holds the three in Chromium, Firefox and WebKit.
  A row that snaps each tile to its start snaps the browser's own scroll to a focused tile back to where it was, which
  left the ten-foot screen's tiles cut by 8px at a phone's width and by 37px in Firefox at a laptop's (#1114): a tile
  that the keyboard brings in past the row's edge is scrolled to its own start, a snap position where it stands whole
  (`revealTileInRow` of `specimens/ten-foot-ui/TouchScreen.tsx`; `tests/site/ten-foot-ui.spec.ts`).
  The scrollable tabs' row and column were two more such boxes (#1097): Firefox stopped on each before its first tab,
  and the keyboard walk passed them, since it judged a stop by its mark, its place and its cover, and Firefox's own ring
  round the box is a mark, the box lies in the window and its centre shows one of its tabs. So the walk
  (`tests/site/specimen-keyboard.spec.ts`) reads the boxes round every stop, the stop among them, and names one that
  scrolls with no `tabindex`, in every engine: a pull request's Chromium run finds the next one, where Chromium and WebKit
  never stop on such a box. A box that scrolls round controls takes `tabIndex={-1}` (`tabindex="-1"` in a static
  specimen), as `AppScreen`'s `main` does; a box that holds no control, whose words the keys must scroll, takes
  `tabindex="0"`, a stop its author made (Chromium and Firefox stop on such a box, and `-1` would leave its words out of
  the keys' reach).
  The check named fourteen more such boxes on its first run, rows of tabs and tiles, a dialog's body, a docs tree, a
  grid's strip, lists and bars (#1102). In Chromium and WebKit such a box still takes the focus from a press on its gap,
  and a key then draws its ring, so a box keeps the style that draws that ring whole: inside its edge, clear of its
  fade's mask, and on its window where a sticky heading would cover it.
- **A card or a bar fixed over the specimen never covers a control that the keyboard reaches.** A floating card (the
  scheduler's suggestion, the bulk action bar) lies over the part of the window that scrolls, and a control that the Tab
  key brought into view under it stands in plain sight and covered. The controls that can come to its place keep room
  under them when the browser scrolls them into view, as much as the card's height and its distance from the window's
  foot (`scroll-mb-48`, 12rem, for the 162px card; `scroll-mb-44` for the bulk action bar; `scroll-mb-56` for the
  inspector's sheet, which is at most half the window high, on its rows and on the button of its status line: WebKit
  scrolls a control to the nearest edge of its scroller, and the button came to rest at the sheet's top edge, with its
  centre under the sheet, where Chromium puts it in the middle). `tests/site/specimen-keyboard.spec.ts` holds it ("is
  not covered").
- **A modal layer is the top layer of what the page draws.** The scrim and the popup of a dialog stand over every layer
  of the page behind them: a first layer that stays on the page under its dialog (the cookie notices' card or bar,
  `returnTo: 'first'`) is dimmed with the page and never painted over the dialog. The layers are numbered in
  `specimens/cookie-consent-banner/class-names.ts`: the first layer at 10, the scrim at 20, the sample bar at 30 and the
  dialog at 40. The page behind is `inert`, which takes an element out of a press and not out of the picture, so a
  first layer painted over a dialog still answers a press with the dialog's button under it: a reader sees one button
  and presses another, in Chromium, Firefox and WebKit alike. A measure therefore asks `document.elementFromPoint` at the centre of
  every control of the open dialog twice, as the page answers a press and with the page's `inert` lifted for the moment
  of asking (what is drawn): the plain answer passed on the fault (four of nine cookie variants, at 390, 768 and
  1280). What the specimen says of itself and not of the shop (the bar that says what an answer costs in presses) is
  lifted over the scrim, since the scrim leaves its 13px words at 3.4 to 1, and the dialog covers it where they meet.
  Proof: `tests/site/cookie-layers.spec.ts`, which reads the page through `tests/site/painted-layers.ts`.
- **What scrolls into view never takes away the control that has the focus.** A specimen that loads or changes its
  content when something comes into view (an infinite list's end, a lazy region) lets a control that holds the focus
  decide: the Tab key brings a button at the list's end into view, and a load that started by itself would remove that
  button and drop the focus to the page (`specimens/infinite-scroll/LoadMore.tsx`). The reader's press loads.
- A control's name holds the words it shows, so that voice control can say them: the Filter button with a count is
  "Filter 2 applied" (its words, then one more), never an `aria-label`
  that rewords them ("Filter, 2 applied" broke the words apart). A control that shows no words (an icon) takes any name.
- A menu or a listbox of a specimen is drawn inside the specimen's main area (the popup's `container` is an element of
  the page, as in `PresetBar.tsx`), so that no part of the page lies outside a landmark while it is open. A dialog is
  its own
  landmark.
- **A value that follows a held control has no transition while it is held** (the review of #187, group R). A fill, a
  position or a colour that follows a slider or a drag stands on every value the control passes through; only a button's
  jump to a value may ease it, in 200ms or less and under `prefers-reduced-motion: no-preference`, and a colour never eases
  behind its chip. Proof: `tests/site/accordion-meter-menu-bar.spec.ts`.
- **A menu bar follows the WAI-ARIA menu bar keys, swaps menus at once and lights by the keys alone.** With a menu open,
  Left and Right move to the neighbouring menu (wrapping) and light its first usable item, also where a mouse press opened
  the menu; Down and Enter on a word open on the first usable item; Escape returns to the word. A switch is one swap (the new
  menu there at once, the old one gone in the same frame, never two menus at one frame) and only a close fades (shorter than an
  opening; one frame under reduced motion). The outline inside a lit item is the keys' alone; the pointer lights an item with
  the fill alone, only under `(hover: hover)`, so that a tap leaves nothing lit. A status line stands where no popup of the
  specimen covers it, and a menu a specimen opens is drawn inside its main area. Proof:
  `tests/site/accordion-meter-menu-bar.spec.ts`.
- **A control that removes something from a flow leaves no destructive control under the pointer after the press.** The
  removed item's room stays, empty and dashed, until the pointer leaves the row (a finger's: 1.5s later), so that no other
  item's remove button slides under the point and a second press there removes nothing; a removal by the keyboard leaves no
  room and puts the focus on the next item. A control that acts on the whole (Clear all) stands in a row of its own under the
  items, at their left edge, and the items' row keeps the height of one item while it is empty. Proof:
  `tests/site/applied-filters.spec.ts`.
- **A state that changes shape or words changes by a cross-fade or a swap of whole shapes, and a key's samples are held
  still.** A status mark with several shapes stacks them in one box of a set size (the shape of the state whole, the others
  faint); a change takes 300ms on `cubic-bezier(0.2, 0, 0, 1)` under `no-preference` and one frame under reduced motion, and
  the words beside it arrive over the same time. A movement of the live part that belongs to a state runs once in the time
  that state takes and ends where it began. A state key's samples run no animation: `document.getAnimations()` at load holds
  nothing that never ends. Proof: `tests/site/status-specimens.spec.ts`.
- **A toggle button that carries `aria-pressed` keeps one name.** `aria-pressed` says the state; the name does not change with
  it ("Sound off, toggle button, not pressed" is the fault). A drawn icon may change, and a state word beside the name is
  `aria-hidden`. Proof: `specimens/toggle-names.test.ts` reads every `.tsx` specimen, and `tests/site/status-specimens.spec.ts`
  reads the accessible name before and after a press in each engine.
- **A region that fills later keeps the room it ends with, and a bare frame names itself.** Its height is one number before,
  during and after the fill, and what lies under it keeps one distance from the title at 342, 390 and 1280px. The rows still
  to come are drawn as still bars that every reader sees, and pulse only under `no-preference`; a box that holds nothing yet says
  in words, inside it, what it is. Words that say where the list stands ("below") agree with where the line stands. Proof:
  `tests/site/status-specimens.spec.ts`. What comes is laid out from the start, unseen until it comes, and each placeholder
  stands in the box of what it stands for, so that it is that size whatever the words wrap to; a list that a press
  lengthens keeps one room and scrolls in it, its newest row in view, its edge cutting a row in half and, where no row
  takes the focus, itself a Tab stop while it scrolls, so that the keyboard brings the older rows back. Five ways to
  wait's skeleton screen grew 12px when its placeholders came and 44px (110px in WebKit) when the rows replaced them,
  revealing nested content 61px and a new task 43px, each moving what lay under it (#1036). Proof:
  `tests/site/five-ways-to-wait-presses.spec.ts`, which reads every card's height and every control's place at each
  change of the piece's markup, a held clock turned a tick at a time.
- **A token never breaks inside, a colour specimen's picture carries its own key, and a card grid leaves no empty half
  row.** A hex value, a role or token name, a degree and a step number keep one line (`white-space: nowrap`), never
  `overflow-wrap: anywhere` on a cell; the specimen's spec reads the client rects of every word at 342, 390, 768 and 1280px and
  the gap between a name and its value (16px or more). A mark on a hue wheel prints its degree (the angle read from where
  its dot is drawn equals the printed degree) and the lead differs from the added hues by size, fill and name; a pair labels
  its two sides ("As given", "Harmonized"); a ramp's columns carry their step numbers and its rows their hue names, 12px or
  more. The cards of each row reach from the grid's left edge to its right edge with the grid's gap, a card that would stand
  alone in half a row takes the whole row and lays its parts out by the grid's own width (a container query), and a card
  beside a taller one is as tall as its own words: a grid of cards sets `align-items: start`, so that no card has more
  than 24px of empty ground between its last line and its padding, at 342, 390, 768 and 1280px, in every state of the
  page's choice (the review of #235, `pr235-mi-2`, `pr235-vl-1`, `pr235-wd-2`: 140 to 230px of empty card; the survey of
  the other static specimens is #303). A table that cannot hold its columns in the stage's 342px lays each row out as a
  stack by the width of its own card (a container query), keeps its roles in the markup and its head row (clipped,
  never `display: none`), and says in words in front of each value what it is (`pr218-mi-1`, `pr218-wd-1`). A bar that
  shows a share moves by `transform`, never by `width`. Proof: `tests/site/colour-layout-specimens.spec.ts` ("color
  alias") and `tests/site/specimen-card-heights.spec.ts`.
- A specimen that cannot load says so on its page. What a reader writes in one stays with the file it was written on.
- **A press moves nothing under the pointer.** A press that opens, adds or inserts something (a menu, a banner of new
  items, a form) leaves in place what the reader is on and what lies below it: the room is reserved (a slot of its own
  height that holds a quiet dashed line while nothing is there, a document as tall as the tallest menu) or the new thing
  lies over what is under it (a menu over a document). A press that starts a run puts what the run brings under the
  control, never above it, so that the button just pressed is still in its window: each card of Five ways to wait has
  its Start, and the optimistic card its Add a task, under its name and above the picture, the words and the list that a
  press changes, where the words and the picture of a run took the Start 12 to 61px from under the finger and a new task
  took Add a task 43 to 68px (#975, `tests/site/five-ways-to-wait-presses.spec.ts`). A control whose words carry a count
  that other presses change keeps the room of the widest count it can show, unseen in the cell of its words, its digits
  tabular, so that its width never changes: the Variants index's Origin pills lost a digit at a press on Platform and
  slid the Platform pills on their line 18 to 55px, Web off the pointer (#1037, `tests/site/variants-index.spec.ts`). A form whose press shows an error
  for a box (the providers dialog's Log in) reserves each box's error line before it comes: one line of 20px (`DIALOG_ERROR_ROOM_CLASS`; the two sentences are
  short enough for one line at 320px, and the room takes the place of the boxes' margin so that the dialog still fits a
  576px window); a single answer's message (the OK of `one-thing-per-page`) stands under the button's row, never between
  the field and the button. Closed as pr245-mi-1. Measured as the top of what lies
  below, before and after the press, at 342, 390, 768 and 1280px: `tests/site/access-key.spec.ts`,
  `tests/site/activity-feed.spec.ts`, `tests/site/aesthetic-usability.spec.ts` and `tests/site/found-review-fc.spec.ts`.
  A sentence that a press only shows ("In a real page the file starts downloading here") has its room from the first
  frame and comes by `opacity` and `visibility` (a hidden one is out of the page's tree); it never goes from
  `display: none` to `block`, which pushed the text below it 26 to 91px down on four confirmation pages, and, on a card
  that the window centres, moved the pressed pill itself. A filter whose chips stand under the items it hides keeps the
  items' room: a hidden item keeps its cell at the end of the grid (`visibility: hidden; order: 1`), so that the shown
  ones close up at the front and the grid keeps its height; the CSS grid specimen's tiles left the grid with
  `display: none`, the grid lost a row and the pressed Filter chip went 72px up from under the pointer (the review of
  #566, `pr566-dr-101`, `pr566-mi-102`). Chips above the items keep the items' room too: a shelf that lost its hidden
  blends made the page shorter, and a reader scrolled to its end saw the window pulled up and the pressed chip go 94px
  down (the choice overload's tea shelf, issue #614). `tests/site/specimen-presses.spec.ts` presses such a chip: a
  check box or radio that a static specimen hides (`.sp input.vh`) is pressed through the label that draws it. A chip that changes a choice
  moves nothing either (issue #598): chips that change how many columns a wall has stand above the wall, never under it
  (the masonry layout's Columns moved 168px down and 80px up); a sheet hangs over its window's content in the content's
  own cell and is laid out while it is closed (`visibility: hidden`), so that the window keeps its height and the button
  that opens the sheet stands below the sheet's reach (it went 159px down, and over it lay the sheet's own Archive); a
  column whose control stands at its foot keeps one height for every choice (the tinted tab sidebar's dots on a phone,
  46 and 92px). Three causes are the browser's, not the layout's. A control in a sticky bar that is stuck at the window's
  top lies inside the document's 64px scroll padding, and Chromium scrolls the page when the control takes the focus
  (184 and 310px), so a sticky bar holds no control (the focus frame's Dim switch stands in the page's head). A specimen
  whose subject is a sticky bar keeps its controls in it, and each focus that its own script moves inside the bar passes
  `preventScroll`, since WebKit scrolls such a control too: with the article scrolled, the ArrowUp that gave the inset
  bar's Product the focus back scrolled the article 322px and shut its dropdown, and Escape scrolled it as far (#875,
  `tests/site/floating-navbar.spec.ts`). The box that such a bar is stuck over takes a top scroll padding no larger than
  the bar's own top inset (12px for the floating navbars' `top-3` and `top: 12px`), and holds no stop under the bar: the
  browser's own focus, by Tab, Shift+Tab, a press or a tap, scrolled the inset bar's article from 600 to 0 in Chromium
  and to 238 in WebKit and the pill bar's page from 300 to 0 (#929, the same test file). A Tailwind class cannot lower
  the document's 64px, which stands outside Tailwind's layers, without `!` (`scroll-pt-3!`). A read of a press made with
  Playwright's `click` or `tap` scrolls the control into view first, and WebKit reveals a control of a box stuck at its
  scroller's foot at the place it would stand unstuck, the content's end: the cookie notice's More options read a scroll
  of 365px that no reader's press makes (#1000), so a test of a press on a stuck control presses its middle with
  `page.mouse` or `page.touchscreen` (`tests/site/cookie-choices-hold-the-page.spec.ts`). Chromium's
  scroll anchoring takes a row inside a screen of fixed height as the window's anchor and scrolls the page by the row's
  move (42px), so a part whose rows a press replaces takes `overflow-anchor: none`. A popup that follows its trigger out
  of a phone's window makes the page wider than the window (781px), and the phone's browser then pulls the page up at the
  next change (70 and 123px), so a menu whose trigger a region scrolls sideways stays in the window (`sticky` on the
  tabbed table's row menu). A label that draws a hidden check box holds its name in words (visually hidden ones beside a
  drawn box), so that the read, a reader and a screen reader name it.
- **A press holds in every state of its specimen** (issue #657). The rule above is judged where the page rests once a
  press's animations are over and no layer that the press faded to nothing lies under the point (Base UI takes a closed
  dialog out in the frame that finishes its transitions, and a read made after their end and before that frame, on a
  loaded runner, named the dialog's own Keep project 12px down and the name and phrase dialog's row of buttons 22px:
  #902), the pressed control stands in no part that carries Base UI's `data-ending-style` (a drawer's slide left its
  Close 360px to the side, #984), and a focus that the document hands on from a control that left has had the frames to
  arrive (the token field's Remove, whose focus the static specimen's document gives on a frame after the press, #984),
  all inside the read's 600ms, with the pointer resting on the control first as a reader's does: the pressed control
  stands within 1px of where it stood (the move its two edges share: a control that scales round its middle as it takes
  the focus has moved nothing), a control that its press takes away leaves what the pointer is on now where it was (a
  bar that goes leaves the page under it still), the page around an entry's stage holds still, and a link to a place
  keeps the focus. A read 100ms after a press saw an accordion header part of the way up a fold of 88px, and held a
  20px lift of a tall block for no move while the point stayed inside it. It holds in every state, not on arrival
  alone: after each other choice of the specimen changed (a group of chips walked there and back, so that the chips
  after it are pressed under its first choice and its last: the CSS grid's Filter chips moved 72 to 144px under one or
  two columns, #578), after a press brings a control (the Restore that the last removal shows came back 98px lower), and in
  the entry's stage, whose frame is a window of its own inside the entry page: where a person operates a specimen to
  learn what it is. The page scrolled to its end (the tea shelf's Green after Black jumped 208px, #656) and the point of
  a press near the window's foot (a browser scrolls an element it focuses out of the 64px of scroll padding: a chip went
  318 to 380px up) are not held: reading them took every pull request's Chromium run past its 18 minutes and would need
  six more jobs for ever, and no person looking for a name gains from them. The 129 pages fixed for them (82 near the
  foot, 71 at the end) stay fixed, unguarded. Nor is a key the browser owns: End in a one-line field whose caret
  already stands at the end of its text scrolls the box around the field to its end in Chromium and WebKit, a plain
  `<input>` on any page too, and a specimen leaves the browser's keys to the browser. The save bar's jump of #994
  (`v1-dr-500`) was that End, which the review's typing pressed first; a typed letter moves nothing
  (`tests/site/save-bar-typing.spec.ts`). The specimen host gives a
  label's hidden choice the focus with no scroll, and puts the boxes around the label back for three frames where a
  component hands the focus on to the part it draws (`specimens/label-presses.ts`); a link to a place gives the focus
  back to itself once the browser has jumped (`keepFocusOnLink` of `specimens/fragment-links.ts`); a header that one at
  a time opens below an open one is held in place while the section above folds (`holdInPlace` of
  `specimens/summary-place.ts`), and where that scroll has nothing to take back, at the page's start where every reader
  begins, the folded section keeps its room as the removed items below do (the help list's Returns went 88px up on a
  phone as Delivery times folded, `v1-wd-21`: `foldedAbove` of `specimens/accordion/accordion-model.ts` names the
  sections a press folds above it, `useHeldRooms` keeps them; `tests/site/accordion-meter-menu-bar.spec.ts` presses,
  taps and keys from the page's start, which the press sweep never does, since it brings each control to the middle of
  the window first); a line that a press writes keeps its longest sentence's room (the off canvas State box,
  the cookie answer line, the parcel list's message, the check answers' send box), a mark that stands beside the words
  counted (the one card's refusal took three lines beside its cross where the card kept two, and the Provider choice
  under the card went 20px down as it came, #880), and so does a row that a choice
  writes into (every triage lane row says its next step, every block of the focus frame keeps the room of Read); a row of
  removable items keeps a removed item's place, empty and dashed, so that Restore stays where it was (the pills, the
  tags, the token field's recipients), and a list that lets the rooms of its removed items go does so only when the
  reader is done with it, a mouse that pressed as it leaves the list and a finger at its next press outside it, never on
  a timer and never on the leave of a mouse that WebKit sends when the page scrolls under a finger's point, and keeps the
  height of its box under them, so that what stands below holds still when they go (`useHeldRooms` of
  `specimens/shared/use-held-rooms.ts`: a timer of 1.5 seconds took the advanced search's next field 108px up under a tap,
  #914, the rule editor's "Value of rule 7" 122px and the resource list's next Remove 66px, #920; a room goes by its
  item's words, since a chip whose id is its place gave the room to the next word, which slid under the finger;
  `tests/site/held-rooms.spec.ts`); a control that a choice of rows or items changes its row with stands at the row's
  fixed side, never spread by `justify-between` among neighbours whose width the choice changes, and a choice that makes
  the part above it taller holds it under the pointer (`holdInPlace`): the sortable table's page size field went 88px
  left at 1280px as 5 rows per page made six page buttons, 272px right at 768px as they wrapped, and 720px down as 25
  rows came after 10 (#930, `tests/site/data-table.spec.ts`; a choice in a native select's own list is no press the
  sweep makes, so the specimen's own test reads it); a part whose rows a press reorders takes `overflow-anchor: none` (the CSS grid's
  tiles, the tea shelf); a control that folds a sidebar stands where the fold does not carry it (the collapsible
  sidebar's toggle at the header's start); a notice docked flush with the window's foot
  keeps the page still a moment after a focus on its controls that no press came before (a press, on the stage's
  "Operate the specimen" too, reveals nothing), which WebKit scrolled about 290px
  (`specimens/cookie-consent-banner/docked-focus.ts`, #724); a focus that a press hands on scrolls only for a key
  (`handFocusWherePressed` of `specimens/shared/hand-focus.ts`: the toast's Put back slid the page 486px to the row it
  put back); a press that makes a page shorter keeps its height as room at the foot (a static specimen's document,
  `specimens/summary-place.ts`, and a React panel, `holdHeight` of `specimens/shared/hold-height.ts`: the checklist set
  aside took the cards 387px down at the page's end), and a table keeps its room for a page of fewer rows, so that the
  pager under it stays under the pointer (Safari has no scroll anchoring, and 25 rows to 5 took the sortable table's page
  size field 480px up, #874); parts that a choice swaps stand in one grid cell, the unseen ones
  `visibility: hidden` (the colour roles, the role swatches' sentences, the confirmation's gate line, the clickable
  cards' answer line); a page whose
  parts a press opens below the window's top takes `overflow-anchor: none` (the avatar group, the outline view, the
  content chunks, the job log, the onboarding checklist); and a select whose list takes the focus as it opens keeps the page round
  its button (`holdPageAroundPress` of `specimens/label-presses.ts`); the first focus of a popup that a press opens scrolls
  only for a key (`handFocusWherePressed`, given by the specimen in place of Base UI's own, which focuses with no
  `preventScroll`): the action sheet's first row stood below the window as the sheet slid in, and WebKit and Firefox
  scrolled the page around the stage 503 to 645px to it, and Firefox 358px up to the cascader's first option (#850); and
  a surface that an engine lays out again on a press keeps each row as tall at every width it may take (the HUD card's
  Stop shortcut keeps its keys on a line of their own: WebKit laid the card out once more at a placement's width, where
  they fitted beside the name, and the card scrolled to its end came back 8px under the finger, #851); and a panel above
  the controls that a press writes into keeps the room of its longest lines on a phone, since WebKit has no scroll
  anchoring to hold what stands below a part that grows (where Chromium raised the scroll 6px, WebKit moved the image
  cropper's Rotate buttons 6px and the time field's samples 2px, #850); a box that holds a scrolling panel's room
  against a fold keeps its floor in a flex column (`shrink-0`), since a flex item with a `min-height` of its own may
  shrink to it and let its rows overflow it (the docs tree's held box did, and folding Importing at the tree's end still
  took the tree's scroll and dropped the row 108px in Firefox and WebKit, #850); and a load's skeleton draws as many rows
  as the page it brings back (the sortable table's five rows stood for ten, and the end of the load dropped the pager
  240px in every engine, #850); a banner never offers what the state does not draw (the feed's new items could arrive
  over a failed first load, which draws its error alone, and Show handed the focus to a row that was never drawn, so the
  focus fell to the page body, #850); a focus that a press hands to an editable region puts back, in the same task,
  every scroller the engine moved for it (WebKit on Linux scrolled the page to the trip note's region whatever
  `preventScroll` said once a real click came first, and Clear note dropped 173px under a mouse and 241px under a
  finger, #850); and a hold that keeps a pressed header under the pointer ends at a scroll it did not make, since at
  the page's top, where it cannot take the fold back, it ran its 90 frames and pulled every later scroll back (the
  accordion's next header stayed low, and its own press lifted it 43px in WebKit on Linux, #850); and a choice that
  writes into a part above its control holds the control where it stood (`holdInPlace` of `specimens/summary-place.ts`,
  called from the control's change), as Chromium's and Firefox's scroll anchoring hold it and WebKit, which has none, did
  not: the chip a language writes wrapped the advanced search's applied filters onto one more row at 390px in every
  engine, and the Language select went 54px down in WebKit alone (#951, `tests/site/chosen-select-place.spec.ts`); and a
  part that slides out of sight goes out of sight with its slide's last frame, its `visibility` turning in the same transition, never on
  a timer of the slide's length, which an engine may run after the slide has ended (the phone's off canvas panel stood
  slid out but drawn, and its Close rested 256px to the side in Firefox, #869). Test:
  `tests/site/specimen-presses.spec.ts`, every
  specimen page by a mouse at 1280px and a finger at 390px in each state of `tests/site/specimen-press-states.ts`, with
  the proof of each state on a page built wrong in that one way. The read waits for the mark each load sets by the
  page's own `MutationObserver`, never by `expect`, which asks again every 500ms once its first 270ms are over and so
  saw a page ready up to half a second late on each of the some 70 loads of a part; it reads an entry's stage once the
  page's arrival is over; and on arrival, by a mouse, it puts away with Escape a specimen's overlay that a press opened,
  as a reader with a keyboard closes what is open, where it loaded the page afresh for each control after it (#868; a
  finger has no Escape, and its read still loads the page afresh). Its first read is kept by the
  page 100ms after the pointer lets go, on the page's own clock: a test process that a loaded Mac held up read the
  confirm modal after its 200ms close and named the row's Delete that the dialog had covered (#874).
- **Room held for a press is a place the layout already has, never a blank band at rest** (the audit of version 1, issue
  #504). The room that keeps a press from moving the page showed as empty space at rest on two specimens: the chat
  launcher's page held 31rem for its open panel, most of it empty, with the tile at the fold and "Save my list" out of
  the still; each row of the inline edit kept a phone's 96px under a value of 44px. The opened part stands where the
  layout has room already: over the page's own content (the launcher's panel lies over the page's body, and the page is
  as tall as the panel needs above the tile, 23.5rem, and no taller), or in the line of what it replaces (the inline
  edit's Save and Cancel stand beside the input at every width, a check and a cross of one set and one stroke on a
  phone (`CheckIcon` and `CrossMarkIcon` of `specimens/shared/popup-icons.tsx`; `pr566-mi-104` found a bolder cross of
  another set) that name themselves in words to assistive technology, so that the open value is as tall as the read
  view and the hint under it stays). A part that changes after it opens keeps its height: the launcher's answer takes
  the place of the line under its heading, so that a chosen question stays under the pointer. Held room never parts
  words from what they belong to: a line whose room is wider than its words at rest starts where they start, beside
  what it speaks of, and the room stretches after them. The catalogue's count stood at the end of a `justify-between`
  title row in a box held for its longest press sentence, so "112 connectors" floated 528px from "Connectors" at 1280px
  (`pr563-dr-107`, `pr563-wd-105`, `pr563-mi-106`); it follows the heading 16px after it now, and stands right under
  it on a phone. A line held for the sentences a press brings says something at rest in the room it keeps: the hint
  whose place an error takes, or what the press will do, and that sentence is the longest the line holds, so that its
  room is never taller than its words at rest (#689, `pr608-wd-103`: the browser bubble's card held 64px of blank card
  between the email box and Log in at 390px, and the social login's one card 60px under Continue with Chertwhorl; the
  first says "Use the address you sign in with, such as name@example.com." there now, with an icon as its error has, and
  the second "Chertwhorl confirms who you are, then brings you back to this card."). A row whose send can bring several
  errors at once keeps the room of all of them, one line each, and that room is the one band this rule allows: the
  table form's Address and Phone number rows show three errors together when an empty form is sent, so one line for a
  row's longest error would push the rows under it and Send membership from under the pointer (#756, `pr321-mi-102`,
  declined for that reason: 70 to 156px under a row at rest). Test: `tests/site/held-room.spec.ts`, at 342, 390, 768
  and 1280px, the count in `tests/site/found-layout.spec.ts`, and the table form's Send membership in
  `tests/site/press-keeps-place.spec.ts`.
- **A line that a press writes, and a row that a press moves, keep their room from the start** (the review of #266 and
  #218, `pr266-mi-1`, `pr266-mi-2`). A status line that is empty at rest and takes a sentence at the first press, an error
  line that appears under a box, and a row that leaves one list for another (a workspace to the trash and back) all push
  what lies below them, and the button just pressed with it. The line lies in one cell of a grid over an invisible copy of
  each sentence it can ever say (the words painted by `content: attr(data-sentence)`, so that the page holds no second
  copy of a sentence for a reader or a test to find), so that its box is as tall as the tallest sentence at the width the
  page has now (`specimens/shared/ReservedNote.tsx`; `specimens/shared/ReservedLines.tsx`, which keeps an icon's width in
  front, for an error line under a box); two lists that exchange rows (a workspace to the trash and back) are as tall
  together whichever way the rows are shared: each workspace keeps its place in the list while it is in the trash, empty and
  dashed, and the trash holds the room of four rows (`PLACE_CLASS`, `TRASH_CLASS`, `specimens/toast/undo-class-names.ts`).
  The sentences are
  read from the model, never typed a second time. A value that opens in place (the inline edit) draws nothing between
  its input and the hint under it: an error takes the hint's place, over a reserve of every error the value can have
  (`ReservedLines`, the hint and the error in one cell); a save says itself once, by a spinner in Save where its check
  stands and by the status line, never by a second "Saving…" under the input; and the status line keeps the room of its
  longest sentence (`ReservedNote`). Before, the saving line and the error line came between the input and the hint and
  the status line wrapped to two lines on a phone, so the rows below dropped 16 to 46px on every open, save and error
  (the review of #566, `pr566-dr-107`, `pr566-vl-101`, `pr566-wd-105`, `pr566-mi-101`, `pr566-mi-103`). Test:
  `tests/site/held-room.spec.ts` reads where the next row stands after each step of an edit (open, an empty name's
  error, cancel, saving, saved) at 342, 390, 768 and 1280px.
  The reserve holds at the stage's 342px as at a page's widths, and a copy of a paragraph's words wraps as the paragraph
  does (`text-pretty`: a specimen's document gives every `p` `text-wrap-style: pretty`). The character counter's error
  went beside its count onto a second line, and the product tour's caption took a second line, so a finger's tap in
  WebKit's stage found Overfill the boxes 80px and Next step 14px from where they stood (#908): the line under each
  box keeps the room of its error and of its hint, and the caption the room of every step's caption
  (`tests/site/press-held-lines.spec.ts`).
  A piece of an exhibition holds the same. The liquid glass piece's line "Layers on: ..." stands over its switches and
  went from two lines to one when Blur was turned off, so the Blur switch rose 24px from under a phone's finger
  (`v1-mi-300`, #958): the line keeps the room of its longest list, every layer on
  (`specimens/exhibitions/liquid-glass/Layers.tsx`; every switch turned off and on, then All off and All on, at 342,
  390, 768 and 1280px in `tests/site/exhibitions.spec.ts`).
  A sentence built from a count and a name keeps a copy for each name at the widest count (figures of one width,
  `tabular-nums`, only narrow with fewer digits): one guessed sentence is no reserve. The catalogue's status kept "32
  connectors. Pressed Juniper Terminal; ...", and a press of Amber Counter wrote a second line at 768px and pushed the
  grid 12px down (`pr563-mi-107`; `widestStatuses` in `specimens/card-grid/catalogue-model.ts`, and all 24 cards of a
  page pressed in `tests/site/press-keeps-place.spec.ts`).
  What a reader types into the line is the one thing that cannot be reserved. The States key, and the
  button that was pressed, are measured against the page's heading before and after every press, at 342, 390, 768 and
  1280px: `tests/site/press-keeps-place.spec.ts`.
- **A control whose words change with its state stands first in its box** (`v1-mi-401`, #979). A summary that holds
  "Show more" after a cut text put "Show less" 24 to 48px higher, where the cut text had stood, once the text opened
  under it: the press sweep reads the summary's box, whose top held, and not the words inside it. The words stand on the
  box's first row in both states, and the summary's stretched `::after` makes the open text its own to press, so that a
  second press at the same point closes it. Proof: `tests/site/text-truncation-specimen.spec.ts` presses twice at one
  point at 342, 390 and 1280px.
- **A part that arrives and a part that leaves cross-fade.** A strip that a press closes and the slot that takes its
  place (`banner--legal-strip-dismiss`) fade over 200ms on `opacity` and `visibility` under `no-preference` (the
  strip stays drawn while it fades and is `inert` from the first frame) and swap in one frame under `reduce`; the
  strip's close control stands at the end of its first line on a phone, as the key's sample has it, never alone on a
  third row. Proof: `tests/site/press-keeps-place.spec.ts`.
- **A menu that a press or a gesture opens starts closed over a page of other controls, words and figures.** A variant
  whose menu would lie open on arrival over the controls it acts on starts closed (`stillState: "closed"`): the first
  screen is the page, and the menu is one gesture away and a named state of the key. Three variants had it open over
  other controls: `app-shortcut--home-screen` (four icon names), `the-three-dots--overflow-menu` (four "More actions"
  buttons) and `combo-button--option-with-consequence` (a switch). On 2026-12-06, before the last of them was added, 80
  of 573 variants arrived open, 23 of them with an overlay, 3 of those a menu. The donut chart's palette menu lay over
  no control, and over the whole ring and the first five legend rows of a phone's stage, so that the first screen showed
  a menu and none of the chart it recolours (the visual scan of production, finding `v1-scan-P01-2`); it starts shut now,
  and `?state=open` gives the open menu. A menu that is the entry's own subject (`pop-up-button--sort-key-direction`)
  may start open and cover the words it acts on: the menu's popup says so in its markup, `data-covers-by-design="<why>"`,
  and a rule keeps no list of such variants in a test. `menu--edit` arrives closed (#525): its open menu covered the
  Keys list on a phone, so the menu is one press away and a pinned "Open" sample of its key (`lists-specimens.spec.ts`). Measured as the controls, and then the elements with words of
  their own, the drawings and the pictures, whose middle lies under a `role="menu"` on arrival, for every variant that
  arrives open: `tests/site/review-186-specimens.spec.ts`.
- **A page whose key says "press this to watch it" arrives waiting for the press.** A run that arrives already running
  (`stillState: "open"`) takes the press away from the reader: `spinner--sending-line-under-button` sent its own order
  on arrival and its key said "Press Place order above to watch the send" while the button was dimmed and then gone
  (`pr245-wd-2`). It arrives with the button lit and the status line empty (`stillState: "closed"`), the run is one press
  away and a named, pinned state of the key, and `?state=open` still gives the run. Proof: `tests/site/found-forms-b.spec.ts`.
- **A popup that a specimen draws inside its page is positioned fixed** (found by the production QA, now Page QA, on
  `donut-chart--palette-menu-with-ramps`). It takes `positionMethod="fixed"`: its first position is read before its
  offset parent is known, and WebKit keeps the sideways scroll that the first position made (40px at 768 and 1280) after
  the popup has settled. Proof: `tests/site/found-search.spec.ts` (no sideways scroll).
- **A phone's stage is 342px, not 390px.** The stage of an entry frames a mobile specimen at 342px (390 less the page's
  sides and the stage's own padding), and the specimen is laid out for that width: nothing runs under a control, no name
  breaks word by word, and no title of one line wraps. A row that cannot hold its parts at 342px wraps by the width of
  its own panel (a container query, `specimens/calendar/class-names.ts`) or takes the key to a row of its own
  (`specimens/virtual-keyboard/class-names.ts`), and a phone's columns are narrower and set in `text-xs`
  (`specimens/tree-grid/class-names.ts`). Measured at 342px with a touch screen: `tests/site/review-186-specimens.spec.ts`.
- **A key's sample is the thing it names, whole** (the review of #266, `pr266-dr-1`, `pr266-mi-3`, `pr266-vl-1`, `pr266-wd-2`
  and `pr266-wd-4`). A sample that stands beside its words in a cell of 9.5rem is 100 to 140px wide, and a toast's
  follow-ups broke word by word ("Go / to / trash"), a card's last word left it and a notification's title was cut to
  "Weekly su…": a picture of a thing that the thing is not. A key whose samples hold a row of words, a card or a list
  row lays itself out with `layout="samples-above"` (`StateKeyList`), the sample at the item's whole width. At 342, 390,
  768 and 1280px no text of a sample is cut (`scrollWidth` at most `clientWidth`), none reaches past the sample's right
  edge, and a one-line follow-up stands on one line. Proof: `tests/site/set-g-specimens.spec.ts`.
- **A message stands in a slot of its own, above the key** (`pr266-dr-3`). A toast that sticks to the window's foot lies
  over the lower states of the key on arrival and hides their words. The toast of a page with a key stands in a slot
  between the controls that raise it and the key (`TOAST_SLOT_CLASS`): as tall as the tallest toast, so that a message that
  comes or goes moves nothing, with a quiet dashed line while nothing is in it. At 342, 390, 768 and 1280px the toast on
  arrival overlaps no sample of the key. Proof: `tests/site/set-g-specimens.spec.ts`.
- **A specimen is the thing by its entry's own checks.** A specimen of a bento grid has a tile that spans more than one
  column or row and leaves no hole (`bento-grid--mini-ui-tiles` had six equal tiles): from 960px three columns (the diff
  and the log two wide, the connect tile two tall: nine cells), from 640px two (the diff and the log two wide: eight
  cells), below that one, in the order of the markup, one gap between all. Measured as the tiles' boxes: the sum of
  `(width + gap) * (height + gap)` of the tiles is the grid's. A picture inside a tile is cropped between its rows and
  never through the letters of one, and no line of code runs past its panel at 342, 390, 768 and 1280px. A key's sample
  of a tile holds the picture that its words name. Proof: `tests/site/review-set-f-found-designs.spec.ts`.
- **A bar folds by the width of its own frame, never the window's.** The rail of the fake application (56px from 768px)
  and the frame's sides come off the window, so a bar that folds at the window's `md` is 24 to 80px short of the room its
  row needs between 768 and about 820px, and breaks its controls' words over two lines (`Contact us`,
  `Get Cindermoth`). The bar is a container (`@container/bar`) and its parts ask `@min-[46rem]/bar:`; a control of a bar
  never breaks inside (`whitespace-nowrap`). Measured: no control of the bar has two lines of words, at 342, 390, 768,
  816 and 1280px. Proof: `tests/site/review-set-f-found-designs.spec.ts`.
- **A group of choices keeps its choices on one row, or on rows of equal choices.** Two radio chips under their legend
  stand in two equal columns, so that a narrow window (390, or a phone's 342px stage) never leaves one chip alone on a
  row. Proof: `tests/site/review-set-f-found-designs.spec.ts`.
- **A surface inside a surface has a smaller radius, and a concentric one where the gap is narrower than the outer
  radius.** What is held takes a radius under the radius of what holds it, and where the gap between their edges is less
  than the holder's radius, the holder's radius minus the gap. A holder that is rounder than its gap is wide gives the
  held surface its corner: an 8px strip that held a 10px sheet 12px in is 22px; a 12px frame that held a 12px bar 8px in
  is 20px; a 4px ground that held a 6px button 8px in is 14px; an 8px sample that held a 20px card 12px in is 32px. A
  radius is never made smaller to fit: the sample is a picture of the real thing at the real radius. Measured as the
  computed radius and the gap of the named pairs: `tests/site/review-set-f-found-designs.spec.ts`. The row of a key
  (`rounded-lg`, 8px) that holds a sample 12px in is no part of the rule.
- **A region that scrolls sideways shows that more lies beyond its edge.** A code column cut through a letter says
  nothing, and a sentence above it is read after the fact. The region fades at each edge that holds more: two sticky
  edges of no width inside the region, each drawing a gradient to the region's ground, so that neither a scroll bar nor the
  region's focus ring lies under a fade (a `mask` on the region would clip both). For a reader who allows motion, in a
  browser that can drive an animation by a scroll (`animation-timeline: scroll(nearest inline)`), the left fade comes in
  over the first 40px and the right one leaves over the last 40px; elsewhere the right one stays and the left one stays
  out. The pattern is `specimens/blame-view/file.html` (`.track`, `.edge`). On 2026-12-06 24 of 573 variants had
  a sideways region at 390px, none of the other 23 with a sign of this kind: they are listed in issue #249.
  Measured: `tests/site/review-186-specimens.spec.ts`.
- **A state change that moves a box is a transition, and what is inside never changes width on the way.** A rail that
  opens (`specimens/navigation-rail/class-names.ts`) moves the width of its window over 250ms under `no-preference`,
  and draws each form at its own final width inside it, so that the window uncovers it and nothing is squeezed; it is a
  CSS transition, so that a press in the middle turns the move round from where it is. Under `reduce` it is one step.
  A glyph that swaps with a state starts at a quarter of its size, with no opacity and 4px of blur, and settles in 300ms
  (`specimens/copy-button/copy-icons.tsx`).
- **A count in a sentence takes its noun in the singular at one.** "1 character", never "1 characters", in the status
  line, the error line and the note of a paste alike: the sentences of one specimen take their count through one
  function (`charactersWords` in `specimens/character-counter/counter-model.ts`). A count that a static specimen's CSS
  writes takes its noun from a counter style: the product listing's line said "1 products on this page" (`v1-dr-202`,
  #957), and `counter(shown, sp-product-noun)` writes "product" for 1, its one fixed symbol, and "products" for every
  other number, its fallback (`specimens/product-listing-page/catalog.html`; the line at 0, 1 and 2 in
  `specimens/product-listing-page/catalog.test.ts`). #957 swept the template strings by hand and left the counts that
  JSX writes: infinite scroll's end said "1 items" and the property filter "1 replies" and "1 shares" (`v1-dr-852`,
  `v1-mi-852`, #1032). `specimens/count-nouns.test.ts` holds the rule for every specimen: `valuesBeforeWords` of
  `specimens/shown-words.ts` reads each value that a template, a JSX element's text or a style sheet's `counter()`
  writes straight before words, and `specimens/count-nouns-scan.ts` names each one before a plural noun unless the
  value is fixed (a constant, a number other than 1, a decimal), a condition above it parts one from many (the same
  value equal or not to 1, over 1 or at most 1, under 2 or at least 2; "at least 1" parts nothing), or the word is a
  verb of its list. A count takes its noun from `countWords` of `lib/count-words.ts`, the specimen's own noun function or
  a counter style (the recurring event picker's saved line, `specimens/recurring-event/picker-mode.test.ts`). Its proofs
  build a module and a style sheet wrong in one way each. It reads the noun straight after the count or after "more",
  "new" or "other": a count with another word between ("3 unread messages") is beyond it, and no specimen writes one.
- **A column of figures is set in a face with tabular digits, in cells of one fixed width.** The sort menu's sizes and
  ages (`pr245-mi-4`) were Albert Sans in cells that took the width of their own words, so that the digits of one row
  stood a character off those of the next (a spread of 19.5px at 342). They are Geist Mono at 12px (`font-mono`, which a
  specimen's document makes Geist Mono, "Typefaces") with `tabular-nums`, each in a cell of one width, the figure in a
  right-aligned box of its own so that a unit of another length (`1 day ago`, `3 days ago`) keeps its digit in the
  column. Proof: the sort menu's tests in `tests/site/found-onboarding.spec.ts`.
- **Focus never falls to the page body.** A control that takes itself away or goes inactive when it is pressed (a Close
  that empties a strip) hands the focus to the control that opened the thing, or to the heading that takes its place. A
  control with nothing to do stays on the Tab path as `aria-disabled`, not `disabled`, which would drop the focus: the
  stop of the menu bar extra's macro player (the pill, the ring, the disc) is one real button in every phase and is
  `aria-disabled` at Idle, so that Enter at Stopped, which takes the macro to Idle, leaves the focus on it (the review of
  round 3, `pr242-vl-102`). Measured as `document.activeElement` after the keyboard press: `tests/site/ten-foot-ui.spec.ts`
  and `tests/site/menu-bar-extra.spec.ts`. Only a focus that the pressed control held can fall: Safari gives a pressed
  button no focus, so in WebKit the Fitts target and the feed's new items banner went with the focus on the page body
  before the press as after it, while Enter on either hands it on in every engine (#850), and Safari on a Mac gives a
  clicked link none either (the docs layout's outline links, #874). The press sweep judges a fall only where the control
  or the link held the focus through its press (`noteFocusOfPress` of `tests/site/specimen-presses.ts`). Try again,
  which goes with the failure it answers, hands the focus to the notices it reloads (the pull to refresh notice board's,
  where Firefox left it on the body after a tap, #874). A notice that is
  answered (a cookie notice's card, bar or dialog) hands the focus to the control that brings it back ("Cookie
  settings"), in the commit of the answer and without scrolling the page (`useNoticeFocus`, which `ConsentPage` calls
  once for all nine variants; a dialog gives the focus back to nothing where the notice ends, `finalFocus` false);
  "Cookie settings" hands it on to a card's or a bar's first control (`data-specimen-start`) where it stands, with no
  scroll, since the notice comes back docked at the window's foot, and a mouse answer draws no ring on the control it
  lands on. Measured in each of the nine cookie variants, with and without
  motion: `tests/site/cookie-focus.spec.ts`. A row of a menu or a sheet that closes it hands the focus to the button that
  opened it, and a row that leads nowhere in a picture of a site calls off its jump, since a browser's jump to a place
  that takes no focus (`#article`) takes the focus off the button again (the floating navbar's phone sheet, "Get
  Cindermoth", `pr562-dr-101`); a Clear that goes with the empty result it clears hands the focus to the field it
  cleared (the card grid's "Clear search", `pr563-dr-106`). An item of a menu that runs closes it and hands the focus to
  the menu's name in the bar (the access key's Edit menu). A Clear of a row of filters goes with the filters it takes
  away and hands the focus to the first filter it cleared, or to the button that opens them (the applied filters' Clear
  and Clear all). A sheet that no button opens gives the focus, as it closes, to the control that raised it (the
  standard bottom sheet's pin, `finalFocus`). A button of a set whose members change with each press (the access key's
  on-screen letters, the recipe chips' suggestions) hands the focus to the button that then stands in its place, or to
  the last one of a set that got shorter (`changeAndFocusInPlace`, `specimens/shared/focus-in-place.ts`). A button that
  a card or a field replaces hands the focus to it: the card's heading (the combo gems' Next page), the field (the
  inspector's Detach), and the list a load goes into until its first new row takes it (Load more; issue #605), and the
  other way round (issue #626): a token's button hands it to the Detach that takes its place, the stage-clear card's
  Read again to Next page, Load more's Clear search to the search field it cleared, the recipe chips' Clear filters to
  the first filter chip. A key that closes the menu the focus stands in (the access key's physical letter that runs an
  item, Escape) hands the focus to the menu's name in the bar, as the item's own press does. A pick in a dropdown that
  closes it gives the focus back to its button, and Escape inside a sheet to the button that opened the sheet (the
  floating navbar's Product and Menu, issue #594; Safari, which focuses the screen's main for a press on a link, had
  closed the dropdown as the focus left it, before the click of the pick, so a focus that only a press moved to such an
  area closes nothing); a link of a picture of a site that leads nowhere (the bar's "Get Cindermoth") calls off its jump
  and keeps the focus. The row that takes the focus draws the ring: a class list that
  holds `outline-none` beside `focus-visible:outline-2` draws none at all, since Tailwind 4's `outline-none` sets
  `--tw-outline-style: none`, which `outline-2` reads for its style (Load more's first new note, issue #627; seven more
  class lists of six specimens held the pair, #732). No class list of a specimen holds `outline-none` beside a width of
  the ring and no style of it (`specimen-rules.test.ts`). Measured
  on every specimen page, for every link and control shown on arrival that its press takes away (gone, hidden, `inert`),
  by a mouse at 1280px and a finger at 390px in Chromium, Firefox and WebKit: `tests/site/specimen-presses.spec.ts`
  (issue #574); the presses of a control that only a press or typing brings, and the keyboard's Enter on the controls of
  issue #605: `tests/site/focus-after-press.spec.ts`. A static specimen has no script to hand the focus on, and its
  markup shows a state by a check box or a popover that its style reads: a tag's, a pill's or a token's cross hides its
  item, a row of a settings list replaces the list with its detail, a toast's Dismiss hides the toast, Send hides itself
  once sent. The browser left the focus on the hidden check box or dropped it to the page body, and Safari, which
  focuses no pressed button, had it there all along (issue #614). The static specimen's component gives every such press
  the rule (`passFocusFromGoneControls`, `specimens/press-focus.ts`): once the press has done what it does (a frame, and
  the end of a fade of the control or of what holds it), what was pressed and is no longer drawn hands the focus, when
  it has fallen, to the check box of a pressed label where that box still stands (the alert's and the inline alert's
  Close left the box that "Show it again" drew, which Chromium and Firefox focused on the press and Safari never did,
  issue #628, until both became buttons, #1039),
  else to the field that the press emptied, where that field still stands (the search field states' clear control,
  which goes once its field is empty, handed it to the next state's field, and the next letters typed changed that
  state's sample, #1129),
  else to the control whose press brought it, when that one is back (the detail's Back
  gives it to the row that
  opened the detail, Start again to Send), else to the next control of the page that can take it (what takes its place:
  Show again, Start again, the detail's Back, the next cross, the field after the last token, the Restore button after
  the last tag), else to the one before, without scrolling, with the keyboard's ring in the window after a key and none
  after a press (below, "A focus that a script hands on says whose it is"). Only a press can
  take a control away: one that could not take the focus as the press began (the live label of an inert field in a
  picture held in hover) moves nothing, since focusing the next field scrolled a phone's page 78px (the placeholder
  text's States). A press inside a popover is the popover rule's, below. Measured in `specimens/press-focus.test.ts`,
  and on the pages of issue #614 by `tests/site/specimen-presses.spec.ts` (the alerts' Close in WebKit too); the
  controls of issues #626, #594, #628 and #1129 by a mouse, the keyboard and a finger in
  `tests/site/focus-after-press.spec.ts`.
- **A popup that a press outside closes gives the focus back to its button, unless the press chose a control.** The
  fake application's scrolling area has `tabindex="-1"` (`AppScreen`), so a press on empty space moves the focus to it,
  in Chromium, Firefox and WebKit alike. Base UI returns the focus only from inside the popup or from the page body,
  and a popover not at all after a press outside, so the focus stayed on the screen's scrolling area: the reader's
  place in the list was lost and the next Tab began at its top. A popup whose button must get the focus back (a menu,
  a panel) gives its root `onOpenChangeComplete={returnFocusAfterClose(buttonRef)}` (`specimens/shared/return-focus.ts`),
  which focuses the button once the popup is gone, from the page and from an element that takes no press of its own,
  and leaves the focus on a control that the reader pressed or that a choice focused on purpose. Measured as
  `document.activeElement` after a mouse press on empty space: `tests/site/the-three-dots.spec.ts` and
  `tests/site/waffle-menu.spec.ts`. A static specimen's popover has no script of its own, and the browser leaves the
  focus on the page body after a press outside it (and after any close in a browser that does not focus a pressed
  button), and gives it back after an Escape without scrolling: a keyboard reader who had walked into the HUD panel's
  tall card lost the ring below the window (`pr563-dr-102`, `pr563-dr-104`). The specimen host gives every such
  popover the rule (`returnFocusFromPopovers`, `specimens/popover-focus.ts`): when it closes and the focus has fallen to
  the page body or stays in it, the focus goes to the button that opened it, unless the press chose another control,
  and a keyboard's focus on the button is brought into the window. Measured in `specimens/popover-focus.test.ts` and,
  by mouse, keyboard and touch, in `tests/site/focus-after-press.spec.ts`.
- **A non-modal popover whose nested popup closes gives its controls their Tab stops back.** In Base UI 1.9, a non-modal
  popover's portal sets `tabindex="-1"` (saving the old value in `data-tabindex`) on its controls when focus moves to a
  nested dialog or menu portal, and restores them only when focus returns with a named `relatedTarget` (upstream fix
  `mui/base-ui#6339` is not released yet). When the nested popup closes after removing its focused control, `relatedTarget`
  is null and every control inside the open panel stays at `tabindex="-1"`, so Tab leaves the panel for the page (#1131,
  #1133). A specimen with a dialog or menu nested inside a non-modal popover calls `giveBackTabStops(panelRef.current)`
  (`specimens/shared/portal-tab-stops.ts`) when the nested popup closes, which restores each `data-tabindex` attribute
  without touching the popup container itself and becomes a no-op once Base UI ships the fix. Measured in
  `specimens/shared/portal-tab-stops.test.ts`, `tests/site/notification-center.spec.ts` (#1131) and
  `tests/site/found-search.spec.ts` (#1133).
- **A row of toggles that is one Tab stop is marked so.** A static specimen's row of check boxes drawn as toggles was a
  Tab stop for each, and no arrow key moved along it, while its entry's check says the group takes one Tab stop that
  the arrows walk (`v1-dr-105`, #943). A static specimen has no script of its own, so the element that holds such a row
  carries `data-roving`, and the specimen host gives every marked row the rule (`walkRovingRows`,
  `specimens/roving-rows.ts`, as Radix's and Base UI's toggle groups do): one Tab stop, the control that last held the
  focus or else the first, the arrow keys move along the row and wrap at its ends, Home and End reach its ends, and Enter
  turns a check box on and off as Space does. A row of radios keeps the browser's own walk and no mark. Measured in
  `specimens/roving-rows.test.ts` and, in Chromium, Firefox and WebKit, in `tests/site/toggle-group.spec.ts`.
- Read without scripts, a specimen's page says that the specimen runs only as a script, and shows the variant's still
  in its place once the variant has one; until then it promises no picture.
- **A button that says it opens a panel opens one that is drawn.** The menu bar extra's Steps, Log and Settings buttons
  lit up and the line said "Open panels: Steps" while the window drew nothing (`pr242-wd-107`, `pr242-mi-102`,
  `pr367-wd-103`). Each open panel is a region of the made-up window, named by its button, over the grey lines of the
  screen, whose height does not change when it comes or goes; it fades under `no-preference` only and a second press, or
  Escape, closes it. Proof: `tests/site/menu-bar-extra.spec.ts`.
- **What a specimen says is what its pixels do** (the review of #187, groups Q and T2). A figure that a specimen states (a
  colour, a chroma, a hue, a lightness, a distance, a limit, an angle, a count, a height, a ratio, a curve, the markup
  it prints) is what the painted page has, and the specimen's spec reads it back from what the browser draws (a decoded
  screenshot, a computed style, `getAnimations()`, a box), never from the source. A figure that is computed comes from
  code under unit test, and a test holds the literals a static specimen prints to that code's output. The page says how a
  chosen number was chosen, and a row that cannot paint a number says what it paints instead. What a specimen says an
  engine does (how a browser paints a colour outside the screen's range) is measured in Chromium, Firefox and WebKit and
  dated on the page, where the page says "three engines" or "one browser and another" and never names a maker
  (`specimens/real-names.test.ts`; the review of #235 found the two rules at odds, `pr235-mi-1`), and what a standard
  asks is said apart from what the engines do. A behaviour the specimen cannot run is said as what an app does, beside
  what the specimen does: a static specimen runs no script, so a hold of the stepper's plus steps once, and its Pressed
  cell, which said that holding repeats the step, says both (#879, `tests/site/specimens-say-and-show.spec.ts`). A comparison of two rows differs
  in what it compares alone (the same hue, the same lightness). Code a specimen prints is what it shows: copying the
  printed text paints the same pixels. Proof: `tests/site/chroma-gamut-specimens.spec.ts`,
  `tests/site/palette-banding-specimens.spec.ts` and `tests/site/glass-scroll-chart-specimens.spec.ts`.
- **A palette is judged under colour-vision simulation and in greyscale.** A specimen that shows categories states the
  method of its simulation without the names of its authors, since a specimen names no real person (a published
  physiologically-based model of colour-vision deficiency, 2009, severity 1.0, applied in linear sRGB; the paper stands
  in the entry's `read` list, where sources are named whole) and, for normal
  vision, deuteranopia and protanopia, the least pairwise OKLab distance (times 100; under 2 reads as one colour), and
  offers each view beside greyscale. The colours are found by a search, never by eye, and every mark carries its name
  beside it. A claim of equal lightness states the range that the painted bars measure.
  Proof: `tests/site/palette-banding-specimens.spec.ts`, `lib/palette-search.test.ts`, `lib/colour-vision.test.ts`.
- **A demonstration of a blur, a grain or a banding is drawn at the size its arithmetic names, over something that
  shows it.** A panel has a fixed height in pixels and the arithmetic prints it; simulated steps are at least 8px wide
  and at least 3 of 255 apart in every channel; grain adds noise of mean zero in whole 8-bit levels, so that no
  engine's rounding moves the level (the mean of the grain panel equals the smooth one within 0.5 of 255); a blur is
  shown over a backdrop with edges (shapes, stripes or text drawn for the site), where the same panel with the effect on
  and off differs by at least 20 of 255 a pixel, and the words on it hold 4.5:1 against the brightest pixel behind them.
  Firefox's and WebKit's screenshots leave a backdrop filter out while their screens draw it: a lone box with
  `backdrop-filter: blur(28px)` over a drawn disc, with no ancestor, reads sharp in both pictures and blurred in
  Chromium's, while `filter: blur(28px)` on the disc is blurred in all three (Firefox draws a screenshot without WebRender,
  Mozilla bug 1657997). So a backdrop blur is read from Chromium's pixels, and a review never judges one from the other
  two engines' pictures: the translucent rail's material read as clear glass there (#878). What those pictures do hold,
  the picture showing through a material and not through a flat one, is read in all three.
  Proof: `tests/site/palette-banding-specimens.spec.ts`, `tests/site/glass-scroll-chart-specimens.spec.ts`,
  `tests/site/visual-effect-material.spec.ts`.
- **A state the platform draws or hides is also drawn by the specimen.** A box that overflows shows a cut row and an edge
  of its own where the platform hides its scrollbar until the reader scrolls, and the page says so; a box with its bar
  hidden shows neither. A chart's marks are proportional to the figures it names (each bar is its figure's share of one
  baseline, within 1px), a number a sentence gives (the gridlines left, a count) equals the number painted, and a control
  that opens and closes shows a drawn mark that differs in shape, not in colour alone. A smooth shape is read at its
  joints: a curve a label calls smooth is drawn from 60 points or more through a spline, and its spec measures the turn at
  every joint. A rising sequence of swatches stands in one row or in equal rows, never cut with half of the second row
  empty. Proof: `tests/site/glass-scroll-chart-specimens.spec.ts`, `tests/site/chroma-gamut-specimens.spec.ts`.
- **A link that leads inside a specimen does not scroll the page, and a button that does something says it.** The place
  a link leads to stands in the window's own foot, and no link moves by more than 40px at 342, 390, 768 and 1280; a
  button that acts changes the words of a `role="status"` line (a static specimen holds the state with a popover that a
  button opens, no script). A short specimen page keeps its heading and the control just pressed where they are,
  whatever is chosen (`align-self: start`, or the room of the tallest choice reserved). A code listing is set so that no
  value breaks inside (`nowrap`), at 342px too. A class name that a Tailwind utility owns (`ring`, `grid`, `container`,
  `table`) is never a specimen's own. Proof: `tests/site/glass-scroll-chart-specimens.spec.ts`,
  `tests/site/palette-banding-specimens.spec.ts`, `tests/site/chroma-gamut-specimens.spec.ts`,
  `tests/site/found-onboarding.spec.ts` (the one-sentence splash's arrow says what it did).
- **A specimen that plays once has a Replay button, and a motion under a second has a Speed choice.** Replay is a button
  (Enter and Space work, its name never changes) that plays the thing again from its start in one press, and
  "Four times slower" is a choice that every duration and every caption of the page follows. A caption that names a
  timing curve names the curve the animation runs, written as CSS writes it (`cubic-bezier(0, 0, 0.2, 1)`, never
  `ease-out` for another curve), with the length in milliseconds in use; the spec reads the running animation back. A
  mark that says where a thing is stands where the thing is, within 0.5px, and a thing held at its start stands inside
  its frame. A swap of two faces (a flip) draws one of its faces in every frame except within 2 degrees of edge-on: a face
  that arrives is visible from its first frame, a face that leaves stays until the turn is over, `backface-visibility`
  stops the one pointing away, and no `visibility` change is timed against an angle. A frame that holds nothing while its
  thing is away names itself with a word and keeps its size. Proof: `tests/site/motion-static-specimens.spec.ts`.
- A specimen lays out so that no box depends on a machine's own measure. The stills are recorded on one machine and
  compared on another (`tests/site/stills.spec.ts` compares each element's styles, sizes and places exactly, and the
  daily run of CI reads it on a Linux runner: that is the measure of this rule), and a box that a machine measures its
  own way, by a pixel or less, fails one. The fix is always a layout, never a branch on the operating system, a
  tolerance or a skipped still. What has failed, and what closes it:
  - A field (`<input>`) has a `width`. With none it is as wide as twenty of its letters, and a flex item's `flex-basis`
    is not its width to a parent that is as wide as its content.
  - A control as the browser draws it (`all: revert`) has what differs by machine set: a select's `background-color`
    (white on one, light grey on another) and its `width` (its own width is its letters and its arrow).
  - Text is set in the page's own faces, Albert Sans and Geist Mono, which the document serves: never a face the page
    does not serve (`Impact`, `Arial Black`, `Courier New`), and never a character those faces lack (`←`, `→`, `▾`,
    `›`, `✓`): the machine draws it in its own face, at its own width. Draw it as an icon
    (`specimens/shared/popup-icons.tsx`). A weight the page does not serve (Geist Mono has 400 and 500) is made by the
    machine as well, at its own width: a box that holds such words has a width of its own.
  - **Code is set in Geist Mono by every way a specimen can ask for monospace.** `SpecimenDocument.astro` sets three
    names on the body, because the theme sets its own on `:root`: `--font-mono` (what `var(--font-mono)` reads),
    `--default-mono-font-family` (what the reset's `code`, `kbd`, `samp` and `pre` read) and `--blume-font-mono` (what
    Tailwind's `font-mono` reads: Blume's theme is `@theme inline`, so the utility skips `--font-mono` and took Blume's
    machine stack, `ui-monospace, "SF Mono", "Cascadia Code", Menlo, ...`; 50 of 588 variant pages drew text in it, and
    the dated test below read none of them). `--blume-font-body` does the same for `font-sans`. A `font-family` that a
    specimen's own style sheet, style attribute or style object writes never starts with `ui-monospace`, `monospace`,
    `SF Mono`, `Menlo`, `Consolas` or the like. Tests: `specimens/machine-measures.test.ts` reads the declarations of
    every specimen of the catalog, whatever day it was added (its other causes are read from 7 December on), and keeps
    the document's variables; `tests/site/specimen-faces.spec.ts` reads the computed first family of every text of every
    specimen page, in a browser, and fails on a machine's monospace face from a class or a declaration alike.
  - Geist Mono is set at 13px or 16px (12px lies under the floor of text, "Specimens: feedback, motion and states"), where the runner's rounding of the face's descent (0.295 em) agrees with the
    Mac's. At 14px (4.13px of descent) and 15px (4.43px) the descent rounds down, and Blink on Linux then borrows a pixel
    from the ascent: every line of that size stands a pixel higher than in the still, 6% of the pixels of a page of
    mono text (the terminal transcript of the Chat bubble). A page of mono text sets its lines at whole pixels too
    (`line-height: 22px`). `specimens/machine-measures.test.ts` finds a rule that names the face and sets one of these
    sizes, in every specimen.
  - An inline `strong` in a mono face (the document gives a `code` its own line height, below) in a line of text has a set
    line height smaller than the line's: `leading-4` (16px) in a `leading-5` (20px) line. Where its face stands at a different distance from the baseline
    than the text's and its box is as tall as the line's, the line is a pixel taller on one machine; a box that lies
    inside the line's is not seen by it. Never `line-height: 0` on a block or a flex item: it collapses the box (a chip
    was 4px high, a label 0px); only a word that stands inside a line, with no box of its own, can carry it
    (`specimen-files.test.ts` lists the files that have one). A chip that stands beside a label is as tall as the
    label's line and centred with it (`items-center`), not on its baseline. A class list that sets `font-mono` at
    `text-sm` (14px) is the same fault as a rule that names the face at 14px, and `specimens/machine-measures.test.ts`
    finds it in every specimen (the code of `specimens/holy-grail-layout` and the symbols of
    `specimens/inline-validation` stood at 14px on a 20px line: the line was two pixels taller on the Mac, and the
    look of the still differed on the runner).
  - **An inline `code` has a line height under its line's, and the document gives it one.** `SpecimenDocument.astro`
    sets `line-height: 1` on every `code` that is not in a `pre`, a `div` or a `section` and has no `leading-*` class and is no `code.whole` (no
    specificity and no layer: it beats a utility such as `text-xs`, so a `code` that needs its own line height sets a
    `leading-*`, which it then keeps, or a rule of its own, which beats it; a `code` that a `div` or a `section`
    holds is the item of a flex or grid box, a box of its own with the height its parent gives it: the rows of the type
    scale and of the token tree stood a few pixels closer when the rule took it too), so that the box of the code lies inside the line's. With the
    line's own height the box of a mono word stood a pixel outside the line's on the runner (the two faces' ascents and
    descents are rounded by each machine its own way, and Blink on Linux borrows a pixel from the ascent where the
    descent rounds down), and the line was a pixel taller than on the Mac: 14 variants (anchor positioning, APCA,
    aspect ratio box, asymmetric easing, blame view, breakout, colour wheel, counter, em, linear gradient, object fit,
    path bar, picture-in-picture, accessible authentication) failed `tests/site/stills.spec.ts` on the runner for this
    alone. A short code that stands whole (`code.whole`, a rule of its specimen) is an inline-block set by the words'
    baseline in most specimens, and a box set by the baseline stood a pixel apart on each machine. Where that failed
    (eight specimens: all caps, bidirectional text, outline colour, scrollbar colour, floating navbar, flexbox layout,
    colour space and path bar) the specimen's rule is an inline box that does not wrap (`white-space: nowrap`,
    `line-height: 1`): it moves to the next line whole, has no box of its own for the still to read, and stands on the
    baseline. A code hung from the top of its line (`vertical-align: top`, with the offset the baseline had given) stood
    1px off the words' baseline on the runner, which the baseline test of `tests/site/specimen-document.spec.ts`
    (`readCodeOffsets`) measures; a rule for every `code.whole` in the document put each 1 to 3px above the words on 20
    pages. A specimen that sets a line height of its own on a `code` sets one under its line's. Test:
    `specimens/specimen-document.test.ts` holds the rule of the document and the list of every rule of it that sets a line
    height (a new one fails the test), and
    `tests/site/specimen-document.spec.ts` reads every specimen page for a `code` in a line of words whose line height is
    its line's or more (none may be).
  - **A box that stands in a line of words does not stand on the words' baseline, and a row of different sizes is not
    aligned on it.** An inline-block, inline-flex or inline-grid box (a chip, a badge, a tag, a key, a dot) in a line
    of words hangs from the top of the line (`vertical-align: top`, moved down by `margin-top` or `position: relative;
top: Npx` where it stood lower), or is a block of its own (`flex w-fit`, `block w-fit`) where it stands alone in its
    container; an inline word set in another face or size has a line height of `1`; a row of items of different sizes
    or faces is `items-center` or `items-start`, never `items-baseline`. A box set by the baseline stood a pixel higher
    or lower on the runner, and the look of the still, which reads the box, differed (accessibility annotation, agenda
    view, check answers, dark patterns, hover, one thing per page, bulk action bar, dashboard, floating navbar,
    kanban board, waffle menu, status bar, visual effect material, z-index, form label, gutter, flexbox layout).
    `tests/site/specimen-document.spec.ts` reads every specimen page for the three and fails on any page that holds one
    (the last ones, the navigation bar's short code, the catalogue's title row and the job log's two whole paths, were laid
    out by the rule in #500).
  - `specimens/machine-measures.test.ts` reads every specimen (it read only those added from 7 December on until the
    visual review of #185 found 21 pages with a close, a tick, a caret or an arrow typed as a character). A page whose
    subject is the cause says so in its markup, with its reason in words of 20 characters or more:
    `data-machine-face="the page is about the machine's own serif face"` on the page that shows a machine's serif, sans
    or mono face, and `data-machine-length="the page is about the ch unit"` on the page that is about `ch` or `ex`.
    A file that another pull request changes for a finding of its own stands in `LEFT_TO_ANOTHER_PULL_REQUEST` with the
    reason, and the test fails on an entry that no longer shows its cause, so that the list only shrinks.
  - Words in a picture are HTML over the drawing, in a box of a set width at a place of whole pixels, never SVG
    `<text>` in a scaled `viewBox`, whose box is at a fraction of a pixel.
  - A length is in pixels or `em`, not `ch`, `max-w-prose` or `translate(-50%)` of words: a `ch` comes to a different
    thousandth on each machine.
  - A picture or a box of a set size in a flex row does not shrink (`shrink-0`): it would give up the width of its
    neighbours' words, which each machine measures its own way.
  - A row of items of different sizes or faces is not aligned on their baseline (`align-items: baseline`): each machine
    puts the baselines a pixel apart. Stand the items at the top (with the offset the baseline gave) or in the middle.
  - A box that stands inside a sentence and is nearly as tall as its line (the 26px chip of a 28px line) hangs from the
    top of the line (`align-top`), moved down to the middle by `relative top-px`, which moves what is drawn and no box.
    `align-middle` stands it by the machine's own measure of the letters' x-height and the line came out a pixel taller
    on the Mac than on the runner (`specimens/steps/task-results-class-names.ts`).
  - A size that a container decides (`cqw`) is written once, as a registered length (`@property --u`) set on the
    drawing inside the container, which computes to pixels and inherits; the rest of the drawing takes shares of it
    (`calc(var(--u) * 3)`). Forty-nine `cqw` in eight containers took a third of a second to lay out on one machine and
    a second on another, and the page was not ready for two (`specimens/top-shelf/home-screen-band.html`).
  - A percentage padding or margin that a still reads resolves against a width that no min-content pass of the layout
    lays out: a box above it takes inline-size containment (`container-type: inline-size`), so that the intrinsic sizes
    its ancestors' `auto` tracks ask for never lay out what is inside it, and its own tracks may follow its card.
    Chromium on the runner now and then gave `getComputedStyle` the padding of such a pass, 56.25% of 62.39px (the
    min-content of the caption `padding-top: 56.25%`, "padding-" before its break) for 56.25% of 157px, once in 25 to 160
    loads under load (#384). A container query length in its place ran a padding that only looked like the percentage the
    page is about (#498), and fixed widths in its place left the old way's boxes 104px wide in a card of 260 to 318px, a
    third of it empty and both code captions broken over two lines (`pr563-dr-105`, `pr563-mi-105`). On the runner, with
    the boxes filling their card, 600 loads read 88.3125px with the containment, and without it 4 of 12 runs of 50 loads
    read a stale 33.78px (#577). Proof:
    `specimens/aspect-ratio-box/states.test.ts`, and in `tests/site/aspect-ratio-box.spec.ts` 200 loads under a CPU
    slowed one to eight times and the boxes filling their card at 342, 390, 768 and 1280px.
- **A page arrives at rest, and `?state=open` is what a reader's actions make** (the review of #245 and #356, `pr245-mi-101`,
  `pr245-dr-102`, `pr220-wd-101`, `pr356-mi-101`, `pr356-dr-101`, `pr356-vl-101`). An open state that a reader's own
  actions would make takes the page away from the reader: the save bar stood raised over a name already typed over
  (`Fieldnote Beta` under the saved `Fieldnote`) while its key said "Change the name above to raise the live bar", and the
  TV remote arrived after five presses, its line saying "Button: Right" and its window panned to tile 6 of 7 with the title,
  Home and Play off the screen at 342, 390 and 768px. A page whose still is a state that presses, typing or taps make
  arrives at rest (`stillState: "closed"`; the save bar, the TV remote, the touched TV screen and the habit log), the
  actions are one press away and a named state of the key, and `?state=open` gives the state that the presses make. The
  still and the accessibility tree of such a variant are its arrival, the rest state, since a still stands for what a
  reader meets first; no recording keeps the open state, so every rule of every page reads both addresses
  (`withOpenStates` of `tests/site/built-pages.ts`: the fit, faces, controls, document,
  utilities and shared-parts reads, the curly marks and the rules of the site). A layer
  that is the entry itself (a menu, a dialog, a list, a panel) may stand open on arrival, and a live line that the open
  state owns (a toast, an overlay a lost connection raises, a wait that runs by itself) says so in its markup,
  `data-open-by-design="<why>"` on the line or a box above it. Measured as the live lines (`role="status"`,
  `role="alert"`, `output`, `aria-live`) of every variant whose file says `stillState: "open"`, at 342 and 1280px: they
  are the lines of the same page at `?state=closed`, or an open layer stands on the arrival that the closed page lacks.
  Proof: `tests/site/specimen-arrival.spec.ts`.
- **A number that changes in place is set in tabular figures** (the review of #218, `pr218-mi-102`). A count, an angle, "Page
  1 of 2", "n of 10 rows ticked" and "Trash (n)" that a press changes move the words beside them when their digits are of
  different widths: the tilt's angle line was 148.6px for 1.1 degrees, 168.1px for 4.4 and 166.8px for 8.8, a jump of
  19.5px of a centred line. The element whose digits change carries `tabular-nums` (`font-variant-numeric` in a static
  specimen's style; the served Albert Sans has the `tnum` feature, "Typefaces"), or is set in Geist Mono. The document sets
  no figures of its own: a rule for the live lines (`role="status"`, `role="alert"`, `aria-live`, `output`) in
  `@layer base` was measured over all 631 pages at 342, 390, 768 and 1280px and changed the boxes of 37 pages (289 elements'
  widths, a drawer's column by 100px, one new overflow), and the same rule on the whole body changed 287 pages and the line
  count of 30, so each specimen sets the figures of its own numbers. Measured as every element whose digits
  changed while each control of a page was pressed once (the words around them the same, a number in place and no sentence
  swapped for another), in the proportional face, at 1280px: `tests/site/specimen-numerals.spec.ts`. The read has three
  limits, and no other: it presses the first thirty controls of a page (a calendar's days or a table's rows show the same
  of each kind), it does not press a control that an earlier press took away, and a press that leaves the page ends the
  round of that page. A form with a password box is pressed like any other, its sending button too.
- **A press on a link that leads inside a specimen leaves the page where it is, and a press on a control throws nothing
  from under the pointer; one read presses every shown one** (the reviews of #242, #264, #265, #279, #306 and #318:
  `pr242-vl-104`, `pr242-wd-102`, `pr264-vl-103`, `pr265-wd-104`, `pr306-wd-102`, `pr279-wd-101`, `pr318-wd-102`,
  `pr306-wd-101`, `pr265-wd-105`). A made-up application's link has nowhere to go (a menu row, a header's Download,
  "open the app"), and 397 static specimens give it the specimen's own top, `#sp-top`, the `id` of the `main` that holds
  it: a browser answers with a jump that puts the top of the `main` at the top of the window, and the pressed link left
  the screen by 189 to 1113px. The specimen host installs `specimens/fragment-links.ts` (as it does `focus-reveal.ts`),
  which answers a press on a link to a place of the page. The specimen's own top (its `main`, the empty place, `top`)
  that holds the link is called off: no scroll, no change of address, the focus stays on the link. Any other place, one
  that holds the link too (the group of lines that a blame view's message selects), takes its `:target` state, and the
  window and every box that scrolls around the link and the place go back where they stood in
  the scroll event that the browser sends before it paints the next frame (Chromium's screencast paints no frame at the
  place; the order of the events is the same in the three engines). Only the jump goes back: once the press has landed
  on a place with no box (a `hidden` place, such as the one a Close link leads to so that an open panel's `:target`
  ends), no engine jumps, so the press holds nothing and a scroll that comes after it, the reader's or a script's,
  stays where it took the page (#633: the hold took back the scroll that brought the next link into view, and the link
  was thrown by 259 to 299px; `specimens/fragment-links.test.ts`, `tests/site/glass-scroll-chart-specimens.spec.ts`).
  In the entry page's stage the jump inside the frame scrolls the page that frames it too, smoothly (WebKit by about
  600px on the review page's Change, Chromium and WebKit by 200 to 260px on the required field indicator's Cancel), so
  the hold puts back the scrollers of each page that frames the specimen's, from the frame up, as it does the
  specimen's own, and stops the smooth scroll the jump sets off there before its first step; it counts its frames on
  the outermost page, which outlives the frame (#633; `specimens/fragment-links.test.ts`,
  `tests/site/glass-scroll-chart-specimens.spec.ts`).
  A link or a button whose subject is the scroll or the focus's move to a far place (a skip link, an error summary's
  link to its field, a dot of a snapping scroller, a
  row of a wheel picker, whose press spins its value into the wheel's fixed band as a snapping scroller does, a
  link of a page list or of a table of contents that a scroll spy follows, the policy that a notice links to, a button
  that takes the reader past a list to the footer, a follow-up that puts the focus on the heading or the control it
  names (the onboarding checklist's Show me), a submit whose check fails and takes the focus to the first wrong field
  above it (the club form's Join the club, the credential blocks' Sign in)) carries
  `data-scrolls-by-design="<why>"` on that one control, with the reason in the attribute: the host leaves it to the
  browser and the read does not press it. A summary of an exclusive accordion is no such case: its press folds the open
  section above it, and the host keeps it under the pointer by scrolling the page back by what the fold takes away, frame
  by frame, until it stands still or the reader moves the page by a wheel, a touch, a key or a press
  (`keepPressedSummariesInPlace`, `specimens/summary-place.ts`; the form's sections moved 166px, #499). The page can
  only scroll back as far as it has scrolled: at its top there is nothing to take back, and the sweep, which brings each
  control to the window's middle first, never pressed there, while a reader who arrived at the form's sections pressed
  Your project at the page's top and saw it go 166px up in three engines (#499). So an accordion that shows one section
  at a time stands below its page's first window (the form's sections stand last), and its sections shut at once and
  open over 200ms, so that a section closing above the one just opened goes in one frame, which the hold scrolls back
  before the frame is drawn (WebKit drew the 200ms close in jumps that the hold chased a frame behind: 43 to 77px at the
  sweep's 100ms read). Test:
  `tests/site/form-sections.spec.ts` presses the summaries from the page's top with the least scroll that shows them,
  in Chromium, Firefox and WebKit. A mark on a box above a control exempts nothing: each control of a list of
  such links carries its own (`tests/site/specimen-presses.spec.ts` proves a link under a marked box is pressed and
  named, and `specimens/fragment-links.test.ts` that the host holds its press). A press that
  its page already answered (`preventDefault`), one with a modifier key or another button, a link with a `target` and a
  link in an `inert` part are left alone. `tests/site/specimen-presses.spec.ts` presses every shown `a[href^="#"]`, each
  brought to the window's middle first, by a mouse at 1280 and by a finger at 390, and wants the link within 40px of
  where it was 100ms after the press. It presses every shown button, `[role=button]`, summary and field the same way on
  one load of the page (a hidden check box or radio through the label that draws it, as a reader presses the chip, and
  a check box or radio is put back as it was once its press is read, so that each choice is judged on the choices the
  page arrived with and not on those of the presses before it; each is numbered first, so that a removed one does not
  shift the others; a control that an earlier press took away or covered, the Delete of a dialog that Cancel closed, is pressed on a fresh load; a field
  whose label says "Type <the words> to" is filled first, so that the control it keeps off is pressed on), and wants the pressed
  control within 40px of where it was and, past 8px, still holding the point of the press (a Delete that a line above
  moved by 23px is no longer under the pointer), the window to stay within 40px when the control is gone, and no other
  control named remove, delete, trash, discard, clear, erase or archive under the point after 100ms. It reads the
  controls that stand on arrival: the items of a menu and the buttons of a dialog that a press brings are pressed only
  when the page arrives with them. The proofs are small pages built with `setContent`, each wrong in one way (a link to
  a far place, a line inserted above a button, a press that sends the focus to a far field, a Remove that slides the
  next Remove under the pointer, a gate that keeps a button off, a chip of a hidden radio whose press hides the items
  above it) beside a page that is right.

### Motion and place in a specimen

The rules a specimen keeps in how it moves and where its controls stand. Each is held by the specs of the specimens that
state them (`tests/site/hud-panel.spec.ts`, `menu-bar-extra.spec.ts`, `combobox.spec.ts`, `applied-filters.spec.ts`).

- **What a specimen plays once on arrival ends within 2.5 seconds.** A specimen page is ready (`data-specimen-ready`, the
  mark the stage and the tests wait for) once its fonts have loaded, it has painted and every animation that ends by
  itself has ended, so a demonstration that plays once for 4.5 seconds kept its page unready for 5.3 seconds, over the
  five that a test waits (`specimens/spinner/breathing-arc.html` plays its load in 2.1 seconds now, and "Replay the
  load" runs it again). An animation that repeats for ever is not waited for, nor one that cannot end by itself (a
  paused one, one at a rate of 0, one in a part the browser skips, as the content of a closed `<details>` or of
  `content-visibility: auto` below the screen, whose `finished` never settles in Firefox and WebKit), nor one of an
  element the browser does not draw (`display: none`). An animation of an element that `visibility: hidden` hides ends
  in every engine and is waited for (#501, `specimens/frame-bridge.ts`). Proof: the sweep of every page
  (`tests/site/site-rules.spec.ts`), `tests/site/phone-overflow.spec.ts` and `tests/site/specimen-arrival.spec.ts` wait
  five seconds, hydration included, for each specimen page to be ready.

- **Every state change moves, and only under `prefers-reduced-motion: no-preference`:** a switch's knob and track, a tab,
  a tile, a row, a check mark, a swapped word or glyph, and the entrance and the exit of a popup, card, tray or column.
  Under `reduce` each shows at once. A transition names its properties (`transform`, `opacity`, a colour, a grid track),
  never `all`, never `width`, `height` or `margin`, and takes 150 to 300ms so that a press can interrupt it.
- **A popup leaves as it enters.** A popup that fades in from 95% over 150ms fades out the same way and is out of reach of
  a press from its first leaving frame. It may leave sooner and by less, never later or by more: the HUD's settings
  surfaces open over 180ms and close over 160ms with half the slide (the theme's `--dur-answer` and `--dur-leave`, as the
  site's menu), since a close as long as the open lingered over the page it fades across (`pr607-mi-105`, #686). A popup that is not Base UI's stays in the page, marked closed (`data-closed`),
  and goes `invisible` through a transition on `visibility`, never through `display`. A list that fades out keeps the
  rows it showed.
- **A card that takes room in the layout leaves as it comes, and is then taken away.** A first layer that is a card or a
  bar in the flow of the page (the cookie notices, docked to the window's foot) cannot only be `invisible` while it is
  away, since it would leave its room: it stays in the page `inert` and marked `data-closed` while it fades and sinks
  8px over 200ms on `ease-out` (the curve of a fade: Tailwind's default `ease-in-out` starts slowly where an entrance
  should be quick, the review of round 3; the banner strip's fade takes the same curve), and is taken out when the 200ms
  are over (`useNoticePresence`, as `useBarExit` does for the bulk bar). It comes back drawn out of its place for one
  frame and then fades and rises in, so that the transition has a start; a specimen that arrives with the card open
  draws it in place with no entrance, so that the hit areas and the stills read a settled page. A dialog is Base
  UI's and fades itself, so its `open` follows the state and is never `{state ? <Dialog /> : null}`. Under `reduce` each
  is one step. Proof: `tests/site/cookie-layers.spec.ts` (the opacity of the layer on every frame, and the curve of the
  seven cards and bars) and `specimens/cookie-consent-banner/NoticeMotion.test.tsx`. **A notice docked to the window's
  foot is the last part of its page** (#816, `pr742-dr-105`): after the footer and the state key, so that it rests under
  the key at the page's end and covers none of it, and so that "Cookie settings" brings it back docked at the window's
  foot from anywhere, with the page and the button just pressed where they stood. Before the footer it came back in the
  page's flow, mid-window at the page's end, and pushed the footer and the button 196 to 890px down. A card that stands
  16px above the foot keeps 16px of its own below it in the flow (`CARD_DOCK_CLASS`), so that at the page's end it rests
  there too and is not lifted over the key's foot. While a layer of
  the notice shows, "Cookie settings" has nothing to bring back and is `disabled`, not `aria-disabled`: a notice docked
  at the foot lies over the lower half of a short window, where the button was a covered stop that did nothing, and the
  focus never rests on it then (the press that brings a layer hands the focus into it, and the answer that takes the
  layer away hands it back to the button once it is live). Proof: `tests/site/found-cookie.spec.ts` (the notice under
  the key at the page's end, and Cookie settings pressed there at 390 and 1280px) and
  `specimens/cookie-consent-banner/CookieNotices.test.tsx`.
- **A focus that a script hands on after a keyboard action lands in the window.** A control that takes the focus because
  the reader answered with the keyboard (the footer's "Cookie settings", far under the cookie notice that the answer
  took away, or the control that a dialog returns the focus to) brings itself wholly into the window when the focus is
  the keyboard's (`:focus-visible`), scrolling no more than it needs (`revealKeyboardFocus` of
  `specimens/focus-reveal.ts`, called from the control's own `focus` handler: Base UI returns the focus with
  `preventScroll`, and the specimen host reveals only the Tab key's stops). A focus that a mouse or a finger set going
  draws no ring and scrolls nothing (the review of round 3: after Enter on "Reject all" the ring stood at y 1159 in a
  window 800px high). Proof: `tests/site/cookie-focus.spec.ts` (the nine cookie variants, the focused control inside the
  window and drawn at its centre) and `specimens/focus-reveal.test.ts`.
- **A focus that a script hands on says whose it is.** The move passes `focusVisible` to `focus()`: true when the
  reader's last input in the document was a key, false when it was a pointer's press (a mouse, a finger, a pen), heard
  on `keydown` and `pointerdown` in the capture phase. The browser's own guess copies the ring of the control that held
  the focus, and a press on a control that already holds the focus with its ring leaves that ring on: in Chromium and
  Firefox a tap on the cookie modal's Decline, which holds the focus on arrival, gave "Cookie settings" a ring, and its
  own `focus` handler then read the ring as the keyboard's and scrolled the page 582px down to the footer (the review of
  #562, `pr562-vl-103`); the dialog of choices' close button did the same in all three engines (#591). A control that
  already holds the focus cannot lose a ring by a second `focus()`: the first move must say it. A library that returns
  the focus itself (Base UI's `finalFocus`) passes `focusVisible` only for a keyboard close, so the specimen makes the
  move (`useNoticeFocus` of `specimens/cookie-consent-banner/`, the standard bottom sheet's close). Base UI's first focus
  of a dialog says nothing either, so a click on "Cookie settings" in the keyboard's ring brought the modal back with
  Decline ringed, and the preference dialog with its close (`pr601-mi-102`): a cookie dialog gives its own first focus
  and, back over a first layer, gives the focus to the button that opened it (`focusDialogStart` and `focusChoicesOpener`
  of `specimens/cookie-consent-banner/dialog-focus.ts`), which Safari, focusing no pressed button, had left to the
  notice's first link (`pr601-mi-103`, #680). Every hand-over of a
  specimen makes it through one helper, `handFocus` of `specimens/shared/hand-focus.ts`, which hears the document's last
  input; without it the reviews of #608, #631 and #632 found the ring after a press on the inline edit's value (copied
  from the input), the legal strip's Drafts heading, the nine hand-overs of #605 after a Tab and a click, and, in
  Safari, which rings every focus a script makes, the next cross, Show again and the settings list's Back (issue #655).
  Entering the stage says it too: the press or the key that enters is made on the entry page, so the specimen page
  hears that page's last input (`connectSpecimenFrame` of `specimens/frame-bridge.ts`, on the document that holds its
  frame): a press puts the focus on the first control with no ring and scrolls nothing, where it had drawn the ring and
  scrolled the choice cards' entry page 575px (`pr608-mi-104`), and the ring of that first focus had then been copied
  onto the next (the drawer's Close onto Release notes, `pr608-wd-104`); a key rings the control and brings it into the
  window. A label or a box that draws the ring of a control inside it draws it for the keyboard's focus inside
  (`:has(:focus-visible)`, `has-focus-visible:` in Tailwind), never for `focus-within`, which any focus matches: the two
  selects' Period label drew the white ring after a tap on Clear (`pr631-wd-101`), whatever the select said.
  `specimen-rules.test.ts` names a `focus-within:` outline or ring and a static rule that rings its own element for
  `:focus-within`. Proof: `tests/site/cookie-focus.spec.ts` (a mouse press on the answer that holds the focus, in the
  nine variants; a tap and a click on the two dialogs' first controls, the page where it was) and
  `tests/site/focus-after-press.spec.ts` (each hand-over above by a click once the keyboard's ring stood on the
  control, by a tap and by a key, on the specimen's page and in the entry's stage, and entering the stage, reading
  `:focus-visible` on the new focus and the outline of the label).
- **A dialog leaves clear what the specimen lifts over its scrim to be read.** The cookie specimens' sample bar, which
  says what an answer costs, stands over the scrim while a dialog is open; the dialog stands under the bar's foot
  (`useDialogPlace`, measured as the bar moves or changes its size), centred in the room left when it is short and
  scrolling inside it when it is tall, and never covers a line of the bar (the review of round 3: "Manage cookies"
  started at y 16 and covered the bar's second line at 1280px). It follows the bar in the frame that draws the bar's
  new place, not one frame later: a place that a scroll or a resize observer measures is committed inside that callback
  (`flushSync`), since a state set there is drawn by React in a task of its own after the frame (#702: a phone turned
  to portrait drew the dialog 28px over the bar's foot for a frame, and the layer spec, which scrolls the page back to
  its top and reads two frames later, once found it still at y 16 on a loaded runner). Proof:
  `tests/site/cookie-layers.spec.ts` (every point of a lattice over the bar is the bar, at 390, 768 and 1280px; the
  frame after a scroll and the frame after a turn draw the dialog under the bar, and the same reads find a dialog that
  follows one task late over it) and `specimens/cookie-consent-banner/use-dialog-place.test.ts`.
- **A `<details>` folds as a transition, and no line of its body is drawn outside its box.** Its body is one box
  (`min-height: 0; overflow: clip; overflow-clip-margin: 6px;` so focus rings inside it stay whole) in a
  `::details-content` that is a grid, and the track runs from `minmax(0, 0fr)` to `minmax(0, 1fr)` over 200ms with
  `content-visibility` allowed to change at the end (`transition-behavior: allow-discrete`), so that the content stays
  drawn while it folds; the arrow turns over the same 200ms and the rows below move with the body. An accordion that
  shows one section at a time opens its sections so and shuts them at once, so that a press holds its summary in WebKit
  too (the form's sections, #499; "A press on a link that leads inside a specimen leaves the page where it is"). A bare `0fr` keeps the
  body's padding as the track's least height, and a body overflows a track of no height, so the closed
  `::details-content` clips (`overflow: clip`) and the open one lets go of the clip (`overflow: visible`) only once the
  open has ended (`overflow 200ms step-end allow-discrete` in the transition of `[open]::details-content`): the review of
  #544 saw the first line of a body with 16px of padding drawn under the closed box at the start of an open and the end
  of a close, through the 6px that the body's own clip lets out (#588). A browser without `::details-content` keeps the
  instant fold. Under `reduce` it is one step. A body that draws a foot of its own (a border, a ground, lines that stand
  on its foot) keeps its whole height while it folds (`align-self: start`), so that the box cuts it at the box's foot: a
  track under `1fr` takes that share of a `::details-content` that is itself that share of its body, so a body stretched
  to its track stood at the square of the share, and the job log's log, its border and its last lines stood up to 172px
  above its step's foot for most of the 200ms (the review of #602, `pr602-wd-101`, issue #679). Proof:
  `specimen-rules.test.ts` (every static specimen with a live non-empty `<details>` declares a `::details-content`
  transition, and every fold on a grid track folds on `minmax(0, 0fr)` and clips until an open has ended),
  `tests/site/details-fold.spec.ts` (the strip under the box at five moments of an open and a close is the strip under
  the closed box, and the job log's log stands as far over its step's foot at each of those moments as at rest) and
  `tests/site/review-set-f-found-designs.spec.ts` (the release notes: the height of an opened release on every frame).
- **A state glyph that is swapped cross-fades.** Every drawing a state can take stays in the page in one cell, and the
  state's own is at full opacity; the box that carries it is one element in every state, so that its colour fades too.
- **A control that is pressed again and again keeps its place.** A name that changes with each press (a month, a phase)
  has one fixed width for every name it takes, centred, with tabular figures; a control that appears with a phase takes
  free room at the end of a right-aligned row. A surface that opens above or beside a control is always laid out and
  hidden with `visibility`, `opacity` and `pointer-events: none` while closed, so that opening it moves neither the
  control nor the page.
- **Hover stands under `@media (hover: hover)`, and a press state differs from hover.**
- **A static specimen that must answer a press with no script** uses a `<button popovertarget>` that opens a hidden
  `popover="manual"` element and reads `:popover-open` through `:has()`: it answers a mouse, a finger, Enter and Space
  (a check box takes Space and no Enter in any engine, and a label of a shown one is no Tab stop: #1016, #1018; the
  host now presses a hidden one on Enter, below). A state that stands at
  rest (the scrim's dialog, open on arrival) is held by a popover that is open when that state is not. An area that
  answers the same press but lies under another part at its centre (the scrim's dark area under its dialog) is a
  `<label>` of that button, not a second button: a button whose centre is covered is a control no press reaches there,
  and `tests/site/opened-touch-targets.spec.ts` pressed it at its centre until its time ran out. **Enter presses a
  hidden box's label as Space does, whatever it draws.** A check box and a radio take Space and no Enter in every
  engine, so a control drawn over one hidden with `.vh` took no Enter: a tag's, a token's and a pill's cross, a toast's
  Dismiss, Follow, Like, Save, Copy, Pin note and a diff line's + on fourteen pages (#1039), and a toolbar's Bold, a
  combo button's More save options, an outline's triangle, a settings row and a tour's Next on fourteen more (#1063).
  The fourteen of #1039 became buttons first and stay buttons, and `specimens/check-box-buttons.test.ts` holds their
  classes (`btn`, `x`, `xb`, `xi`, `add`, `act`, `again`) to it with `lib/check-box-buttons-scan.ts`. Every other
  label, whatever it draws (a pick, a segment, a tab, a switch, a check item, a toggle, a disclosure, a row), answers
  Enter by the specimen host: it presses a live check box or radio hidden with `.vh` on Enter once, as Space does, and
  stops the key's own work, which in a form would send it (`pressHiddenBoxesOnEnter`, `specimens/hidden-box-enter.ts`).
  A row marked `data-roving` answers Enter by its own rule (`walkRovingRows`), and a box drawn as itself keeps the
  browser's keys. No entry's check and no specimen's words say that Enter does anything else to such a box: they say
  what Space does (the check items' marks, the switch, the weekday squares, the toolbar). A Restore that brings back
  several items, and the Post comment and Cancel that clear a review's picked lines, stay the form's `type="reset"`: a
  button opens or closes one popover, so the host closes every `popover="manual"` of a form with its fields on the
  form's reset (`closeStatesOnReset`, `specimens/reset-states.ts`). Tests: `specimens/hidden-box-enter.test.ts` and
  `tests/site/hidden-box-enter.spec.ts` (Enter on one control of each kind, in Chromium, Firefox and WebKit), and
  `tests/site/focus-after-press.spec.ts` (Enter on a cross, a Dismiss and a toggle button).
- **A static specimen's form sends nothing.** A static specimen runs no script, so nothing answers a form's submit, and
  a form that does not say `method="dialog"` sends itself: Enter in the search field's live fields, and in the form
  sections' "Request form with errors", loaded the specimen again at `?`, lost what was typed and dropped the focus to
  the page's body (#1064, as #677 found on the token field), and the full-screen sections' form, whose `action` named
  its own section, loaded `?#sp-s3` the same way (the code review of #1064). Every form of a static specimen says
  `method="dialog"`, which sends nothing outside a dialog, so Enter in a field and a press of a button with no `type`
  keep the page, what was typed and the focus; a reset still resets. No button or input says `formaction`, or a
  `formmethod` other than `dialog`, which would send the form anyway. Tests: `specimen-rules.test.ts` reads every form
  and every control that could send one, proved on forms written wrong; `tests/site/static-forms.spec.ts` presses Enter
  in a live field of each form that holds one, in Chromium, Firefox and WebKit, and reads the address, the field's
  value and the focus.
- **A bar keeps what it says on a phone.** Under 640px a bar's controls stand together on one row, and the status line
  takes the row above and ends in an ellipsis: it is never hidden (`menu-bar-extra.spec.ts`).

## Patterns

The named solutions that the code holds today. Each has a name, the places that use it and the rule an implementer
follows. A page or a specimen that needs one uses the same component and the same classes and makes no second. A new
pattern is written here in the pull request that adds it. "The pill", "The first screen" and "The stage" above are
patterns too, each with a section of its own.

### Link rows

Used by: the home page's list of areas, "Atlas" (`features/indexes/LiveContents.astro`), the decisions' rows of the home page and the
Atlas index (`DecisionLinks.astro`), each area's index (`AreaEntries.astro`) and the licence page's links
(`features/licence/LicenceLinks.astro`). All draw their rows with `features/indexes/LinkRows.astro`. The Decisions section
of an entry page (`features/entry/EntryDecisions.astro`) is the same row in the entry's own sheet
(`entry-decisions.css`): it reaches 12px past the text, lifts under the keyboard and a hovering pointer (the second
surface, a 1px `--line-2` ring, an arrow at its end, its sentence turning white as its title's does), darkens under a
press, and keeps the page's double ring on its title's words, so that focus and hover look alike
(`tests/site/entry-decisions.spec.ts`).

- A list of rows, not of cards: a 1px `--line` rule above the list and under every row. The list reaches 12px
  (`--space-12`) past the text on both sides, so that a lifted row's shade frames the words; a row has 20px
  (`--space-20`) above and below and 12px at its sides.
- **The rules end at the text column.** The rule above the list and the rule under each row are pseudo-elements inset by
  the 12px the list reaches past the text (`theme.css`, `.link-rows[data-columns='1']`), so that they start and end
  where the headline, the lead and the pager's rule do. A list of rows with a sheet of its own draws them the same way,
  never as a border of the list: the Decisions index's border ran 12px past the column on each side, a few lines above
  the pager's rule (the reviews' `pr554-wd-102`, `pr554-mi-102`; `features/indexes/decisions-index.css`,
  `tests/site/decisions-index.spec.ts`).
- The title is the row's one link, at the lead step (`--type-lead`, weight 500, underlined 3px under its words). The
  link's `::after` stretches over the whole row, so the row is the target. Under the title stands one line at the lead
  step in `--fg-2`: the entry's definition, an area's sentence or a decision's sentence. A row that has a fact to give
  (the number of an area's entries, the day and the checks of a decision) gives it as a last line at the UI step (14px) in
  `--fg-3`, 4px under the sentence: an area row is its name, its sentence and its count, never a name and a count alone.
- A list of rows that each hold a sentence of their own (the areas of the home page) stands in two columns from 48rem, 24px
  apart: the list's rule stands above each column's first row, and every row keeps the rule under it. A phone has one.
- Under the pointer or the keyboard the row lifts, as "Focus and motion" says: a lighter shade with a ring, an arrow at
  its end, a rise of 3px. All of it only under `prefers-reduced-motion: no-preference`.
- A list that stands inside a section of an entry-page kind (a pick's "In the Atlas") has no rule above it and no margin:
  the section's head draws the one rule under its heading, and a second 24px under it was a double (the scan's
  `v1-scan-P03-9`). The list still reaches 12px past the text, for the shade of a lifted row, and the rule under each
  row stops where the section's own rule does: a hairline that went as far ran 12px past the heading's rule on each
  side, two widths of hairline in one section (the review's `pr339-mi-103`). The Decisions section of an entry page
  is the same row and has the same rule (`entry-page.css`, `entry-decisions.css`; `tests/site/frame-fit.spec.ts` reads
  the rules' left and right edges against the section head's).
- The sentence of a row, and the words that lead into the list, stop at the measure ("Measure"); the row reaches the
  column's edge.
- A row's title that is an address ("/api/docs/pages/atlas/components/drawer.json", on "For agents") is cut after each
  slash (`addressParts` of `features/indexes/index-lists.ts`, `titleParts` of a row, a `<wbr>` after each part), so that a
  line breaks between folders and keeps the file name whole, where it broke "drawer.j" over "son".
- A row gives each kind of fact a line of its own (a gallery's kind is its note, its site the line of meta under it),
  never two joined by a dot in one line: a dot that a phone's line began or ended with was a fault.
- Words that lead into the list carry the class `list-lead`, which has them arrive before the rows, and show only while
  the list has rows; they are one paragraph, never two blocks (the home page's: "Choose an area to find a pattern. On an
  entry page, read what the thing is used for and its checks."). An empty list reads "Nothing is published yet." (see "Rules").
- Only the words of the title carry the name that the page they open shares (`lib/shared-transitions.ts`), never the
  link, which takes a press while they move. A row whose page takes no title from it carries none: the home page's rows
  of areas ("Focus and motion").

### The pager

Used by: every page that has a row in the page tree: a documentation page, an entry, a pick and the pages of About, and
the pages of `pages/` too, a decision, an exhibition, a system and the front doors and indexes (`SiteLayout.astro` hands
the layout `SitePagination` and turns the pager on; `components/SitePagination.astro`, `components/site-pagination.ts`,
`theme.css`). Blume draws it; the site gives it the two pages and the rules below. A page that the tree has no row for
(the "Page not found" page) has none, and neither has the Decisions index (below).

- **It follows the page tree.** Next is the row under the one the reader is on, in the order of the tree the reader sees
  ("The page tree": the sections in the top bar's order, a group's own page before its rows, About last: Principles, For
  agents, the Changelog, the Licence). Blume's own order lists the pages that stand loose at the root above every group
  and sorts the groups by name, so that Next on the Licence led back up to Principles and Previous on the Galleries page
  led to the last exhibition (the scan's `v1-scan-P03-2`, `v1-scan-P01-7`). The home page, which the tree has no row for,
  stands first. A page the tree does not hold keeps what Blume found for it. `components/site-pagination.test.ts` holds
  the order; `tests/site/pager.spec.ts` walks Next through the built About group.
- **A title is read whole.** It is 17px, wraps in as many lines as it needs, and is never ended in an ellipsis (Blume's
  `truncate` from 48rem cut "Liquid Glass, taken apart layer …") and never broken inside a word: below 40rem the two
  cards stand one above the other, each the whole row, the page before above the page after, where two half-width cards
  left a title 105px at 390 and broke "Complement" over "ary colors" (the scan's `v1-scan-P01-3`, `v1-scan-P03-1`). A
  word wider than the whole card breaks where it must. A pager with one card has no empty half.
- **A pager with one card has no empty half, at any width.** A page at an end of the chain (the Licence, which ends the
  tree, and the home page, which starts it) has one card, as wide as the row, with its arrow at the end it points to;
  the stand-in Blume keeps for the missing card takes no room (`theme.css`, `nav > a:only-of-type`). Below 40rem every
  card is the whole row anyway. At 1280px the Licence's Previous card took 315 of 656px (the review's `pr339-wd-103`).
- **Every page of the chain carries it.** Next from one page leads to a page whose Previous leads back: the pages of
  `pages/` (a decision, an exhibition, a system, the indexes and the front doors) stand in `SiteLayout.astro`, which
  had `pagination={false}`, so that Next from Principles' Previous, the last exhibition, had no Next back (the review's
  `pr339-dr-101`).
- **The Decisions index has none.** Decisions is the first section of the tree, so its Previous was the home page, no
  page of the decisions, and its Next the first of its own rows, a few lines under that row: the foot of the page offered
  nothing the page did not (the reviews' `pr554-wd-103`, `pr564-dr-104`). It asks `SiteLayout.astro` for no pager
  (`hasPager={false}`); the home page's Next and the newest decision's Previous still lead to it, and its list is the way
  on. Another index keeps its pager: its Previous is a page of the section before, and its Next a way into a list of
  many rows.
- **A title ends on more than one word.** It is a short block and is balanced (`text-wrap: balance`, "Type").
- **The arrows keep their 16px.** A long title never squeezes them.
- Proof: `tests/site/pager.spec.ts` reads every title's lines at 390, 768 and 1280px, the card of a pager of one at
  those widths, the chain through the pages of `pages/`, the Decisions index with no pager and the pages that lead to
  it, and the last line of every title (never one word alone); `tests/site/entry-layout.spec.ts` holds the arrows and
  the right edge.

### Section track

Used by: the system page's navigation (`features/system/SystemPage.astro`) and an exhibition's pills
(`features/exhibition/ExhibitionPage.astro`), through the classes `section-nav` (the wrapper, as wide as the page, which
takes no press where the track is not) and `section-track` (`theme.css`).

- The pills of a page's sections stand in one capsule: a 1px `--line-2` border, the panel radius (`--r-panel`), the third
  surface (`--s3`), 6px of padding, the pills 2px apart. While the track floats over the page nothing of the page shows
  between the pills: loose pills 8px apart let the article's words and drawings show through (the scan's
  `v1-scan-P03-3`).
- It is one row at every width. A window too narrow for every pill scrolls the track inside itself, as the stage's tabs
  scroll: a row of pills that wrapped took a second row from 640 to 1023px and left "Read" alone on it.
- A track that scrolls says so, as the stage's row of tabs does: the row fades into the capsule's ground over
  `--space-64` at each edge that holds more pills, a gradient with no solid part, tied to the track's scroll by the browser (a scroll timeline:
  "Focus and motion"; the start's fade comes in over the first 16px the track moves, the end's goes over the last 16px),
  so that no frame of a wheel or a swipe shows a pill cut with no fade (#611: marks that a script set on each scroll drew
  the fade a frame late; a browser with no scroll timelines, Safari before 26, draws no fade rather than one over the
  first pill at rest), and so that "Read" never lies wholly outside the capsule with nothing to say it is there (at 390px the system page showed 4
  of its 5 pills and the exhibition 2 of its 6: the reviews' `pr339-vl-101`, `pr339-wd-101`). A fade of the capsule's own
  ground shows only through the letters under it, so it is about twice the 34px between the words of two pills (16px of
  a pill's side, the 2px gap, 16px of the next) and has no solid part: wherever the track stands, a pill's letters are in
  it, faded and still seen. A fade of 56px whose last 24px were solid left Five ways to wait at 390px with two pills and
  an empty band, the third pill's words starting in the solid part (#811, the reviews' `pr700-mi-104`, `pr700-wd-101`,
  `pr723-mi-103`). Since the fade shows only through letters, the track's end cuts a pill through its words at rest:
  where it fell between two pills' words, the track ended on a whole pill with its last letters dimmed and read as
  finished (Five ways to wait at 342px showed "What each one promises" and no letter of the four sections after it:
  #844, the reviews' `pr832-dr-101`, `pr832-mi-101`). So `installSectionTracks` of `components/section-track.ts` sets the
  pills' inline padding of each track that holds more (`--track-pill-padding`, read by `theme.css`) to the one nearest
  the theme's 16px, from 10 to 22px, at which a pill's words start a fifth of the fade or more inside the end and run on
  past it, or at which every pill fits (`pillPaddingThatCutsAPill`), as the page arrives, once its faces have loaded and
  when the window changes size; between two pills' words that is 22 to 46px, under the fade's 64px. The fades are the track's
  own `::before` and `::after`, stuck to the edges of the box that scrolls, and take no press. A pill the keyboard
  brings into view stops short of the fade (`scroll-padding-inline`). The stage's tabs also have a step with the number
  of tabs out of sight; the section track has the fade alone, since each pill is a link and a step would be one more
  control.
- A pill of the track has no ground until the pointer is on it (`--s4`), and its words are the second grey.
- The track is no Tab stop of its own: Firefox makes a box that scrolls one, and the first Tab into the track stopped on
  the list, with all its pills for a name, before the first pill (#697, `pr610-wd-106`, the fault the search dialog's
  row of chips had). `installSectionTracks` of `components/section-track.ts` gives every track `tabindex="-1"` as its
  page arrives, the router's pages too (`astro:page-load`). `tests/site/section-track-keyboard.spec.ts` tabs from the
  stop before the track through every pill of the system page and of an exhibition at 390, 768 and 1280px, and
  `components/section-track.test.ts` holds the attribute.
- A press ends on the pill it began on. Chromium and Firefox focus a link at the press (`mousedown`, or a tap's), and the
  track brought every focused pill clear of its fades: a pill under the end fade slid 35 to 196px from under the finger
  or the mouse before the press ended, and the click went to the list, so the page stayed where it was (#989, the
  reviews' `v1-wd-400`: "Sections folded" at x 318 at 390px). So only the keyboard's focus (`:focus-visible`) moves the
  track; a press leaves it where it found it. `tests/site/section-track-press.spec.ts` presses the pill under the end
  fade of every page that draws a track, by a finger at 390px and a mouse at 768 and 1024px, and reads the part's place,
  the address's fragment and the track's scroll at the press's `pointerdown` and at its `click`. A row of a site's
  control that scrolls sideways and moves a control on its focus takes the same rule.
- Every page that uses `.section-nav` (systems and exhibitions alike) keeps the track static below 40rem and sticks it
  (`position: sticky; top: calc(var(--header-height) + var(--space-12))`) only from `@media (min-width: 40rem)`, so the
  capsule never floats over phone content (`tests/site/frame-fit.spec.ts`). At the page's end it never clips behind the
  fixed header: it is a row of links, which holds whole at the bar's foot while the page's foot passes under it ("The
  frame"), where at the end of an exhibition and of a system in a window 720px high or less it stood at 40..94px under a
  bar of 0..64px, its pills cut and a press on their tops opening the bar's Variants, Atlas or Systems (#1067, #1075;
  `tests/site/stuck-boxes.spec.ts`). The track
  itself says nothing of `position` or `z-index`. The one track that sticks on a phone is a decision page's contents
  below 64rem, which is a scrollspy and stands on a band of the top bar's own ground right under it ("The decision
  page").
- Proof: `tests/site/frame-fit.spec.ts` counts the rows of the pills of the three exhibitions and the eight systems at
  390, 640, 768, 1023 and 1280px, and reads the track's ground; at 390px, with no script running, it reads that a track
  which holds pills out of sight draws its fade on that side and none at the other end, and
  `components/section-track.test.ts` holds the reveal of a focused pill. `tests/site/section-track.spec.ts` reads every
  page with a track at rest at 342, 390, 768 and 1280px: the fade has no solid part, and a track that holds pills past its
  end cuts a pill through its words, a fifth of the fade of them or more in view; and it reads Five ways to wait at every
  width from 320 to 389px as the window changes size. `components/section-track.test.ts` holds the choice of the
  padding.

### Equal cards

Used by: the principles and the tokens of a system page (`features/system/card-columns.ts`, `system-page.css`).

- A set of cards that are equal in size never leaves one card alone on the last row (liquid-glass's five principles
  stood four and one at 1280px, and two, two and one at 768px). The columns come from the number of cards (`columnsFor`,
  `cardColumnsStyle`), with one column below 40rem and the most columns that the window holds from 40, 48, 64 and 78rem
  (2, 3, 4 and 5): a count that divides the number of cards where there is one (four cards: two by two, or four across;
  eight: two or four), else the largest count that leaves at least two cards in the last row (five cards: three and two,
  or five across), else one column (three cards where only two fit).
- Proof: `features/system/card-columns.test.ts` holds the counts, `tests/site/frame-fit.spec.ts` measures the rows of every
  system page at 390, 768 and 1280px.

### The foot of a page

Used by: every page that a list of rows ends above the pager (an area's index, `/atlas/a-z`, the licence, the Galleries
page, the Changelog) and every page that has no headings. The Decisions index has no pager ("The pager"), so its last row
keeps the rule under it, as every row of a list does ("Link rows").

- **One rule stands between the page and the pager, and it is the pager's.** The last row of a list that ends the page
  has no rule under it, as the last row of an entry page's last section has none (`theme.css`, `a-to-z.css`, and the Changelog's own rule for the last version that is not hidden by its filter; on multi-column A to
  Z lists, each column's last row in the final letter group drops its rule at 55rem and above, while below 55rem only
  the final list's last row drops it). Before, a list's last rule and the pager's stood 48px apart (the scan's
  `v1-scan-P03-8`, `v1-scan-P02-3`, "A12" again).
- **The actions at the end of a page that has no headings** (below 1280px, in the mount at the page's end:
  `components/PageActionsMount.astro`) stand as the rail's do, in the page's own column: a row of "Copy page" with no
  rule above it. Blume draws a rule and padding round that block for the dropdown it usually rides in, which made three
  rules in a row with a full-width row between them and 56px of nothing (the scan's `v1-scan-P02-3`).
- Proof: `tests/site/page-foot.spec.ts` counts the rules between the last row and the pager of the area indexes,
  `/atlas/a-z`, the licence, the Galleries page and the Changelog at 390, 768 and 1280px.

### Section head with its count

Used by: the sections below the first screen of an entry page (Variants, Decisions, Read, See and Check) and of a
decision page (Read, Used for and Check): `features/entry/EntrySection.astro`, `EntryVariants.astro`,
`EntryDecisions.astro` and `EntrySources.astro`.

- A `<section>` named by its heading (`aria-labelledby`). The heading is an `h2` at the doc part step (`--type-doc-part`,
  26px), and its count stands beside it at the UI step in `--fg-2`, on the same baseline, as words ("4 checks").
- A 1px `--line` rule runs under both, 14px (`--space-14`) below them. A section is at most 760px wide and stands 56px
  (`--space-56`) below what came before it.

### State key

Used by: the specimens that show states a reader can only reach by acting (`specimens/<entry>/StateKey.tsx`, and the keys
that stand under a live part). All of them draw their key with `specimens/shared/StateKeyList.tsx` and its classes
(`state-key-class-names.ts`); the list takes its columns from its own width, so a key that stands beside a panel (the push
and inline drawers) or in a narrow column needs nothing of its own: the list has no `layout`, `listClass` or `itemClass`.

- A section headed "States", a sentence under it that says what the key is of and where the live thing is, then a list
  with one item for each state of the thing: a pinned sample over its name (an `h3`) and one sentence about how the state
  looks.
- **The list has as many columns of 18rem or more as its own width holds, with balanced rows so no state stands alone on
  the last row** (#341: a twelve-column container grid on `<section class="@container w-full">` steps at `37rem`, `56rem`
  and `75rem` with 16px between columns and 24px between rows, and `stateItemClassOf` assigns `twelveColumnSpans` from
  `lib/balanced-rows.ts` at 2, 3 and 4 columns: one column at 342 and 390px, two balanced rows at 768px and three at 1280px
  on a page that has the whole width, fewer where a panel shares it). A sample stands over its words in the whole width of
  its column, never beside them: a 9.5rem column squeezed a stepper's second arrow under its first, a select's caret
  onto a line of its own and a pack's name under its badge, and left the words 126 to 140px wide and up to nine lines
  tall (the reviews of #185, `P1`, of #187, `pr187-mi-15`, and of #143, `V16`). The words stop at 32rem.
- **A state is a hairline and no card.** A line over it, no fill and no radius: a sample keeps the radius of the thing it
  shows (4px to 16px), and no outer radius is concentric with all of them (the review of #143, `W8`: a card of 8px and 13px
  of inset held samples of 8px). A state is as tall as its own sample and words (`items-start` on the list, `content-start`
  on the state), never stretched to the tallest state of its row, so that a short one beside a long
  one leaves no empty room under it (`Y7`). Proof: `tests/site/specimen-shared-parts.spec.ts` reads every key of every
  specimen page at 342, 390, 768 and 1280px (the words under the sample, the sample as wide as its column and no more than
  8px wider than its state, which is the overhang of a badge on a card's corner into the gap between columns, the words a
  column wide, no radius, fill or border but the line over, no more than 80px of empty room under the words) and builds one
  key drawn the old way to prove the measure.
- The live specimen is the real thing, and the key is the page naming what each look is. A sample is held in its state
  by plain classes, not by the pointer, the keyboard or the board.
- A sample is a picture: `aria-hidden` and `inert`, with nothing in it that takes focus, so that it is never a Tab stop
  (`StateKeyList` draws every React sample so; a static key writes `inert` on the sample's box, or on the held copy that
  holds a control, "Specimens: feedback, motion and states"). `tests/site/specimen-keyboard.spec.ts` fails on a Tab stop
  in any held class and in any `aria-hidden` box: the Rest sample of `anti-design--page` (a live button and a field) was a
  stop with neither.
- **A sample of a part that has several layouts is that part, drawn by the part's own function.** The five bars of the
  menu bar extra draw each sample with the layout's own `children(bar)` and `lead` on a bar-like ground, in a fixed phase
  and with no-op handlers; a state that only the pointer or the keyboard gives (the stop's "Stop", the name under a disc,
  the fan) is held by a `data-held` mark that the part reads beside its `group-hover`, so that the key can never differ from
  the live part. `tests/site/menu-bar-extra.spec.ts` reads the names of the key's states at 342, 390, 768 and 1280px.
- **Every state of the key has a sample, and a key names only states.** The section whose `h2` says "States" is a list
  of items, each a pinned sample over its name and its sentence: a `dl` of cards of words (the menu bar extra's five bars
  and the five recurring-event pages had one) shows no state. A name that is no state of the thing (a width that stays,
  "Small screens"; a line the page writes, "Next added") is not in the key, or its sample shows what it names (two pills
  of one width). Proof: `tests/site/specimen-shared-parts.spec.ts` reads every specimen page for a `States` heading, React
  or static, and fails on an item with no drawn `aria-hidden` box.
- **A sample's words break as the page's own.** A name, a label, a title or a date (5 to 32 characters) takes no more
  lines in a sample than the same words take in the live part, at 342, 390, 768 and 1280px: a date in a cell that wraps
  ("Mar" over "5"), a title in a column of 100px, a window title that takes two lines in a sample and one in the page are
  a picture of a thing the thing is not. A sentence takes the lines its column gives it and is no part of the rule. A
  sample takes the live part's own class list (`CELL_CLASS`, not a copy that wraps). Proof:
  `tests/site/specimen-shared-parts.spec.ts` counts the lines of every such text that a key's sample shares with the live
  part.
- **A sample draws its state in the live part's own look** (#676, #688, #689). What tells the state apart in the live
  part (the edge, the corner, the words of its message, a selection, where its words stand in its box) is drawn in the
  sample from the live part's own class list and its own sentence, never from a copy: the inspector's sample of a
  colour that is not six digits drew a grey edge, a 2px corner and a shorter sentence where the live field drew a red
  edge, a 6px corner and "Use a # and six digits, such as #2f6f5a." (`pr631-wd-102`: it now takes `INPUT_CLASS` with
  the field's `aria-invalid` and the model's `HEX_RULE`); the inline edit's Editing sample, whose words say the value is
  selected, drew no selection (`pr608-dr-105`: the live input's `::selection` and the sample's selected words take one
  pair of colours, `SELECTED_TEXT_CLASS`); the social login's pinned Email box set its word at the top of its 48px box
  where the live input centres it (`pr608-vl-106`). Proof: `tests/site/states-match-their-words.spec.ts` sets the live
  part in the state and reads the sample beside it. The take-over key drew Cancel from a bright copy in Agent finished,
  Took control and Stopped, where the live job dims it (`v1-dr-401`, #985: the sample takes `CANCEL_CLASS` and the job's
  own `data-disabled`), and the Fitts's law key's Target shown drew no dashed line where its words name one (`v1-vl-404`,
  #980: the board's own `GuideLine` draws it). Proof: `tests/site/visibility-of-system-status-specimens.spec.ts` sets
  the live job in each state and reads its Cancel beside the sample's, and `tests/site/fitts-law-specimens.spec.ts`.
- A key of four states stands two and two (or four in a row), never three and one: where the shared list's three columns
  from 1024px would leave one card alone, the specimen sets two columns in its own `StateKey.tsx`
  (`lg:[&_ul]:grid-cols-2`). Proof: `tests/site/status-specimens.spec.ts` and `tests/site/applied-filters.spec.ts`.
  A static key, a row of held states, measures its card (`container: states / inline-size` on the card) and stands all
  in a row only where they fit: four two and two below it (`.row.four`), five three and two (`.row.five`), three one
  under another (`.row.three`). Each held box is as wide as its own note ("Rest", "Hover held"), so the read of equal
  cards, which counts cards of one width, never held such a key: the activity rings' Pressable card stood three and one
  at 342 and 390px (`v1-vl-12`), as four other keys did. Proof: `readLoneStates` of `tests/site/specimen-fit.ts` reads
  the boxes of one kind beside every held copy on every specimen page (`tests/site/specimen-fit.spec.ts`).
- A specimen that has states (hover, focus, press, off, open, a chosen item) carries a key that names each of them, and
  only them: a state it does not have is not in the key (a page with no check box names no check-box state), and the key
  stands under the stage, not in a sentence (`tests/site/reading-progress.spec.ts`, `bulk-action-bar.spec.ts`,
  `mui-layouts-b.spec.ts`).
- **A key names the look a part has at rest for each pointer, and a picture of the whole part draws the whole live part**
  (#1022, #1028). The sticky header's rows hide a row's check box until a mouse is on the row, as the floating bar's do,
  and its key drew the box at rest and named no box out of sight (`v1-dr-750`): it names "Check box out of sight" and
  "Check box under the pointer" from the floating bar's own states (`HIDDEN_CHECK_BOX_STATES` of
  `specimens/bulk-action-bar/pack-states.tsx`). The folding pill's held pills, whose words say "The whole pill", drew one
  tool fewer than the live pill (`v1-vl-801`, `v1-dr-803`), and in a phone's stage the live pill's fold lay over Undo
  (`v1-dr-800`): the pill holds five tools, which a phone's stage holds whole, and every held pill draws them. The
  sticky header's "Header while ticked" drew the shared swapped row, on two lines with no Clear, where the live header
  holds one line with Clear: it draws the header's one line as a phone shows it, its actions as icons. Proof:
  `specimens/bulk-action-bar/pack-states.test.tsx` and `tests/site/bulk-action-bar.spec.ts` (the boxes with a mouse,
  the keyboard and a finger, and the ticked sample's one line at 390 and 1280px); `tests/site/floating-toolbar.spec.ts`
  reads every held pill's icons against the live pill's, and each live tool under its own centre at 342 and 390px
  before and after a tap.
- **A key shared by sibling variants draws each variant's own part, whole** (the review of #268, `pr268-dr-101`,
  `pr268-wd-101` and `pr268-wd-102`). The five image-well variants shared one list of samples, drawn for the two that
  have a well as wide as the page (the gallery and the quick change); the compact, preview and presets variants have a
  96 by 64px thumbnail with its name beside it, and their key drew a wide well with a "Dunes" chip, Dusk as the dunes
  and a Tile layout that showed one picture. A shared key is a function of the variant's part (`wellStatesOf` of
  `specimens/image-well/well-states.tsx`), and a card, a picture or a layout in a sample is the live one: the thumbnail
  of Dusk is the harbour that the live card draws, and a Tile swatch repeats its picture. Proof:
  `tests/site/key-samples.spec.ts`. A sample of a card takes the live card's layout class and draws its face with the
  live card's own component, in the live card's width where its column holds it: the style picker's key drew its cards
  in a column 588px wide with the swatches spread across it and the thumbnails under them, where the dialog's card packs
  its name and swatches in a column of 6rem beside the thumbnails (`v1-vl-16`: `CARD_LAYOUT_CLASS` and
  `SAMPLE_CARD_WIDTH_CLASS` of `specimens/choice-cards/style-class-names.ts`, `StyleCardFace`; proof:
  `tests/site/found-search.spec.ts` compares the places of a key card's parts with the dialog's at six widths).

### Check cards

Used by: the Check section of a decision page (`features/decision/decision-page.css`, `.decision-checks`). An entry page
sets its checks as rows, one to a line with a hairline between (`.entry-checks`).

- A grid of columns at least 220px wide that share the width (`repeat(auto-fit, minmax(220px, 1fr))`), 12px
  (`--space-12`) apart.
- Each card is the first surface (`--s1`) with a 1px `--line` border and the card radius (`--r-card`), 16px above and
  below and 20px at its sides, and its text at the compact step (16px) in `--fg`: one sentence that is true or false of
  the result. A card holds no link and no control.

### The entry's first screen

Used by: every entry page (`features/entry/EntryPage.astro`) and every decision page (`features/decision/DecisionPage.astro`),
both through `features/entry/EntryFirstScreen.astro`.

- One component draws the first screen: the stage with the variants running, and beside it what the entry is used for and
  the checks. A page that shows variants uses it with its own view (`FirstScreenView`), and builds no second stage.
- The first screen is rendered on the server for every variant at once; CSS shows the one that `data-entry-variant`
  names, which the inline head line sets from `?variant=` before the first paint.
- The measures of "The first screen" and "The stage" hold on every page that uses it.
- **An entry opens on its own variant.** The order of an entry's variants is `position` in their files; where positions do
  not say, the entry's own variants (`origin: original`) come before the finds and the trials, each group by title.
  Variants with no position sorted by title alone, so Menu bar extra opened on "Icon ring", a tried idea, with its own
  "Menu bar extra states" third, and Toast on "Outlined toast with a corner badge" (`pr242-dr-102`: 21 entries opened on a
  find or a trial). A variant that should come first writes `position: 1`. Proof: `lib/catalog.test.ts`.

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

### Image outline

Every still drawn as a picture has the image outline: a 1px line, inside the picture's edge, of pure white at low opacity.
The stills of the site are dark windows on a black page, and without an edge they dissolve into it (the corner pixels of
the Atlas's tiles read rgb(4 to 10) on `#000`). The line is neutral, so that it separates the picture from the page
without taking the colour of either; it is never a colour of the palette, and never the accent, since a tinted outline
picks up the surface behind it and reads as dirt on the edge.

| Token                   | Value                | Use                                                                 |
| ----------------------- | -------------------- | ------------------------------------------------------------------- |
| `--image-outline`       | `oklch(1 0 0 / 0.1)` | The 1px outline of a still drawn as a picture                       |
| `--image-outline-hover` | `oklch(1 0 0 / 0.3)` | The same outline under a hovering pointer, on a tile that is a link |

- One rule in `theme.css` draws it, for every box of the class `still-picture` (a tile's picture on the Atlas and on the
  Variants index): the box clips the still to the media corners and draws `outline: 1px solid var(--image-outline)` with
  `outline-offset: -1px`, just inside its edge. The outline is the box's own, never the image's (the Atlas makes its image
  larger than the box, and an outline on it would be cut off) and never a box laid over the picture: a block paints its
  outline over the pictures inside it, a positioned `::after` is a layer of its own, and the touch scan of the Variants
  index (489 tiles) took 26 seconds with one against 1.5 without (`tests/site/touch.spec.ts`). The picture inside is
  never transformed (`scale`, `translate`, a hover zoom): a transformed image is a layer that paints over its box's
  outline. A page's own style sheet gives the box only what sets its tile apart (its ground and its shape), and raises the
  outline to `--image-outline-hover` under a hovering pointer ("Feedback: hover, press and focus").
- A new place that draws a still as a picture takes the class `still-picture` and writes no outline of its own. The
  entry page's stage has its own frame and is not a tile's picture.
- `design-document.test.ts` holds the two values, `style-tokens.test.ts` and `feedback-rules.test.ts` the rule, and
  `tests/site/still-pictures.spec.ts` measures the outline of every picture of the Atlas and the Variants index in a
  browser at 390, 768 and 1280px.

## Type

| Token              | Value  | Step      | Line height                                            | Tracking                                 | Weight | Use                                         |
| ------------------ | ------ | --------- | ------------------------------------------------------ | ---------------------------------------- | ------ | ------------------------------------------- |
| `--type-display`   | `64px` | Display   | 1                                                      | -0.03em                                  | 500    | The page's one headline                     |
| `--type-heading-2` | `48px` | Heading 2 | 1.16                                                   | -0.03em                                  | 500    | Section headlines                           |
| `--type-doc-title` | `40px` | Doc title | 1.1                                                    | -0.03em                                  | 500    | A documentation page's title                |
| `--type-heading-3` | `30px` | Heading 3 | 1.2                                                    | -0.02em                                  | 500    | Article headings, large tile titles         |
| `--type-doc-part`  | `26px` | Doc part  | 1.2                                                    | -0.02em                                  | 500    | A documentation page's sections             |
| `--type-heading-4` | `22px` | Heading 4 | 1.3                                                    | -0.015em                                 | 500    | Sub-headings; a section in the menu         |
| `--type-site-name` | `20px` | Site name | The page's, 1.5                                        | -0.035em                                 | 600    | The site's name in the top bar              |
| `--type-lead`      | `17px` | Lead      | 1.65 for reading, 1.4 for a small heading              | -0.01em on an entry page, none elsewhere | 400    | Text to read; small headings (500)          |
| `--type-compact`   | `16px` | Compact   | 1.45 to 1.65                                           | None: Geist Mono only                    | 400    | Code and the accessibility tree             |
| `--type-ui`        | `14px` | UI        | 1.4; 1.5 to 1.6 for labels and meta lines; 1 in a pill | The page's                               | 400    | Labels, links, meta lines; 500 in a control |
| `--type-label`     | `13px` | Label     | 1.5                                                    | The page's                               | 400    | The smallest label: tags, keys              |

A heading takes the line height and the tracking of its step, and `design-document.test.ts` fails on a rule of the
site's own style sheets that sets a heading step's size with another. The tracking of other words is the page's: an
entry page sets its words 0.17px tighter (-0.01em of the 17px step, a length every part of the page inherits whatever
its size), Geist Mono there is set with none, and a page that is no entry page (an index, the licence, the top bar)
sets none.

Text to read is set at the 17px step, wherever it stands: the definition, what the entry is used for, the checks, the
near entries, the other names, the rows of Variants and of Read, the cells of a table. A page of the entry kind has no
second size for reading (16px next to 17px read as a mistake, not as a rank): the sizes of text on an entry page are
13, 14, 17, 20, 22, 26 and 40px, and `tests/site/entry-layout.spec.ts` fails on another. The compact 16px step is
for Geist Mono: the accessibility tree and code.
Code inside a sentence is text to read as well: Geist Mono at the compact 16px step, never the 0.875em of the words
around it that Blume gives it. It is one unit too: a name in code moves to the next line whole and breaks inside only where
it is wider than the line (`display: inline-block`, with the tighter line height of code so that its box does not make
the line higher), where a name with hyphens broke at one ("/make-interfaces-feel-" over "better" on the Changelog at
1280px, the scan's `v1-scan-P03-12`). A table's cell is left out: an auto-sized column would shrink to one letter.
A source's title that is one long name of code (`ornament(visibility:attachmentAnchor:contentAlignment:ornament:)`)
breaks after one of its own marks and never inside a word, where it stood "conte" over "ntAlignment" on a phone
(#1089): `namePiecesOf` (`lib/code-spans.ts`) cuts it after the marks (an opening bracket, a colon, a dot, a comma)
that follow a letter and come before one, never before a closing bracket nor after a leading mark, and
`EntrySources.astro` puts a `<wbr>` there, so the title's text, and a copy of it, is the name; `tests/site/frame-fit.spec.ts`
reads the Ornament entry's title at 342, 390, 768 and 1280px. A design system's name in "In design systems" moves to
the next line whole, its arrow joined to its last word: the names' column is never narrower than its longest word, up
to the list's width less the gap and a short system's name (`100cqw`), and the systems' column takes at most half the
list (`fit-content(50%)`) and wraps between its words, where "UnderlinePanels" stood "UnderlinePane" over "ls" and, in
Linux's fonts, "Pull-down buttons" broke at its hyphen (#1089). "No equivalent" counts its words whole in its column's
least width as a name does (`break-word`). `tests/site/phone-overflow.spec.ts` reads every text
of the list, the systems' and "No equivalent" too, on every page that shows it, at 390 and 342px, and a name of 90
letters there widens no page.
The 14px step is for labels, controls and meta lines only; nothing goes below 13px.
Words break into lines the way `text-wrap` says: a heading is balanced, except the page's headline (`h1`), which is set
with the plain `wrap`: balancing the lines of a name with a hyphen in it broke it at the hyphen ("Hide-on-" over "scroll
header", the scan's `v1-scan-P03-12`), and WebKit's `pretty` does the same, where the plain wrap keeps "Hide-on-scroll"
whole whenever it fits, in the three engines. A name never breaks at a hyphen while it fits (`tests/site/frame-fit.spec.ts`:
the headlines of Hide-on-scroll header and Aesthetic-usability effect, and the Changelog's command names). A CSS
function, keyword or property and a package or model name (`ease-in`, `cubic-bezier()`, `potion-multilingual-128M`) is
written in backticks in every page of the site's own that is no entry, so that it is code and one unit: the line of a
frontmatter that is plain text (a source's "Look for:", an exhibition piece's "Try:") draws a name in backticks as code
too (`lib/code-spans.ts`), where plain words broke "cubic-" over "bezier(0.16, 1, 0.3, 1)" and "ease-" over "in-out" (the
reviews' `pr339-wd-107`, `pr350-wd-104`); `content-names.test.ts` fails on such a name written as plain words. What
says that a word is a CSS name is a complete source, the W3C's `@webref/css` (every CSS feature of every spec), read by
`lib/css-names.ts` and by no page: a property, a descriptor, a media feature, a keyword of a value or a function's
name, and a selector or an at-rule written with its sign (`:focus-visible`), wherever it stands. The few words of CSS
that English writes too (`ENGLISH_TOO`: "a full-width row", "right-to-left text", "sans-serif faces", each held to a
sentence of the catalog that writes it so) are CSS names only where their sentence, or the title of the source a Look
for line describes, names a property, a descriptor or a media feature of words joined by hyphens (`font-family`; one
word, "font", is English too) or says CSS, a value, a keyword or a function;
an ordinary word ("signed-in") never is. Every sentence the catalog hands `ProseRuns`, the stage's side panel or an
exhibition's Try line is read so (every Look for line `EntrySources.astro` draws, with its source's title, a check of
an entry and of a decision, and a gallery's Good for and Open it when lines, which `LinkRows` draws through `ProseRuns`
as it draws a library's own pages: "every CSS name that a page draws in a sentence of the catalog stands as code",
`content-names.test.ts`, and the libraries' sentences in `features/system/system-libraries.test.ts`), where "keep-"
stood over "all" and "view-" over "transition-name" on a phone (#1072); a name it finds is written in backticks in its
file, every name of a list of values with it, and `CSS_HYPHENATED_NAMES` holds only the names the entries wrote
before. An entry's definition is Blume's lede, which reads the `description` that the meta tags, the social cards
and the search read too, so it takes no backticks: Blume's patch puts each run of it between two spaces that holds a
word joined by hyphens in a box of its own (`.whole-word`: an inline block, `max-width: 100%`, `overflow-wrap: anywhere`),
which moves to the next line whole, where "prefers-" stood over "reduced-motion" on a phone (#1103), and breaks inside
only where it is wider than the line, so that no word widens the page. Every mark that touches the word stands in the box
(the colon of `:focus-visible`, the `=` of `width=device-width`, a full stop or a comma after it): a line may break
beside a box even before a full stop, which Firefox left alone on a line, and after a colon. A list of entries draws a
definition the same way (`wholeWordRunsOf` of `lib/code-spans.ts`, in `LinkRows` and an exhibition's entries, #1106), by
the same pattern (`WHOLE_WORD`, which `scripts/patches/blume-patch.test.ts` holds the patch to). `tests/site/frame-fit.spec.ts`
reads six definitions and nine lists at 342, 360, 375 and 390px, for a word broken inside and for a full stop parted
from its word, and `tests/site/phone-overflow.spec.ts` puts a word of 90 characters into the boxes themselves
(`.whole-word`) of a definition, a list and an exhibition's entries, which widen no page. A name of
a library's code in the sentences of a system page's library (`createTheme`, `theme.spacing(2)`,
`--mui-palette-primary-main`, written by `features/system/system-libraries.ts`) stands in backticks too and is drawn as
code (`ProseRuns`), where on a phone "--" ended a line and "--mui-palette-primary-" broke from "main" (#812, the review's
`pr747-vl-101`; `tests/site/code-lines.spec.ts`). A block of
words (a paragraph, a list item of any page, a definition, a table cell, a caption) is set with `pretty`, so that none
ends on one word alone ("only." alone on the About and Licence list items: the reviews' `pr339-mi-102`);
`feedback-rules.test.ts` fails when a documentation page or an entry page leaves one of them out. A short block of two
or three lines (the advice of the search dialog's miss state, the title of a pager's card: "layer by" over "layer", the
reviews' `pr339-wd-105`, `pr339-mi-101`) is balanced instead, which Firefox draws too and `pretty` it does not;
`tests/site/pager.spec.ts` reads the pager's title in the three engines.
Documentation pages (the entries and the indexes) take their title and section sizes from the mockups'
`site.css` (`.doc h1`, `.doc h2`). `theme.css` raises Tailwind's smallest step, which Blume's chrome uses for small
print, from 12px to 13px.

## Typefaces

| Role           | Family      | Faces served                     | Package                                                                   |
| -------------- | ----------- | -------------------------------- | ------------------------------------------------------------------------- |
| Text, headings | Albert Sans | 400, 400 italic, 500, 600, Latin | `@fontsource/albert-sans` 5.3.1, with `tnum` added (`fonts/albert-sans/`) |
| Code           | Geist Mono  | 400, 500, Latin                  | `@fontsource/geist-mono` 5.3.1                                            |

`blume.config.ts` points Blume's font configuration at the woff2 files of Geist Mono's package and at the site's own
build of Albert Sans (`fonts/albert-sans/`), so the site serves the fonts itself and the build fetches nothing from a
font service.

**Why Albert Sans has its own build: tabular figures.** The family has no `tnum` feature at all (measured on Google's
source `AlbertSans[wght].ttf` and on the Fontsource files, version 1.025: GSUB `aalt`, `ccmp`, `frac`, `liga`, `locl`,
`ordn`, `ss01` to `ss05`, `sups`; Fontsource's Latin subset only dropped the stylistic sets). A `1` was 306 units wide,
a `0` 629, and `font-variant-numeric: tabular-nums` changed nothing, so the rule of "The browser's own surfaces" was
inert. The four faces the site serves are Fontsource's own with ten tabular digits (`zero.tf` to `nine.tf`, centred in
the widest digit's width) and a `tnum` feature added, by `fonts/albert-sans/make-tabular-figures.py`; nothing else in
them changes. The OFL allows a modified version (no Reserved Font Name is declared) and `fonts/albert-sans/OFL.txt` goes
with the files. `lib/tabular-figures.test.ts` reads each served face's features and widths and fails when one loses
`tnum`; `tests/site/numerals.spec.ts` measures the digits in a browser.

**A specimen's document serves the same four faces.** `SpecimenDocument.astro` declares the four files of
`fonts/albert-sans/` (400, 400 italic, 500, 600) once each, as the site's pages do, and imports no Albert Sans of
Fontsource's: with its build `font-variant-numeric: tabular-nums` did nothing in a specimen (in a specimen document ten
1s were 61.2px and ten 0s 125.8px at 20px), and 38 of 588 variant pages ask for it on Albert Sans text with a digit. The
italic face stands there too, so that an italic is the face's own and not a slant the browser makes (15 variant pages
set Albert Sans in italic). Tests: `lib/tabular-figures.test.ts` (the document names the four files and no face of
Fontsource's) and `tests/site/specimen-faces.spec.ts` (ten 1s and ten 0s are one width in every look of Albert Sans that
asks for `tabular-nums`, on every specimen page, in the three engines).

Licences, read from the installed packages on 2026-11-30 (the `license` field of each `package.json`, `pnpm view`,
the package's `LICENSE` file and its `metadata.json`):

- **Albert Sans**: SIL Open Font License 1.1 (`OFL-1.1`). "Copyright 2021 The Albert Sans Project Authors
  (https://github.com/usted/Albert-Sans)". No Reserved Font Name is declared.
- **Geist Mono**: SIL Open Font License 1.1 (`OFL-1.1`). "Copyright 2024 The Geist Project Authors
  (https://github.com/vercel/geist-font)". No Reserved Font Name is declared.

The OFL lets the site use, bundle and serve both fonts. The fonts may not be sold by themselves, and a copy that is
passed on keeps its copyright notice and the licence.

## The site's words

Three rules for the words that a reader sees. Each is the form the site already used most, with the reason it was chosen.
The catalog fails every command on a file that breaks one (`DW3101` to `DW3103`, `ERRORS.md`), naming the file, the key
and the fix, and `pnpm writing:fix` writes the fix. `lib/writing-rules.ts` holds the rules, `lib/page-words.ts` says which
text each judges, and `lib/writing-rules.test.ts`, `lib/page-words.test.ts`, `lib/writing-fixes.test.ts`,
`site-marks.test.ts` and `tests/site/curly-marks.spec.ts` fail without them. They were found as a class of fault by the
first review of the deployed site (findings E1, E2 and E3 of version 1, round 1) and are written here so that the next
entry is held to them.

- **A title is in sentence case** (`DW3101`): `Bar chart`, `Hide-on-scroll header`, `Focus visible`. The first word starts
  with a capital, and no other word does, unless it is an initialism (`CSS`, `HUD`), holds a digit (`Y2K`), holds a capital
  after its first letter (`iOS`) or is part of a proper name. A colon starts no sentence (`Easing drawn: twelve curves`).
  Why: 144 of the 236 titles of more than one word were in sentence case when the rule was made, 92 in Title Case, and
  the title of every decision, pick and exhibition is. Changing the case of a common noun changes no name, since the case
  is no part of the name a source holds, and the inventory compares names without it. A proper name (a person, a product,
  a design language) keeps its capitals: it stands in `PROPER_NAMES` of `lib/writing-rules.ts` with the reason it is one
  (`Material Design`, `Liquid Glass`, `Windows Aero`, `Frutiger Aero`), never a common noun. Judged: the titles of entries,
  decisions, picks and exhibitions. Not judged: the title of a system (the name its maker gives it), of a gallery, of an
  area, of a source, and of a variant.
- **The marks of quotation are straight** (`DW3102`): `'` and `"`, never `‘`, `’`, `“` or `”`, in every text of a page and
  of a variant file (the definition, Used for, the checks, a source's title and what to look for, a body, a decision's
  article) and in the strings of the site's own chrome (`components/`, `features/`, `pages/`). Why: 83 pages held a
  straight apostrophe and 9 a curly one, 1,604 straight double quotes against 9 curly ones; a keyboard gives only the
  straight ones; and the search keeps `person's` as one word and splits `person’s` at the mark (`LATIN_SEPARATOR` in the
  patch of Blume's search), so a curly mark would hide a word from a searcher who types it. The phrases a searcher types
  (`describedAs`, `describedAsJa`) and the keywords made from them follow the same rule, for the same reason. Code in a
  fence or between backticks is left as written.
  The rule is held on the pages a reader opens, not in the sources only: Markdown renders a body through a
  smart-punctuation step (Sätteri's `smartPunctuation`, Astro's `markdown.smartypants`, on by default) that curls `'` and
  `"` in a body that is straight in its file, turns `--` into a dash and `...` into an ellipsis, so a page's text must be
  its source. `blume.config.ts` turns it off for `.md` and `.mdx` alike (Blume has no key of its own, and Astro's shared
  `markdown.smartypants: false` is the one setting that reaches Blume's `.mdx` processor), and a new Markdown processor
  or an upgrade of Astro or Blume is tried against `tests/site/curly-marks.spec.ts`. That spec opens every page of the
  build and reads every Markdown copy, and fails on a curly mark in a page's text, its `<title>`, a `<meta>` description
  or a `title`, `aria-label`, `alt` or `placeholder` attribute. It leaves out two things only: code (`code`, `pre`,
  `kbd`, `samp`, and a fence or a span of a copy) and a specimen's own text (the body of a specimen's page,
  `body.specimen-body`, and the running piece of an exhibition, `[data-piece]`), where a specimen about quotation marks
  shows the curly ones on purpose; the stage's accessibility tree is a prop of its island and no text. Its proof tests
  build a page that is wrong in each way, and one that holds a mark in each place it leaves out. Why: the deployed site
  had 34 curly marks on 9 pages (the About, For agents, Licence, Changelog and Galleries pages, a decision and three
  exhibitions) while every source and every entry page was straight (finding G1 of the review of #161, `pr161-dr-1` and
  `pr161-vl-1`): a check of the sources cannot see what a renderer does to them.
- **A sentence is in British spelling** (`DW3103`): `colour`, `centre`, `grey`, `behaviour`, `labelled`, `neighbour`. The
  site's own sentences are the definition, Used for, the checks, a source's `lookFor`, a variant's title and its reason,
  and a page's body. Why: `CLAUDE.md`, this document, the README, the route `/licence` and the inventory's categories
  (`colour`, `device-optimisation`) already are, and so are about 233 of the 370 sentences that said colour. What keeps the
  spelling of its source, because it is a name and no sentence: a title, an other name, a source's title and publisher, the
  name a system gives a part (the rule is never asked of them); a CSS name written with hyphens (`accent-color`,
  `prefers-color-scheme`, `color-mix()`) or in code; a term the page quotes between double quotes (the heading it tells
  the reader to look for); and an address. So `Accent color` may be a title while its definition says `An accent colour is
a single prominent colour`: a sentence is in one spelling, and a name is the source's. The area's label is a sentence of
  the site's own, so it reads "Colour" (its address, `/atlas/color`, is the folder's id). The verbs ending in `-ize` are
  British too and are left alone. A spelling the list lacks is added to `lib/writing-rules.ts` with its British form.

Beside the three rules of form stands one of origin: **a sentence is the site's own, never a source's**. An entry's own
words (the definition, Used for, the checks, the plain phrases, the differences, what to look for in a source, a
variant's title and its reason) share no run of six words with the NameThatUI page of a name the entry is tied to: its
row of the inventory (every entry the row's names name, `entriesCalled`), or a page it cites (`PRODUCT_GOAL.md`,
"文は写さない"). `lib/namethatui-runs.test.ts` fails on one, naming the file, the field and the words; `pnpm
namethatui:runs` hashes the pages again when they change, and the file it writes keeps hashes, never a sentence. Why: in
version 1, 94 entries held a run of six or more words of those pages (up to 21), and 13 more held one of their
sentences with words swapped. Against the pages of names an entry is not tied to, six or seven words in a row are a
common phrase ("in the middle of the screen"), and eight are a copy: the same test fails on a run of eight words or more
shared with any NameThatUI page (`LONG_RUN_WORDS`; #547 found ten words of the Dock page in Dock badge's first phrase).
The same holds for vocab.design, the other dictionary of names the goal reads: an entry's own words share no run of six
words with a vocab.design page the entry is tied to, a page it cites under Read or See or the page of an inventory row
that names it (`tiedVocabPagesOf`), so that an entry that drops its Read line is still held to the page of its term
(#606: 117 entries were tied to 124 pages they did not cite, and 24 runs were found there). `lib/vocab-design-runs.test.ts`
fails on one, naming the file, the field and the words, and fails when a tied page has no hashes; `pnpm vocab:runs`
hashes the tied pages again (a new citation needs it), into `lib/vocab-design-runs.json`, hashes only. The weekly Source
links workflow runs both scripts with `--check`, which fetches the same pages, writes nothing and fails on a page whose
runs differ from the committed file, naming it; a page behind a bot wall that `BOT_WALL_HOSTS` names is named as not
read (GitHub's runner meets Cloudflare on every NameThatUI page). Why: after #551, four texts still retold vocab.design
with words swapped (`pr551-mi-106`, `pr551-mi-107`, `pr561-mi-101`), and the check, once built, found 428 shared runs in
196 entries, 48 of them Read lines that quoted the page's line of other names whole.

A specimen is held as its entry is: no file of the folder of an entry's specimens (`specimens/<entry-id>/`, its tests
aside) shares a run of six words with the NameThatUI page of a name the entry is tied to, in what it shows, its
attributes' words, its strings or its comments. `specimenTextsOf` of `lib/namethatui-runs.ts` reads a file without a
parser: a mark of code (a bracket, `=`, `;`, `:`, `_`, `|`, `\`, `$`, a backtick) ends a piece of text, a bare inline tag
(`<b>`, `</span>`) is a space inside its sentence, a tag with attributes parts two labels, and a style sheet gives its
comments alone, so a class list or a CSS value makes no run. `lib/namethatui-runs.test.ts` fails on one, naming the file
and the words. Why: #529 found 37 stretches in 27 files of 25 entries on 2026-12-12, the product tour's three sample
steps among them, which were the page's own examples; no test had read a specimen. The specimens are held the same way
to the vocab.design pages their entry is tied to (`tiedVocabPagesOf`): `lib/vocab-design-runs.test.ts` fails on a run of
six words, naming the file and the words. Why: the same reader found 286 stretches there in 117 files of 107 entries on
2026-12-12, captions that told the term in the page's sentences and one gradient copied from the page's example (#863).

A Read line says what to find there, quoting a name or two of its thing at most: `lib/read-lines.test.ts` fails on a
line under Read or See that holds three names or more of the entry's thing besides its title (its other names, its kinds
and the names of the inventory row that leads to it, a plural counting as its singular), naming the file and the names
(#660: 39 lines held three to five, which the run check could not see, since vocab.design tags each name with its
source). Write from the facts of the thing (its other sources and its specimen), never from a source's sentence, and
reword a run of common words that happens to match too. A text retold from a source is a source's text with its words
swapped, sentence by sentence, in the source's order: Neobrutalism's Used for once made a source's three points in its
order (the hard shadow, a look that takes few rules to build, every block equally loud so that size must lead) with each
sentence reworded, and no run of six words matched. A text of the site's own picks its points from the facts and the
specimen, in an order of its own (#661). No check measures it: matching each sentence of a Used for to the cited page's
sentence with the most content words in common, and counting the sentences that follow the page's order, flagged 31 and
6 other entries at three and four words in common and none of the three texts the reviewers found retold, and 76 entries
at two, one of the three among them, so the rule is held by the reviews of the pages, on a local build (`PR_CYCLE.md`).
Every live entry also names two sources or more under Read that the weekly link check reads (`READ_SOURCES_PER_ENTRY` of
`lib/source-links.ts`): a source behind a bot wall is not read, so it vouches for nothing the run can see, and the run
fails on an entry short of two, naming its file and each source with its verdict (#822). A source whose own host stops
answering gives way to another page that names the thing, opened and read before it is cited. The Internet Archive's
copy is no such page, under Read or under See, since the run reads both and fails on a link it cannot read:
`web.archive.org` answered GitHub's runner with 429, a limit of its rate, on every try of run 48945554486 (#849: Olia
Lialina's essay on the vernacular web, whose host timed out from 2026-12-12, gave way to Tatjana Seitz's essay of the
Institute of Network Cultures). A host that does not answer, or answers 429, is no bot wall and never goes into
`BOT_WALL_HOSTS`; a host whose challenge a run met goes in with that day (#867: Blender's manual), and
`lib/source-links.test.ts` fails when the hosts of the list would leave a live entry with fewer than two pages under
Read off them.

And one of names: **a name leads to one thing**. An other name ("Also called") is never the name of another entry, in
any letters, spaces or hyphens or as its plural (`DW1209`, `lib/catalog.test.ts`): the A to Z index lists every title and every other name,
so "Navigation bar" under Bottom navigation led a reader to two entries. Where two entries share a name in their sources
(Material Design 3 calls its bottom bar a navigation bar), the name stays with the entry whose title it is, and each
entry names the other under "Not the same as". The five other names that #534 named as a zone, a use or a tool of their
entry left "Also called" (Fitts's law's "Magic corners" and "Index of difficulty", Gutenberg diagram's "Primary optical
area" and "Terminal area", Easing's "Bezier curve"). Decided on 2026-12-11 (#534, #558, #556): an other name names the
whole thing, every one of it. A part, a use, a way to make it, a related term or a tool is no other name even where a
source's own list of "also called" holds it, and it stands in the entry's text or under "Not the same as" instead (123
names left 85 entries). A kind or a value of the thing names some of it and never all ("Multiply" and "Screen" of
Blend mode, "Ordered List" of List, "Kebab menu" of The three dots): it stands under **Kinds** (`kinds`), plain text
beside "Also called" on the page and a line of its own in the Markdown copy, and it stays a search keyword and a pointer
of the A to Z index, because a reader who knows only the kind still finds the entry (63 names of 34 entries). A name
that is only the title written another way, its plural or other spaces, hyphens or letters ("Menus" of Menu, "Tool
tip" of Tooltip, `accent-color` of Accent color), says nothing new: it stays a search keyword, and neither the page, nor
its copy, nor the search's preview, nor the A to Z index shows it (`alsoCalled` in `lib/catalog.ts`). One name leads to
one entry in every place: an other name or a kind that two entries hold fails the build (`DW1210`, "Label" of Form label
and of Tag, "Text field" of Form field and of Text input), and so does a kind that is another entry's title
(`DW1211`). Where two entries' sources both use a name, it stays with the entry whose sources call the thing by it.
`lib/catalog.test.ts`, `features/entry/entry-view.test.ts` and `features/indexes/a-to-z.test.ts` hold the rule.
Two spellings of one other name (a space, a hyphen, a plural or a letter's case: "Text box" and "Textbox", "Landmarks"
and "Landmark") show as one name, the first the file writes, on the page, in its copy and as one pointer of the A to Z
index, by the fold a spelling of the title gets, and both stay search keywords (#810, `alsoCalled`):
`features/entry/entry-view.test.ts` fails on a live entry that shows two. A design system's name leads to one entry
as well, the entry of the thing the system's own page shows (#809), on the system's page and under "In design systems"
alike. A row of the inventory leads to the one entry its own name names (`destinationOf` of `lib/inventory.ts`: the
entry whose title is the row's name, then the one that goes by it, never two); a row that names a CSS property leads
only to a thing of its kind or to an entry that writes the property's name (#738: "white-space" never leads to
Whitespace, nor "rule" to Rule); and a system's page whose name its row's spelling joins to another thing is read and
recorded in `lib/system-page-readings.ts`, with the entry of what the page shows, or none (Material
Design's "Navigation bar" is Bottom navigation, Primer's "Label" is Tag, Primer's "PageHeader" has no entry). A name with
no entry stands on the system's page without a link, with what its page shows. `features/system/system-page-readings.test.ts`
fails on a name that stands under two entries of a system's page and on a reviewed name that leads elsewhere, and
`lib/inventory.test.ts` on a row that leads to two entries or a CSS name that leads to another kind of thing.
A system's name that leads nowhere though the Atlas has the thing, written as a plural of an entry's name or as
another word for it (Apple's "Windows", Material Design's "Dialogs", Atlassian's "Flag"), is read the same way and
leads where its page says (#827): the same test file fails on a system's name that leads nowhere while, but for a
plural, it is the name of a live entry, unless its page was read, since a plural can hide another thing (Apple's
"Materials" is Visual effect material and not Material Design; its "Notifications" have no entry and are no Alert). A
page that shows several things leads to one and names the others under `alsoShows` (Bootstrap's "Checks and radios"
leads to Checkbox and shows radio buttons and switches; Primer's "Dialog" leads to Modal and shows a side sheet). An
entry says that a system has **no equivalent** only where it was looked for in the whole index of each system the
inventory reads whole (`inventorySource`: Material Design, Apple's guidelines, Primer, Atlassian, Bootstrap), each page
that could be it read (`ENTRIES_READ_IN_EVERY_SYSTEM` in `lib/system-page-readings.ts`), and only of a system with no
name that leads to it and no page read to show it (`systemsWithNoEquivalentOf` of `lib/system-names.ts`); of any other
entry it says nothing of the systems without a name, and the test fails on a claim that a reading contradicts.
A Japanese name (`namesJa`) cites a page about the interface thing whose title, a heading, its lead or a row of its
glossary holds the name (`CLAUDE.md`, "Content and builds"), written as that page writes it ("マウスポインタ", "オルファン"):
never a page about another thing that shares the word (原色 for a design system's primary colour, ライトボックス for a
tracing table), a page that only lists the senses of a word, or a page that holds the name in its menu or a footnote. No
page found, no name. Why: the audit of version 1 found four names that led to two entries (#533), and 21 Japanese names
on pages about another thing and 20 more that stood on their pages only in passing (#512). Only the first can be
measured; the second is judged with the sources open. Where the name stands is measured too: `pnpm names:check` passes
a name only in its page's title, its first heading, its lead (the paragraphs under that heading) or the section its
address's fragment names (`#固定位置指定`, from that heading to the next of its level; a fragment that names a menu, the
first heading or the part that holds the whole text, such as `#content`, names no section), and flags a page that only lists
the meanings of a word and a redirect (a canonical address of the same site that is not the one that served the page),
whatever else the page holds (`verdictOf` in `lib/japanese-name-check.ts`; `lib/japanese-name-check.test.ts` builds a
page wrong in each way: a menu, a sidebar, a foot, a footnote, the data of a script, a redirect, a list of meanings, a
fragment that names nothing, a name outside the fragment's section). On the pages of 2026-12-11 it failed 46 of the
312 names: 41 that stood only elsewhere on their pages, 4 redirects and 1 list of meanings (#513). An entry with no
Japanese name names the Japanese pages searched and the reason in `lib/japanese-names-searched.json` ("written in Latin
letters", "no page names it"), never a search API's answer, and `lib/japanese-names.test.ts` fails on an entry with no
name and no row (#502).

## Spacing

A margin, a padding or a gap of the site's own style sheets takes its lengths from this scale, and writes none out.
Up to 16px the scale rises by 2, for the inside of a control; above it by wider steps, for the room between blocks.

| Token        | Value  | Use                                                                         |
| ------------ | ------ | --------------------------------------------------------------------------- |
| `--space-2`  | `2px`  | Between the tabs of the stage, between rows of the menu                     |
| `--space-4`  | `4px`  | Inside the tabs' track; between a title and its meta line                   |
| `--space-6`  | `6px`  | Between a label and its mark                                                |
| `--space-8`  | `8px`  | Between the parts of a control; the bar's tools on a phone                  |
| `--space-10` | `10px` | A row's sides; a pill's top and bottom when it has two lines                |
| `--space-12` | `12px` | A bare pill's sides (the name, a section); a small pill's sides             |
| `--space-14` | `14px` | The sides of a pill of the stage                                            |
| `--space-16` | `16px` | A pill's sides; the page's sides under 375px; Menu's distance from the name |
| `--space-20` | `20px` | The inside of a row                                                         |
| `--space-24` | `24px` | Between the parts of a section; the menu's top; the page's sides on a phone |
| `--space-32` | `32px` | Between the section links; the page's sides from 640px                      |
| `--space-40` | `40px` | Between a section's heading and what came before it                         |
| `--space-48` | `48px` | Between sections; the menu's end                                            |
| `--space-56` | `56px` | Above the first screen's follow-on sections                                 |
| `--space-64` | `64px` | Between the first screen and the sections                                   |

## The page's sides

The text of the top bar, of the page and of the footer starts at one distance from the window's edge, and so do the
words of the page tree (the sidebar from 64rem, the menu below it: a row's shade reaches 10px past its words, into the
margin). `theme.css` holds it as `--page-side`, once, and the three read it: nothing sets a side of its own.

| Window          | `--page-side` | Step         |
| --------------- | ------------- | ------------ |
| Under 375px     | 16px          | `--space-16` |
| 375px to 639px  | 24px          | `--space-24` |
| 640px and above | 32px          | `--space-32` |

Under 375px (a 360px phone) the bar's four parts need 315px of the window, which 24px sides would not leave. A block
that is narrower than the page (a centred column, the column beside the sidebar) stands further in, never nearer.
`tests/site/page-sides.spec.ts` measures the first words of the bar, of the page's blocks and of the footer at 390, 768
and 1280px on a page of each kind, and `style-tokens.test.ts` fails when a rule other than `--page-side` sets the
bar's, the page's or the footer's sides.

## Measure

A run of text to read stands at most 75 characters to a line, on every kind of page. The width that gives it is one token
of `theme.css`.

| Token       | Value   | Use                                                                                          |
| ----------- | ------- | -------------------------------------------------------------------------------------------- |
| `--measure` | `512px` | The widest a paragraph, a list, a definition, a row's sentence or a table cell is set (17px) |

Rules, rows, cards and tables go to the column's right edge, which is the edge of the first screen and of the pager; the
words inside them stop at the measure. A table of several columns stands at the column's width, its cells each
narrower than the measure.

- **It is the site's, not the entry page's.** Blume's column for an article is 54rem less its sides and set 85 to 94
  characters to a line on Principles, the Licence, For agents and an area's lead (the review's `pr339-wd-102`), 143 on
  the home page's decision row and 99 under "Atlas", where only an entry and a decision kept 75. What stops at the
  measure: the paragraphs, lists and quotations of an article (`.prose`, in `theme.css`), the sentence of every row of
  `LinkRows.astro` and the words that lead into a list (`list-lead`), the lead under a documentation title, the sentence
  of an opening (an index's, the Decisions', the exhibitions' and each exhibition's), an exhibition's article, its
  captions and its closing sections, and what a live piece writes in a sentence of its own.
- **Why 512px and not 540px.** The first measure of 540px held 66 to 70 letters of a normal line and 78 of a line of
  narrow letters ("A search field is a single-line text field for typing…"): 3 of 31 entries and the rows of two area
  indexes had a line of 76 to 78. At 512px 90 sampled entries had none over 75. A width in pixels cannot count letters,
  so the token is set where the narrowest letters of the site's text still stay under.
- **Proof.** `tests/site/entry-layout.spec.ts` counts the characters of every line of the definition, Used for, the rows
  of Variants and Read and the decision's article and table, and of every block of running text on one page of each of
  15 kinds (the home page, the Atlas index, an area index, the Decisions, Variants, Galleries, Systems and Exhibitions
  pages, a pick, a system, an exhibition, Principles, For agents, the Changelog and the Licence) at 768 and 1280px.

## Text and controls fit a phone

No page is wider than its window on a phone, measured as a phone: a window 390px wide with a touch screen (`isMobile`
and `hasTouch`, which gives a coarse pointer). A desktop window of the same width has a fine pointer and hides a fault
that only a coarse one shows: under `any-pointer: coarse` the links that are made 44px targets (a variant's name) are
`display: inline-flex`, and a flex box does not break a long word that a line of text would. A source's title is no flex
box: it is a block of text as wide as its words (or as the column when they wrap), 44px high by its padding and its
minimum height, with its arrow after the last word (a no-break space holds the two together). As a flex box it made the
arrow a second item, which stood at the row's end between two lines of a wrapped title and touched the last letter of a
short one (the scan's `v1-scan-P02-2`, 66 pages; `tests/site/frame-fit.spec.ts`). A heading's link is no flex box
either: an inline block of its own lines, 44px high at the least with its words in the middle (`align-content: center`).
As a flex box its words were one item beside Blume's "#", and Firefox shrank that item by a hair, which `anywhere` let it
do inside a word: "Addresse" stood over "s" on `/agents` (#1105; `tests/site/frame-fit.spec.ts` reads the headings of
four pages at 342 and 390px with a touch screen).

- **A long word breaks where it must.** The text that sources, entries and writers give a page (a source's title, a
  publisher, a name, an other name, a near entry, a variant's name, a check, what a thing is used for, a page's title,
  a heading, a sentence of the decision's table) never widens the page. Blume sets `overflow-wrap: break-word`, which
  does not lower the least width of a box that its own words size (a flex or a grid item, `width: fit-content`, a table
  cell): that width stays the longest word's. So the site's own parts set `overflow-wrap: anywhere`: the entry page's
  root, `[data-entry-page]` (the decision, pick, exhibition and system pages stand their lists in it too), a page's
  opening, a page's title, the headings of an article and the sentence column of the decision's table. Running text and
  the other tables keep `break-word`, since `anywhere` would let an auto-sized table squeeze a column to one letter. An
  other name is one unit: it moves to the next line whole and breaks inside only when it is wider than the column.
- **A row of controls scrolls inside its own box.** The stage's tabs stay in one row, which scrolls sideways inside
  their track, for any number of variants and any length of name. They do not wrap: rows inside the track's round
  corners make a capsule (the review of #143 named one a fault), and each row is 44px on a touch screen, so the stage's
  view would start lower than 560px on a phone. The row says that it scrolls by fading out at each edge that holds more
  tabs (`data-more-before`, `data-more-after`, set by `useScrollingTabs`, as wide as `--space-32`, the room that a tab
  brought into view keeps from the edge), and the tab of the variant on the stage is brought into view when the
  variant changes. The tabs keep their order, their 44px height and their keys, and have no scrollbar.
- **What the site writes itself is short.** The words of a control (a pill, a tab's own label) do not wrap; the
  site's own labels are written to fit a phone. A name that an entry gives to a tab is data, and scrolls.
- **Proof.** `tests/site/phone-overflow.spec.ts` opens every built page, the specimens' pages too, in a phone's window
  and names the element that reaches furthest on any page wider than its window; it puts a word of 90 characters into
  every kind of text above on a page of each kind, puts eight long tabs into the stage's row, and builds pages that are
  wrong in one way each to show that the measure reports them (`lib/page-overflow.ts` holds the measure). `tests/site/touch.spec.ts`
  takes the same overflow measure on every built page at the two tablet widths (768 and 1024px) with a touch screen, and
  proves it fails on a page wider than 768px. Page QA opens its 390px width as a phone (Chromium and WebKit with
  `isMobile` and `hasTouch`, Firefox with `hasTouch` alone, which has no mobile mode) and its 768px width both ways: as a
  tablet (`hasTouch` in all three engines) and as a narrow desktop window with a mouse, since a width is judged neither
  in a desktop window alone nor in a touch window alone (`QA_WINDOWS` and `contextOptionsOf` in `scripts/qa/page-qa.ts`,
  #507).

## The pill

The pill is the site's control: dark grey (`--s4`) with white words at the UI step (14px, weight 500), 40px high
(`--hit-mouse`) with 16px at its sides, and fully round (`--r-pill`). Under the pointer it is a shade lighter
(`--line-2`); on a device with a touch screen it is 44px high. It was 36px in the mockups; a mouse's target is 40px each
way ("Hit areas"), and a pill is its own target. One rule in `theme.css` draws it, for every element of the class `pill` and for
the three controls Blume renders (its search button, "Copy page" and "Skip to content", which Blume draws white), and
a control's own rule adds only what sets it apart: the search field its width and its darker ground, a tab of the stage its bare ground inside the tabs' track, and a
pill of the stage its closer sides. A pill with no ground of its own is `pill pill-bare` (the site's name and the section
links of the top bar): transparent, and a shade (`--s4`) under the pointer, with 12px of side that a negative margin gives
back, so that its words stand where plain words would. The margin takes those 12px from the room round the pill: a
neighbour in a flex row or a grid stands 12px nearer than its gap says, and 24px nearer a second bare pill, so a gap
beside a bare pill is the sides given back and the 4px that the focus mark reaches ("The frame", "The bar's room").
`style-tokens.test.ts` fails when another rule gives a control the pill's radius.

A native `select` takes the pill too, as `select.pill`, with `appearance: none` and a chevron of its own (a 12px
SVG in the background, white, 16px in from the end, with 40px of padding at the end so that no word of an option
reaches it). WebKit (Safari, iPhone, iPad) puts a native select back to its own look, with a 5px radius and no
padding, whatever the pill's rule asks for; Chromium and Firefox keep the radius and draw their arrow a few pixels in
from the end. A rule of the pill's that sets `background` would reset the chevron, so the hover sets
`background-color` alone. `tests/site/variants-index.spec.ts` reads the Variants index's Area list in the five
projects.

The **white pill** (`pill pill-main`) is the page's main action: black words on the text colour (`--bg` on `--fg`, 21:1) in
the same shape, height, sides and type as every pill; under the pointer it falls to `--fg-2`, and a press darkens it as it
does any pill. A page has one at most, and no control but a pill is white: `tests/site/shell.spec.ts` counts the white
controls of every page of the build.

One name for the page's copy action: **"Copy page"**, on every page that has the action (the entry and decision pages draw
their own, the documentation pages Blume's). Blume words it "Copy as Markdown", and `blume.config.ts` says its own word
for the whole site through the one `i18n.ui` block Blume documents for a string; `tests/site/markdown-copy.spec.ts` fails
on a page of the build that says the old words.

A pill with an icon at its start has 14px before the icon and 16px after its words (and an external link pill with a
trailing arrow trims 2px on its trailing side to 14px): the icon is a mark, not text, so its side is a little lighter
(an optical 2px). A pill whose words change in place ("Copy page" to "Copied!") keeps one width, so that nothing beside
it moves. Its icon says the outcome too on every page — entry, decision, exhibition, system, and documentation pages
alike: a check with "Copied!", and the copy icon still with "Copy failed" (`components/copy-state.ts`, mounted by
`SiteHeader.astro`, tells the two apart by the words Blume flashes). The check stands over the copy icon, so the width
holds; under `prefers-reduced-motion: no-preference` the two cross-fade from `scale: 0.25; filter: blur(4px)` to
`scale: 1; filter: blur(0px)` over `--dur-hint`, and swap at once for a reader who asked for less motion.

A copy that failed hands the reader the text on the spot (the design review's D22, rule 1; #485): while the label
reads "Copy failed", a dialog, "Copy the page by hand", opens over the page with the page's Markdown in a field that
cannot be edited, selected whole and focused, under the line "The page could not be copied for you. Its Markdown is
selected below: copy it by hand." When the Markdown did not load either, the line says so and a pill, "Open the page's
Markdown", leads to its `.md` address. "Close" or Escape closes it and gives the focus back to "Copy page" (Safari
gives a pressed button no focus, so the browser's own return would go nowhere). A dialog, and not a panel under the pill, because the pill stands in six places (the rail, the "On this page"
disclosure, the end of a page, the entry's row beside "Report a problem", the centred openings of a decision, a system
and an exhibition), and a dialog moves none of them. It is a panel as the search dialog is (the second surface, the
panel's corners, the scrim at 0.72), stands inside the window at 390, 768 and 1280 px, and opens and closes in one
frame. `components/copy-state.ts` loads the Markdown again (the browser answers from what it has just loaded) and opens
it; `components/search-dialog.css`, which the top bar loads on every page, draws it.

## Hit areas

The smallest a target is, each way, measured where a press lands (`tests/site/hit-area.ts`), not by the control's box.

| Token         | Value  | Use                                                                                  |
| ------------- | ------ | ------------------------------------------------------------------------------------ |
| `--hit-mouse` | `40px` | With a mouse: a pill, a row of the page tree, a link of the frame, a row of the rail |

A device with a touch screen (`any-pointer: coarse`) has 44px, 48px in the menu ("Rules"). With no touch screen the
rules stand under `@media not (any-pointer: coarse)`, so that a laptop with a touch screen has the finger's size.

- A control is a pill (40px), or a row (`--hit-mouse` as its `min-height`), or a link whose words keep their line and
  whose press reaches 40px through a stretched `::after`: 14px above and below its words (40px or more for a line of 12px
  or more), as wide as its words or 40px, over no other target. A heading's own link takes `::before`, since Blume draws its "#"
  with the `::after`. The path above a title, the footer's links, a heading's link and the links of an entry's rows
  (`entry-report`, `entry-source-title`, the name of a variant) are such links. Blume's "Copy code" on a code block (an
  icon chip of 30px) reaches 40px, and 48px with a finger, through a stretched `::after` round the chip: a part of exactly
  44px that stands between two pixels is pressed over 43 of them (Firefox, the page For agents, #853). A tab of the stage is 32px in a track of
  4px that holds it, and its `::after` reaches the track's edge: 40px. A step at the end of the track is as high as a
  tab and 32px wide at the least, and its `::after` reaches 40px each way as well.
- A control inside a box of the site's own, a filter chip or the field of the search dialog, is a pill or a field of 40px
  as well, and the box shows whole rows of them with a fade, never a row cut ("Search", "Mouse").
- The sidebar, the page's rail (its contents and actions) and every pill are 40px. The top bar's sections reach the bar's
  whole height (64px) through a part that draws nothing.
- **The rail stands in three places and is one set of targets.** Blume puts the page's contents and actions in the aside
  from 1280px, in the disclosure "On this page" above the title below it (`blume-toc` holds the rows, and the actions
  follow them), and, on a page that has no headings, in the mount at the end of the page. One rule of `theme.css` names
  the rows of all three (`[data-blume-toc]`, `blume-toc`, `[data-blume-page-actions]`): 40px with a mouse, 44px with a
  finger. A rule that names one place leaves the others at Blume's 32px, the height of its own line and padding (the
  review's H2-2: below 1280 the rows and "Copy page" were 32 to 33px).
- **Proof.** `tests/site/pointer-targets.spec.ts` asks the browser where a press lands on every link and control of a page
  of each kind at 1280 by 800 and wants 40px each way (`measureHitAreas` with `minimum: 40`), and on four pages at 768,
  1023, 1279 and 1280 with the disclosure open, where the rail changes places; `touch.spec.ts` wants 44px of a finger on
  every page, `tests/site/opened-touch-targets.spec.ts` presses each opener at 390, 768 and 1024px (Blume's search
  dialog, every specimen that opens a drawer, dialog, popover, menu, listbox or disclosure, and focus-revealed controls)
  and measures what opened, and `tests/site/page-rail-touch.spec.ts` checks the rail's rows with the disclosure open,
  which a closed disclosure hides from a scan. `tests/site/search-dialog.spec.ts` does the same for the search dialog in
  each of its states at 768 and 1280. Where a static specimen hides a radio or check box with
  `.sp input.vh { pointer-events: none }` and lets one or more live `<label>` elements draw the choice,
  `tests/site/hit-area.ts` measures each live label independently (issue #406); a choice row that sets
  `min-width: max-content` keeps `max(44px, …)` in its `flex-basis` (or `min-width: 44px` on fixed-width icons) so short
  labels stay 44px wide.

## Radii

| Token       | Value   | Use                                                                   |
| ----------- | ------- | --------------------------------------------------------------------- |
| `--r-media` | `8px`   | Key art, images, video                                                |
| `--r-card`  | `14px`  | Cards, code blocks, callouts, fields (Blume's radius), a drawn select |
| `--r-panel` | `22px`  | Panels and the stage                                                  |
| `--r-pill`  | `999px` | The pill: controls only                                               |

### A still in a tile

A tile's picture is a 16:9 box in the media corners (`--r-media`) that holds a recorded still of 1024 by 576px
("The opening of a front door"). The Atlas's tile has to tell what an area is, and **shows a whole thing**. A whole window
at a third is a dark patch with print of 4 to 6px (10 of the 13 stills it showed had a mean luminance of 0.05 to 0.10), so
the tile shows a part of the still; but a part that starts or ends inside a sentence or a shape reads as scraps of words
("m temperature on a scale of 10 to 40", the review's FD4: 10 of the 13 tiles opened on one). The part is a box that stands
between things: a card with its border, a pair of rings with their words, a gauge with its needle and its reading.

- **The box is `areaCrop`**, a key of the cover's variant file (`lib/schemas.ts`): `{ "x": 156, "y": 192, "width": 320 }`, in
  the still's own pixels from its top left corner, 16:9 (its height is 9/16 of `width`, so `width` is a multiple of 16). Its
  four edges cross no word, shape or border, and stand clear of them: along each edge, in the 2 lines outside it (the
  tile draws the crop smaller than the still, which mixes the lines next to its edge into the picture) and the 6 lines
  inside it (air between the rim and the first word or shape), every pixel is the colour of the first within 4 of 255 in
  each channel (`crossedEdgesOf` of `features/indexes/cover-crop.ts`). A box inside a card, or around a whole card, passes;
  a box with a card's border or a letter across or within 6px of one of its edges does not. A cover that has
  no `areaCrop`, and the fallback's still, are shown whole.
- **The size.** A crop is 304 to 608px wide: a tile of 377px (1280px) enlarges the narrowest by a quarter at most (the
  print stays crisp) and a tile of 342px (390px) draws the widest at 0.55 or more (the 13px print of a specimen stays at
  about 7px). At 1280px the 14 crops (13 areas and Systems) are drawn at 0.72 to 1.24 of their size.
- **The picture is CSS only.** The image is made `--crop-zoom` times as wide and as high as its box (the still's width
  over the crop's) and moved left and up by `--crop-left` and `--crop-top`, which are where the crop starts in widths of the
  crop (a margin given as a share is a share of the box's width, upwards too). The three come from the tile's `style`
  (`cropStyleOf`), never from `scale`, which would make the picture a layer over the box's outline ("Image outline"). The
  image keeps its `width` and `height` attributes, so the box keeps its room before the picture arrives and nothing shifts.
- **Which still is a variant's choice, by looking.** A variant file may carry `areaCover: true`: "this still stands for
  its area on the Atlas" (`lib/schemas.ts`). `coverOf` takes the marked variant of an area first (a published variant
  with a still that is no phone's), and falls back to the first wide still of the entry with the most variants where
  none is marked. Two marks in one area give the first by entry title, then by the variant's `position`. A cover is
  chosen with its crop in front of the eyes (`magick still.png -crop 320x180+156+192 +repage`): slide a box of 304 to 608px
  over the still and keep the places where `crossedEdgesOf` finds nothing; the specimen's subject, not the page's small
  headline, fills it; it has colour or clear structure; it reads at 400px wide; its mean luminance is at least 0.06; it
  tells what the area is (a gauge for Components, applied filters for Patterns, a card grid for Layout, big letterforms for
  Typography, three circles of light for Colour); and it does not repeat the look of another area's picture. No two areas
  stand on one entry. A still where no box of that size stands between things (dense cards that fill the window, a dashed
  box that nearly fills its card) is not a cover: the area's mark moves to another variant, as the four of Patterns,
  Styles, Accessibility and Devices did.
- `lib/area-covers.test.ts` reads the real catalog and fails when an area has two marks, when a live area has none, and
  when a mark stands on a variant that is not published, has no still or is a phone's.
  `features/indexes/area-cover-crops.test.ts` reads the stills of the covers (`lib/png-pixels.ts` decodes them) and fails
  when a cover has no `areaCrop`, when its crop reaches past the still or crosses something with an edge, and when it is
  under 304 or over 608px wide. `features/indexes/cover-crop.test.ts` holds the measure (a card's border, a word, the
  rim of a word, the still's own border), `features/indexes/atlas-view.test.ts` holds `coverOf` (the mark, the tie, the
  fallback) and the tile's style, and `tests/site/still-pictures.spec.ts` measures what a reader sees of each of the 13
  tiles (mean luminance of the shown crop at least 0.06, no two covers one file, the still drawn at 0.55 or more and
  enlarged at most a quarter).

## The browser's own surfaces

What the browser draws itself takes the palette too (`theme.css`):

- **Selected text**: black on white (`--bg` on `--fg`), the page's colours turned round.
- **The caret** of a field: white (`--fg`).
- **Scrollbars**: a thumb of `--line-2` on no track, in the page and in every box that scrolls.
- **Underlines** stand 3px under their words, so that they clear the descenders.
- **Numerals** have one width (tabular) where numbers stand under one another or change in place: tables, dates and
  times, keys, live counters (the home page's tried count, gallery status, variant filter chip counts and status totals,
  search filter chip counts, stacked exhibition layer indices), and whatever is marked `data-numerals`. The served
  Albert Sans has the `tnum` feature this takes (see "Typefaces"); without it the rule does nothing
  (`tests/site/numerals.spec.ts`).

## Feedback: hover, press and focus

How a control answers the reader: one rule for every control, whatever draws it: a button, a tab, a pill, a link drawn
as a pill ("GitHub", "Open in a new tab", "Skip the specimen", "Report a problem"), Blume's search button and "Skip to
content", a row of the page tree, a link of the footer, a row of an index, a row of the search dialog (a result, an area of
its miss state), the name of a part on the home page's stage. Its values are tokens of `theme.css`:

| Token                | Value  | Use                                                                       |
| -------------------- | ------ | ------------------------------------------------------------------------- |
| `--press-brightness` | `0.82` | How far a pressed control darkens: the `brightness()` of its filter       |
| `--press-scale`      | `0.96` | How much what is on a pressed control gives: its `scale`, as a part of it |

- **Hover** shows only where a pointer hovers: every `:hover` rule of the site's own style sheets stands under
  `@media (hover: hover)`, so that a tap leaves nothing lit. On a touch screen a browser keeps `:hover` on the control
  that was tapped until the next tap elsewhere; the press and the focus mark are the answer there. A hover is a shade
  lighter (a pill: `--line-2`), a ring and an arrow (a row of an index), or a line under the words (a link). A selected
  or pressed filter pill (`aria-pressed="true"` on Galleries, Variants, Changelog, and the search dialog) also keeps a
  distinct hover shade under `@media (hover: hover)` (`color-mix(in srgb, var(--line-2) 82%, var(--fg))` on dark pills,
  `--fg-2` on white search chips) so hovering an active filter still answers the pointer (`tests/site/feedback.spec.ts`).
- **Press** is a shade, `filter: brightness(var(--press-brightness))`, and a give, `scale: var(--press-scale)` on what
  is on the control (its children `> *`, so controls with children keep their size, and bare-text pills/buttons with no
  element children take the give directly, excluding native `select` and `input`). The
  shade is the static cue: it stands outside the motion block and every reader sees it, under reduced motion too, where
  a pressed control must not look like a hovered one. Only the give stands under `prefers-reduced-motion: no-preference`.
  The shade, the give and the fade of a hover run over one short time (`--dur-hint`), so that a release in the middle of
  a press eases back and never snaps. A link drawn as a pill or a row takes the same press as a button. The give is
  0.96 and never below 0.95, which already feels exaggerated; a transition names the properties it moves (`filter`,
  `scale`, `background-color`, `opacity`), never `all`, and none of a press, a hover or the arrow of a row runs longer
  than the 150ms of a hint.
- **One time in a bar.** Every control of the top bar fades its shade in over `--dur-hint` under the pointer, the site's
  name and the section links included (each is a pill with no ground, "The frame"): no control of the bar answers at once
  while another fades, and none answers with a line under its words, which no time can fade.
- **Focus** is the double ring (below), at once, for every reader: the keyboard's answer needs no motion, and no
  `:hover` stands in for it. One shape in a bar: every control of the top bar is a pill, so its ring is a capsule inside
  the bar, never cut by the window's top (`tests/site/header.spec.ts`). A native control the site draws itself, a select
  or a range, is `appearance: none` with a look of its own (`select.pill`, `select.drawn-select` and `input.drawn-range`
  of `theme.css`: a chevron; a 4px track and a 20px thumb on the control's 44px height), because WebKit sets a native
  one back to its own look and clears its `box-shadow`, which is the black inner ring: the ring would stand as a white
  outline alone there. `tests/site/native-controls.spec.ts` reads the ring on each. A check box or a radio does the same
  in WebKit, so none that a reader sees is a native one on a page of the site: home's unseen inputs take
  `appearance: none` (`.home-choice > input`, with the face drawn beside them), and an exhibition's piece writes a choice
  as a switch (`role="switch"` on a `pill`, with a `CheckMark`), as every other piece does. The focus-mark rule of
  `tests/site/site-rules.spec.ts` reads the ring of every Tab stop of every page.
- **A control the site draws itself answers as a pill does.** Drawing a native control with `appearance: none` takes
  from it what the browser drew for hover and press, so the site gives both back (the review's H2-9: a drawn select and
  range showed 0 differing pixels at rest, under the pointer and pressed, in three engines). A drawn select is a field,
  so it takes a field's corners (`--r-card`), a lighter ground under a hovering pointer (`--s4` over `--s3`, the colour
  alone so that the chevron stays) and the press of every control: the shade, outside the motion block, which it keeps
  while its picker is open (`select.drawn-select:open, select.pill:open`: a press on a select opens the browser's own
  picker, and Chromium then ends the select's `:active` at once, where WebKit and Firefox hold it for as long as the
  button is down; the review's FD6). A drawn range
  answers on its thumb, which is what a reader grips: it goes from `--fg-2` to `--fg` under a hovering pointer anywhere
  on the range, and gives `--press-scale` while pressed, under `no-preference` only, with the shade of the press
  on the whole range. Both fade over `--dur-hint`. A control drawn by the site joins the one list of controls of the
  press (`theme.css`, the list that `feedback-rules.test.ts` holds) the day it is drawn; it never gets a rule of its
  own. `tests/site/native-controls.spec.ts` compares the control's pixels at rest, under the pointer and pressed in
  Chromium, Firefox and WebKit, wants each different from the others, and reads that a held press on a select has the
  shade in the three engines.
- **A tile** (an Atlas tile, a tile of the Variants index) is one link whose box is the whole tile, and answers on all of
  it. Under a hovering pointer anywhere on the tile the name underlines and the picture's outline rises from
  `--image-outline` to `--image-outline-hover`, a fade over `--dur-hint` that stands under `no-preference`. Under the
  keyboard the page's double ring surrounds the whole tile, concentric with the picture's `--r-media` corners (a ring
  offset by 2px has the corner radius of its tile and 2px more), and stands on the control the keyboard is on: the link,
  whose box is the whole tile, never a ring round the name inside a larger tile. A press darkens the whole tile, with and
  without reduced motion. `tests/site/still-pictures.spec.ts` measures the ring's box against the tile's, the outline's
  rise and the shade.

`feedback-rules.test.ts` holds these: no `:hover` rule outside `(hover: hover)`, the shade outside and the give inside
`no-preference` and both from the tokens, one list of controls for the shade, the ease and the give, and no
transition that moves `all` or runs for a press, a hover or a row's arrow longer than `--dur-hint`.
`tests/site/feedback.spec.ts` presses each kind of control with and without a preference for reduced motion, and taps a
pill on a touch screen.

## Focus and motion

Every time a transition or an animation of the site's own style sheets takes is one of these tokens, named for what
the movement is; the stage's switch, which a script runs, keeps its own time (240ms, below).

| Token            | Value    | Use                                                                                                                |
| ---------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `--dur-hint`     | `150ms`  | A label under the pointer or focus; a control's hover, shade and give; an index row's arrow; the tab track's fades |
| `--dur-leave`    | `160ms`  | What goes: the page the reader leaves, the menu as it closes                                                       |
| `--dur-answer`   | `180ms`  | What answers the reader: the menu as it opens, the next page's column fading in                                    |
| `--dur-fade`     | `200ms`  | The running specimen fading in over its still, and the stage's lower fade with it                                  |
| `--dur-switch`   | `240ms`  | The stage's strip moving from one variant to the next                                                              |
| `--dur-move`     | `480ms`  | What two pages share, moving from its place to its place                                                           |
| `--dur-arrive`   | `620ms`  | A block of a page rising into place                                                                                |
| `--dur-none`     | `0.01ms` | Under reduced motion: no time to speak of, yet an end to wait for                                                  |
| `--delay-first`  | `40ms`   | Before the first block of an arriving page                                                                         |
| `--delay-step`   | `45ms`   | From one block of an arriving page to the next                                                                     |
| `--delay-last`   | `380ms`  | The latest any block starts                                                                                        |
| `--delay-behind` | `60ms`   | Before the next page's column fades in behind the one that leaves                                                  |
| `--delay-title`  | `160ms`  | Added to the start of every block of a page that a shared title travels to: the title has passed by then           |

- `theme.css` draws the focus mark on `:focus-visible`: `box-shadow: 0 0 0 2px var(--bg)` for the black ring and
  `outline: 2px solid var(--fg)` with a 2px offset for the white ring.
- While something moves, every control takes a press. A browser shows an element that moves between two states of a
  page as a picture, and an element that is a picture takes none; so only these are ever pictures: the content of the
  page the reader leaves, "you are here", a title two pages share, and the stage's view. Everything else moves as
  itself, or stands still. The pictures lie below the top bar and take no press themselves: the page under them
  does, from the first frame it is there, however slowly a machine draws them (`tests/site/motion.spec.ts` runs a
  change of page at a sixth of the processor's speed, and notes what it cost).
- **A part that comes and goes with a state eases over a token, and never shows or hides in one frame.** The stage's fades
  and steps are drawn by a state (a side of the tab track holds tabs, more of the specimen lies below): they are always
  there and shown by their `opacity`, which goes over `--dur-hint` (the tab track, its steps and the sentence at the cut)
  or `--dur-fade` (the lower fade), only under `prefers-reduced-motion: no-preference`; a part that is a control keeps
  `visibility` in step with the opacity (`visibility var(--dur-hint)`), so that it is out of the Tab order and the
  accessibility tree once it is gone, and in them while it fades. Under reduced motion each is its state with no
  movement. `style-tokens.test.ts` holds the times and the place of every transition, and `tests/site/stage.spec.ts`
  and `tests/site/stage-more-below.spec.ts` read that a transition starts where motion is welcome and none where it is
  not (the review's `pr184-mi-1` and `pr189-mi-1`: the fades switched in one frame).
- **What a scroll changes in how a part is drawn, the browser draws in the frame of the scroll.** A part of the frame
  whose look follows where a box is scrolled, and which would show a cut word or a cut control without it, takes its
  state from a scroll-driven animation (`animation-timeline: view()` or `scroll()`): the covers under the page tree's
  stuck names and its first level's rows at the box's edge ("The page tree"), the start fade of the search dialog's
  chips ("Search"), and the fades at the ends of a row of pills or tabs that scrolls sideways, the section track's
  ("Section track") and the stage's tabs' ("The stage"), whose keyframes `row-start-fade` and `row-end-fade` stand in
  `theme.css` (#611), and the fades of a line of code longer than its block (`code-start-fade` and `code-end-fade`, #812). A browser scrolls a box on a thread of its own under a wheel or a finger and draws the frame
  before a script hears the scroll, so a script that answered the scroll hid the tree's cut row a frame late, and each
  row blinked cut through its letters (`pr564-mi-102`). Nor does every scroll-driven animation keep up: a view timeline
  on each row of the tree was drawn a frame late in all three engines under a wheel (`pr610-dr-102`), where one
  animation of a transform on the scroll of the box that holds it (`scroll()`) is drawn with the scroll in all three; a
  film of the painted frames tells them apart (`tests/site/page-tree.spec.ts`). Such an animation is a state of where
  the box stands, not a movement in time: it stands outside `prefers-reduced-motion: no-preference` and holds for a
  reader who asked for less (the scroll is its clock, so the 0.01ms of `reduce` changes nothing of it). Its keyframes
  change only how much of a part is drawn: its `opacity`, how much of a mask's fade is drawn (a code block's
  `--code-start-fade` and `--code-end-fade`, numbers from 0 to 1 registered with `@property`, so that they ease), whether
  it takes a press (`pointer-events`), or the height of one of the tree's covers (`transform: scaleY`), whose edge follows the edge of a row the content carries, so that it
  moves only as the content moves; never a place or a turn (`style-tokens.test.ts` holds the style sheets' rules and
  names each such animation, and `components/tree-covers.test.ts` holds the keyframes the covers' script writes). It is
  written in longhands: the
  build's minifier folds the `animation` shorthand and its `animation-timeline` into one shorthand that every browser
  drops. It runs for as long as its box can scroll and never ends on a clock, so whatever waits for the page's movements
  to end leaves it out (`!(animation.timeline && 'source' in animation.timeline)`: `tests/site/arrival-settled.ts`, the
  walker's look in `tests/walk/walk-check.ts`). Whatever records the page's movements to judge them leaves it out by the
  same rule, since its duration is no time (Firefox gave a row of the page tree 4,310 ms, Chromium and WebKit `4.31%`):
  the recorder of `tests/site/motion.spec.ts`, whose page built wrong proves that a slide of 300 ms still counts and a
  shade that follows a scroll does not (#705), and which notes a CSS animation by the event that starts it as well as by
  the frames, since a loaded runner can draw no frame in the whole life of a short one: in WebKit 27.2 the next page's
  180 ms fade-in (`site-content-in`) started and ended between two frames in 4 of 20 moves on a busy Linux runner, both
  its events sent at once, and the frames alone missed it (#912). One such animation for each open group, and not one for each row: two
  hundred of them made the main thread recompute every row's style in each frame of a change of page (#643).
- A change of page (`theme.css`, under `no-preference`): the page the reader leaves goes first, upwards, fading in
  160ms; the next page's column fades in behind it (180ms) while its blocks rise 28px into place one after the
  other, 45ms apart, each over 620ms (words that lead into a list come after the heading above them, and its rows
  after them), and none starts later than 380ms, so that a page with any number of rows or sections has arrived
  within the second; the site's frame (the top bar, the sidebar) is simply there. The same arrival plays when a page
  is opened directly. A page that a shared title travels to (below) starts every block, and its column's fade, 160ms
  later (`--delay-title`, within the same 380ms at the latest): the title lands over the first moments of the move, and
  a block that rose into view under it would put its words on the title's. A page that no title travels to (opened
  from the page tree, or by Back) does not wait. `lib/page-moves-line.ts` marks the page (`data-title-travels`).
  A page that stands beside the page tree after one that had none (a move from a front door, which stands at the whole
  width, to an entry or an index with the tree) has the tree fade in once the page that leaves has gone (180ms, from
  `--dur-leave`): the tree is no picture, so it would lie at full strength over the words of the leaving page for the
  first frames (`lib/page-moves-line.ts` marks the page `data-tree-opens`; `lib/page-moves-line.test.ts` holds when).
  A move between two pages that have the tree leaves it as it stands.
- **The picture of the page that leaves holds what the window shows** (#900). A browser draws the whole of an element
  it takes a picture of, and WebKit drew all of the Variants index with every tile shown (a column 66 windows tall at
  1280 by 720), so a press on a tile waited 600ms before the entry came. A column up to eight windows tall (every entry
  and decision, the front doors) leaves as one picture, as above; a taller one (the Variants index with its tiles shown,
  the Components index, the A to Z index) leaves as the pictures of its parts in the window, each the smallest box that
  holds a part of the window and stands on its own (`components/leaving-parts.ts`: a tile, a row of an index), each
  going as the column would (`::view-transition-old(.page-part)` in `theme.css`), so that the page goes as one picture.
  A box of columns, a table, words or an inline element are never cut into parts: a browser cannot take a picture of a
  piece of them. `tests/site/leaving-picture.spec.ts` counts what the picture holds as a tile is pressed on the Variants
  index (its first 120 tiles, 13 windows: at most three windows from the picture's top to its foot), never a time, and
  that an entry still leaves whole; `scripts/specimens/measure-tile-press.ts` measures the press on the whole list from the page's
  own events.
- The arrival is kept as it is, since it holds no wait with nothing to read. Measured on videos of the built site
  (Chromium, 1280 by 720, 25 frames a second, review round 1): the first screen's words are a quarter drawn 240ms after
  the press on a link of the page tree and 280ms after a cold open, and nine tenths drawn by 400 and 480ms; a move
  with a shared title shows the title alone for about 200ms (the wait above) and is a quarter drawn at 400ms and
  nine tenths at 520ms. What is drawn after that, up to the second, is the tail of the blocks below the first screen
  (a block rises over 620ms, and the last starts at 380ms). The one empty stretch of a move without a title is two
  frames, 80ms, between the page that goes and the first block of the next.
- What two pages share moves from its place on the one to its place on the other, over 480ms: "you are here" in the
  sidebar, and the title of an entry or of an area between its row on an index and its own page
  (`lib/shared-transitions.ts` names them). A definition is not shared: its lines break differently in a row. Two words
  never show on each other: the title crosses no block (above), and "you are here" carries no words. Only its white mark
  moves (the row's `::before`, `site-nav-current` in `theme.css`): it slides from the row the reader leaves to the row
  they open, drawn as the new mark from the first frame (the old picture at `opacity: 0`, both with `animation: none`),
  while the words of every row stay in their places.
- **A shared title name stands on one front door only.** The title of an area (`area-title-<id>`) is carried by the Atlas's
  tiles alone, where it travels to the area's own headline. The home page's rows of areas carry none
  (`homeAreaRows` of `features/indexes/index-lists.ts`, held by its test and by `tests/site/motion.spec.ts`), so that a
  move from the home page to the Atlas shows no names travelling before the page arrives: with the name on both doors the
  thirteen area names crossed the headline (the review's F13, frame 11 of a 25 fps video).
- A switch of variant (`entry-page.css`, `live-switch.ts`): the stage is a strip, and the picture on it leaves to the
  side the reader came from as the next one comes in from the side they went to (240ms), inside the stage's corners;
  the mark of the selected tab slides to the tab pressed (240ms): a tab is pressed again and again, and a held arrow
  key runs the switch over and over, so the whole of it is one short movement. A press made while a switch is on its way
  starts from the variant asked for last.
- An index row under the pointer (where a pointer hovers) or the keyboard takes a lighter shade with a ring and shows
  an arrow at its end, which fades in sliding 6px into place; all of it over 150ms. The row stays where it is: a list
  is read by moving the pointer down it, and a row that rose under the pointer would be a movement on every row the
  pointer crosses (a title that travels is a movement the reader asked for; this is not). Under the press a control
  takes the press of "Feedback: hover, press and focus" above, the same on a button, a pill, a link and a row.
- The menu fades in and rises 8px into place as it opens (180ms) and fades out as it closes (160ms); it stays in
  reach until its fade is over, and is in reach at once as it opens.
- A movement runs on `--ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`; a fade of opacity or colour on the browser's
  `ease-out`. The running specimen fades in over its still (200ms), which goes only once that fade is over (a change of
  no length, `linear`), and the label of "Operate the specimen" fades in under the pointer or the focus (150ms).
- Under `prefers-reduced-motion: reduce`, `theme.css` stops every view-transition animation (`::view-transition-group`,
  `-old` and `-new` of every name) and hides every old picture, so page changes and switches are instant with no
  double frame. It turns every transition off (Blume's menu slide and colour fades included; a transition of any
  length would make a picture blink out for a frame as it is swapped) and cuts every other animation to 0.01ms, so
  that code waiting for an animation's end still gets it. Blume keeps its image zoom's 1ms transition, whose end the
  zoom waits for.

## Specimens: feedback, motion and states

A specimen runs in a document of its own (`specimens/SpecimenDocument.astro`), on Tailwind, with none of the site's
tokens, but a reader feels the same thing in it as on the site: its controls answer as "Feedback: hover, press and
focus" says. Each rule holds for every specimen, static (`.html`) and React (`.tsx`), and was found as a class of fault
by the reviews of version 1 (round 1's group S, the visual review of #143's group W, the one of #37 and #136's group
U). A specimen whose subject is the opposite of a rule says so in its own markup, in a way its test reads: a rule has
no list of exceptions kept in a test.

- **Hover only where a pointer hovers.** Every `:hover` rule of a static specimen stands under
  `@media (hover: hover)`, so that a tap leaves no control lit (Tailwind's `hover:` already does this). A selector list
  that also names a held-on class (`.is-hover`) is split in two: the held-on class stays outside the media query, so
  that the picture of the state is the same on every device. Test: `specimen-rules.test.ts`.
- **A held-on state is a picture.** A specimen shows a state that can only be reached by acting (hover, focus, press,
  drag) held on by a class (`is-hover`, `is-focus`, `is-active`, `is-pressed`, `is-press`, `is-drag`: the one list is
  `lib/held-states.ts`) beside its name, as the state key does ("State key"). A held-on copy of any of them is `inert`,
  so that Tab never lands on a control that already looks hovered, pressed or focused, a press on it takes no focus, and
  the accessibility tree does not list a second copy of the control; `inert` stands on the outermost held element that
  holds a control. **The label round or for a held-on copy is `inert` with it** (#1144): a live `<label>` hands a click
  or tap to its control even when that control itself is `inert`, flipping switches to the opposite state while keeping
  the held ring or stretched press knob frozen and dimming the row (`v1-wd-1850`, `v1-mi-1850`), so `inert` goes on the
  `<label>` or the whole held picture frame rather than on the `<input>` alone. A copy that is only `aria-hidden` with a live link or button inside is still a Tab stop. The round-3
  review found 135 static files with a live copy of a hover or a press while only `is-focus` was read
  (`pr218-wd-101`, `pr218-dr-101`, `pr242-wd-103`). Tests: `specimen-rules.test.ts` (every static specimen, every held
  class, proved on a copy of each kind), and the walk of `tests/site/specimen-keyboard.spec.ts`, which fails on a Tab stop
  inside any held class and inside any `aria-hidden` box (a key's sample too). **A held row is a picture whole:** a row
  that copies a live row beside it to hold one option's state on ("Tab to the first row for the real ring; the second
  row holds it on") is `inert` itself, its other options with it, since a press on one of them changes what the row
  holds (Small stayed ringed while Medium was chosen; the review of version 1, `v1-vl-104`, #944). **So is a held frame
  whose live original stands in another cell, and the card of a held field:** a strip or a row that copies a live one
  anywhere on the page holds no live part either (the site header's two held strips kept every link but the held one
  live, so a Tab drew a second ring beside the held one, #1031; the tabs' Pressed row chose Billing while Activity stayed
  pressed, #1033; six more pages, #1035), and a field held in its focus pictures its card whole, the list of recent
  searches or suggestions the focus brings with it (seven live rows answered nothing, #1014). `inert` stands on the
  strip, the row or the form. A live sample that a cell sends the reader to ("the first card for the real ring") stands
  in a row of its own, which copies no held state. **A frame named held is a picture whole, whatever draws its state**
  (#1085, #1092): a frame whose own name says it holds a state on (its `aria-label`, `aria-labelledby` or legend: "Rate
  this recipe, hover held at four") holds no live part. The rating's hover preview row, lit by a class outside the held
  list, took a press that chose five stars under its held four, and so did the segmented control's three held bars and
  the five HUD panels' fifteen; a card that pictures a state of a part that stands live in another cell (the
  inspector's Error and Mixed values cards, whose fields took typing under words they then denied) takes such a name,
  with `inert`, and its note says it is a picture. The scan knows such a card only by its name: one that pictures a
  state and carries no name escapes it, as the inspector's cards did, so every such card carries one. Test: `specimen-rules.test.ts` names each live control of a held
  frame, every element round a held copy that has the tag and the children's shape of an element that holds a live
  control and no held copy, anywhere on the page, of the form of a held field and of a frame named held, proved on a
  held strip, a held row, a held field's card, a row lit by a class outside the list and a card of a field held in its
  error built wrong, and on two cells that each hold a live button beside its held copy, which pass;
  `tests/site/held-pictures.spec.ts` walks the rating's and the inspector's pages and presses the held row and the
  cards.
  **A frame that pictures a state is a picture whole, or its controls act** (#1024): a frame that draws a state the
  reader cannot reach there (an open window, an open panel, a failed comment, a reply box) is `inert`, and
  `aria-hidden` where it draws an open surface, and its note says it is a picture and where the live one is; a control
  that stays live does what its words say, and no note names a key or a press that does nothing. The corner chat
  launcher's frames, the comment thread's and the menu bar extra's panels held live buttons that answered nothing, and
  a note said Escape closed a window that no key closed. The live one is a popover where the thing opens something: the
  menu bar extra's Rest icon opens its panel in the room its dashed placeholder keeps, so nothing under the card moves
  (#1023), and the corner launcher opens its window in its frame. Words that name a way in name the keys that work: the
  overflow fold and the notch island open on a hover, a press, Enter and Space, never on the focus alone, and say so
  (#1025). The video's, the progress bar's and the toast's state frames held a Play, a Pause, a Mute, a Replay, a
  Retry upload, a Retry and a Cancel that did nothing (#1045), and the settings list's Error frame a Try again: their
  frames are pictures, and the video, which had no
  live player at all, keeps one in its Playing frame, whose Pause and Mute toggle a hidden popover each, the words
  sharing one cell. Test: `tests/site/held-pictures.spec.ts` holds the whole Tab walk of each page and presses each live
  control that took a dead one's place.
- **Every control answers a mouse.** With a mouse, each operable control of a specimen (a button, a summary, a link
  with an address, a tab, a menu item, an option, a switch, an interactive grid header, row, cell or tree item, and the
  label that draws a check box or a radio) shows
  three things, all of them at 1280 px wide and with no preference about motion: a **hover** (a shade lighter, under
  `hover: hover`); a **press** that looks like neither the hover nor rest, is darker than the hover (mean luminance of
  the pressed picture below the hovered one's, `#307`), and is a shade, never a movement alone,
  so that it stands outside `prefers-reduced-motion: no-preference` and a pressed control does not look hovered for the
  reader who asked for less motion; and an **ease** between the looks over a transition of 150ms (`--dur-hint`) that
  only a reader who welcomes motion gets. The site's own values are the model (`--press-brightness` 0.82 for the
  press, a hover a shade lighter, the give `--press-scale` 0.96 only inside the motion block); a specimen takes them
  as `filter: brightness(1.12)`, `filter: brightness(0.82)` and `transition: … 150ms ease-out`, or Tailwind's
  `hover:bg-white/10 active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150`. A picture is no
  control: a held-on copy, a disabled or an inert control and what stands in `aria-hidden` are left out. Fix a shared
  part once (`QUIET_BUTTON_CLASS` in `specimens/shared/class-names.ts`), never a copy of it in each specimen. Test:
  `tests/site/specimen-feedback.spec.ts` moves a mouse over every control of every specimen page and compares the pictures
  of the control at rest, hovered and pressed. A check box that the browser draws itself, with no label round it, answers
  a mouse in the browser's own way and is left to it. **The walk reads the controls that a label or Base UI draws:**
  a Base UI radio and check box is a `span role="radio"` or `role="checkbox"` (not a `button`), and a static specimen
  hides its input with `.sp input.vh { pointer-events: none }` and lets its `label` draw the choice, so the walk asks the
  pointer of the element that draws the control (the label) and not of the hidden input: it read the input and passed every
  lit tile, pill and square that showed no hover (the review of round 3, `pr272-mi-101`, `pr268-vl-104`, `pr319-vl-101`: the
  walk listed 135 pages that it had passed). Proof: `tests/site/specimen-feedback.spec.ts` builds a lit radio and a lit
  label with no hover and finds both. **A press stands from rest at least a quarter as far as the hover does, and a held
  press is drawn as a live one** (#769). The distance of two pictures of a control is the mean, over their pixels, of
  their difference of colour in OKLab (0 to 100). A live press is drawn on the hover's look, since the pointer that
  presses also hovers, and stands a third to a half as far from rest as the hover, or further. #452 put
  `brightness(0.82)` in place of each press fill, and a held press (`is-pressed`, `is-active`, `is-press`) took it on
  rest's look: 0.82 of a near-black ground is near black, so on a dark control with no fill of its own the shade dims
  only the words and a thin border, a tenth as far as the hover, and the sample named for the press looked like rest
  beside a plainly lighter hover sample (the plus of `stepper--states`, the Menu of `hamburger-menu--states`, the held
  event of `agenda-view--week`). A held press names the hover's rule too, as a live press is drawn:
  `.b.is-hover, .b.is-pressed { background: #333 }` beside `.b:active, .b.is-pressed { filter: brightness(0.82) }`. A
  press that chooses what it presses is drawn on the chosen look, never on a near-black ground (the tabs of
  `tabs--scrollable`, whose press turned a tab near black with no underline), and a filled control whose hover is a step
  lighter presses from its own fill (`hover:bg-red-600 active:bg-red-700 active:brightness-[.82]`), since 0.82 of the
  hover's step is rest again. Test: the walk measures each live press against its hover, and takes the press class off
  each held press (`HELD_PRESS_CLASSES` of `lib/held-states.ts`) and lends it the held hover in its place
  (`HELD_HOVER_CLASS`) to measure it the same way; a held press whose specimen holds no hover for it has nothing to be
  measured against. Proof: `tests/site/specimen-feedback.spec.ts` builds a live and a held press drawn on rest's look and
  on the hover's, and finds the two on rest's.
- **A part of a picture that invites a drag selects no words in any engine** (#1012). `user-select: none` keeps Blink
  and Gecko from starting a selection in an element, but not WebKit, which starts one there unless the element drags:
  a drag from the window's title bar (`window--states`) down into its rows selected "Invoice 1041 Paid Invoice 1042" in
  Safari, and one that ended below the window selected on into the next card. A part a reader would drag (a title bar,
  a grip) takes `-webkit-user-drag: element` beside `user-select: none`, and its drag image is drawn clear
  (`:-webkit-drag { opacity: 0 }`), so that the drag shows nothing and selects nothing; Firefox has neither and selects
  nothing. The page's own words outside the picture stay selectable. Measured in Chromium, Firefox and WebKit at 1280
  and 390px by `tests/site/window-states.spec.ts`. The pointer page's cursor zones (`pointer--states`) invite a drag
  too ("Move", "Resize") and take the same two lines: a drag down past a zone selected its words and the note under it
  in Safari (#1038), `tests/site/pointer-states.spec.ts`.
- **A concept's specimen is operated, and a drawn control works or is a picture** (the audit of version 1, issue
  #530). Every entry has a specimen that a reader operates with a mouse, the keyboard and a finger (`PRODUCT_GOAL.md`:
  "見本は mouse、keyboard、touch で操作できる"). Forty entries had only drawings (Ascender, Cap height, Em and the colour
  concepts among them) with nothing that takes the focus, so the stage's "Operate the specimen" let the reader into a
  frame with nothing to press. A concept that is only looked at takes a switch between the states its drawing shows: a
  row of chips that draw hidden radios or check boxes (`label.pick` round `input.vh`, the drawing read by
  `:has(input:checked)`, no script), standing above what it changes, which keeps one room for every choice (the parts
  that change share one grid cell or a box as tall as the tallest, and the one not chosen is `visibility: hidden`), so
  that a press moves nothing on the page; the choice checked at rest is the tallest state, so that the held room is no
  blank band at rest (fourteen switches left 28 to 209px of empty card under a shorter first state), and the cell they
  share is `minmax(0, 1fr)` wide, so that a state with a box of a set width never lays the others out past the card. A
  control that a specimen draws works (a size is a radio; a button that says what it does opens it through
  `popovertarget`) or is plainly a picture: inside an `aria-hidden` box or a `role="img"` drawing, with nothing in it
  that takes the focus, no hover, no press and no button's fill (Product page's wireframe draws its "Add to cart" region
  with the dashed edge of every region; Picture in picture's cross is part of the drawn player, and the switch's "Closed
  with its cross" is its press). A drawn button beside one that works works too, and an answer does what its words say:
  the scrim's sample dialog drew a red Delete that took no press beside a Cancel that closed it (#950; both are buttons of
  the dialog's popover now, #1016), and Modal's Confirmation said the file moves to the bin while its Delete only
  closed the dialog, six files still listed (#949: the file leaves the list, its room kept, the count follows and a line
  under the list offers Undo; `tests/site/scrim-dialog.spec.ts`, `tests/site/specimens.spec.ts`). A static view's one
  main button works with no script as "A static specimen that must answer a press with no script" says, a `<button popovertarget>` that toggles a hidden `popover="manual"` element (a hidden check box, tried first,
  took no Enter: CodeRabbit's review of #1001; a control drawn as a button is a button where it can be, since a label
  of a shown box is no Tab stop and a hidden box took Space and no Enter until the host pressed it on Enter, #1063: the
  scrim's Cancel and Delete, which no
  key reached, #1016, and the live upload, which Enter did not start, #1018, `tests/site/scrim-dialog.spec.ts`,
  `tests/site/visibility-of-system-status-specimens.spec.ts`): open, the view shows what the action brings in the room of what it
  showed, which it keeps (one grid cell, the face not shown `visibility: hidden`, read by `:has([popover]:popover-open)`),
  the button's words for both states share one cell, and a second press brings the first state back; a field whose
  word a script would change is `readonly` (the empty state's four views, whose buttons and search field answered
  nothing: #988, the reviews' `v1-vl-500`, `tests/site/empty-state-views.spec.ts`). The models are
  `ascender--lines` (a typographic concept: the height of a
  box round the ink, shorter than the ink or as tall) and `additive-colour--states` (a colour concept: three emitters,
  added by the screen blend in the swatch beside them). Test: `specimens/operable-specimens.test.ts` counts the entries
  with no specimen whose recorded tree lists a control, whose static markup holds an element that takes the focus, or
  whose JSX does, and fails above 0; it is proved on a drawing, a control that is `inert`, `aria-hidden` or disabled,
  and a chip, a summary and a scrolling region. **What a
  switch's words say is true of every state it draws, at every width** (#815, #816). A note under a drawing that two
  choices change has one sentence for each pair of choices, sharing one cell: the 60-30-10 rule's note followed the
  Accent choice alone and called its greyscale drawing blue and amber (`pr652-mi-102`, `pr652-wd-103`); the multi-column
  layout's frame line was picked by the width alone and said three panes over a frame of two (`pr651-vl-106`). A sample
  shows its state at every width: line clamp's text was three lines in a card of 736px, so "3" drew the same block as
  "All" (`pr652-wd-102`), and it is longer than three lines at every width now. A choice that changes nothing at a width
  is not offered there: a phone's frame of the multi-column layout shows one pane under both layouts, so its Layout chips
  leave below that width (`pr651-wd-104`). A sentence about a place says what holds at every width (the printed receipt
  is "on this page", not "beside this text", which it is only from 768px, `pr651-vl-105`). A switch stands where the
  stage shows it and the drawing it changes: the 60-30-10 switch stood under the card of the three shares, at the
  stage's foot with its drawing below the view, and stands first now (`pr652-wd-106`). A drawn control marks its state
  as a drawing does: a drawn anchor has a dashed edge and no fill, and a drawn current tab or section a bar under its
  words (a row of a column, a bar beside them), never a chip of its own (`pr652-vl-102`, `pr652-wd-101`: the anchor
  positioning drawings, the app silhouette and the app shell); a drawn button outside any picture has a dashed edge, as
  a wireframe's region has (Rule's "Continue with a code", #856); and a word outside any picture is link-blue only where
  a press on it does something (line clamp's "Open" under each card is a quiet line now, `pr652-dr-104`). Proof:
  `tests/site/specimens-say-and-show.spec.ts`.
- **A control that stays lit shows a hover of its own, and a press stands after the hover.** The current page, the open
  popup's trigger, a pressed toggle and a ready key cap already stand on a lit ground, and a hover that is the same
  ground (`hover:bg-white/10` under `aria-[current=page]:bg-white/10`) shows nothing: eight specimens had it. The lit
  state names its own hover, one shade lighter (`aria-[current=page]:hover:bg-white/20`). A control that is a transparent
  button laid over a pill or a ring carries the shade itself (`OVERLAY_BUTTON_CLASS`, `specimens/menu-bar-extra/class-names.ts`):
  the pointer is on the button, and the box under it eases nothing the button can be asked about. In a style sheet of a
  static specimen the `:active` rule stands after the `:hover` rule, since a pressed control is hovered too and the later
  rule of equal weight wins; `summary:hover` written last made the press look like the hover. A choice that a label draws
  and that is lit by `:has(input:checked)` (specificity 0,3,1) outranks the label's `:hover` and `:active`, so the lit look
  writes its own (`:has(input:checked):hover`, `:has(input:checked):active`); in a class list, `data-checked:` beats `hover:`
  and the lit hover is `data-checked:hover:` and never the lit colour again (`data-checked:hover:bg-neutral-100` under
  `data-checked:bg-neutral-100` was the shared choice switch, 24 pages). Test:
  `tests/site/specimen-feedback.spec.ts`, and `specimen-lit-hover.test.ts`, which reads every class list of the specimens
  and fails on a lit variant (`data-checked:`, `aria-pressed:`, `aria-selected:`, `data-popup-open:` and the others) whose
  hover is its lit look again (the selected row of the data grid and the open trigger of the three dots had it).
- **A dim control keeps its words at 4.5 to 1.** An `aria-disabled` control is no `disabled` one, so a reader still
  reads its words, and a sample of the key is no control at all: the Apply button dimmed as 45% of a light ground with
  grey words (`text-neutral-700`) held 2 to 1, the dim Share's `text-neutral-500` 4.1 to 1, and the save bar's dim Save
  (`opacity-50`, which dims the words with the ground) 3 to 1 on a tablet. A control is dimmed by a darker ground or lighter
  words that still measure 4.5 to 1 against what is really behind them (`bg-neutral-50/55` with `text-neutral-950`: 6 to 1;
  `text-neutral-400` on the panel: 8 to 1; `bg-emerald-700/50` with `text-neutral-200`: 8 to 1), never by words alone sunk
  toward the ground and never by `opacity` on a control that holds words. axe measured it until #799 took
  axe out of the suite; no test reads the ratio now. The same holds for the small words of a row on a lit ground: a
  description or a
  trailing hint in `text-neutral-400` measures 3.7 to 1 on the pressed row (`bg-white/20`) and 4.4 to 1 on the chosen one
  (`bg-white/15`), so the action list's are `text-neutral-300`; and the accordion's disabled header, live and pinned, is
  `text-neutral-400` (`text-neutral-500` held 3.8 to 1, which axe read on a tablet, where the key is in the window).
- **A movement is drawn by the graphics processor.** A specimen moves `transform` (`translate`, `scale`, `rotate`),
  `opacity`, `filter` and colours, and never a layout property: `top`, `right`, `bottom`, `left`, `inset`, `width`,
  `height`, `min-*` and `max-*`, `margin*`, `padding*`, `gap`, `font-size`, `line-height`, `letter-spacing`, `flex*`,
  `grid-template-*`, a border's width, or `all`. A layout property that the specimen is about (the `margin` of the
  margin specimen, the width a push drawer pushes by, the height an accordion's panel opens by) is named in its
  markup, `data-layout-motion="margin"` (a JSX attribute, or a key of a constant, in the source of a React specimen),
  and the test reads the name. The grid track of a `<details>` fold, moved in a rule whose every selector ends in
  `::details-content`, is the fold every `<details>` takes ("A `<details>` folds as a transition"), never one specimen's
  subject, and carries no mark: the test knows it by that selector, and still names the track on any other selector
  and any other property on `::details-content`. A floating label rises by `translate` and `scale`
  from its corner; a switch's knob slides by `translate`; a progress fill grows by `scale` from its left edge. Test:
  `specimen-rules.test.ts` (the `<style>` blocks and `@keyframes` of the static specimens, the Tailwind
  `transition-[…]` of the React sources).
- **An icon beside words takes less room on its own side.** A button, a link or a summary that holds one icon next to
  its words (gap 16px or less, both insets 32px or less) has 2px less between its edge and the icon than between its
  edge and the words on the other side: the icon is a mark, not text, so equal insets push it too far in (the pill's
  14 and 16, "The pill"). Test: `tests/site/specimen-controls.spec.ts`.
- **A class of a static specimen is never drawn by a utility.** The specimen's document carries Tailwind's utilities,
  whose names are common words (`fixed`, `blur`, `ring`, `block`, `grid`). A class of a static specimen that is also a
  utility draws the utility's rule on the specimen's element where its own rules do not set the same property: three
  specimens named a state `fixed` and drew `position: fixed` (the visual review of #128, finding Y5). Name a class for
  what it is in the specimen (`set`, `flat`, `opaque`), never for a word Tailwind knows; a collision that changes
  nothing (`.grid` beside `.sp .grid { display: grid }`) is no fault. Test: `tests/site/specimen-utilities.spec.ts`
  takes each utility rule off an element that carries its class and fails when the element's computed style changes.
- **A style sheet of a static specimen reads whole.** No selector holds an `@`: a list that ends in a comma before an
  `@media` makes the browser drop the block, and the press or the ease written in it never applies
  (`specimen-rules.test.ts`).
- **A glyph that decorates is no part of a name.** A shape drawn as a marker beside a choice (the filled and the empty
  circle of a radio, the square of a check box) is drawn by a border and a background, with the alternative text of
  its `content` empty (`content: '' / ''`), never the glyph (`content: '' / '\25CF'`): a browser reads that text into
  the control's accessible name, and a screen reader says "black circle Header". The name of a control opens with a
  letter, a number or a sign of arithmetic, never with a pictograph. Test: `specimen-rules.test.ts` reads every
  recorded accessibility tree (`variants/**/*.aria.yml`) and fails on a control whose name opens with one, and reads
  every static specimen and fails on an alternative text that opens with a pictograph or a space: a merge once gave
  nine specimens their glyphs back, which only the comparison of the trees in a browser showed.
- **A field that has no outline of its own shows its focus on the surface round it.** The grown search bar's field is
  `focus-visible:outline-0`, since the bar is the surface, and drew nothing at all when it took the focus: a caret and
  the selected words, which a Tab selects in Chromium, Firefox and desktop WebKit and does not select on a phone. The box
  that holds it draws the focus mark when the field inside has it (`has-[input:focus-visible]:outline-2
has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-white`, as the image well does). Test: the
  walk of `tests/site/specimen-keyboard.spec.ts` reads a stop whose focus changes nothing that the page draws.
- **A group's focus is written as a selector, never as `group-focus-within:`.** Tailwind writes that utility as
  `:is(:where(.group):focus-within .x)`, a form that WebKit keeps on its list of rules that depend on the focus: on every
  focus change of every page that carries the style sheet (the site's one sheet holds the utilities of every specimen)
  it pays for the rule, and the five such rules of the specimens took a Tab press on the Variants index from 7 to 16 ms
  on a Mac and a stop of the focus mark's walk (a Tab press and the read of the ring) from 140 to 88 ms on the Linux
  runner, so that the walk of the last pages of the site ran out of its time there. A variant with a selector,
  `[.group:focus-within_&]:opacity-100`, comes out as `.group:focus-within .x`, which costs nothing. Test:
  `specimen-rules.test.ts` reads every specimen file.
- **A scroll never moves for a stop in view.** The specimen page's scroll padding is 64px in every engine
  (`scroll-padding` of every element), which reveals a focused control whole. A larger band scrolls the page for a stop
  that is in view already: with 240px, a Tab at 1280 by 800 to the next link, at 560 to 604px, scrolled the page 182px
  for a step of 44px, and the Firefox-only band of 240px went with #433. A popover that the browser places inside the
  window by an anchor reveals its controls to the window's edge (`scroll-margin-block: -64px` on what it holds): the
  HUD's settings menu and panel, with their bar in the middle of the window, put their first control 43 and 57px under
  the window's top, inside the padding, and a Tab into them scrolled the page 21 and 7px (`pr607-wd-102`, #686). Test: the
  walk of `tests/site/specimen-keyboard.spec.ts` names a Tab that scrolled the page for a stop that lay in view.
- **The choice switch has a rounded track, never an oval.** The group of choices that a reader switches a setting with
  (`RADIO_GROUP_CLASS`, `specimens/shared/radio-row-class-names.ts`) has 27px corners, half of the 54px of one row (a
  choice of 44px, 4px of padding and 1px of border each side): a single row is a capsule, and a second row, where a phone's
  stage of 342px has no room for the choices side by side, makes a rounded box. A fully round track drew a 358 by 102px
  oval with "Start timer" alone on its row (the review of #133, `K1`). The choices' own 22px corners are concentric with it
  (22 + 4 + 1). Proof: `tests/site/specimen-shared-parts.spec.ts` reads the track's radius on both pages that showed it
  at 342, 390, 768 and 1280px.
- **The fake application's rail is drawn, not blank.** The rail of `AppScreen` (56px from 768px) holds four marks, a house,
  a folder, a speech bubble and a gear, drawn on a 16px grid with a 1.6px stroke, the section the application shows (the
  files) lit; four grey squares read as a placeholder on every specimen (the review of #185, `P3`). It is a picture:
  `aria-hidden`, no control, so that it is never a Tab stop, and `main` keeps `tabIndex={-1}`. Proof:
  `specimens/shared/AppScreen.test.tsx`.
- **The shared popup icons are drawn at a stroke of 2 on their 24 grid** (`ICON_STROKE_WIDTH` of
  `specimens/shared/popup-icons.tsx`: 1.2 to 1.3px at 14 to 16px, beside text of weight 400 and 500), where the method asks for
  1.5 to 2 and the icons had 2.5 (the review of #187, `pr187-mi-16`). Proof: `specimens/shared/popup-icons.test.tsx`.
- **Every control of every specimen takes a press of 40px each way with a mouse** (issue #290; the 44px of a finger stays
  with `tests/site/touch.spec.ts`). A control that the shared class lists size `h-9` (36px) with a mouse and
  `any-pointer-coarse:h-11` with a finger is `h-10` (40px) with a mouse; a control that is smaller to look at (a switch's
  24px track, a slider's 24px thumb) reaches 40px through a stretched `::after` that lies over no other target; a row that
  holds a target is as high as the target. A grid's cells (`role="gridcell"`, a spreadsheet's rows of 36px) are no target
  of the scan and keep the grid's own rows. Measured where a press lands (`measureHitAreas` with `minimum: 40`,
  `tests/site/hit-area.ts`) on every specimen page at 1280 by 800 with a mouse and reduced motion, in parts of ten pages:
  `tests/site/specimen-mouse-targets.spec.ts`. On 2026-12-06 the first sweep found 209 targets on 50 of 631 pages under 40px (issue #290): the shared class lists
  of the dialogs, the menus, the forms and the quiet button, and the lists of 20 specimens; this change and `FC2` (#306: the
  job log's line numbers and the week grid's half hours) close them all.
- **A static specimen never uses `<details>` for a popup, a menu or a list of choices** (issues #366, #369 and #496). A
  `<details>` is an inline disclosure: Escape does not close it, picking an item leaves it open, and a page with no script
  cannot close it on Escape, so whatever it shows stays open. A static specimen that opens a popup, menu, choice list or
  floating surface uses a native control (`<select>`), the Popover API (`popover="auto"` with `popovertarget`: Escape, a
  press outside and its button close it, and the focus goes back to the button), or a React specimen
  (`ContextMenuStates.tsx`). A `<details>` styles only itself and what it holds: one with nothing but its `<summary>`
  shows something outside itself, and so does a selector that carries its `[open]` through `:has()` or to a sibling
  with `~` or `+` (the HUD panel's settings button was such a `<details>`, and its card stayed open on Escape in three
  engines). A popover that floats over a place of the specimen's own (the HUD panel's card, menu and panel) leaves that
  place showing what lies under it (the HUD's page of lines, `aria-hidden`, no control), never a faint picture of
  itself: the copy at 40 % read as a disabled card whose switches did nothing, flashed a bare stage and doubled every
  label as it handed over to the live surface, disagreed with the Folded cell, which draws none, and was as tall as the
  surface, so that the bar stood below the stage's first view (`pr563-dr-103`, `pr563-vl-101`, `pr563-wd-103`,
  `pr563-mi-103`, `pr563-mi-102`). The place is as tall as stands the bar where the surface has room above it and still
  in the first view of the stage's 576px window (`17.5rem` from 40rem, `6rem` below, where no window holds the card
  above its bar). The popover itself stands inside the window wherever the reader has scrolled its button to: it is
  `position: fixed`, placed by its bar (`position-anchor`, `position-area: top`) and as wide as its room
  (`anchor-size()`), and its `position-try-fallbacks` go in an order that alone chooses: above the bar where that side
  has `15rem`, below it where that side has `15rem` (`flip-block`), and last above whatever room it has, each as tall
  as its content and its area allow and scrolling inside itself where it is taller (`overflow: auto`, a `max-height` of
  its area). No option of a surface that scrolls inside itself lays it out whole, the first one included: a browser
  tries the options again from the first on a change of style inside the surface (WebKit, any change) or of its layout
  (Chromium: a row's press shade), and a first option with nothing to scroll put the scroll back at the top, so that a
  finger that tapped the last row of a scrolled card pressed a row near its head (#713). Placed on its room, it stood with
  its head above the window (`pr563-dr-101`, `pr563-wd-101`); `position-try-order: most-height`, which one engine lacks,
  squeezed it into a sliver above a bar near the window's top there. A browser without anchor positioning shows it in
  the middle of the window. In the stage, an Escape that closes such a
  popover stays in the specimen: `hasOpenOverlay` of `specimens/frame-bridge.ts` counts an
  open popover that Escape closes, as it counts a React specimen's open overlay. Proof: `specimen-rules.test.ts` reads
  every static specimen for a live `<details>` with no body and for a selector that carries `[open]` out
  (`detailsThatShowAPopup`, proved on the HUD panel's old markup and the old popover's sibling rule);
  `tests/site/details-fold.spec.ts` operates the live popovers by keyboard (Enter opens, Escape closes with focus back on
  the trigger, and a pick closes where the pattern closes on a pick), the HUD panel's three in Chromium, Firefox and
  WebKit and in the entry page's stage; `tests/site/hud-panel.spec.ts` opens the HUD panel's three with the bar at the
  window's foot, in its middle and at its top, on the specimen pages and in the stage, at 342, 390, 768 and 1280px, and
  wants the surface inside the window and off the bar, no control in its place, and the button in the stage's first
  view on arrival; `tests/site/opened-touch-targets.spec.ts` scrolls the card and the menu to their end on a phone,
  taps a row there, and wants that row's switch turned and the scroll where it was, in the five projects. A `<details>`
  whose own body floats over the page (`position: absolute` or `fixed` on its
  `::details-content` or on a child of it other than its `<summary>`) is the same fault (#559): the breadcrumbs' hidden
  levels, the chat launcher's panel, the floating action button's speed dial, the floating navbar's and the hero's menu
  sheets, the landing page's menu and the path bar's menus were such bodies, and the navigation bar's More and Menu
  panels were `<details>` whose Escape the specimen said "needs script"; each is a popover now. A state that arrived open
  (the speed dial, the navigation bar's dropdown) cannot open a popover with no script: its cell draws the open state as
  a picture (`inert`, `aria-hidden`), and a cell of its own holds the live control, closed on arrival, as the popover's
  Closed and Open cells do. Proof: `specimen-rules.test.ts` reads every static specimen for a live `<details>` whose
  body floats (`detailsWhoseBodyFloats`, proved on the breadcrumbs' and the speed dial's markup of before #559).
- **A static specimen's popover stands at the control that opened it** (issue #658). The browser puts a popover in the
  middle of the window (`inset: 0; margin: auto`), and a specimen's own `.sp * { margin: 0 }` sends it to the window's
  top left corner: the popover's Notify team bubble stood in the middle of the window, over the Open cell's picture of
  itself; the multi-select list stood over its own field and its chips; keyboard accessibility's Filters panel stood at
  0,0 over the page's title; the sidebar layout's phone menu stood in the middle of the window, far above Menu
  (`pr607-dr-101`, `pr607-mi-102`, `pr607-mi-104`, `pr607-vl-102`, `pr607-vl-103`, `pr607-wd-101`). A popover is
  placed by the button that opens it with CSS anchor positioning, as the HUD panel's surfaces are placed: the button
  takes an `anchor-name` (one name for each button, or an `anchor-scope` around a button that repeats), the popover a
  `position-anchor`, a `position-area` on the side it opens to (`bottom span-right` under a button from its left edge,
  `bottom span-left` under a button from its right edge, `top span-left` above a button in a corner), `position-try-fallbacks` that flip it to the other side or the other
  edge where the window has no room, `inset: auto` and a margin of 8px at most, so that it touches its button or stands
  within 8px of it, and never over it (the HUD panel's surfaces, placed by their bar in #496, stand 12px above it, the
  widest gap the rule allows). A popover that belongs to the bar or box that holds its button (the floating
  navbar's sheet, the navigation bar's phone menu) is placed by that box, as wide as it (`anchor-size(width)`). A
  popover that opens in a cell of a grid of states stays inside that cell, hung toward the cell's middle as the cell's
  picture of it hangs: the navigation bar's More panel hung from More's left edge and ran past its Dropdown cell, 17px
  into the next card at 768px, and now hangs to More's right edge (#877, `tests/site/specimens-say-and-show.spec.ts`
  measures it at 342, 390, 768 and 1280px). The place
  stands inside `@supports (anchor-name: …)`: a browser without anchor positioning shows the popover in the middle of
  the window (`position: fixed; inset: 0; margin: auto` and a `max-height` of the window), never at its corner. A
  dialog (`role="dialog"` or `"alertdialog"`: the save panel's Replace? alert) is a view of its own over the window and
  stands in its middle. While it is open it keeps Tab inside itself, as a modal dialog does: the specimen host sends Tab
  from its last stop to its first and Shift+Tab from its first to its last (`keepTabInOpenDialogs` of
  `specimens/popover-focus.ts`), since a popover has no trap of its own and the browser sent Tab from the masonry
  layout's Close to the next picture under the dim, whose ring showed faint behind the open view (#671, `pr607-dr-103`).
  Measured in `specimens/popover-focus.test.ts` and `tests/site/masonry-larger-view.spec.ts`. A popover opens and closes where it stands, as one box: it fades in over 150ms and out the
  same way, with `display` and `overlay` held to the end of a close (`allow-discrete`), under `no-preference` only, and
  neither clips nor moves, so that no line of it is drawn past its border and nothing of it stands further from its
  button than it rests (the `<details>` folds clipped the floating navbar's sheet across its own border and showed the
  chat launcher's heading as a bar 40px above its tile: `pr602-mi-101`, `pr602-vl-102`). A scale or a rise from the
  corner at the button was tried and left out: CSS cannot tell a `transform-origin` which side a fallback flipped the
  popover to, so a menu flipped above its button grew from its far edge. A sheet that
  opens over words is solid: the hero's glass Menu sheet, whose blur did not take, let the headline under it read
  through Extensions and Pro (`pr602-mi-102`), and WebKit draws no backdrop blur on a popover in the top layer, so the
  floating navbar's pill Menu sheet, at the bar's see-through 0.58, showed the headline sharp behind Shop, Blog and About
  in Safari (#817, `pr742-dr-103`; at 0.92 the words could still be read): its ground is the bar's colour, solid, the
  same in every engine (`tests/site/floating-navbar.spec.ts` reads it at 390 and 1280px). Proof: `tests/site/static-popovers.spec.ts` finds every live button of
  a static specimen page that opens an `auto` popover, from the specimens' files and the build and from no list kept by
  hand, presses it with the button at the window's top, middle and foot in windows of 342, 390, 768 and 1280px and in
  the entry page's stage at 390 and 1280px, in Chromium, Firefox and WebKit, and wants each popover that draws a box
  inside the window, touching its button (or the box it is placed by) or within 12px of it and never over it (a dialog, `role="dialog"`,
  only inside the window: the masonry layout's zoom of a picture), and
  Escape, from the button and from the first control inside it, to close it with the focus on its button and the reader
  still in the specimen; it reads each popover's box at five moments of its open and its close, on its own transitions'
  timeline, and wants it on its own side of the button, no further from it than it rests and inside its own far edges;
  it also wants the popover specimen's live bubble inside its Closed cell and never over the Open cell, and the hero's
  sheet solid. A sheet that drops from a window's title bar is such a surface (#674, `pr613-dr-104`: the sheet
  specimen's live sheet was a check box's state, so Escape left it open and its buttons came before its own button in
  the Tab order): a popover (`role="dialog"`) placed over a hidden copy of its box that its window keeps, its foot at
  its button's gap above the button, and in the middle of the window where its window's head is out of view. The held
  copy of the open sheet beside it is `inert` (`pr613-dr-102`). **A live popover never lies over the held picture of
  itself, and agrees with it** (#815, #816, #855). A picture of the open popover, in its cell or the next, keeps its
  room and is not drawn while the live one is open (`.cell:has(.panel:popover-open) > .pic { visibility: hidden }`):
  the navigation bar's live More panel opened over the Dropdown cell's picture of the open panel, and two copies of
  Reports, Exports and Settings read as one list of five (`pr742-mi-101`, `pr742-vl-101`); the multi-select's live list
  hung over the Open cell, and a phone read its four rows and then the picture's same four. A popover is as wide as the field it hangs
  from where it belongs to that field (`width: anchor-size(width)`): the multi-select's list kept 22rem under a phone's
  308px field and ran past the card to the window's edge (`pr742-vl-105`). No bubble draws an arrow of its own, live or
  pictured: CSS cannot tell a popover's parts which side a fallback flipped it to, and an arrow placed from both the
  trigger and the popover (two anchors in its insets) stood apart from them once the page scrolled in Firefox and
  WebKit, so the popover specimen's pictures lost the arrow the live bubble could not draw (`pr742-dr-110`); the
  trigger's own arrow turns up while its popover is open. A sentence that says where a popover opens says the flip too
  ("under it, or above it where the window has no room below", `pr742-dr-108`). Proof:
  `tests/site/specimens-say-and-show.spec.ts`.
- **A box that only clips uses `overflow: clip`, never `overflow: hidden`** (issue #373). `overflow: hidden` makes a
  programmatic scroll container that silently scrolls out of shape when Tab focuses a control near an edge beside a
  decorative child that reaches past the box (a phone frame's glow, a banner's background sheets, a hero's wash, a
  scheduler scene). `overflow: clip` clips visually with no scroll container, so focus can never scroll it. Test: the
  walk of `tests/site/specimen-keyboard.spec.ts` records every `overflow: hidden` box's scroll offsets before each Tab
  and fails if any box scrolls on focus, proved on a page with an `overflow: hidden` box beside an `overflow: clip` box.
- **A specimen fits its card at every width a reader gives it** (the visual review of #128, finding Y2; issue #372). The stage lays
  a phone's specimen out at 342px, and six specimens (ascender, z-index, bidirectional-text, columns, baseline, orphan)
  let their labels, their lines and their figures leave their card there, though each fit at 390 and at 1280. A grid
  track that holds a card is `minmax(0, 1fr)` and never the implicit `auto`, which grows to the width of a line that
  cannot break (a cause in all six); a drawing that is wider than a narrow card draws itself smaller by a
  container query on the card. At 342, 390, 768 and 1280px no line of text is cut sideways or top-and-bottom by a box
  that clips it (an ellipsis or `line-clamp` says so, and the frame of an `aria-hidden` picture crops what it draws): a
  cut at a line's top counts once it takes more than a fifth of the type size, the room of the face's ascent above its
  capitals, and at its bottom more than a twentieth, since descenders fill nearly the whole descent; what a box that
  scrolls downwards hides past its foot is more to scroll to, which "A scroll area shows that more lies beyond its
  edge" judges. The read of the top and the bottom came with #495 (#372 had been closed with this sentence and no read);
  its first run named no page in Chromium, Firefox or WebKit at any threshold from 1px, no
  line lies past the nearest drawn box that is 160px wide or more (a card has a background or an edge on both its sides;
  a rule above or below is a divider), no control in the flow leaves its card, no control, chip or badge covers a line
  of the specimen's own words at 342 or 390px unless it says `data-covers-by-design="<why>"`, and the page does not
  scroll sideways. Nothing need leave its box for a specimen to
  break in a narrow window, so two more things are read (the visual scan of production, finding `v1-scan-P02-1`): no word
  of a control or a link breaks inside itself (a line box that ends in a word that has no hyphen and no soft break:
  the scrollspy's contents links shrank to their letters and broke "Overvie" and "w"; a link that cannot fit its row
  wraps the row and keeps its own width, `flex: none`), and a set of three or more equal choices (radios, check boxes,
  tabs, buttons that hold a state) stands in one row, in one column, or in a count of columns that divides it, never two
  and one (the 12-column grid's gutter choices). A popup that is open on arrival is fixed to the window
  (`positionMethod="fixed"` on its `Positioner`, as the palette menu of the donut chart has it): an absolute one stood where
  the wider window had put it for a frame after the window narrowed from 390 to 342px, and a phone's browser zooms a page
  out to hold what is past its window and never zooms it back (the sort menu 32px and the edit menu 2px past the window,
  at nothing: a box fixed to the window is no overflow the measure can name). The spec opens each page in the window the
  page before it left (342, then 390), so the window narrows under every page but the first of a part. A specimen whose subject is a box that
  reaches out (a marquee's window onto longer text, a number marker on the corner of the stop it numbers, a tooltip drawn
  beyond its box, a tile that fills its row, a half of a split screen) says so in its markup, `data-reaches-out="<why>"`,
  and a rule keeps no list of such specimens in a test. The attribute stands on the element a fault names and a read
  honours it there and nowhere above: on the line or the control that reaches out, on the box that cuts a line (a
  marquee's window), on the card that fills its row. A box that carries it hides nothing that stands inside it (the
  review of #356 found a column of a product page hiding its three size chips, which stood two and one). No field
  cuts the placeholder it shows, at any width the spec reads (#934): the search field's "Invoice, client or number" lost
  its last letters at 342px, and in Chromium at the tablet's 704px stage too, where the arrow of its suggestion list
  took room; a hint is as short as the narrowest field ("Client or number"), and an ellipsis says that it goes on.
  The read lays the placeholder out as the field's value for a moment, so it meets whatever the engine draws in the
  field (`readCutPlaceholders`). Test:
  `tests/site/specimen-fit.spec.ts` opens every specimen page at the four widths and is proved on pages that are wrong
  in one way each, among them two lines that boxes of a fixed height cut at the foot and at the top
  (`tests/site/specimen-fit.ts`).
- **A card is as tall as its words** (the visual review of #128, finding Y7). In a grid whose cards differ in height, the
  cards start at the top of their row (`align-items: start`): a neighbour never stretches one by more than 80px, which
  left 260px of empty room under the text of a short card. A React specimen's grid of cards says it in its class list
  (`items-start` on `FORMS_GRID_CLASS`, `HOME_LAYOUT_CLASS` and the replay specimens' `GRID_CLASS`), a static one in its `.grid`
  (`.sp .grid`, `.sp .cells`, `.sp .trio`: 134 files carry the line; the survey of 2026-12-06 at a limit of 24px, issue #303,
  found 145 pages with a card stretched by 24px or more, 123 of them `section.cell` in a grid of the shared template, and
  what is left are drawn stages, windows and tiles with a height of their own): the fit spec's first run of
  2026-12-06 found 15 pages with a stretched card, 10 of them static grids with no `align-items`, and an `align-items:
stretch` written on purpose ("the cards of a row are one height") that left 118px under the text of a card. A cell
  that is as tall as its neighbour because it is a table's cell or a window's pane (the grey label cell of a table row,
  the content pane of an app window) says so with `data-reaches-out="<why>"` on that cell alone: a read honours the mark on the element
  it names and nowhere above, so it stands on the pane or the label cell and never on the table or the window. Test: `tests/site/specimen-fit.spec.ts` sets `align-self:
start` on each card for the moment of a measure and reads how much shorter it is.
- **A set of equal choices or equal cards stands in one row or in one column, at every width a reader gives it** (the
  visual scan of production, findings `v1-scan-P01-1` and `v1-scan-P01-10`, the class of `pr235-mi-3`). The stage gives
  a specimen of a 1024px window a window of 342px on a phone (390px), 704px in a tablet's window (768px), 680px in a narrow
  laptop's (1024px, the page tree beside the page) and 1024px, scaled to 936px, in a laptop's (1280px), each but the last
  narrower than the page's own window, so that a set that stood in a row at 768 and 1280 stood two and one in the stage
  (the read took 656 and 736px, widths the stage no longer gave, and passed the sidebar layout's gap choices in a column
  in the 704px frame, #596; the frames' widths then named four states that stood three and one at 1024px on three
  confirmation pages and an error page, and a pager whose Next link stood alone at 680px, #640): 100 pages had one choice or one
  card alone on a row (the same test of `v1-scan-P02-1` had run on the found designs only). The row of choices keeps its
  own width and gives each choice that width from the width of its row on (`flex: 0 1 calc((<row width + 8px> - 100%) * 999);
min-width: max-content`: the basis is huge under the row's own width, so that each choice takes a line of its own, and
  nothing from it on); a set of cards is a flex box whose cards take the basis the same way, or a grid with one column and a
  container query on the card that holds it for the count of columns that divides it (four directions: two by two, then four in
  a row). A choice that never shrinks (`shrink-0`) stood 34,000px wide in a column, and one with a minimum (`min-w-11`,
  `min-width: 44px`) lost it to `min-width: max-content`: the row's rule gives its choices `shrink` and leaves a minimum of
  44px alone (`tests/site/specimen-keyboard.spec.ts`, `tests/site/touch.spec.ts`). The shared choice switch (`RadioRow`) measures the width of one row of its choices and stacks them in one column
  (`data-stacked`, the track's corner at 27px) where the row that holds it is narrower. **Each row takes the stack
  point of its own choices** (issue #503): one row of them as the widest of the three engines lays it out, and 2px, a
  custom property on the row (`--one-row`) that the choices' basis reads, never one length for every row of a
  specimen. The pill's 358px, written for three filters, stood its two count filters (273px) under each other at every
  width, and 22 more specimens stood a row of choices in a column where it fit. The three engines lay one row of the
  same choices out within 1px of each other, and a stack point of one row and about 8px still stood rows in a column
  where they fit (issue #580): the sidebar layout's gap choices with 3px to spare in the stage at 768px, breakout's and
  the colour palette's with 1px in a phone's stage, the pill's plants at 768px. Under one row of its choices a stack
  point leaves the row two and one, or three and two, between the two widths. **A row of choices that stands in a column
  takes one look** (issue #580): each choice as wide as the column, its mark and its words at its start, so that the
  marks and the first letters stand under one another as in a list; the chip keeps its own corners, height and colours.
  A row that does not fit one row stands in one column, with no step of two by two. A row is stacked when it stands one
  choice to a line, whatever put it there: the stack rule, a column direction (the shared switch's `data-stacked`), or
  choices that each wrap on their own. Thirteen rows of choices with no stack rule (a plain `flex-wrap: wrap`) stood one
  choice to a line at the choices' own widths with their words centred in a narrow window, a column that nothing stacked
  (#597); a row of choices takes the stack rule wherever one row of them does not fit its narrowest card. Stacked rows took four looks across
  the specimens (bars with their words centred, bars with their words at the start, capsules, two by two, three of them
  in the CSS grid's one panel), and the shared choice switch stood its stacked choices at their own widths; it now
  stretches them across its track (`data-stacked:items-stretch`). The rule needs a width that does not come from the choices: a group as wide as its
  choices (a fieldset in a flex row, a set beside its label, sized by their content) hands the rule its own width
  back, and the rule stood the split screen's ratios, the breakout's backgrounds, the catalogue's views and the
  settings' text sizes in a column at every width. Such a group's choices read the width of its holder instead, a
  container (`container-type: inline-size` on the holder, `calc((<length> - 100cqw) * 999)` on the choices). The read
  finds a row's room by widening its choices for a moment and taking the inner width of the nearest box above it that
  kept its width, and it holds every grid above the row whose least width is its content's (`min-width: auto`) to none
  while it does: WebKit 27.2 takes the cards' content as the least width of a grid of cards (`repeat(auto-fit,
minmax(min(100%, 16rem), 1fr))`, an item of the page's own grid), and the read took the page's 294px for the card's
  260px and named the tabs' and the HUD panel's states, whose rows rightly stand in a column there (#911,
  `tests/site/specimen-fit.ts`). A ring
  that a chip draws at rest (the rule "A choice changes no chip's width or place") takes its room from the chip's
  padding and gap, 2px less on the ring's side than after the words, or is drawn at 8px, so that a row that stood in
  one row before the ring still does. A word of a control never breaks inside itself to make a row fit
  (`overflow-wrap: anywhere` on a card let a shrunk label break "Delivered" and "Week").
  The boxes of a diagram, set by hand in a lane and a row of their own (the spans of the trace viewer), are no set of
  equal choices: their grid says so, `data-placed-by-hand="<why>"`, on the grid that places them and on nothing above it.
  A drawing of a page at a width is no diagram: the three cards of its wireframe stand in one row or one column like any
  other three cards, and a grid broken on purpose lays out its cards as the page says, which the read passes as it is. The
  frame of such a drawing is a container (`container-type: inline-size`): where a frame is drawn narrower than its cards'
  words need (the 768px frame of `home-page--states` is 186px inside in a phone's stage, and three columns of 38px broke
  "Proje|cts" and "all invoic|es", the visual scan of production, finding `v1-scan-S02-2`), its cards stand in one column by a
  container query on the frame, as the 390px frame has them. The cause was the page's own `overflow-wrap: anywhere` in cells
  too narrow for a word, no rule of the document's `text-wrap`: the break stayed with that rule set aside. The rule covers
  every grid of three or more equal cards, five and up included (#341): `StateKeyList` and the games hub use twelve-column
  balanced rows (`twelveColumnSpans`), a two-column static grid widens the last card of any odd run (`wide`), a dynamic
  two-column list spans an odd last item, and a fixed-count ladder steps only through column counts that divide it. Test:
  `tests/site/specimen-fit.spec.ts` reads `readLoneChoices`, `readStackedChoices` (a row that takes the stack rule and
  stands in a column though one row of its choices fits with more than 16px to spare), `readStackedLooks` (a stacked row
  of choices whose choices are narrower than the column, or whose words do not start at one place nearer their start
  than their end) and `readLoneCards` at 342, 390, 680, 704 and 1024 (the stage's frames in a desktop's window read the
  sets alone, and the desktop tests hold each width to the stage of a real entry page before they read a set,
  `STAGE_FRAMES`), 768 and 1280px on
  every specimen page, and `readStackPointFaults` for every width at once (at the first and the last width a page opens at) (the least width at which a row
  stands in one row is more than 4px above the least width at which one row of its choices fits, for the engines' letters
  and the rule's 2px, or the row wraps at its choices' own widths just under it), and proves each on a page that is wrong
  in one way;
  `specimens/shared/RadioRow.test.tsx` holds the stacking of the switch.
- **A number stays with its unit, and a short name stays whole** (the visual review of #128, finding Y8). A number and
  its unit stand on one line (`7&nbsp;px`, `16.90&nbsp;to&nbsp;1`), and a short piece of code in a line of text (48
  characters or fewer) moves to the next line before it breaks in the middle of a name (`code.whole`:
  `display: inline-block; max-width: 100%; overflow-wrap: anywhere`, which breaks it only where it is wider than the line
  itself). A sentence that a component writes as one string goes through `holdFigures`
  (`specimens/shared/hold-figures.ts`), which puts the no-break space inside each figure (`14 px`, `900 ms`, `16.9 to 1`):
  `StateKeyList` draws the intro and the sentence of each state through it, so that every specimen's key holds its
  figures (the fit spec's first run of 2026-12-06 found 10 React pages whose key broke "44 px" or "100 percent" at the
  end of a line, 2 static pages that broke a number from its unit in their own sentences, and 3 short codes that broke in
  the middle). A short code in a React specimen takes
  `inline-block max-w-full wrap-anywhere` from its class (`INLINE_CODE_CLASS` of the holy-grail docs), as a static one
  takes `code.whole`. Test: `tests/site/specimen-fit.spec.ts` reads the boxes of every number with its unit and every
  short code; `specimens/shared/hold-figures.test.ts` and `specimens/shared/StateKeyList.test.tsx` hold the helper and the
  key.
- **A code sample prints the lines it means** (the visual review of #128, finding Y4). A sample that needs lines is a
  `<pre>` whose lines are written as they are read, with no template indentation. A `code` in a line of text that keeps
  white space (`pre-wrap`) printed the source's own line breaks and the eight spaces of its indentation in five
  specimens. Test: `specimens/code-samples.test.ts` reads every static specimen: a `code` outside a `pre` that keeps
  white space holds no line break, and no line of a `pre` begins with eight spaces or more.
- **A swatch keeps its edge where it meets a ground within 1.3 to 1 of it** (the review of round 3, `pr292-mi-101`,
  `pr268-mi-102`). The 950 step of every colour ramp (about 1.1 to 1 on its card) and the dark thumbnails of the image well's
  presets ("Dusk": rgb(24, 27, 31) on rgb(20, 20, 20)) vanished into the card with no outline, border or shadow. A box
  whose fill is what it shows, a swatch or a picture's thumbnail, has a 1px inside edge of white at 10%
  (`box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.1)`, Tailwind's `ring-1 ring-inset ring-white/10`), which a light step
  does not need and does not show. Proof: `tests/site/specimen-swatches.spec.ts` reads every step of the ramp and every
  thumbnail of the presets and the gallery, the three backdrop swatches of `alpha-compositing--states` and the dark
  thumbnail of `masonry-layout--filter-and-zoom`, and builds a page with a dark swatch and no edge to prove the measure
  (the other 30 pages in the survey of 2026-12-07 were drawings, wireframe blocks, scrims or shadows and need no edge;
  issue #391).
- **One colour utility per property on an element** (issue #395). Never place two unvaried colour utilities of the same
  property (`bg-`, `border-`, `text-`) on one element, because CSS source order rather than class-list order picks the
  winner and can silently hide a destructive border or override colour. Split a shared base class without the colour and
  give each variant its own complete class string. Proof: `specimen-colour-classes.test.ts` scans every specimen file and
  its composed constant templates for two unvaried colour utilities of one property.
- **A scrim and the card it dims fade as one.** The layer behind a modal and the card (or the layer that holds the card)
  take one duration and one curve in both directions: the shared scrim's 300ms in and 150ms out on `--ease-out`
  (`SCRIM_FADE_CLASS`, `specimens/shared/modal-class-names.ts`), or the dialog's 200ms on `ease-out`
  (`DIALOG_FADE_CLASS`, `specimens/social-login/social-class-names.ts`). On two curves the scrim is gone while the card is
  still half there on leaving, and the card shows over an undimmed page on arriving (pr245-mi-3: the tour at 0.54 and the
  scrim at 0.04 at 73ms). Test: `specimens/product-tour/pager-class-names.test.ts` and
  `specimens/social-login/social-class-names.test.ts` read the two class lists and want the same words in both.
- **A dialog's buttons are 40px with a mouse.** A button of a specimen's dialog is 40px tall with a mouse and 44px under a
  finger (`DIALOG_BUTTON_SHAPE_CLASS`, `specimens/shared/dialog-class-names.ts`: the four variants that load it);
  36px was a size under the least a dense desktop control has (`--hit-mouse`, "Hit areas"). Test:
  `specimens/shared/dialog-class-names.test.ts` and `tests/site/found-review-fc.spec.ts` (pr218-mi-3). The 36px of the
  quiet button of `specimens/shared/class-names.ts` stands in many more specimens and is swept in #290.
- **A subtitle beside a pill leaves no word alone.** In the 342px stage the title block of a card whose count or action
  stands beside it balances its lines (`text-balance`), so that no last line is one word (pr218-wd-3: "first" beside
  "3 wins" in five applied-filters variants). Test: `tests/site/found-review-fc.spec.ts` reads the last line of the
  subtitle of each of the five.
- **The tour's entry holds its modal form.** A product tour may be a card with a picture and a pager as well as a bubble
  on a lit control; the entry's checks name both ("Exactly one control is the subject of each step", "the words of the
  step stand with that control"), so that a variant of either form passes them (pr245-wd-3).
- **A specimen shows its entry's checks kept, and tells the learner beside the thing.** Where a check rules a message out
  of the thing, the thing shows none, and what the demonstration says about the state stands in its own readout under the
  controls, which is no part of the thing: Autoplay's clip drew "Waiting for a press: the browser refused sound." across
  its foot where check 5 says the reader sees no error message once `play()` is refused (#993, the reviews'
  `v1-mi-501`); the refused clip keeps its poster frame and its Play button, and the State line says Blocked. Test:
  `tests/site/autoplay-refusal.spec.ts`.
- **The document sets its type as the site does.** The specimen's document draws letters in grey (`-webkit-font-smoothing:
antialiased`, `-moz-osx-font-smoothing: grayscale`), breaks a heading in balance (`text-wrap-style: balance` on `h1`,
  `h2` and `h3`) and a block of words with `pretty` (`p`, `li`, `dd`, `blockquote`, `td`), at no specificity, so that a
  specimen that sets its own wrap keeps it. `figcaption` is left at `auto`: a caption is a short label rather than a
  paragraph, and under load Chromium lays a `figcaption` with `pretty` inside a grid or flex track out two ways
  (`aspect-ratio-box--states` flipped 14 of 96 parallel loads, #354). Without the document's rules a Mac drew the
  specimen's light text on dark in the heavier subpixel weight and a heading broke its last line on one word. Test:
  `tests/site/specimen-document.spec.ts` reads the computed values on a static and on a React specimen.
- **The document sets the style of wrapping and never the mode.** `text-wrap` is a shorthand of `text-wrap-mode` and
  `text-wrap-style`, and `white-space: nowrap` (the `truncate` and `whitespace-nowrap` of Tailwind) is
  `text-wrap-mode: nowrap`. A rule of the document that wrote `text-wrap: pretty` for `p`, `li`, `dd`, `figcaption`,
  `blockquote` and `td` set the mode to `wrap` as well, and a rule with no layer beats a layered utility whatever its
  specificity, so every `truncate` and every `whitespace-nowrap` on such an element was undone: the status line of the
  five menu-bar-extra bars, made to end in an ellipsis on one line, took two and three lines at 342 and 390px, and the
  numbers and units that a specimen keeps on one line broke. The document writes `text-wrap-style` alone, and never a
  `white-space`, a `text-wrap` or a `text-wrap-mode` on a text element; a specimen that wants a plain wrap on its own
  text writes `text-wrap-style: auto`. A specimen whose subject is the length of a line (the text columns) does: WebKit's
  `pretty` breaks a short paragraph again so that its last line is not short, and takes words from the lines before it
  (18 characters in a column of 192px, where Chromium and Firefox kept 22 or more). Test: `specimens/specimen-document.test.ts` reads the document's rules, and
  `tests/site/specimen-document.spec.ts` computes `white-space` of a `truncate` and a `whitespace-nowrap` on each of
  those elements in the document, on a real specimen page, and on a page that is wrong in this way.
- **A specimen drawn in the stage starts at its sample.** The entry page above the stage says what the thing is, so a
  static specimen's title and the lead directly after it (`.sp > h1` and `.sp > h1 + .lead`: the pair that nearly every
  static page opens with, and that restates the entry's definition) are hidden where the stage frames it (`html[data-framed]`, set
  from the specimen's address: the token the stage gives its frame, or `?framed`). The page opened on its own keeps both,
  as a page of its own needs a title. A title that no lead follows (a file's name, a chat's name) is part of the
  sample and stays. A React specimen draws its own head in its component and marks it `data-specimen-head`, which the
  stage hides too (#334). A line that belongs to the head stands inside it: the order of a trial's runs stood after the
  head, and the frame left it alone at the top of `chunking--recall-test` and `aesthetic-usability-effect--builds` with no
  heading above it (issue #505; `specimens/chunking/Chunking.test.tsx`, `AestheticUsability.test.tsx`). The still
  and the tree are taken framed (`&framed=1`). A new static specimen puts its title and lead directly under `.sp`. Test:
  `tests/site/specimen-document.spec.ts` opens every specimen page both ways and fails on a head that the frame still
  draws, a page of its own that lost half of its head, and a lone title that the frame took.
- **Inline code stands on the baseline of the words beside it.** `code`, `kbd` and `samp` of a static specimen take
  `vertical-align: baseline`. They were `top`, which raised a 13px `code` 3px above the words of a 16px line and 1px in a
  14px note (v1-scan-P01-5: "oklch" and "reading-flow" floated above their sentences on eight pages); the face is served
  with the page, so its ascent and descent are the same on every machine and nothing is lost by sitting on the baseline.
  A specimen never sets `vertical-align` on inline code to another value to lift it. Test:
  `tests/site/specimen-document.spec.ts` puts a marker with no size on the baseline inside every inline code and right
  after it, on every static specimen page, and fails on a difference of half a pixel.
- **No text of a specimen is drawn under 13px** (the visual review of version 1, `S6` and `W5`: 73 of 211 pages had text
  under 13px, chart labels were 10 to 11px and the stop names of the delivery card 11px). The floor is the site's own label
  step (`--type-label`, "Type": nothing goes below 13px), and it holds for every text a reader is meant to read, at 342,
  390, 768 and 1280px, whether the text stands in HTML, in an SVG drawn smaller than its `viewBox`, under a `transform` or
  a `scale`, or inside an `aria-hidden` picture (the key's samples and a chart are read by the eye all the same). The
  document raises Tailwind's smallest step to 13px (`--text-xs`, line height kept at 16px, `SpecimenDocument.astro`), and
  a specimen writes no size under `0.8125rem` or `13px`: not in a class (`text-[11px]`), not in a style sheet
  (`font-size: 0.75rem`, the `font:` shorthand, the lower end of a `max()` or a `clamp()`), not in an SVG's user units. An
  SVG that scales with its box is set in user units that hold 13px at its narrowest box, the stage's 342px window: a chart
  of a `viewBox` 340 wide whose box is 282px at 342px takes 16 units (`specimens/chart/sales-three-ways.html`). A picture
  whose subject is small text (the words inside an app icon at 24px, a page shrunk to fit a phone, a wireframe whose
  words only stand for words) says so in its markup, `data-small-text="<why, in 20 characters or more>"`, and the test
  leaves its text out: a rule has no list of exceptions kept in a test, and a reason that is no reason is a fault of its
  own. Test: `tests/site/specimen-text.spec.ts` reads every text node that a reader sees (`checkVisibility`, no clipped
  text for a screen reader) on every specimen page, its computed size times the scale of its drawing (the screen matrix of an
  SVG, the `transform` and `scale` above an HTML element), at the four widths, and is proved on a page that is wrong in
  each way.
- **A label of a drawing ends inside the drawing, clear of the part it names** (`v1-mi-402`, #980). An SVG label set by
  where it starts runs past the `viewBox` or over a target once its words are longer than the room left ("the edge stops
  the po"). A label near a drawing's edge ends at a place given inside it (`text-anchor: end`), before the edge and the
  part it names. Proof: `tests/site/fitts-law-specimens.spec.ts` reads each label's box against the `viewBox` and the
  target at 342, 390, 768 and 1280px.
- **A sample of where a line can break breaks there at every width of the stage** (`v1-mi-404`, #982). A box of Korean
  text 8rem wide held "새로운 기능을 지금" whole on a phone's stage, so `keep-all` showed no difference. The box is as
  wide as a few words in `em`, so that a line runs out inside a word at every width, and its lines wrap as they fill
  (`text-wrap: wrap`): the page's `pretty` had WebKit break it into seven lines of two syllables. Proof:
  `tests/site/word-break-specimen.spec.ts` reads the lines of both boxes at 342, 390, 704 and 1280px.
- **A press on a control that only a hover opened holds what the hover opened** (the E2E failure of
  `specimen-feedback.spec.ts` on `floating-navbar--inset-blurred-bar`: "its press looks like its hover or like rest"). The
  link "Build" had a press (`active:brightness-[.82]`), but the panel it stands in was gone by then: a mouse that
  opens the "Product" panel by hovering and goes down on the button without letting it up there (the walk of the feedback
  spec, a reader who changes their mind) left the panel to close 140ms after the pointer went, and the next control's
  pictures at rest, hovered and pressed were the picture of an empty page. The button going down pins the panel it hovered
  open (a mouse or a pen; a finger has no hover), and the click that ends that press does not close it again.
  Test: `specimens/floating-navbar/BarDropdown.test.tsx` and `tests/site/specimen-feedback.spec.ts`.
- **A specimen's own sentences and labels are in British spelling** (the visual scan of production, finding `v1-scan-P01-6`).
  `DW3103` judges the pages and the variants' files, and twenty files of specimens wrote "The same two colors at three
  angles", "Fill color", "In grayscale", "Centered", "Seed catalog" beside the page's British text. The sentences and
  labels of a specimen follow "The site's words": `colour`, `centre`, `grey`, `catalogue`. What keeps its spelling is a
  name and no sentence: a heading that is the name of an entry of the Atlas ("Color well" over the specimen of that entry),
  a CSS name, code, a token written with dots (`color.accent`), a term between double quotes, and the few names in
  `ALLOWED_SPELLINGS` of the test, each with its reason (the title of a W3C specification, the made-up project "Harbor
  Notes", the label of an option named after the CSS keyword `center`). A sentence that says one of these names quotes it or
  sets it in `code`. Test: `specimens/specimen-spelling.test.ts` reads every specimen through `specimens/shown-words.ts`, the
  one reader of the words of a specimen (`real-names.test.ts` reads through it too) and applies the rule of the pages
  (`americanSpellingsIn`). The reader takes a sentence that holds a semicolon and the `label` of a choice in a list of data
  as well (the visual scan of production, finding `v1-scan-S03-11`: the image well's "Center" choice and the sentence that
  names it passed because a lone word and a `;` were taken for code); a new spot where words hide from the reader widens
  `specimens/shown-words.ts` with a proof in the test.
- **A row of controls and a set of cards leave none alone, whatever else the row or the grid holds** (the visual scan of
  production, round 2: `v1-scan-S01-9`, `v1-scan-S02-6`, `v1-scan-S03-2`, `v1-scan-S03-6` and `v1-scan-S04-5`). The first read
  of the rule above let the findings' pages through: it counted radios, check boxes, tabs and buttons that
  hold a state, and no plain button; it counted a set of cards only when every card of the grid was as wide as every other, so
  three state cells beside a cell as wide as the row (`gutter`, `container`, `layout-grid`, `padding` and 15 more) stood two and
  one unseen; and it asked for a card to be drawn. A set is now what the reader sees as one: the buttons and links of one parent
  that look alike (the same tag, height, size of letters and corners, whatever their class lists: a direction pad, a row of
  chips, the pills of a nav, the samples of a button's states), and any three or more boxes of one width in a grid or a flex
  box, drawn or not, beside any number of boxes of other widths (#341). A set stands in one row, in one column or in equal
  rows, and its last member either shares its row or fills it (`flex-grow` on the members of a row below 30rem, or a 2x2
  grid for a four-button direction pad as in `additive-animation` (#360); a cell that would stand alone takes the whole row:
  `wide`, or balanced twelve-column rows for multi-column lists). Reads
  that leave a member out: a control out of the flow (the pins of a map), in the columns of a masonry wall, in a line of text, or
  in a picture; a box that says it is placed by hand (`data-placed-by-hand`: a remote's pad, a calendar's days, the boxes of a drawing
  with a hole in it, a page drawn with its grid broken on purpose). The fit spec reads the sets at 342 and 390px as a phone and with a mouse (the sets alone: a window narrowed to a phone's
  width has the same page), at 704, 680 and 1024px (the stage's frame in a tablet's, a narrow laptop's and a laptop's
  window) and at 768 and 1280px. Test: `tests/site/specimen-fit.spec.ts` (`readLoneChoices`, `readLoneCards`, proved on a page that is wrong
  in one way each, including 4 plain buttons standing 3+1 and grids of 5 and 7 cards).
- **A layer that a press opens starts closed over a page that has words, controls or figures of its own** (the visual scan of
  production, `v1-scan-S01-11`, `v1-scan-S02-3`, `v1-scan-S03-4` and `v1-scan-S04-1`; the rule of the menu above, for every layer).
  A menu, a dialog, a list of results, a tip and a panel arrive shut (`stillState: "closed"`): the first screen is the page, and
  the layer is one press away, the address `?state=open` gives it, and the key names it. Seven variants arrived open over their
  own page: the alert dialog (its lead says "Press an opener" while an open modal makes the openers inert), the style picker of the
  choice cards, the floating bar's panel (over the headline), the app launcher (over its intro and its State line), the tap term's tip
  (over the lead), the header field's results (over the title) and the login dialog (over the page's own button and states).
  A layer that is the entry itself may arrive open and says so in its markup, `data-covers-by-design="<why>"` on the layer: the
  menu of `pop-up-button--sort-key-direction`, and the dialog of an entry that is a dialog (`modal`,
  `confirmation-dialog`, the cookie notices' modal and preference layer, `keyboard-shortcuts-dialog`, the express checkout's
  payment modal, the stepped welcome, the modal tour, the overlay drawer, the edge handle's drawer, the standard bottom
  sheet, the bell's panel, and the combobox whose list opens upward). Its page
  under it may be covered; the specimen's other words may not. A layer open on arrival that covers the page's own key
  arrives closed instead, and its key holds a pinned "Open" sample (#525): the Edit menu (`menu--edit`) covered the Keys
  list at 390px. Test: `tests/site/specimen-arrival.spec.ts` opens every specimen page in the four windows (342, 390, 768 and 1280px) and
  reads what a menu, dialog, list or tip that is open on arrival lies over (`tests/site/arrival-layers.ts`), proved on a
  page that is wrong in one way each. The read counts what a reader sees: an element clipped to nothing (`clip`, or a
  `clip-path` of `inset(50%)`) is no layer and nothing a layer covers. Base UI writes a focus guard of that kind beside
  every open popup, a button of 1 by 1 px in WebKit on a Mac, where it finds VoiceOver, and the read counted two of them
  under the overrides popover (#906); the proof page holds one beside its layers.
- **A static specimen opens at the top of its window, and an introduction stops at 38rem** (the visual scan of production,
  `v1-scan-S04-13` and `v1-scan-S04-7`). A short static page that its window centred opened with 120 to 206px of empty room above
  its title (nine pages at 768px), while a page that fills its window starts at 24px: opened on its own, a static specimen stands
  under its padding (`align-items: start` on `.static-specimen` where `html` has no `data-framed`; framed in the stage, where its
  title and lead are hidden, the sample stays in the middle of the stage's window). An introduction, the paragraph that follows the
  page's first heading, ran 1,158px on one line in an app screen: the document sets `max-width: 38rem` on the specimen's own
  introduction (`[data-specimen-intro]`, the mark that `PickerPage`, `PopupDemoPage` and each specimen that writes a header of its
  own put on the paragraph under their title, and the `.sp > h1 + .lead` of a static specimen) in `@layer base`, the layer under
  Tailwind's utilities, so that a specimen that sets a narrower measure keeps it (`max-w-[572px]`). The rule never reads `h1 + p`:
  a heading of a drawn sample (a shop's hero, an article's byline, a confirmation page's title, an email's header) has no
  introduction, and the first version of the rule reached 564 paragraphs of the 631 pages, changed the used width or the lines of
  132 of them, and overrode the `max-w-*` of 20, of which 14 stood in a drawn sample (nine cookie banners' shop page, a
  confirmation page, a landing hero's three headlines and a product page's lead). A document rule that sets `max-width` on
  anything else fails `specimens/specimen-document.test.ts`.
  Test: `tests/site/specimen-opening.spec.ts` opens every specimen page at 390, 768 and 1280px in a window of 1024px and reads where a
  static specimen's first box starts (at most 32px: its padding and a little) and the widest line of the introduction the rule
  reaches (at most 38rem), and of the paragraph under the first heading when it lacks the mark (at most 38rem: an introduction
  without its `data-specimen-intro` fails), proved on a page that is wrong in one way each and on three built pages (an
  introduction, an introduction with a narrower measure of its own, a drawn sample).
- **A scroll area shows that more lies beyond its edge** (the visual scan of production, `v1-scan-S04-11` and issue #249: 24 regions at
  390px, none with the fade of the blame view). A phone draws no scroll bar until the reader scrolls, so a table that ends flush at a
  column, a box that shows three whole rows and a code block that stops mid-line say nothing of what lies past them. An area gives
  one of four signs: an item of its own that the edge cuts through what it draws, its ground or the two edges that run
  across the cut, its words, or a picture or a control (a column, a row, a card, a tab or a single-line list row seen
  half; a multi-line block of text, a line of code cut through its letters, words kept for a screen reader, a band that
  runs to the far end of what a sideways area scrolls (a diff's coloured line) and a box whose blank end alone the edge
  cuts are none: in the stage's 342px window the comparison table's edge fell past the Starter column's marks, the plans
  after it wholly hidden, and the table read as one plan, #662; and where a sticky footer pins to the foot of a vertical
  scroller the edge is that footer's top), a scroll shadow (a gradient background that moves with the content,
  `background-attachment: local`, over gradients that stay with the box: the pattern of the scroll view's `pane-cue`, which shows
  an edge while more waits past it and covers it once the reader has reached it), a fade over the edge (a gradient on a box that
  takes no press, in the area, in its parent or on a pseudo-element of either, with end padding as wide as the fade where it
  covers the last item: `specimens/blame-view/file.html` is the pattern), or a mask. The window's own scroller and a picture are no
  area. A box whose subject is the lack of a sign (a bar that is hidden, shown beside the box that gives the cue) says so,
  `data-no-scroll-cue="<why, in 20 characters or more>"`. An area whose room follows the page's scroll (a popover placed by
  its anchor) gives a scroll shadow, a fade or a mask, since the edge that cuts a row at one scroll of the page falls between
  two rows at another: the HUD's settings card, menu and panel ended on a whole row with their bar in the middle of the
  window (#662), and a fade now sticks to their foot. So does the body of a sheet that rests at more than one height, whose
  room is the part of the sheet that shows: at its peek height the standard bottom sheet's facts scrolled a strip 24px
  tall with no sign, and a fade 24px tall now sticks to their foot at every height (#852). A box that scrolls by less
  than 6px holds nothing more to show. Test:
  `tests/site/specimen-scroll-cues.spec.ts` opens every specimen page as a phone in the stage's window (342 by 576px) and
  in a phone's (390 by 844px), and in the stage's window on a laptop (1024 by 576px, where a desktop's overlay scroll bars
  draw nothing at rest either: the cookie notice's switch panel, the feed and the trail guide ended on a whole row there,
  #593), each at rest, once the page has laid itself out for the window (its ResizeObservers and the work they queued: a
  read made at once found the bottom sheet at the height of the window before, #852), and reads every scroll area of the
  page as it arrives and of each popover that arrives closed, opened in turn (`tests/site/scroll-cues.ts`), proved on a
  page that is wrong in one way each; the bottom sheets are read at each height they rest at.
  The site's own pages hold to it as well, and a fade there is judged by what it covers, not by being drawn: a fade of the
  box's own ground shows only through the letters under it, so it is about twice the gap between the letters of two
  items and has no solid part, so that wherever the box stands an item's letters are in it, faded and still seen (the
  section track, 64px: "Section track", #811; the search dialog's lists, 64px: "Search"; the menu's sections column on a
  phone on its side, 40px, about twice the 20px between the words of two of its rows, at its foot and, once it has
  moved, at its top: at 844 by 390 it ended flush on About with "Connect your agent" wholly under the window's foot,
  #952, `components/MobileNav.astro`, `tests/site/page-tree.spec.ts`). A code block whose line is
  longer than its box fades its text over 64px at each edge that holds more, by a mask on the box tied to its own scroll
  (`pre.astro-code > code`, `theme.css`); the copy button still copies the whole line. A mask cuts what the box paints,
  its focus ring too, so the focused box keeps the 2px band of the ring's white out of the fade (four strips of the mask
  over it), and a browser with no scroll timelines draws no fade, where it would hold the start's fade over every block.
  The commands of the page For agents stopped mid-word at the box's edge at every width (#812, the reviews'
  `pr747-mi-102`, `pr747-vl-102`). Test: `tests/site/section-track.spec.ts` and `tests/site/code-lines.spec.ts`.
  A table whose width follows the window does not count on a column the edge happens to cut: at one width the edge falls
  between two columns, and at another it cuts a column through the blank end of its short values, so that nothing looks
  cut. It fades its edge while more lies past it, and the fade is gone at the end; a column the keyboard brings in from
  that edge stops clear of the fade, so that the focus ring is never under the fade (the review of #564, `pr564-dr-103`:
  in the stage's 1024px window the edge cut the data grid's Shelf column after its heading and its values, "A-01", and
  Note lay behind it, in three engines). A grid keeps its first column pinned at every width, as a data grid's check says
  it does on a 390px screen, and each other column stands whole beside the pinned ones, clear of the fade (and the last
  whole at the end): on a phone the pinned select box and Item took 216px of 308 or 356px, no column fitted between them
  and the fade, and a cell the keys brought in lay half under Item (#783) or, before, half under the fade (#684,
  `pr604-dr-101`). #783 let the first column scroll away there, and the switch "Pin first column" stood greyed out with no
  word, so a reader who came for the frozen column never saw it on a phone (#1021, `v1-vl-800`). The grid narrows its
  columns instead, so that the scroller holds each one whole beside the pinned ones (`columnLayoutOf` of
  `specimens/data-grid/grid-geometry.ts`): the pinned first column gives up what the widest column between it and the
  last needs at its own width, down to the narrowest a column may be (96px), and each column that scrolls narrows to the
  room left beside the pinned ones and the fade (the last to that room and the fade's). The state holds only the widths
  the reader set (`readerWidths`), so a column the reader resized keeps the reader's width, a resize of a column that
  scrolls moves no other (a dragged edge keeps up with the pointer; the pinned first column the reader widens narrows
  the columns to its right to the room it leaves), and a resize starts from the width drawn. Only a column the reader
  widened past that room, or a first column widened until it leaves no room for the narrowest column, makes the pin wait, which keeps the reader's choice and comes back, pressed, once the column is
  narrowed into the room again; the status panel says why beside the selection count ("Pin first column waits until
  Category fits beside Item."), in room the panel already holds, so the grid does not move under a dragging finger. A
  control that cannot be pressed says why in words, before or as it turns off: the Columns list says "One column always
  stays shown." whenever it is open. Test: `tests/site/data-grid.spec.ts` reads the fade at 1024px and at 390px, at rest,
  scrolled to the end and with a cell brought in by the keyboard, each cell the keyboard brings in at 342 and 390px, whole
  between the pinned columns and the fade, the first column and the header in place under a sideways scroll at 342 and
  390px, the waiting pin's sentence with the grid where it was and the pin back once the column is narrowed, and the
  Columns list's sentence and height.
- **A specimen's own sentences and labels write the straight marks** (the visual scan of production, finding
  `v1-scan-S04-14`, and v1 review `v1-dr-8`). `DW3102` judges the pages and the variants' files and `site-marks.test.ts` the chrome's code, and a
  specimen is none of them: 45 files wrote "No results for “invoce”", "window’s title bar", "Archive project “Brand
  site”?" and "reader’s place" beside the straight marks of the page that holds them, and five React specimen models
  wrapped interpolated template values (`` `“${phrase}”` ``, `` `“${query}”` ``) in curly double quotes that sentence-only
  scanning skipped. What a reader sees of a specimen
  is written with `'` and `"` and never `‘ ’ “ ”`, in a sentence, a label, an interpolated template literal (such as a
  filter chip, rule summary, error or status message), an `aria-label`, an `alt`, a `title`, a
  `placeholder` and the words a rule paints with `content` (an entity such as `&ldquo;` is the same mark). Code a
  specimen prints (`code`, `kbd`, `pre`) is left as it is. A page whose subject is the curly marks themselves (the
  hanging punctuation of a typeset quotation) says so in its markup, `data-curly-marks="<why, in 20 characters or
more>"`, and the test leaves that file out: a rule has no list of exceptions kept in a test. Test:
  `specimens/specimen-marks.test.ts` reads every specimen through `specimens/shown-words.ts` (including non-code module
  string and template fragments), the one reader of the words
  of a specimen, with the rule of the pages (`curlyMarksIn`), and proves itself on a fragment of markup and a module
  (including interpolated template literals) that are wrong in one way each.
- **A mark that decorates is drawn, and a CSS escape of a character the faces lack is that character** (the visual scan of
  production, finding `v1-scan-P01-9`). The tick of the selected choice card read "✓Archive": the space after
  `content: '\2713 '` is the end of the escape and no space of the text, and the tick itself is a character that the
  served faces lack (`machine-measures.test.ts`). A tick, a chevron, an arrow and a disclosure marker are drawn by borders
  or an inline `svg` (`content: '' / ''` for a pseudo-element, so that no name reads a glyph), with their gap a margin.
  Test: `specimens/machine-measures.test.ts` finds the escapes of those characters in a `content` as it finds the
  characters themselves (the `quotes` of a page about quotation marks are its subject).
- **A list that hangs under a field arrives with its room reserved** (the visual scan of production, finding
  `v1-scan-P03-4`). The completion list of the inline autocomplete opened on arrival, sixteen rows with eight showing, and
  lay over the States key under it and half of its first sample. The box that holds the field keeps the height of the
  longest list under it (46px of field, 4px, then 8 rows of 40px, 46px under a finger, with the list's padding, edges and note:
  402px, 450px under a finger), so that a list that opens, grows or shuts moves nothing below. Test:
  `tests/site/found-search.spec.ts` ("the list hangs under the start of the word...") and
  `tests/site/specimen-arrival.spec.ts`.
- **A toggle's words follow its state** (the visual scan of production, finding `v1-scan-P03-5`). The profile page's Follow
  toggle read "Following" with its tick on a line above the word before it was pressed, and "Follow" after (the rule that hid one
  label hid the wrong one, and the tick of an `svg` is `display: block` in the page's reset). The label that names the state
  that is on shows when the toggle is on, and its tick stands level with the word. Test: `tests/site/profile-follow-toggle.spec.ts`.
- **A specimen page ends where its own content ends** (the visual scan of production, finding `v1-scan-S02-1`). The fake
  application is one window tall and scrolls inside itself (`AppScreen`: `h-dvh overflow-hidden`, a `main` that scrolls),
  but an element that is `position: absolute` and has no positioned parent lies against the page, not against the scrolling
  area, and takes the place it would have had in the scrolling content: the hidden words of a row (`sr-only` is absolute)
  stood 1,597px down on `file-upload--drop-and-paste`, so the document scrolled past the app into a black screen (3,062px
  against an 844px window at 390px). Five pages had it: the file upload, the password rules, the task steps, the node graph's hidden hints (at
  390px) and the sign-in keypad's sample (an `absolute` panel in the key, with no parent to lie against). An absolute element of a specimen has a
  positioned parent (`relative`) inside the scrolling area, and a sample that is no layer over a block carries no position.
  The page below the app may hold content of its own (a key of states in the flow): the measure is how far the document
  reaches past the window and past its own body, not past the window alone. Test: `tests/site/specimen-page-height.spec.ts`
  reads every specimen page at 1280px and at 390px as a phone and names the element that lies against the page and reaches
  furthest, and proves the measure on three pages (a hidden word against the page, one against a positioned parent, and
  content in the flow under the app).
- **A phone's first screen holds some of the specimen** (the visual scan of production, finding `v1-scan-S02-7`). The choices
  that tune a specimen stand in as few rows as the rule of equal choices allows: five numbers and three pages in one row, two
  labels in one row, and a set that does not fit one row in one column, never two by two; each choice keeps its 44px height
  and its own width; the fieldsets of a row of controls grow (`flex: 1 1 auto`) so that a row's own width is the width of
  its card and not of its widest choice. **Where the choices push the specimen's picture out of the first screen, two sets
  that each stand in a column stand side by side where both columns fit** (#615): below the lower of their two stack points
  (a container query on the holder of the fieldsets, at the length the choices' basis reads) the two fieldsets take
  `flex: 1 1 0; min-width: min-content`, so that each is at least as wide as its widest choice and they grow alike, and the
  second wraps under the first where they do not fit. A line for each fieldset put the floating action button's sizes'
  column under its corners' and the Mail screen's first row at 906px. On `floating-action-button--app-screens` the
  nine choices were nine full-width rows and the three app screens began at 843px (609px after #615, the four corners beside
  the three sizes; 687px now, below); on
  `css-grid-layout--columns-and-gap` the fifteen rows put the first tile at 863px (641px now). The stage's 342 by 576 window
  is a phone's first screen too (#659, `pr612-dr-101`, `pr612-dr-106`): the stack's nine bars put the stack at 915px of a
  phone and 737px of the stage, and the outline view's tree and the Mail screen stood at 586px and 593px of the stage. The
  stack's spacing steps and dividers and the outline view's branches and depths now stand side by side (the stack at 681px
  and 502px, the tree at 690px and 400px), and the floating action button's sizes say their pixels alone, three numbers
  in one row of the stage's 260px, so that the Mail screen begins at 489px of the stage (687px of a phone, where the sizes
  stand in one row under the corners). The read found the product listing too, whose cards it counts as its picture:
  Clear filters took a row of its own under the column of chips, and the first product began at 616px of the stage and
  814px of a phone; it stands beside the column now, and the note above says one sentence (525px and 723px). On a 390 by
  844 phone and in the stage's window the first screen shows 44px of the specimen's picture, or the whole of a shorter
  one. The picture is what the specimen marks `data-specimen-picture`: a specimen whose choices stand above its picture
  marks it (the stack's frame, the outline view's trees, the app screens, and the spacing scale's list of bars, which
  draws no box of its own). On a page with no mark it is any drawn part: an image, a drawing, or a box 40 by 60px or more
  with a ground, an edge or a shadow that holds no choice and is no control, or a control 88px tall or more that is
  pressed whole (a product's card, a picture's tile). The rule holds a page that marks its picture, and a page on which a
  set of choices that holds no drawn part starts in the first screen and comes, in its card, before the card's first
  drawn part. A set of choices is a live `fieldset` or `radiogroup` of two or more radios or check boxes, or the nearest
  box that holds two or more live radios of one name; its card is the nearest drawn box that holds it. A panel that holds
  the controls alone is their card, and the read cannot tell it from a cell whose choices are the specimen: a specimen
  whose choices stand in a panel of their own above its picture marks the picture. Test: `tests/site/specimen-first-screen.spec.ts` reads
  every specimen page of the build in both windows (each window's size given before the page opens), keeps the first
  scan's two checks (the grid's first tile and the Mail screen's first row whole on a phone), and proves the read on pages
  wrong in one way each (sixteen choices over a picture in a `fieldset`, as radios of one name, over cards pressed whole,
  and in a panel of their own over a marked picture; a marked picture below the first screen; a marked picture that is
  hidden) and on pages that pass (choices over a picture in view, a set of choices that is the specimen, a picture before
  the choices, a set that holds a drawing, choices held still, a page with no choices). `columns--two-columns` (frame at 759px) and
  `holy-grail-layout--three-columns` (681px) show their frame's top in the first screen and are left as they are.
- **A specimen of a gesture can be done by a mouse, a finger and the keyboard, beside the named states.** `drag-and-drop--states`
  held every moment of a drag as a picture, and the lead said "Pick an item up, move it, and drop it", so that the page's own
  action was not there (the visual scan of production, finding `v1-scan-S02-4`). It is one live list now (`BacklogList.tsx`): a
  mouse or a finger drags a task by its grip (a button 40px with a mouse, 44px under a finger, `touch-action: none`, so that a
  finger on the words scrolls and a finger on the grip drags), the task stays as a dashed slot and says "Picked up", a copy
  follows the pointer, a blue line shows where it lands, and the drop says where it went in a line that keeps the room of its
  longest sentence, with Undo. The keyboard reaches each grip by Tab: Space or Enter picks up, the arrows and Home and End move
  the line, Space or Enter drops, Escape puts it back, and the list says it is open (`data-open` on `data-specimen-overlay`) so
  that Escape is the list's and not the frame's. The key under it names the moments the list cannot hold still (the drop
  targets that accept and refuse, which belong to a list that sends rows to other places). Test: `tests/site/drag-and-drop.spec.ts`
  drags with a mouse and with a finger (CDP touch), cancels with Escape, reorders by the keyboard;
  `specimens/drag-and-drop/*.test.ts(x)` hold the order, the sentences and the keys.
- **A menu of a specimen is a menu to the keyboard** (the visual scan of production, finding `v1-scan-S02-8`). The context menu
  was a `details` with plain buttons: after Enter the focus stayed on the row, ArrowDown scrolled the page, and the entries were
  five Tab stops with no role. It is a Base UI context menu now (`ContextArea.tsx`): a right click opens it at the pointer, a long
  press of a finger beside the finger, Shift+F10 or the Menu key on the focused row (every platform: the row asks for the event
  that macOS lacks a key for), and a plain press on a row stands in for the right click for a screen with no right button. Once
  open the focus is in the menu (`role="menu"`, `menuitem`, `menuitemcheckbox`), the arrows move through the entries, a letter
  jumps, Enter chooses, the right arrow opens a submenu, Escape closes it and the focus goes back to the row. An unavailable
  entry stays in the list with its reason on a line of its own. Test: `tests/site/context-menu.spec.ts` (every way to open it, the
  walk, the focus back, the checked entry, and a tap on a phone) and `specimens/context-menu/ContextMenuStates.test.tsx`.
  The menus arrive shut, so the sweeps of every page never open them: the same spec opens each menu as a phone and holds
  every entry to the 44px of a finger.
- **A chart's value is read by a finger as well as by a pointer** (the visual scan of production, finding
  `v1-scan-S03-1`). The five points of the line chart showed their value on `:hover` and on `:focus-visible`, and a tap sets
  neither (and a button in some engines takes no focus at all from a tap), so a phone could focus a point and never read its
  value. A mark of a chart that shows a value for a pointer or for the keyboard is a choice of one group, a radio drawn by its
  label (`input.vh` inside the mark's `label`, as in the pie chart and the bar chart's "Selected bar"): a tap, a click and
  the arrow keys each choose it, a chosen mark keeps its value, and the look a hover gives it also stands on the chosen one.
  A mark that a link or a button draws, and whose only answer is a hover, is a mark no finger reads. A card that holds a
  state held on shows its marks as a picture, with no link in it. A hover that repeats numbers the chart prints (the bars'
  own labels, a table of the figures in plain text) says so on the control with `data-values-elsewhere` and a reason of 20
  characters or more, and is not read. Test: `tests/site/chart-reading.spec.ts` opens every variant of the five chart entries
  twice, with a mouse and as a phone (390px, `isMobile`, `hasTouch`), hovers each control on a fresh load, and fails on a
  control whose hover shows words in its card that its tap on a phone does not; its proof builds a page wrong in that one
  way. The tooltips of the chart specimen's two plots carry the attribute: their numbers stand in its table.
- **A pop-up button that a reader opens is the browser's own select** (the visual scan of production, finding
  `v1-scan-S03-5`). The list of a `details` element could not be left but by going back to the button: Escape did not close
  it and a pick left it open, and a page with no script cannot close a `details` on Escape. The live samples of the pop-up button are a `select`
  drawn as the button, so that Escape closes the list, a pick closes it, a keyboard opens and moves through it, and a phone
  shows its own picker; the open list is shown as a picture (`inert`, `aria-hidden`), the way a held-on state is. Test:
  `tests/site/pop-up-button.spec.ts`.
- **One-off faults of how single specimens behave** (the version round 3, slice S3: `pr318-vl-101`, `pr318-dr-101`, `pr318-wd-101`,
  `pr318-wd-102`, `pr318-mi-101`, `pr265-dr-101`, `pr265-mi-102`, `pr265-wd-105`, `pr251-wd-101`, `pr265-wd-103`, `pr265-mi-103`,
  `pr265-dr-102`, `pr306-wd-103`, `pr306-wd-101`, `pr279-wd-101`, `pr279-wd-102`). What each page does is held by a test of
  its own, in `tests/site/interaction-one-offs.spec.ts`, and each rule above holds for it as it holds for the others. The
  decisions that the rules left open: a row that goes to the trash leaves its **place** standing, empty and dashed, until it
  is put back (the undo toast's list: no row slides, by a mouse, a finger or the keyboard, so the key and every Move to trash
  stay where they were), and the trash holds the room of four rows from the first frame; a list with one trash and an Undo in
  its foot (the resource list) leaves the **room** of a row that a press removed until the pointer leaves the list (a finger's:
  until its next press outside the list, #920), puts the focus on the next row's Remove button and scrolls nothing (`focus({ preventScroll: true })`),
  and never on a control in the foot, which scrolled the window 365px; a toast comes and goes by `data-phase` (`entering`,
  `shown`, `leaving`, 200ms on `opacity` and `translate`), a toast that replaces another leaves under it so that the two
  cross-fade, a toast that is on the page when the specimen opens has no entrance, and a toast that leaves is `inert` and
  hidden from assistive technology from its first frame (`specimens/toast/use-toast-layers.ts`; one frame under reduced
  motion); the promo card stands in a slot of its own above the key like the other toasts; a dialog's waiting line stands
  **under** its buttons, over an invisible copy of its sentence, so that the centred card does not grow when the work starts
  (`specimens/confirmation-dialog/WorkingLine.tsx`; it takes 20px of the card's foot, since a phone's 342px stage leaves the card 28px
  of the 576px its window gives it, and a card that outgrew them scrolled its body with no sign of more); the virtual keyboard sticks to the foot of the screen while it is raised
  and only a field that it would cover is scrolled above it (`scrollDeltaToClearKeyboard`), so that a press on a field in view
  moves nothing; a copy button's glyphs all stand in one cell and cross-fade, so that the button is never empty between two
  of them, and its refusal line names the keys that copy by hand only where the main pointer is not a finger; a log that is
  read from its end opens on its last lines (a column that stacks from its foot, `flex-direction: column-reverse`, with a scroll
  shadow at the edge it opens past, so that the area says there is more above); a
  catalogue page holds 24 cards, so that its grid is taller than a laptop's window and the one box that scrolls; a
  quick-action menu that the keyboard opened has its first shortcut focused; the label of a button on a rail stands on one
  line. Test: `tests/site/interaction-one-offs.spec.ts` reads each of them, and fails on the build of f916adbc.
- **A focused row has one ring, and a layer that lies over a page has an edge of its own** (the visual review of version 1,
  round 3, `pr242-wd-106` and `pr279-wd-104`). The HUD settings rows drew two rings round a focused slider, the row's
  rounded one and the slider's own square one poking out below it: a control inside a row that rings itself
  (`.row:has(input:focus-visible)`) draws none (`outline: none` on the input), so that one ring says where the focus is. The
  docs layout's "On this page" panel lay over the article on the article's own ground, with a rule of 10 per cent white and a
  shadow that a dark ground hides, and its edge cut the title through its letters: a panel that opens over a page takes a ground
  a step lighter, a rule of 2px, and the page under it is dimmed by a filter (`brightness(0.5)`, a fade of 200ms only for a
  reader who welcomes motion). A "dimmed" sample of a bar that floats over a page has an opaque ground, since the page's lines
  that ran through its words read as a struck-through bar. Test: `tests/site/hud-panel.spec.ts` (one ring in each of the five
  variants, the dim bar's ground) and `tests/site/found-layout.spec.ts` (the panel's edge).
