import type { ResourceKind } from './resource-model.ts'

/** One result of a source in the add popover. */
interface SourceResult {
  /** The result's id. */
  readonly id: string
  /** Its name. */
  readonly title: string
  /** Its kind. */
  readonly kind: ResourceKind
}

/** A place the add popover can take resources from. */
interface ResourceSource {
  /** The source's id. */
  readonly id: string
  /** Its name in the popover's list. */
  readonly label: string
  /** What it offers. */
  readonly results: readonly SourceResult[]
}

/** The three made-up sources of the add popover. */
export const SOURCES: readonly ResourceSource[] = [
  {
    id: 'open',
    label: 'Pages open now',
    results: [
      { id: 'o1', title: 'Harbour tide chart', kind: 'Web page' },
      { id: 'o2', title: 'Ferry timetable', kind: 'Web page' },
      { id: 'o3', title: 'Weather outlook', kind: 'Web page' },
    ],
  },
  {
    id: 'saved',
    label: 'Saved pages',
    results: [
      { id: 's1', title: 'Hand-lettering basics', kind: 'Web page' },
      { id: 's2', title: 'Poster size guide', kind: 'Document' },
    ],
  },
  {
    id: 'files',
    label: 'Files',
    results: [
      { id: 'f1', title: 'Spring price list', kind: 'Spreadsheet' },
      { id: 'f2', title: 'Shop floor sketch', kind: 'Drawing' },
      { id: 'f3', title: 'Opening hours', kind: 'Note' },
    ],
  },
]
