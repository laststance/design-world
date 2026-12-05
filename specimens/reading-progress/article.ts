/** One block of the made-up page the combo specimen reads. */
export interface ArticleBlock {
  /** The block's name, which the gem's accessible name uses. */
  readonly title: string
  /** What the block holds: a paragraph, a list or a table. */
  readonly kind: 'paragraph' | 'route' | 'list' | 'table'
  /** The text of a paragraph, or the lines of a list. */
  readonly lines: readonly string[]
}

/** The five blocks of the page "How a returned book finds its shelf", written for this site. */
export const ARTICLE_BLOCKS: readonly ArticleBlock[] = [
  {
    title: 'Introduction',
    kind: 'paragraph',
    lines: [
      'A returned book passes four stations before it is back on a shelf. Knowing what each one looks at tells you where to search when a book goes missing.',
    ],
  },
  {
    title: 'Route diagram',
    kind: 'route',
    lines: ['Drop box', 'Sorting', 'Check', 'Cart', 'Shelf'],
  },
  {
    title: 'The four stations',
    kind: 'list',
    lines: [
      'Sorting reads the barcode and picks a bin.',
      'Check looks at the cover and the pages.',
      'Cart groups books by floor.',
      'Shelf puts each book where its call number says.',
    ],
  },
  {
    title: 'Where a failure shows up',
    kind: 'table',
    lines: [
      'Sorting|Barcode|Unknown book',
      'Check|Condition|Held for repair',
      'Cart|Floor label|Wrong floor',
      'Shelf|Call number|Misplaced',
    ],
  },
  {
    title: 'Summary',
    kind: 'paragraph',
    lines: [
      'Read the stations in order. A book that stopped early is found by the station before the one that never saw it.',
    ],
  },
]
