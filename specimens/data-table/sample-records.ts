/** The statuses a file of the sample table can have, in the order a file moves through them. */
export const STATUSES = ['Draft', 'In review', 'Published'] as const

/** One status of a file. */
export type Status = (typeof STATUSES)[number]

/** One row of the sample table: a file of the fake application, with no real product, person or company in it. */
export interface FileRecord {
  /** The file's id, unique in the list and the key of its row. */
  readonly id: string
  /** The file's name, which is also the row's header cell. */
  readonly name: string
  /** What kind of file it is. */
  readonly kind: 'Document' | 'Spreadsheet' | 'Slides' | 'Checklist'
  /** Where the file stands. */
  readonly status: Status
  /** The file's size in kilobytes: a number, so that a sort by size compares values and not letters. */
  readonly sizeKb: number
  /** The day the file was last edited, as `YYYY-MM-DD`. */
  readonly modified: string
  /** Whether the file is locked: its row cannot be selected, and it says so in words. */
  readonly locked: boolean
}

/**
 * The thirty files the table lists. Names, sizes and days are made up for this site. Two files are locked, one of them
 * on the first page so that a disabled row is on the screen at once. No two files share a name, a size or a day, so
 * a sort by one of those columns has one right order.
 */
export const SAMPLE_RECORDS: readonly FileRecord[] = [
  {
    id: 'sales-forecast',
    name: 'Sales forecast',
    kind: 'Spreadsheet',
    status: 'In review',
    sizeKb: 720,
    modified: '2026-03-18',
    locked: false,
  },
  {
    id: 'launch-checklist',
    name: 'Launch checklist',
    kind: 'Checklist',
    status: 'Published',
    sizeKb: 31,
    modified: '2026-03-30',
    locked: false,
  },
  {
    id: 'pricing-table',
    name: 'Pricing table',
    kind: 'Spreadsheet',
    status: 'Draft',
    sizeKb: 150,
    modified: '2026-04-19',
    locked: false,
  },
  {
    id: 'onboarding-guide',
    name: 'Onboarding guide',
    kind: 'Document',
    status: 'In review',
    sizeKb: 860,
    modified: '2026-03-03',
    locked: false,
  },
  {
    id: 'support-playbook',
    name: 'Support playbook',
    kind: 'Document',
    status: 'Published',
    sizeKb: 380,
    modified: '2026-02-21',
    locked: false,
  },
  {
    id: 'monthly-report',
    name: 'Monthly report',
    kind: 'Spreadsheet',
    status: 'Published',
    sizeKb: 420,
    modified: '2026-04-01',
    locked: false,
  },
  {
    id: 'weekly-update',
    name: 'Weekly update',
    kind: 'Slides',
    status: 'Published',
    sizeKb: 2100,
    modified: '2026-04-14',
    locked: false,
  },
  {
    id: 'hiring-plan',
    name: 'Hiring plan',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 72,
    modified: '2026-04-11',
    locked: false,
  },
  {
    id: 'brand-guidelines',
    name: 'Brand guidelines',
    kind: 'Document',
    status: 'Published',
    sizeKb: 2400,
    modified: '2026-01-18',
    locked: true,
  },
  {
    id: 'annual-budget',
    name: 'Annual budget',
    kind: 'Spreadsheet',
    status: 'Published',
    sizeKb: 640,
    modified: '2026-02-03',
    locked: false,
  },
  {
    id: 'meeting-agenda',
    name: 'Meeting agenda',
    kind: 'Document',
    status: 'Published',
    sizeKb: 18,
    modified: '2026-04-15',
    locked: false,
  },
  {
    id: 'interview-notes',
    name: 'Interview notes',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 48,
    modified: '2026-04-08',
    locked: false,
  },
  {
    id: 'style-guide',
    name: 'Style guide',
    kind: 'Document',
    status: 'Published',
    sizeKb: 1900,
    modified: '2026-02-08',
    locked: false,
  },
  {
    id: 'campaign-brief',
    name: 'Campaign brief',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 96,
    modified: '2026-03-22',
    locked: false,
  },
  {
    id: 'design-review',
    name: 'Design review',
    kind: 'Slides',
    status: 'In review',
    sizeKb: 5200,
    modified: '2026-03-14',
    locked: false,
  },
  {
    id: 'user-interviews',
    name: 'User interviews',
    kind: 'Slides',
    status: 'In review',
    sizeKb: 4600,
    modified: '2026-03-05',
    locked: false,
  },
  {
    id: 'customer-survey',
    name: 'Customer survey',
    kind: 'Spreadsheet',
    status: 'In review',
    sizeKb: 310,
    modified: '2026-03-09',
    locked: false,
  },
  {
    id: 'security-audit',
    name: 'Security audit',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 1100,
    modified: '2026-04-21',
    locked: true,
  },
  {
    id: 'quarterly-plan',
    name: 'Quarterly plan',
    kind: 'Document',
    status: 'Draft',
    sizeKb: 110,
    modified: '2026-02-14',
    locked: false,
  },
  {
    id: 'team-handbook',
    name: 'Team handbook',
    kind: 'Document',
    status: 'Published',
    sizeKb: 2800,
    modified: '2026-01-05',
    locked: false,
  },
  {
    id: 'event-checklist',
    name: 'Event checklist',
    kind: 'Checklist',
    status: 'Draft',
    sizeKb: 24,
    modified: '2026-04-02',
    locked: false,
  },
  {
    id: 'expense-report',
    name: 'Expense report',
    kind: 'Spreadsheet',
    status: 'Published',
    sizeKb: 180,
    modified: '2026-02-27',
    locked: false,
  },
  {
    id: 'safety-checklist',
    name: 'Safety checklist',
    kind: 'Checklist',
    status: 'Published',
    sizeKb: 28,
    modified: '2026-01-12',
    locked: false,
  },
  {
    id: 'release-notes',
    name: 'Release notes',
    kind: 'Document',
    status: 'In review',
    sizeKb: 64,
    modified: '2026-04-17',
    locked: false,
  },
  {
    id: 'travel-policy',
    name: 'Travel policy',
    kind: 'Document',
    status: 'Published',
    sizeKb: 90,
    modified: '2026-01-22',
    locked: false,
  },
  {
    id: 'workshop-plan',
    name: 'Workshop plan',
    kind: 'Checklist',
    status: 'In review',
    sizeKb: 42,
    modified: '2026-04-09',
    locked: false,
  },
  {
    id: 'training-deck',
    name: 'Training deck',
    kind: 'Slides',
    status: 'Draft',
    sizeKb: 7400,
    modified: '2026-04-12',
    locked: false,
  },
  {
    id: 'research-summary',
    name: 'Research summary',
    kind: 'Document',
    status: 'Published',
    sizeKb: 530,
    modified: '2026-01-29',
    locked: false,
  },
  {
    id: 'vendor-list',
    name: 'Vendor list',
    kind: 'Spreadsheet',
    status: 'Draft',
    sizeKb: 210,
    modified: '2026-04-05',
    locked: false,
  },
  {
    id: 'product-roadmap',
    name: 'Product roadmap',
    kind: 'Slides',
    status: 'In review',
    sizeKb: 3800,
    modified: '2026-03-27',
    locked: false,
  },
]
