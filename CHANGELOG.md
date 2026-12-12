# Changelog

Every version of Design World, newest first: how many entries it holds, which names it added, and how many findings
each of the four reviews raised (`PRODUCT_GOAL.md`, "Proof"). The page at `/changelog` reads this file, and
`pnpm changelog:draft` prints the section of the next version from the catalog and from git.

A version's heading is `## v1 (2026-12-06)`, and the oldest is `## Baseline (2026-12-03)`. Under it stand the fields
Commit, Entries, Variants, Areas and Findings, where the reviews give a whole number or `not run`; then the sections
"Entries by area" (`- components: 12`) and "Names added" (`- components: Drawer; Modal`, names split by `;`). A mistake
here fails every command with a code from `ERRORS.md` (DW2201 to DW2206).

Commit is the commit whose content a version counts and whose pages its round looked at, the commit of
`reviews/v<N>.json`. The version's row and that file merge on top of it, and the tag stands on that merge, so Commit is
the tag's parent (`PR_CYCLE.md`, step 8). Version 1 was first tagged before that rule (#510): its counts are of
6237512, the commit its record (#462) merged on, which holds the same entries and variants as its tag c6002477 (the
three merges between changed specimen code, tests and stills); its round looked at d498db82, nine merges before the
tag.

## v1 (2026-12-09)

- Commit: 6237512
- Entries: 464
- Variants: 634
- Areas: 13 of 14
- Findings:
  - /design-review: 12
  - /visual-lint: 10
  - web-designer agent: 15
  - /make-interfaces-feel-better: 14

### Entries by area

- components: 184
- patterns: 30
- interactions: 4
- layout: 45
- typography: 32
- color: 41
- motion: 31
- effects: 8
- styles: 20
- pages: 13
- ux: 13
- accessibility: 32
- devices: 11

### Names added

