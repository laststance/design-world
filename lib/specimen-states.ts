/**
 * The states every specimen can start in: its overlay (drawer, panel or dialog) open, or nothing open. A variant's
 * file names one as its `stillState` (the state its still shows), and a specimen page's address can force one
 * (`?state=closed`). The variant schema and the specimen page read the same list, so that a variant file cannot name
 * a state no specimen starts in.
 */
export const SPECIMEN_STATES = ['open', 'closed'] as const

/** A state a specimen can start in. */
export type SpecimenState = (typeof SPECIMEN_STATES)[number]
