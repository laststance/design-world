/** The kinds of file the sample list holds, in the order the Kind pop-up lists them. */
export const KINDS = [
  'Document',
  'Spreadsheet',
  'Slides',
  'Image',
  'Archive',
] as const

/** The states of work a sample file can be in, in the order the Status pop-up lists them. */
export const STATUSES = ['Draft', 'In review', 'Published'] as const

/** One made-up file of the list the rules filter: neutral sample content, naming no person and no product. */
export interface SampleDocument {
  /** The file's id, unique in the list. */
  readonly id: string
  /** The file's name, as its result row shows it. */
  readonly name: string
  /** What kind of file it is. */
  readonly kind: (typeof KINDS)[number]
  /** Where the file stands. */
  readonly status: (typeof STATUSES)[number]
  /** The file's size in kilobytes. */
  readonly sizeKb: number
  /** How many days ago the file was last edited. */
  readonly daysSinceEdit: number
  /** The labels on the file; none for most of the archives. */
  readonly tags: readonly string[]
}

/**
 * The files the rules filter. Fourteen is enough for every rule of the examples to keep some files out and, for the
 * "No match" example, all of them, and few enough to read at a glance.
 *
 * The specimen filters it on every change of a rule ({@link filterDocuments}) and lists what stays.
 */
export const DOCUMENTS: readonly SampleDocument[] = [
  {
    id: 'quarterly-report',
    name: 'Quarterly report',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 48,
    daysSinceEdit: 2,
    tags: ['planning'],
  },
  {
    id: 'annual-report',
    name: 'Annual report',
    kind: 'Document',
    status: 'Published',
    sizeKb: 310,
    daysSinceEdit: 120,
    tags: ['finance'],
  },
  {
    id: 'report-outline',
    name: 'Report outline',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 6,
    daysSinceEdit: 1,
    tags: ['planning', 'urgent'],
  },
  {
    id: 'budget-sheet',
    name: 'Budget sheet',
    kind: 'Spreadsheet',
    status: 'In review',
    sizeKb: 120,
    daysSinceEdit: 9,
    tags: ['finance', 'urgent'],
  },
  {
    id: 'expense-sheet',
    name: 'Expense sheet',
    kind: 'Spreadsheet',
    status: 'Published',
    sizeKb: 85,
    daysSinceEdit: 30,
    tags: ['finance'],
  },
  {
    id: 'launch-slides',
    name: 'Launch slides',
    kind: 'Slides',
    status: 'In review',
    sizeKb: 2400,
    daysSinceEdit: 6,
    tags: ['design', 'urgent'],
  },
  {
    id: 'training-slides',
    name: 'Training slides',
    kind: 'Slides',
    status: 'Published',
    sizeKb: 5100,
    daysSinceEdit: 75,
    tags: ['people'],
  },
  {
    id: 'site-photos',
    name: 'Site photos',
    kind: 'Image',
    status: 'Published',
    sizeKb: 8200,
    daysSinceEdit: 14,
    tags: ['design'],
  },
  {
    id: 'banner-drafts',
    name: 'Banner drafts',
    kind: 'Image',
    status: 'Draft',
    sizeKb: 640,
    daysSinceEdit: 3,
    tags: ['design', 'urgent'],
  },
  {
    id: 'team-handbook',
    name: 'Team handbook',
    kind: 'Document',
    status: 'Published',
    sizeKb: 220,
    daysSinceEdit: 45,
    tags: ['people'],
  },
  {
    id: 'backup-archive',
    name: 'Backup archive',
    kind: 'Archive',
    status: 'Published',
    sizeKb: 52000,
    daysSinceEdit: 200,
    tags: [],
  },
  {
    id: 'old-exports',
    name: 'Old exports',
    kind: 'Archive',
    status: 'Draft',
    sizeKb: 15800,
    daysSinceEdit: 365,
    tags: ['archive'],
  },
  {
    id: 'meeting-notes',
    name: 'Meeting notes',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 9,
    daysSinceEdit: 0,
    tags: [],
  },
  {
    id: 'release-notes',
    name: 'Release notes',
    kind: 'Document',
    status: 'In review',
    sizeKb: 22,
    daysSinceEdit: 3,
    tags: ['urgent'],
  },
]
