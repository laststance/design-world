/** One destination in the bar's dropdown: its name and one line that says what is there. */
interface Destination {
  /** The id the link's address and its key use. */
  readonly id: string
  /** The destination's name, the link's words. */
  readonly title: string
  /** One line about what the reader finds there. */
  readonly text: string
}

/** The four destinations under "Product", each with its own line, as a made-up build tool would list them. */
export const PRODUCT_DESTINATIONS: readonly Destination[] = [
  {
    id: 'build',
    title: 'Build',
    text: 'Compile a project in the background and keep the output tidy.',
  },
  {
    id: 'watch',
    title: 'Watch',
    text: 'Rebuild on every save and show only what changed.',
  },
  {
    id: 'cache',
    title: 'Cache',
    text: 'Reuse the work of earlier builds across your machines.',
  },
  {
    id: 'report',
    title: 'Report',
    text: 'Collect the timings into one page the whole team can read.',
  },
]

/** The plain links of the bar, after the dropdown. */
export const PLAIN_LINKS: readonly string[] = ['Learn', 'Pricing', 'Careers']
