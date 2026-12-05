# Design World: design

The values and rules every page of Design World follows. The values come from the mockups' `site.css`
(measured on the reference pages). `theme.css` declares the same tokens, and `design-document.test.ts` fails when a
token in this file (a colour, a radius, a size of type, a step of the spacing scale, a time or the top bar's height)
differs from it. `style-tokens.test.ts` fails when a style sheet of the site writes a spacing, a size of type or a
time out instead of taking its token.

## Rules

- One dark scheme: there is no light scheme and no theme toggle.
- Pills are for controls only. Names (an entry's other names, its near entries) are plain text. One rule draws the
  pill ("The pill", below); a control's own rule adds only what sets it apart.
- One white control on a screen at most, for the page's main action. The top bar has no white pill, and an entry page
  has none, since it has no main action of its own.
- No text is set on key art or any other picture. No announcement banner, no floating button.
- The word is "Used for": it is what an entry says of where the thing is usually used and the job it does there.
- Links, lists and chips show only what is live: nothing links to a section or an area with nothing published. A list
  with nothing published reads "Nothing is published yet.", and no words above it invite the reader in: the home
  page's list stands under "Pattern library", a name that holds with rows and without. Words that lead into a list
  name the step it leads to: the home page's rows open areas, so they stand under "Choose an area to find a pattern."
- Directions hold at every width: words that send the reader to a part of a page name the part ("the sources under
  Read"), never the side of the screen it stands on, since the Used for text and the checks stand beside the stage only
  in a wide window. They name the page they are about first, promise only what every such page gives (an entry page always
  has its Used for and its checks; its stage comes only with a variant the build shows, and Read only with sources), and
  stand only where the reader can reach that page: the home page's directions, "On an entry page, read what the thing is used for and
  its checks.", show only while its list links an area; with nothing published the home page says so and no more.
- The site's own frame moves, and shows it: a page arrives block by block, a title travels between an index row and
  its page, the stage slides from one variant to the next, a control answers the press. All of it only under
  `prefers-reduced-motion: no-preference`, on one easing (`--ease-out`, fast away from the start, then a long
  settle); a single movement takes 150 to 620ms and a page has arrived within a second. Under reduced motion nothing
  of it animates. A specimen keeps its own motion: it is the thing shown.
- Text to read is 16px or more, and no label is under 13px.
- Text contrast is at least 4.5:1; marks of state are at least 3:1 and never colour alone.
- Controls are at least 44px high and 44px wide on a device with a touch screen (`any-pointer: coarse`, so a laptop
  with a touch screen counts): the site's own, Blume's rows and links, and the buttons inside a specimen. A specimen
  keeps that size in its own window; where the stage scales the window (a fine primary pointer, as on such a laptop)
  its controls are drawn scaled with it, never under 26px, and "Open in a new tab" shows them at full size.
- The size is the area where a finger lands on the control (`tests/site/hit-area.ts`), not the control's box. A row
  link may stretch its `::after` over the whole row, and the row is then its target; a control that another element
  lies over (a bar, a pill) has only what is left of it; the corners that a round border cuts from a button's box are
  its press. A word that is shorter than 44px (a breadcrumb, a section of the top bar) reaches 44px with `min-width` or
  an `::before` that draws nothing. A link inside a sentence is never a target: links stand as rows or controls.
- The focus mark is a double ring: 2px of black against the element, then 2px of white.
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
  left, then the live sections as text links, then at the right the search field (Blume's search button shown as a
  field, from 640px with the key that opens it at its end: ⌘K, or Ctrl K off an Apple device) and a dark grey "GitHub"
  pill. The current section has heavier type and a 2px white bar under it. What sticks
  under the bar follows that one value: the sidebar, the contents column, the menu, the place where a heading stops
  when a link scrolls to it, and the edge below which a change of page is drawn. Every page has this bar and no
  other: the documentation pages through Blume's layout, a page of the site's own (the "Page not found" page) through
  `components/SiteLayout.astro`, which hands the same parts to the same layout.
- **Below 64rem** (1024px, or more for a reader whose browser has larger letters: the width from which Blume shows
  its navigation drawer as the sidebar) the section links move behind a "Menu" pill, which opens the full-screen
  menu: it covers the whole window under the top bar, edge to edge, and holds the sections, one to a row at the
  sub-heading step (22px), then the page tree. While the menu is open the pill reads "Close" (its name is then "Close
  menu"), the page behind it is out of reach and does not scroll, and "Close" or Escape puts the menu away. It is
  Blume's navigation drawer, laid out anew in `theme.css`; nothing is left of the page for a press outside it to land
  on. Where a system keeps room for the window's scrollbar (Linux, Windows), that room stays, empty, while the menu is
  open, so that nothing moves: the menu reaches as far as a page can draw.
- **Below 400px** the bar's parts sit closer (8px apart, 12px from the edges), and no part is ever squeezed.
  **Below 360px** the "GitHub" pill leaves the bar and is the last row of the menu, so that the bar fits a 320px
  screen; where no script runs, and the menu cannot open, it stands in the bar in the Menu pill's place.
- **"Skip to content"** (Blume's link, the first stop of the keyboard) shows once the keyboard is on it: a pill 8px in
  from the window's corner, over the start of the top bar. The site's name and "Menu" are not painted while it shows,
  so that no part of them shows beside it; both keep their place and still take the keyboard, so the next Tab reaches
  the name.
- **Sidebar**: Blume's page tree. "You are here" is a 2px white bar beside the row and heavier type, on top of the
  row's shade.

## Search

The search dialog is Blume's (Orama), worded and drawn for this site (`components/search-dialog.ts`,
`components/search-dialog.css`, `components/SearchMissPanel.astro`, `components/SearchClose.astro`) with the small
patch of Blume in `scripts/patches/` that gives it a slot for each of the last two and marks whole words. The top bar's
field keeps its name, "Search".

- **Words.** The dialog names itself "Search Design World" and asks "Search or describe a UI"; Blume's words for
  documentation ("Search docs", "Search documentation…", "Popular") are not heard. Before a word is typed it lists the
  areas that have an entry, under "Browse by area", and nothing else: it links to no area with nothing published
  (`isLive`, through `liveAreas`).
- **Ground.** The dialog is a panel: the second surface (`--s2`), the panel's corners (`--r-panel`) and no blur. The
  row the keys or the pointer are on is the fourth surface (`--s4`), a key cap the third (`--s3`). What lies behind is
  dimmed by black (`--bg`) at 0.72, so that no row of the page stays legible beside the dialog on a phone.
- **Marks.** A mark stands on a whole word that the index matched, in white (`--fg`) on `--line-2` (11.4:1): never on
  a little word of a question ("the", "a", "in", "that") nor on the letters inside another word. The last word of the
  query, still being typed, marks the word it begins; every other word marks that word alone, a plural folded to its
  singular as the index folds it. A window of text shown under a result's title or in the preview begins and ends
  between words. The count in a filter chip is `--fg-3` on an unselected chip and the chip's own black on the selected
  one, with no opacity: Blume's count, the chip's grey at 0.6 of its strength, was 4.05:1.
- **Preview.** The preview shows each part of an entry (its definition, its other names, its near entries, what it is
  used for, its variants) on a line of its own: the search index ends each heading, paragraph and list item with a
  line break. It does not scroll: what does not fit fades out at its foot, since a region that scrolls and holds
  nothing the keyboard reaches fails axe (`scrollable-region-focusable`), and the arrow keys belong to the results.
- **A search that finds nothing** puts a panel in the place of the results, at the dialog's whole width: "0 results
  for “the query”" (the lead step, 17px, white; a long query wraps), "Nothing in the atlas is described with these
  words yet. Try other words, or browse instead." (the compact step, `--fg-2`), "Browse by area" (the UI step,
  `--fg-3`) and the areas that have an entry as links, each a card (`--r-card`, a border of `--line-2`) at least 44px
  high and 14rem wide, with its name and its number of entries. With no area published the advice reads "Try other
  words." and neither the label nor a list stands. It is a status, so a screen reader hears it.
- **Touch.** On a device with a touch screen (`any-pointer: coarse`) every control of the dialog is a 44px target: the
  field, the filter chips, the rows of results and of areas, and a "Close" pill (the pill's rule), which stands where
  the "Esc" key cap stood. Where the main pointer is a finger (`pointer: coarse`) the strip of key hints is gone as well:
  it names keys that a finger has not.
- **Proof.** `tests/site/search-dialog.spec.ts` opens the dialog with a mouse, with the keyboard and by touch, on a
  word with results, a long question and a query that finds nothing, and asks axe for nothing at 390, 768 and 1280
  px; it measures where a finger lands on every control of the dialog; and it reads the dialog's ground, its corners,
  its scrim and its marks. `lib/blume-search.test.ts` holds the rules of the marks.

## The decision page

A decision page stands in the site's frame at the whole width (`components/SiteLayout.astro`, frame `whole-width`):
the same top bar, no page tree beside it and no path above it, a body up to 1180px wide in the middle of the window,
and the site's footer. Its opening is set in the middle: "Decision" (14px, the second grey), the title as the page's
one headline (the display step from 64rem, the documentation title step below), the decision in one sentence (17px,
at most 640px wide), how much there is to compare, read and check (14px, the third grey), then "Copy page" and
"Report a problem". Under it, at the left edge of the body: the question (the sub-heading step) and a table of two
columns, "Choose" and "When", one row to a variant (16px; hairlines between the rows). Then the entry page's first
screen with the decision's variants and checks (below), 40px under the table.

The reading part follows 64px lower: from 64rem the contents ("On this page", 14px links, the second grey) stand in a
column 200px wide beside a column of text at most 760px wide, and stay in view while the page scrolls, 24px under the
top bar; below 64rem they stand above the text. The text is the article as Blume sets any article, then the entry
page's sections: Read, Used for (each entry the variants belong to, once, with its name, which leads to the entry, and
what it is used for) and Check, where each check is a card (14px corners, the first surface, 16px text) in a grid of
columns at least 220px wide.

## The Galleries page and a pick page

- The Galleries page (`/galleries`) is a documentation page in the frame beside the page tree, as the Atlas index is: the
  title, the sentence, two short paragraphs, then two lists under 26px headings, Galleries and Picks, each as the
  site's rows of links (the row under the pointer or the keyboard is lifted, with an arrow at its end). A gallery's row
  holds its name as the link out, what it holds and the site it is on (the second grey), then two lines led by "Good
  for" and "Open it when" in the text colour. Words above each list say where its rows lead and stand only above a list
  that holds a row. The page shows no picture: the site holds no screenshot, logo or image of another site.
- A pick page (`/galleries/picks/<slug>`) is one column in Blume's `center` mode, with no page tree: the title and the
  sentence, "Copy page" and "Report a problem", then the entry page's sections at their measure of 760px. Look for: each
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
  (the doc title step, the heading 2 step from 64rem), the sentence (17px, at most 640px wide), the day and the number of
  pieces, entries and sources in one line (14px, the third grey), then "Copy page" and "Report a problem".
- **The pills** are the site's pills (`pill`), one for each section of the article and one each for "In the Atlas" and
  "Read". From 40rem the row floats 12px under the top bar; below it the row stands where it is.
- **The article** is one column 680px wide in the middle of the body. A piece is as wide as the body: a panel (the stage's
  corners, the second surface) with the piece in it, and under it the piece's number, its title (the sub-heading step)
  and "Try:" with the sentence that asks the reader to try it. A second-level heading comes before every piece.
- **A piece** is made of the site's own parts: the pill for a button, the focus mark of the page, 16px for a sentence, 13px
  or more for a label, a 44px target on a touch screen. A state that is on or pressed shows a check and a ring, never the
  shade alone. A piece that moves does it only for a reader who has not asked for less motion, and for one who has it
  keeps still and still shows what it teaches: a trail of the positions, a range that moves the dots by hand, the same
  states in words.

## The index pages

Decisions (`/decisions`), Variants (`/variants`) and A to Z (`/atlas/a-z`) stand in the frame at the whole width, like a
decision. Each opens the same way, at the left: the page's one headline (the documentation title step, the display step
from 64rem) and one sentence under it (17px, the second grey, at most 640px wide). With nothing published a page says
"Nothing is published yet." in the place of its list, and the top bar links to it only while it has something to list.

- **Decisions**: a calm dated list under a hairline. A row has the day (14px, the second grey) with what the decision
  compares and checks under it (the third grey) at the left, and at the right the question as a heading (the 22px
  step) that is the row's link, with the decision in one sentence under it (17px, the second grey). From 48rem the day
  stands in a column 14rem wide beside the question; below it, above. A row under the pointer or the keyboard is lifted
  as an index row of the Atlas is, and the whole row is the link's target.
- **Variants**: the controls stand under the opening, then the tiles. Origin and platform are rows of pills that
  toggle (the chosen one is lighter and underlined, never colour alone), each with the number of variants it shows;
  area is a list to pick from, since a dozen areas do not fit a row. Each offers only the values a variant has. While
  anything is chosen a "Clear filters" pill stands beside the count ("12 variants of 150"; "150 variants of 148
  entries" while nothing is). The choice is kept in the address, `?origin=original&platform=web&area=layout`. A tile is
  a still on a ground of the first surface (shown whole, never cropped), a title (16px, weight 500: the entry's name and
  the variant's) and one meta line (14px, the second grey: area, origin, platform; a trial that was chosen says so);
  there is no card round it. Two tiles across below 40rem, as many as fit from there. A filter that matches nothing says
  "No variant matches these filters." with "Clear filters". Where the script did not come, one line says that the filters
  may not answer, as on an entry page.
- **A to Z**: pills of one letter (44px wide) link to the groups of the letters that have a name, then each letter as a
  heading (the 30px step) over its names in columns 17rem wide from 40rem. A row is one link, the whole row its target: an
  entry's name in white with its area at the end, another name in the second grey with an arrow and the entry it
  points to ("slide-over", then Drawer). The Atlas index links to it under its list with a "Browse all entries" pill.

## The entry page

An entry page uses Blume's `wide` mode (sidebar and title, no contents column). From the top: the entry's name (the
documentation title step), its one-sentence definition (17px, white), "Also called" with the other names as plain
text, "Not the same as" with one to three near entries, each linked with its difference in a few words, and the
page's actions at the right ("Copy page", a dark grey pill, and a "Report a problem" link). Then the first screen
(below), then the section Variants (one row per variant: its name linking to `?variant=<id>`, its credit, why it was
kept), then the sections Read, See (left out when empty) and Check, each under a 26px heading with its count beside
it. What the entry is used for is set in the first screen, under its label "Used for" (14px, the second grey), at the
compact 16px step in the text colour: 2 to 4 sentences of 200 to 400 characters (`DW1112`).

### The first screen

- The stage at the left; at the right what the entry is used for and the entry's checks, one per line (from six
  checks on, the first five and an "n more" link to Check). In a window under 1264px (a phone, a tablet, a small
  laptop) they stack: the stage, then Used for and the checks. Nothing on the first screen is fixed to the screen. The
  words are the entry's, whichever variant is on the stage, so nothing in the column moves at a switch. A decision's
  first screen has the checks only: it is no thing with a use, and the entries it compares say theirs lower on the
  page.
- With a variant's 1024 by 576 window: at 1280 by 720 and above, the definition, the whole stage and the start of Used
  for are in the first screen, and the stage is at least 614px wide. On a laptop with a touch screen (a fine primary
  pointer) the 44px targets above the stage and the label's strip on it take 117px more, so there the whole stage is
  in the first screen from 837px high. On a wide, short window the first screen is narrowed so that the stage's scaled
  picture still shows whole, on such a laptop too. Under a coarse primary pointer (a tablet) the window is not scaled
  and keeps its height at any width, so a narrower stage would be no shorter and would only lay the specimen out
  narrower: the first screen keeps its width, the view is 636px high (the 576px window under the label's strip), and
  the whole stage is in the first screen from 1067px high.
- A mobile variant's 390 by 844 window fits no such first screen, since the stage never shows it shorter: beside the
  side column the stage is wider than the window, which the scale of a fine primary pointer leaves at its own size and a
  tablet lays out unscaled. Without a touch screen the view is 844px high, and the whole stage is in the first screen
  from 1218px high; with one, on a laptop or a tablet, the view is 904px high (the 844px window under the label's
  strip), and the whole stage is in the first screen from 1335px high, more than the 1024px of a large tablet on its
  side (1366 by 1024). There the specimen runs on below the first screen; the layout does not shrink it to fit.
- The sections below the first screen (Variants, Read, See, Check) keep the definition's measure, 760px,
  whatever the width of the first screen.
- When the page's script does not come, and from the start where scripts are off, one line above the first screen says
  so: its controls look as if they answered. It asks the reader to load the page again. A specimen's own page says the same of itself.
- Every variant's still is in the page's HTML; `?variant=<id>` names the one shown, and one line
  of script in the head marks it before the first paint and selects its tab as soon as the tab is there. Without
  scripts, and for an unknown id, the page shows the first variant. Switching keeps the address in step without adding
  history.

### The stage

- A bar on top: the variants as tabs (Left, Right, Home and End move between them, once while a key is held; with a
  modifier they are the browser's), "Accessibility tree" (the committed tree in
  place of the specimen) and "Open in a new tab" (the specimen page). The selected tab is the raised segment with a
  white line under its name, as the top bar marks the current section. Under the stage: the variant's credit and
  why it was kept, at the compact reading size.
- The stage shows the variant's window: 1024 by 576 for web and desktop, 390 by 844 for mobile. Under a fine primary
  pointer (a mouse or a trackpad, also on a laptop with a touch screen) the window is scaled to the stage's width (never
  above 1, never below 0.6) and the stage takes the scaled height; otherwise the specimen lays out at the stage's own
  width, unscaled, so no control is ever shrunk. The scale follows the window.
- The still shows first, and the whole pattern is in it at every screen, never cropped: the one at the variant's
  window, or the one taken at a phone's stage (342 by 576) on a screen under 663px. The running specimen replaces it
  once its frame reports ready (fading in over 200ms where motion is welcome). After 8 seconds without a ready frame:
  "Could not load", "Try again", "Open in a new tab"; only the time the stage is on the reader's screen counts, all of
  it together, so a tab opened in the background or a page opened further down never gives up, and a reader who looks
  away and back does not wait again. A button that goes once it is pressed ("Play", "Try again") leaves focus on the
  stage's view. For a
  reader who asked for reduced motion, a variant that moves by itself waits for "Play", each such variant for itself.
  While the accessibility tree shows, neither that notice nor "Play" lies over it.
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

### Specimens

- A specimen is a page of its own: no part of the site's frame, Blume's examples theme, React with Base UI and
  Tailwind. The stage frames it from the same origin: the frame keeps the reader's keyboard out until they enter, and
  is no security boundary (a specimen is the site's own code; nothing else may ever be put in the frame). It shows neutral sample content only: no real person, no e-mail address, phone number or street address,
  no real product's copy, no brand name, no outside picture.
- Sibling variants share one fake application (`specimens/shared/`) and its sample data, so they differ only in the
  pattern itself.
- A specimen's overlay animates under `motion-safe` only, as the pattern would in a product.
- A specimen that cannot load says so on its page. What a reader writes in one stays with the file it was written on.
- Read without scripts, a specimen's page says that the specimen runs only as a script, and shows the variant's still
  in its place once the variant has one; until then it promises no picture.

## Patterns

The named solutions that the code holds today. Each has a name, the places that use it and the rule an implementer
follows. A page or a specimen that needs one uses the same component and the same classes and makes no second. A new
pattern is written here in the pull request that adds it. "The pill", "The first screen" and "The stage" above are
patterns too, each with a section of its own.

### Link rows

Used by: the home page's list of areas (`features/indexes/LiveContents.astro`), the Atlas index (`AtlasAreas.astro`),
each area's index (`AreaEntries.astro`) and the licence page's links (`features/licence/LicenceLinks.astro`). All four
draw their rows with `features/indexes/LinkRows.astro`.

- A list of rows, not of cards: a 1px `--line` rule above the list and under every row. The list reaches 12px
  (`--space-12`) past the text on both sides, so that a lifted row's shade frames the words; a row has 20px
  (`--space-20`) above and below and 12px at its sides.
- The title is the row's one link, at the lead step (`--type-lead`, weight 500, underlined 3px under its words). The
  link's `::after` stretches over the whole row, so the row is the target. Under the title stands one line at the lead
  step in `--fg-2`: the entry's definition, or a count.
- Under the pointer or the keyboard the row lifts, as "Focus and motion" says: a lighter shade with a ring, an arrow at
  its end, a rise of 3px. All of it only under `prefers-reduced-motion: no-preference`.
- Words that lead into the list carry the class `list-lead`, which has them arrive before the rows, and show only while
  the list has rows. An empty list reads "Nothing is published yet." (see "Rules").
- Only the words of the title carry the name that the page they open shares (`lib/shared-transitions.ts`), never the
  link, which takes a press while they move.

### Section head with its count

Used by: the sections below the first screen of an entry page (Variants, Read, See and Check) and of a decision page
(Read, Used for and Check): `features/entry/EntrySection.astro`, `EntryVariants.astro` and `EntrySources.astro`.

- A `<section>` named by its heading (`aria-labelledby`). The heading is an `h2` at the doc part step (`--type-doc-part`,
  26px), and its count stands beside it at the UI step in `--fg-2`, on the same baseline, as words ("4 checks").
- A 1px `--line` rule runs under both, 14px (`--space-14`) below them. A section is at most 760px wide and stands 56px
  (`--space-56`) below what came before it.

### State key

Used by: the specimens that show states a reader can only reach by acting: the Kanban board, the file upload and the
property filter (`specimens/<entry>/StateKey.tsx`). All three draw their key with `specimens/shared/StateKeyList.tsx`
and its classes (`state-key-class-names.ts`).

- A section headed "States", a sentence under it that says what the key is of and where the live thing is, then a list
  with one item for each state of the thing: a pinned sample beside its name (an `h3`) and one sentence about how the
  state looks. The list is one column on a phone, two from 768px and three from 1024px; an item puts the sample above
  its words on a phone and beside them (a 9.5rem column) from 640px.
- The live specimen is the real thing, and the key is the page naming what each look is. A sample is held in its state
  by plain classes, not by the pointer, the keyboard or the board.
- A sample is a picture: `aria-hidden`, with nothing in it that takes focus, so that it is never a Tab stop
  (`tests/site/specimen-keyboard.spec.ts`).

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
| `--type-compact`   | `16px` | Compact   | 1.45 to 1.65                                           | The page's; none in Geist Mono           | 400    | Text to read beside the stage               |
| `--type-ui`        | `14px` | UI        | 1.4; 1.5 to 1.6 for labels and meta lines; 1 in a pill | The page's                               | 400    | Labels, links, meta lines; 500 in a control |
| `--type-label`     | `13px` | Label     | 1.5                                                    | The page's                               | 400    | The smallest label: tags, keys              |

A heading takes the line height and the tracking of its step, and `design-document.test.ts` fails on a rule of the
site's own style sheets that sets a heading step's size with another. The tracking of other words is the page's: an
entry page sets its words 0.17px tighter (-0.01em of the 17px step, a length every part of the page inherits whatever
its size), Geist Mono there is set with none, and a page that is no entry page (an index, the licence, the top bar)
sets none.

Text to read is set at the 17px step, and at the compact 16px step where it stands beside or under the stage (the
checks, what the entry is used for, the near entries, the stage's caption and the accessibility tree, which is set in
Geist Mono).
Code inside a sentence is text to read as well: Geist Mono at the compact 16px step, never the 0.875em of the words
around it that Blume gives it.
The 14px step is for labels, controls and meta lines only; nothing goes below 13px.
Documentation pages (the entries and the indexes) take their title and section sizes from the mockups'
`site.css` (`.doc h1`, `.doc h2`). `theme.css` raises Tailwind's smallest step, which Blume's chrome uses for small
print, from 12px to 13px.

## Typefaces

| Role           | Family      | Faces served                     | Package                         |
| -------------- | ----------- | -------------------------------- | ------------------------------- |
| Text, headings | Albert Sans | 400, 400 italic, 500, 600, Latin | `@fontsource/albert-sans` 5.3.0 |
| Code           | Geist Mono  | 400, 500, Latin                  | `@fontsource/geist-mono` 5.3.0  |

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

## Spacing

A margin, a padding or a gap of the site's own style sheets takes its lengths from this scale, and writes none out.
Up to 16px the scale rises by 2, for the inside of a control; above it by wider steps, for the room between blocks.

| Token        | Value  | Use                                                          |
| ------------ | ------ | ------------------------------------------------------------ |
| `--space-2`  | `2px`  | Between the tabs of the stage, between rows of the menu      |
| `--space-4`  | `4px`  | Inside the tabs' track; between a title and its meta line    |
| `--space-6`  | `6px`  | Between a label and its mark                                 |
| `--space-8`  | `8px`  | Between the parts of a control; the bar's parts on a phone   |
| `--space-10` | `10px` | A row's sides; a pill's top and bottom when it has two lines |
| `--space-12` | `12px` | The bar's parts; a small pill's sides                        |
| `--space-14` | `14px` | The sides of a pill of the stage                             |
| `--space-16` | `16px` | A pill's sides; the page's sides on a phone                  |
| `--space-20` | `20px` | The inside of a row                                          |
| `--space-24` | `24px` | Between the parts of a section; the menu's top               |
| `--space-32` | `32px` | Between the section links; the page's sides from 640px       |
| `--space-40` | `40px` | Between a section's heading and what came before it          |
| `--space-48` | `48px` | Between sections; the menu's end                             |
| `--space-56` | `56px` | Above the first screen's follow-on sections                  |
| `--space-64` | `64px` | Between the first screen and the sections                    |

## The pill

The pill is the site's control: dark grey (`--s4`) with white words at the UI step (14px, weight 500), 36px high with
16px at its sides, and fully round (`--r-pill`). Under the pointer it is a shade lighter (`--line-2`); on a device
with a touch screen it is 44px high. One rule in `theme.css` draws it, for every element of the class `pill` and for
the three controls Blume renders (its search button, "Copy page" and "Skip to content", which Blume draws white), and
a control's own rule adds only what sets it apart: the search field its width and its darker ground, a tab of the stage its bare ground inside the tabs' track, and a
pill of the stage its closer sides. `style-tokens.test.ts` fails when another rule gives a control the pill's radius.

## Radii

| Token       | Value   | Use                                                   |
| ----------- | ------- | ----------------------------------------------------- |
| `--r-media` | `8px`   | Key art, images, video                                |
| `--r-card`  | `14px`  | Cards, code blocks, callouts, fields (Blume's radius) |
| `--r-panel` | `22px`  | Panels and the stage                                  |
| `--r-pill`  | `999px` | The pill: controls only                               |

## The browser's own surfaces

What the browser draws itself takes the palette too (`theme.css`):

- **Selected text**: black on white (`--bg` on `--fg`), the page's colours turned round.
- **The caret** of a field: white (`--fg`).
- **Scrollbars**: a thumb of `--line-2` on no track, in the page and in every box that scrolls.
- **Underlines** stand 3px under their words, so that they clear the descenders.
- **Numerals** have one width (tabular) where numbers stand under one another or change in place: tables, dates and
  times, keys, and whatever is marked `data-numerals`.

## Focus and motion

Every time a transition or an animation of the site's own style sheets takes is one of these tokens, named for what
the movement is; the stage's switch, which a script runs, keeps its own time (360ms, below).

| Token            | Value    | Use                                                                    |
| ---------------- | -------- | ---------------------------------------------------------------------- |
| `--dur-hint`     | `150ms`  | A label that fades in under the pointer or the focus                   |
| `--dur-leave`    | `160ms`  | What goes: the page the reader leaves, the menu as it closes           |
| `--dur-answer`   | `180ms`  | What answers the reader: a row under the pointer, the menu as it opens |
| `--dur-fade`     | `200ms`  | The running specimen fading in over its still                          |
| `--dur-slide`    | `240ms`  | The arrow of an index row sliding into place                           |
| `--dur-switch`   | `440ms`  | The stage's strip moving from one variant to the next                  |
| `--dur-move`     | `480ms`  | What two pages share, moving from its place to its place               |
| `--dur-arrive`   | `620ms`  | A block of a page rising into place                                    |
| `--dur-none`     | `0.01ms` | Under reduced motion: no time to speak of, yet an end to wait for      |
| `--delay-first`  | `40ms`   | Before the first block of an arriving page                             |
| `--delay-step`   | `45ms`   | From one block of an arriving page to the next                         |
| `--delay-last`   | `380ms`  | The latest any block starts                                            |
| `--delay-behind` | `60ms`   | Before the next page's column fades in behind the one that leaves      |

- `theme.css` draws the focus mark on `:focus-visible`: `box-shadow: 0 0 0 2px var(--bg)` for the black ring and
  `outline: 2px solid var(--fg)` with a 2px offset for the white ring.
- While something moves, every control takes a press. A browser shows an element that moves between two states of a
  page as a picture, and an element that is a picture takes none; so only these are ever pictures: the content of the
  page the reader leaves, "you are here", a title two pages share, and the stage's view. Everything else moves as
  itself, or stands still. The pictures lie below the top bar and take no press themselves: the page under them
  does, from the first frame it is there, however slowly a machine draws them (`tests/site/motion.spec.ts` runs a
  change of page at a sixth of the processor's speed, and notes what it cost).
- A change of page (`theme.css`, under `no-preference`): the page the reader leaves goes first, upwards, fading in
  160ms; the next page's column fades in behind it (180ms) while its blocks rise 28px into place one after the
  other, 45ms apart, each over 620ms (words that lead into a list come after the heading above them, and its rows
  after them), and none starts later than 380ms, so that a page with any number of rows or sections has arrived
  within the second; the site's frame (the top bar, the sidebar) is simply there. The same arrival plays when a page
  is opened directly.
- What two pages share moves from its place on the one to its place on the other, over 480ms: "you are here" in the
  sidebar, and the title of an entry or of an area between its row on an index and its own page
  (`lib/shared-transitions.ts` names them). A definition is not shared: its lines break differently in a row.
- A switch of variant (`entry-page.css`, `live-switch.ts`): the stage is a strip, and the picture on it leaves to the
  side the reader came from as the next one comes in from the side they went to (440ms), inside the stage's corners;
  the mark of the selected tab slides to the tab pressed (360ms). A press made while a switch is on its way
  starts from the variant asked for last.
- An index row under the pointer or the
  keyboard takes a lighter shade with a ring, shows an arrow at its end, which slides into place over 240ms, and
  rises by 3px (180ms). Under the press a button darkens and what is on it gives a little (it is drawn at 0.97 of its
  size); the button itself keeps its size, so that a press near its edge is not lost.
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
