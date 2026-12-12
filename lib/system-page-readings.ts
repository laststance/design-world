/** What a design system's page was read to show, and the entry of that thing. */
interface SystemPageReading {
  /** The id of the live entry of the thing the page shows; `null` while the site has no entry for it. */
  readonly entry: string | null
  /**
   * The ids of the other live entries whose things the page shows too, where one page covers several (Bootstrap's
   * "Checks and radios" shows radio buttons and switches beside checkboxes). The name leads to `entry` alone, and no
   * entry listed here says that the system has no equivalent of it.
   */
  readonly alsoShows?: readonly string[]
  /** What the page shows, in the site's own words, as read on the page. */
  readonly shows: string
}

/**
 * The pages of a design system whose name the inventory's spelling joins to another thing, or to nothing though the
 * Atlas has the thing, each read on the page: where the system's name leads, and why (#809, #827).
 *
 * A system's name leads by its row's spelling ({@link destinationOf} of `lib/inventory.ts`), which is right for most
 * names and wrong where the system gives a common name to another thing (Material Design's "Navigation bar" is the bar
 * of destinations at the bottom of a phone's screen, which the Atlas calls Bottom navigation). Such a page is read
 * here, never guessed from its spelling: `entry` is the entry of what the page shows, or `null` where the site has no
 * entry for it, and the page then shows the name without a link. A test holds every address to a page that the
 * inventory or a system's file names, and every entry to a live one.
 *
 * {@link systemNamesOf} of `lib/system-names.ts` reads it, and so do the system page's names with no entry.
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
    [
      'https://m3.material.io/components/dialogs/overview',
      {
        entry: 'modal',
        shows:
          'a window that breaks into the flow with an important prompt the person must act on',
      },
    ],
    [
      'https://m3.material.io/components/side-sheets/overview',
      {
        entry: 'drawer',
        shows:
          'a panel of supporting content fixed to one edge of the screen, either beside the page or over it',
      },
    ],
    [
      'https://m3.material.io/components/navigation-drawer/overview',
      {
        entry: 'drawer',
        shows:
          "a panel of an app's destinations at the side of a larger screen, used to switch between views",
      },
    ],
    [
      'https://m3.material.io/components/extended-fab/overview',
      {
        entry: 'floating-action-button',
        shows:
          'a floating action button made wider by a text label beside its icon',
      },
    ],
    [
      'https://m3.material.io/components/loading-indicator/overview',
      {
        entry: 'spinner',
        shows:
          'an animated mark shown while a person waits a moment for a process',
      },
    ],
    [
      'https://m3.material.io/components/search/overview',
      {
        entry: 'search-field',
        shows:
          'a bar where a person types a keyword or a phrase and sees suggestions as they type',
      },
    ],
    [
      'https://primer.style/product/components/dialog/',
      {
        entry: 'modal',
        alsoShows: ['drawer', 'bottom-sheet'],
        shows:
          'a surface that floats over the page for content that comes and goes, such as a confirmation or a choice',
      },
    ],
    [
      'https://primer.style/product/components/action-menu/',
      {
        entry: 'dropdown-menu',
        alsoShows: ['context-menu'],
        shows:
          'a list of actions or choices that opens from a button, or from a right click on an item of a list',
      },
    ],
    [
      'https://primer.style/product/components/counter-label/',
      {
        entry: 'badge',
        shows: 'a small count added to a navigation item or a button',
      },
    ],
    [
      'https://primer.style/product/components/truncate/',
      {
        entry: 'text-truncation',
        shows: 'text cut short to fit its space and ended with an ellipsis',
      },
    ],
    [
      'https://primer.style/product/components/skeleton-box/',
      {
        entry: 'skeleton',
        shows:
          'a placeholder box in place of a picture or another element that is still loading',
      },
    ],
    [
      'https://primer.style/product/components/skeleton-text/',
      {
        entry: 'skeleton',
        shows: 'placeholder lines in place of text that is still loading',
      },
    ],
    [
      'https://primer.style/product/components/skeleton-avatar/',
      {
        entry: 'skeleton',
        shows: 'a placeholder in the shape of an avatar that is still loading',
      },
    ],
    [
      'https://primer.style/product/components/text-input-with-tokens/',
      {
        entry: 'token-field',
        shows:
          'a text input whose value is a list of tokens, each of which the person can add or take away',
      },
    ],
    [
      'https://primer.style/product/components/underline-nav/',
      {
        entry: 'tabs',
        shows:
          'a horizontal row of links set as tabs, each leading to one of several related views',
      },
    ],
    [
      'https://atlassian.design/components/flag',
      {
        entry: 'toast',
        shows:
          'a brief message over a corner of the page that confirms or alerts and asks little of the person',
      },
    ],
    [
      'https://atlassian.design/components/section-message',
      {
        entry: 'callout',
        shows:
          'a box in a section of the page that draws attention to a note, a warning or an error about it',
      },
    ],
    [
      'https://atlassian.design/components/inline-dialog',
      {
        entry: 'popover',
        shows:
          'a small box that pops up beside its trigger with a little information, and controls if need be',
      },
    ],
    [
      'https://atlassian.design/components/popup',
      {
        entry: 'popover',
        shows:
          'brief content shown in a layer over the page, next to the control that opened it',
      },
    ],
    [
      'https://atlassian.design/components/range',
      {
        entry: 'slider',
        shows: 'a control for choosing an approximate value along a slider',
      },
    ],
    [
      'https://atlassian.design/components/datetime-picker',
      {
        entry: 'date-picker',
        alsoShows: ['time-field'],
        shows: 'fields that pick a date and the time that goes with it',
      },
    ],
    [
      'https://atlassian.design/components/spotlight',
      {
        entry: 'product-tour',
        shows:
          'messages that point at parts of the interface one at a time, up to a tour of several steps',
      },
    ],
    [
      'https://atlassian.design/components/onboarding',
      {
        entry: 'product-tour',
        shows:
          'the deprecated package of the same spotlight, focused messages or a tour of several steps, which Spotlight replaces',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/context-menus',
      {
        entry: 'context-menu',
        shows:
          'a menu of actions for one item, hidden until a person asks for it',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/the-menu-bar',
      {
        entry: 'menu-bar',
        shows:
          "the strip along the top edge of the screen on Macs and iPads that holds an app's top-level menus",
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/tab-views',
      {
        entry: 'tabs',
        shows: 'several panes that share one area, switched by a row of tabs',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/disclosure-controls',
      {
        entry: 'disclosure',
        alsoShows: ['disclosure-triangle'],
        shows:
          'controls that reveal and hide details, as a disclosure triangle or a disclosure button',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/rating-indicators',
      {
        entry: 'rating',
        shows: 'a row of symbols, stars by default, that shows a ranking',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/forms/checks-radios/',
      {
        entry: 'checkbox',
        alsoShows: ['radio-button', 'switch'],
        shows: 'styled checkboxes, radio buttons and switches',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/components/collapse/',
      {
        entry: 'disclosure',
        shows: 'a button that shows and hides a block of content',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/components/list-group/',
      {
        entry: 'list',
        shows: 'a series of items shown one under another',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/components/navs-tabs/',
      {
        entry: 'tabs',
        shows:
          'navigation links set as tabs or pills, and tabs that switch between panes',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/forms/range/',
      {
        entry: 'slider',
        shows: 'a styled range input, a thumb on a track',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/components/placeholders/',
      {
        entry: 'skeleton',
        shows:
          'loading placeholders, or skeleton loaders, in place of content that is still loading',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/utilities/shadows/',
      {
        entry: 'box-shadow',
        shows:
          'utility classes that put a box shadow on an element or take it away',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/layout/grid/',
      {
        entry: 'layout-grid',
        alsoShows: ['twelve-column-grid'],
        shows:
          'a responsive grid that lays out a page in containers, rows and twelve columns',
      },
    ],
    [
      'https://getbootstrap.com/docs/5.3/helpers/vertical-rule/',
      {
        entry: 'divider',
        shows:
          'a thin vertical line that divides content, styled like the hr element',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/dock-menus',
      {
        entry: 'app-shortcut',
        shows:
          "a menu of actions that a secondary click on an app's Dock icon opens",
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/home-screen-quick-actions',
      {
        entry: 'app-shortcut',
        shows:
          "a menu of an app's actions that opens when a person touches and holds its icon",
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/materials',
      {
        entry: 'visual-effect-material',
        shows:
          'a see-through visual effect that sets foreground elements apart from the background, giving depth and layers',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/notifications',
      {
        entry: null,
        alsoShows: ['badge', 'notification-center'],
        shows:
          "a short message from an app that the system shows as a banner, as a badge on the app's icon or in Notification Center's list",
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/path-controls',
      {
        entry: 'path-bar',
        shows:
          'a control that spells out where a chosen file or folder sits in the file system',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/windows',
      {
        entry: 'window',
        shows:
          "the frame of an app's views, which a person can move, size and close",
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/image-views',
      {
        entry: 'image',
        shows:
          'a view that shows one picture, or now and then a run of pictures that animate',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/lists-and-tables',
      {
        entry: 'list',
        alsoShows: ['table', 'data-table'],
        shows:
          'data in rows, in one column or several, which people can select, add to, delete from and reorder',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/pickers',
      {
        entry: 'wheel-picker',
        alsoShows: ['date-picker', 'time-field'],
        shows:
          'scrollable lists of values to choose from, and date pickers that also offer a calendar or a keypad',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/modality',
      {
        entry: 'modal',
        shows:
          'content presented in a mode of its own that blocks the view behind it until the person dismisses it',
      },
    ],
    [
      'https://developer.apple.com/design/human-interface-guidelines/loading',
      {
        entry: null,
        alsoShows: ['skeleton'],
        shows:
          'guidance on loading content: showing something at once, placeholder text and graphics in its place, and progress while people wait',
      },
    ],
    [
      'https://atlassian.design/components/blanket',
      {
        entry: 'scrim',
        shows:
          'a layer laid over the interface behind a part on top of it, a modal dialog for one',
      },
    ],
    [
      'https://atlassian.design/components/dynamic-table',
      {
        entry: 'data-table',
        shows:
          'a table of records that pages, sorts and reorders its rows by itself',
      },
    ],
    [
      'https://atlassian.design/components/table-tree',
      {
        entry: 'tree-grid',
        shows: 'an expandable table that shows nested levels of information',
      },
    ],
    [
      'https://atlassian.design/components/progress-tracker',
      {
        entry: 'steps',
        shows: 'the steps of a journey and how far along it the person is',
      },
    ],
    [
      'https://primer.style/product/components/underline-panels/',
      {
        entry: 'tabs',
        shows:
          'tabbed panels that split related content, switched without leaving the page',
      },
    ],
    [
      'https://primer.style/product/ui-patterns/notification-messaging/',
      {
        entry: null,
        shows:
          'a guide to which message part suits feedback, system updates and other news, with other ways than toast notifications',
      },
    ],
    [
      'https://primer.style/product/ui-patterns/feature-onboarding/',
      {
        entry: 'onboarding',
        alsoShows: ['product-tour'],
        shows:
          'guidance on helping people start with a new feature, with teaching bubbles that point at it in place',
      },
    ],
  ])

/**
 * The entries that were looked for in the whole index of every design system whose index the inventory reads (Material
 * Design, Apple's guidelines, Primer, the Atlassian Design System and Bootstrap: each system with an `inventorySource`),
 * on 2026-12-12: each name of a system's index that could be the thing was read on its page and recorded above, where
 * it leads, or what else the page shows (`alsoShows`). So, for an entry listed here, a system that has no name for it
 * and no page that shows it has no equivalent, and the entry says so (#827). An entry left out says nothing of the
 * systems that have no name for it, since nobody looked: a page of another name may show it ("Checks and radios" shows
 * switches, Primer's "Dialog" a side sheet).
 *
 * {@link systemsWithNoEquivalentOf} of `lib/system-names.ts` reads it, and a test holds it to the readings.
 */
export const ENTRIES_READ_IN_EVERY_SYSTEM: ReadonlySet<string> = new Set([
  'date-picker',
  'disclosure',
  'floating-action-button',
  'rating',
  'skeleton',
  'slider',
  'toast',
])
