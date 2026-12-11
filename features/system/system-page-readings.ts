/** What a design system's page was read to show, and the entry of that thing. */
interface SystemPageReading {
  /** The id of the live entry of the thing the page shows; `null` while the site has no entry for it. */
  readonly entry: string | null
  /** What the page shows, in the site's own words, as read on the page. */
  readonly shows: string
}

/**
 * The pages of a design system whose name the inventory's spelling joins to another thing, each read on the page:
 * where the system's name leads, and why (#809).
 *
 * A system's name leads by its row's spelling ({@link destinationOf} of `lib/inventory.ts`), which is right for most
 * names and wrong where the system gives a common name to another thing (Material Design's "Navigation bar" is the bar
 * of destinations at the bottom of a phone's screen, which the Atlas calls Bottom navigation). Such a page is read
 * here, never guessed from its spelling: `entry` is the entry of what the page shows, or `null` where the site has no
 * entry for it, and the page then shows the name without a link. A test holds every address to a page that the
 * inventory or a system's file names, and every entry to a live one.
 *
 * {@link systemNamesOf} of `system-atlas.ts` reads it.
 */
export const SYSTEM_PAGE_READINGS: ReadonlyMap<string, SystemPageReading> =
  new Map<string, SystemPageReading>([
    [
      'https://m3.material.io/components/navigation-bar/overview',
      {
        entry: 'bottom-navigation',
        shows:
          "a bar of three to five destinations along the bottom of a phone's screen",
      },
    ],
    [
      'https://m3.material.io/components/text-fields/overview',
      {
        entry: 'text-input',
        shows: 'a filled or outlined box that a person types text into',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/text-fields',
      {
        entry: 'text-input',
        shows: 'an area where a person types or edits a short piece of text',
      },
    ],
    [
      'https://atlassian.design/components/textfield',
      {
        entry: 'text-input',
        shows: 'an input where a person writes or edits text',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/forms/form-control/',
      {
        entry: 'text-input',
        shows: 'the styles of the inputs and text areas that take typed text',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/components/dropdowns/',
      {
        entry: 'dropdown-menu',
        shows: 'a list of links or actions that a button opens with a click',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/alerts',
      {
        entry: 'alert-dialog',
        shows:
          'a message that stops the current task to give urgent news and ask for a choice',
      },
    ],
    [
      'https://primer.style/product/components/label/',
      {
        entry: 'tag',
        shows:
          'a pill of styled text that marks an item with a status, a category or other metadata',
      },
    ],
    [
      'https://atlassian.design/foundations/grid',
      {
        entry: 'layout-grid',
        shows:
          'the twelve columns, gutters and margins that the main content lines up on',
      },
    ],
    [
      'https://atlassian.design/foundations/tokens',
      {
        entry: 'design-tokens',
        shows: 'named values that store the decisions of a design',
      },
    ],
    [
      'https://atlassian.design/components/panel',
      {
        entry: 'drawer',
        shows:
          'a surface with a header, a body and a footer that stands beside the main content and can be closed',
      },
    ],
    [
      'https://astryx.atmeta.com/components/Stepper',
      {
        entry: 'steps',
        shows:
          'a numbered row of the steps of a form or a checkout, marking those done and the one the person is on',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/labels',
      {
        entry: null,
        shows:
          'text that a person can read and often copy but never edit, anywhere in an interface',
      },
    ],
    [
      'https://primer.style/product/components/page-header/',
      {
        entry: null,
        shows:
          'the top-level heading of a view, with the title and the links that set where the person is',
      },
    ],
    [
      'https://atlassian.design/components/page-header',
      {
        entry: null,
        shows:
          "the band at the top of a page's content that holds its title and may add breadcrumbs, buttons and filters",
      },
    ],
    [
      'https://atlassian.design/components/tile',
      {
        entry: null,
        shows:
          'a rounded square that holds an icon, a logo or another picture standing for a thing',
      },
    ],
    [
      'https://atlassian.design/components/progress-indicator',
      {
        entry: null,
        shows:
          'a row of dots that marks which step of a journey the person is on',
      },
    ],
  ])
