/** A name a library's documents give one part of its theme, and what it does in the site's own words. */
interface LibraryIdea {
  /** The name as the library's code writes it: `palette`, `sx`. */
  readonly name: string
  /** What it does, with every name of the library's code between backticks, so that the page sets it as code (#812). */
  readonly says: string
}

/**
 * A library that builds a system's components in code, as a system page introduces it in a section of its own: what it
 * is, its theming and its tokens, the screens this site rebuilt from its examples, and its official pages.
 */
interface SystemLibrary {
  /** The library's name: the section's heading and the word of its pill in the page's navigation. */
  readonly name: string
  /** The section's id, which its heading carries and the pill leads to. */
  readonly id: string
  /**
   * The publisher the system's `read` rows give the library's own pages: those rows stand in this section, and the Read
   * section keeps the rest, so that the links pass the weekly check of every source with the system's other pages.
   */
  readonly publisher: string
  /** What the library is, in the site's own words. */
  readonly whatItIs: string
  /** How a theme reaches the components, in the site's own words, with every name of code between backticks. */
  readonly theming: string
  /** The parts of the theme, each a card. */
  readonly ideas: readonly LibraryIdea[]
  /** What the screens are and why they are no copy of the library: the words over their tiles. */
  readonly screensLead: string
  /** The variants that rebuild the library's example screens on the site's own stack, in the order their tiles stand. */
  readonly screenVariantIds: readonly string[]
}

/**
 * The libraries a system page introduces, by the system's id. Material Design's is MUI (the owner's answer A4: MUI itself is
 * introduced on the Material Design page). Every fact was read on mui.com on 2026-12-11; no sentence is MUI's.
 * `system-libraries.test.ts` fails when a screen names no published variant with a still.
 */
export const SYSTEM_LIBRARIES: Readonly<
  Partial<Record<string, SystemLibrary>>
> = {
  'material-design': {
    name: 'MUI',
    id: 'mui',
    publisher: 'MUI',
    whatItIs:
      "Material UI is MUI's open-source library of React components built to Google's Material Design. It follows Material Design 2, not the third version this page describes, so its parts and the M3 guidelines differ in places. Its components come ready to use, and a team reshapes them through one theme rather than component by component.",
    theming:
      'A theme is one object that every component reads. `createTheme` takes the parts a team writes and fills in the rest from the default theme, and `ThemeProvider` hands the result to every component inside it.',
    ideas: [
      {
        name: 'palette',
        says: 'Colours by role: primary, secondary, error, warning, info and success. Each role holds `main`, `light`, `dark` and `contrastText`, and only `main` must be given; the other three are worked out from it.',
      },
      {
        name: 'typography',
        says: 'The type of thirteen named kinds of text, from the headings `h1` to `h6` to `body1`, `button`, `caption` and `overline`, each of which a theme can set on its own.',
      },
      {
        name: 'spacing',
        says: 'One step of space, 8px unless a theme says otherwise, so that `theme.spacing(2)` gives 16px and every gap is a multiple of the same step.',
      },
      {
        name: 'breakpoints',
        says: 'Five named widths: `xs` at 0, `sm` at 600px, `md` at 900px, `lg` at 1200px and `xl` at 1536px. A style asks for one with a query such as `theme.breakpoints.up("md")`.',
      },
      {
        name: 'cssVariables',
        says: 'Set to true, the theme is written out as CSS custom properties that start with `--mui`, such as `--mui-palette-primary-main`, and the components read those properties in place of fixed values.',
      },
      {
        name: 'sx',
        says: 'A prop that takes CSS and short names that read the theme: `m: 2` is a margin of two spacing steps, and `bgcolor: "primary.main"` is the main colour of the primary role.',
      },
    ],
    screensLead:
      "The page examples of laststance/mui-storybook run on MUI. This site made each one again on its own stack, without MUI, so that a page loads only its own specimen's code. A tile opens its entry on that screen.",
    screenVariantIds: [
      'dashboard-grid--admin-page',
      'landing-page--phone',
      'checkout-page--saved-payments',
      'feed-layout--social-timeline',
    ],
  },
}