- components: Accordion; Account menu; Action list; Action sheet; Activity rings; Agenda view; Alert; Alert dialog; App bar; App shortcut; Avatar; Avatar group; Back-to-top; Badge; Banner; Bar chart; Blame view; Bottom navigation; Bottom sheet; Breadcrumbs; Bubble menu; Bulk action bar; Button; Button group; Calendar; Callout; Card; Carousel; Cascader; Character counter; Chart; Chat bubble; Chat launcher; Checkbox; Chevron; Chip; Choice cards; Clock dial; Close button; Code block; Color picker; Color well; Column view; Combo button; Combobox; Comment; Comparison slider; Comparison table; Complication; Confirmation dialog; Context menu; Copy button; Data grid; Data table; Date picker; Description list; Diff viewer; Disclosure; Disclosure triangle; Divider; Dock; Dock badge; Donut chart; Drill-down menu; Dropdown menu; Fieldset; Figure; File upload; Floating action button; Floating label; Floating navbar; Floating toolbar; Focus ring; Footer; Form; Form field; Form label; Gauge; Hamburger menu; Heading; Hero; Hover card; HUD panel; Icon; Icon button; Image; Image cropper; Image well; Inline alert; Inline edit; Input group; Insertion caret; Inspector; Keyboard shortcuts dialog; Level indicator; Lightbox; Line chart; Link; List; Listbox; Live activity; Logo; Menu; Menu bar; Menu bar extra; Meter; Multi-select; Navigation bar; Navigation rail; Node graph; Notification center; One-time code input; Ornament; Outline view; Page layout; Pagination; Path bar; Pie chart; Pill; Placeholder; Pointer; Pop-up button; Popover; Progress bar; Progress indicator; Progress ring; Property filter; Pull-down button; Quote; Radial menu; Radio button; Rating; Resize handle; Rich text editor; Rule; Rule editor; Save panel; Scheduler; Scrim; Scroll view; Scrollbar; Scrollspy; Search field; Segmented control; Select; Sheet; Site header; Skeleton; Slider; Spinner; Split view; Status bar; Status dot; Stepper; Steps; Submenu; Switch; Table; Tabs; Tag; Text input; Textarea; The three dots; Time field; Timeline; Toast; Toggle group; Toggletip; Token field; Toolbar; Tooltip; Trace viewer; Track; Traffic lights; Tree grid; Video; Virtual keyboard; Visual effect material; Waffle menu; Wheel picker; Widget; Window
- patterns: 10-foot UI; Achievement badge; Activity feed; Address autocomplete; Anti-pattern; Applied filters; Autofill; Autoplay; Autosave; Chartjunk; Check answers; Command palette; Cookie consent banner; Empty state; Express checkout; Infinite scroll; Inline autocomplete; Inline validation; Kanban board; Offline indicator; Onboarding; One thing per page; Product tour; Reading progress; Recurring event; Settings; Social login; Spreadsheet; Transactional email; Unsaved changes guard
- interactions: Access key; Affordance; Drag & drop; Hover
- layout: 12-column grid; 8 point grid; Anchor positioning; App shell; App silhouette; Aspect ratio box; Baseline grid; Bento grid; Breakout; Broken grid; Bypassing pattern; Card grid; Centering; Columns; Container; CSS box model; CSS grid layout; Dashboard grid; F pattern; Feed layout; Fixed positioning; Flexbox layout; Gutenberg diagram; Gutter; Holy grail layout; Infinite canvas; Layout grid; Margin; Masonry layout; Multi column layout; Object fit; Padding; Picture in picture; Responsive layout; Scroll snap; Sidebar layout; Spacing scale; Split screen layout; Stack; Sticky positioning; Top shelf; Visual hierarchy; Whitespace; Z pattern; Z-index
- typography: Abbreviation; All caps; Aperture; Ascender; Baseline; Bidirectional text; Blockquote; Body text; Cap height; Counter; Em; Font size; Font weight; Hanging punctuation; Italic; Letter spacing; Line clamp; Line height; Monospaced font; Orphan; Sans-serif; Serif; Text alignment; Text box trim; Text truncation; Type scale; Typeface; Typographic hierarchy; Web font; Widow; Word break; Word spacing
- color: 60-30-10 rule; Accent color; Additive colour; Alpha channel; Alpha compositing; Analogous colors; APCA; Blend mode; Categorical palette; Chroma; CMYK; Color alias; Color banding; Color coding; Color gamut; Color harmonization; Color harmony; Color interpolation; Color palette; Color ramp; Color role; Color space; Color stop; Color temperature; Color theme; Color token; Color wheel; Complementary colors; Conic gradient; Container color; Contrast ratio; Dark mode; Hex color code; Linear gradient; Neutral colors; Opacity; Outline color; Primary color; RGB; Scrollbar color; Semantic colors
- motion: 3D tilt; Additive animation; Animation duration; Anticipation; Arc motion; Asymmetric easing; Bounce; Card flip; Count-up; Crossfade; CSS transition; Cursor spotlight; Ease-out; Easing; Flip clock; Hide-on-scroll header; Hover effect; Keyframe; Keyframe animation; Marquee; Odometer; Parallax scrolling; Reduced motion; Rotating words; Scroll reveal; Spring animation; Stacking cards; Text scramble; Text shimmer; Typewriter; View transition
- effects: Backdrop blur; Bevel and emboss; Blur filter; Box shadow; Elevation; Rounded corners; Scroll-edge fade; Underline style
- styles: Acid graphics; Afrofuturism; Anti-design; Aqua; Aurora UI; Claymorphism; Design tokens; Flat design; Frutiger Aero; Glassmorphism; Liquid Glass; Material Design; Minimalism; Neobrutalism; Neumorphism; Skeuomorphism; Vernacular web; Web brutalism; Windows Aero; Y2K digital aesthetic
- pages: Blog post; Checkout page; Confirmation page; Dashboard; Error page; Home page; Landing page; Product listing page; Product page; Profile page; Search results page; Shopping cart page; Sign-in page
- ux: Aesthetic-usability effect; Choice overload; Chunking; Cognitive load; Dark patterns; Error message; Fitts's law; Gestalt principles; Input placeholder; Law of proximity; Microcopy; Recognition rather than recall; Visibility of system status
- accessibility: Accessibility annotation; Accessibility grouping; Accessibility overlay; Accessibility trait; Accessibility tree; Accessible authentication; Accessible description; Accessible name; Active descendant; Alt text; Atomic live region; Audio description; Busy state; Captions; Chart description; Error identification; Feed; Focus order; Focus visible; Form labels; Heading structure; Keyboard accessibility; Landmark regions; Log role; Page title; Reading flow; Reading order; Required field indicator; Screen reader only text; Skip link; Use of color; WCAG AA contrast
- devices: Action button; Adaptive layout; App icons; Breakpoints; Dark mode by system setting; Media queries; Mobile-first design; Off canvas; Responsive images; Touch target size; Viewport meta tag

## Baseline (2026-12-03)

- Commit: 35b1790
- Entries: 2
- Variants: 4
- Areas: 1 of 12
- Findings:
  - /design-review: not run
  - /visual-lint: not run
  - web-designer agent: not run
  - /make-interfaces-feel-better: not run

### Entries by area

- components: 2

### Names added

- components: Drawer; Modal
