/** The ids of the two billing periods. */
export type PeriodId = 'yearly' | 'monthly'

/** One plan card: the period it stands for and the words and price it shows. */
export interface Period {
  /** The period's id. */
  readonly id: PeriodId
  /** The word on the card's top line. */
  readonly label: string
  /** What the reader is charged each time, in cents. */
  readonly cents: number
  /** The word after the price: what the charge covers. */
  readonly unit: 'year' | 'month'
}

/** The price of the made-up plan, in cents: a month of months costs more than a year. */
const MONTHLY_CENTS = 950

/** The price of a year of the made-up plan, in cents. */
const YEARLY_CENTS = 8400

/** The two cards, yearly first, since it is the one chosen before the reader has done anything. */
export const PERIODS: readonly Period[] = [
  { id: 'yearly', label: 'Yearly', cents: YEARLY_CENTS, unit: 'year' },
  { id: 'monthly', label: 'Monthly', cents: MONTHLY_CENTS, unit: 'month' },
]

/**
 * Writes an amount of cents as dollars: whole dollars without cents, anything else with two digits.
 *
 * @param cents - The amount, in cents.
 * @returns The amount, such as `$84` or `$9.50`.
 *
 * @example
 * ```ts
 * formatMoney(8400) // => '$84'
 * formatMoney(950) // => '$9.50'
 * ```
 */
export function formatMoney(cents: number): string {
  const dollars = cents / 100
  return Number.isInteger(dollars)
    ? `$${String(dollars)}`
    : `$${dollars.toFixed(2)}`
}

/**
 * Works out how much of a year of months the yearly price saves, as a whole percent. It is computed from the two prices,
 * so the badge can never disagree with the cards beside it.
 *
 * @returns The saving, such as 26.
 *
 * @example
 * ```ts
 * savingPercent() // => 26
 * ```
 */
export function savingPercent(): number {
  const yearOfMonths = MONTHLY_CENTS * 12
  return Math.round(((yearOfMonths - YEARLY_CENTS) / yearOfMonths) * 100)
}

/**
 * Writes the small line under a card's price, which states what the other way of paying would amount to, so that the
 * reader needs no arithmetic: a month's share of the year, or a year of months.
 *
 * @param period - The card.
 * @returns The line.
 *
 * @example
 * ```ts
 * equivalentLine('yearly') // => '$7 a month, billed yearly'
 * equivalentLine('monthly') // => '$114 a year, billed monthly'
 * ```
 */
export function equivalentLine(period: PeriodId): string {
  // The yearly card shows a month's share, the monthly card a year of months
  return period === 'yearly'
    ? `${formatMoney(YEARLY_CENTS / 12)} a month, billed yearly`
    : `${formatMoney(MONTHLY_CENTS * 12)} a year, billed monthly`
}

/**
 * Finds a period by its id.
 *
 * @param id - The period's id.
 * @returns The period.
 *
 * @example
 * ```ts
 * periodOf('monthly').cents // => 950
 * ```
 */
export function periodOf(id: PeriodId): Period {
  return PERIODS.find((period) => period.id === id) ?? FIRST_PERIOD
}

/** The yearly card, which stands in if an id were ever unknown: it keeps {@link periodOf} total without an assertion. */
const FIRST_PERIOD: Period = {
  id: 'yearly',
  label: 'Yearly',
  cents: YEARLY_CENTS,
  unit: 'year',
}

/** Where the payment stands: not started, under way, or done. */
type Phase = 'idle' | 'paying' | 'paid'

/** What the sheet remembers. */
interface BillingState {
  /** The card that is chosen. */
  readonly period: PeriodId
  /** Where the payment stands. */
  readonly phase: Phase
}

/** What can happen to the sheet, as the reducer {@link billingReducer} takes it. */
type BillingEvent =
  | { readonly type: 'choose'; readonly period: PeriodId }
  | { readonly type: 'pay' }
  | { readonly type: 'finish' }

/**
 * Gives the state the sheet starts in: the yearly card chosen, nothing paid.
 *
 * @returns The state.
 *
 * @example
 * ```ts
 * initialBilling() // => { period: 'yearly', phase: 'idle' }
 * ```
 */
export function initialBilling(): BillingState {
  return { period: 'yearly', phase: 'idle' }
}

/**
 * Works out the state after something happens to the sheet. Choosing a card changes the amount on the button and starts
 * a new payment; pressing the button starts the work once, and a press while it runs does nothing; finishing ends it.
 *
 * The sheet calls it for every press and for the end of the stand-in work.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * billingReducer(initialBilling(), { type: 'choose', period: 'monthly' }).period // => 'monthly'
 * ```
 */
export function billingReducer(
  state: BillingState,
  event: BillingEvent,
): BillingState {
  // Each kind of event has its own rule
  switch (event.type) {
    case 'choose':
      // A payment under way keeps its card, and a finished one starts again with the new card
      return state.phase === 'paying'
        ? state
        : { period: event.period, phase: 'idle' }
    case 'pay':
      return state.phase === 'idle' ? { ...state, phase: 'paying' } : state
    case 'finish':
      return state.phase === 'paying' ? { ...state, phase: 'paid' } : state
  }
}

/**
 * Writes the words of the pay button: what it does and what it charges, then what is under way, then what is done.
 *
 * @param state - The sheet's state.
 * @returns The words.
 *
 * @example
 * ```ts
 * payWords({ period: 'yearly', phase: 'idle' }) // => 'Upgrade and pay $84'
 * ```
 */
export function payWords(state: BillingState): string {
  // A payment under way says so
  if (state.phase === 'paying') {
    return 'Processing'
  }
  // A finished one says what it did
  if (state.phase === 'paid') {
    return 'Upgraded'
  }
  return `Upgrade and pay ${formatMoney(periodOf(state.period).cents)}`
}

/** One group of what the plan holds: a heading and its features. */
interface FeatureGroup {
  /** The group's heading. */
  readonly title: string
  /** The features, each one line. */
  readonly features: readonly string[]
}

/** What the made-up plan holds, in three groups: made up for this site, with no feature of a real product. */
export const FEATURE_GROUPS: readonly FeatureGroup[] = [
  {
    title: 'Sharing',
    features: [
      'Share a plot with up to ten people',
      'Shared shopping lists',
      'Comments on any note',
      'Guest links that expire',
    ],
  },
  {
    title: 'Planning',
    features: [
      'Frost alerts for your area',
      'Succession planting planner',
      'Seed stock tracking',
      'Yearly harvest report',
      'Custom plot colours',
    ],
  },
  {
    title: 'Keeping',
    features: [
      'Notes kept for ten years',
      'Export every plot as a file',
      'Photos on every note',
    ],
  },
]
