import type { LanguageCode } from './filter-fields.ts'

/** One invented post of the sample board the specimen searches. */
export interface Post {
  /** The post's id, unique on the board. */
  readonly id: string
  /** The account that wrote it, without the `@`. */
  readonly author: string
  /** The account it replies to, without the `@`; `null` for a post that replies to none. */
  readonly replyTo: string | null
  /** The accounts it names, without the `@`. */
  readonly mentions: readonly string[]
  /** The tags it carries, without the `#`. */
  readonly tags: readonly string[]
  /** What it says. */
  readonly text: string
  /** The day it was posted, `YYYY-MM-DD`. */
  readonly day: string
  /** The language it is written in. */
  readonly language: LanguageCode
  /** How many replies it has. */
  readonly replies: number
  /** How many likes it has. */
  readonly likes: number
  /** How many times it was shared. */
  readonly shares: number
}

/**
 * Makes a post from its facts, so that the board below reads as a table. Every post on the board is made up for this
 * site: no real account, product or text stands in it.
 *
 * @param facts - The post's facts in the order the board lists them.
 * @returns The post.
 */
function post(
  ...facts: [
    id: string,
    day: string,
    author: string,
    language: LanguageCode,
    tags: string[],
    text: string,
    counts: [replies: number, likes: number, shares: number],
    links?: { replyTo?: string; mentions?: string[] },
  ]
): Post {
  const [id, day, author, language, tags, text, counts, links] = facts
  return {
    id,
    day,
    author,
    language,
    tags,
    text,
    replies: counts[0],
    likes: counts[1],
    shares: counts[2],
    replyTo: links?.replyTo ?? null,
    mentions: links?.mentions ?? [],
  }
}

/**
 * The forty invented posts the specimen searches, newest first. They talk about interface design, in English (thirty),
 * Japanese (five) and Spanish (five), and stand in memory: nothing is fetched.
 */
export const POSTS: readonly Post[] = [
  post(
    'p01',
    '2026-11-24',
    'fay',
    'en',
    ['motion', 'a11y'],
    'Reduced motion should not mean no motion. Fade instead of slide, and keep the focus ring where it was.',
    [6, 33, 5],
  ),
  post(
    'p02',
    '2026-11-02',
    'eli',
    'en',
    ['forms'],
    'Error text goes next to the field, in words. A red border alone is not a message.',
    [14, 61, 20],
  ),
  post(
    'p03',
    '2026-10-19',
    'ana',
    'en',
    ['system', 'a11y'],
    "Design system note: the focus ring of a link is two pixels wide, and the button's ring is three.",
    [5, 27, 4],
  ),
  post(
    'p04',
    '2026-10-05',
    'dee',
    'es',
    ['a11y'],
    'El anillo de foco debe verse igual en el botón y en el enlace.',
    [2, 9, 1],
    { replyTo: 'ana' },
  ),
  post(
    'p05',
    '2026-09-21',
    'bo',
    'en',
    ['layout'],
    'A drawer keeps the page behind it alive. A modal asks the reader to stop. Choose on purpose.',
    [8, 44, 11],
    { mentions: ['cy'] },
  ),
  post(
    'p06',
    '2026-09-08',
    'cy',
    'en',
    ['dark', 'color'],
    'Dark mode is not inverted light mode. Check the contrast of every border again.',
    [11, 52, 14],
  ),
  post(
    'p07',
    '2026-08-27',
    'fay',
    'ja',
    ['a11y'],
    'フォーカスリングは、ボタンにもリンクにも同じものを使います。',
    [1, 18, 2],
  ),
  post(
    'p08',
    '2026-08-14',
    'ana',
    'en',
    ['system'],
    'Our design system has one rule for empty states: say what to do next, then show one button.',
    [9, 36, 7],
  ),
  post(
    'p09',
    '2026-07-30',
    'eli',
    'en',
    ['tables'],
    'A table with no rows should say why it is empty and how to fill it.',
    [3, 21, 3],
    { replyTo: 'bo' },
  ),
  post(
    'p10',
    '2026-07-12',
    'bo',
    'en',
    ['mobile'],
    'On a phone every control needs a target of 44 pixels, links and buttons included.',
    [16, 70, 26],
    { mentions: ['ana'] },
  ),
  post(
    'p11',
    '2026-06-25',
    'dee',
    'en',
    ['search', 'forms'],
    'The best advanced search shows its query as text, so people can copy it and learn the syntax.',
    [22, 95, 31],
  ),
  post(
    'p12',
    '2026-06-09',
    'cy',
    'en',
    ['motion'],
    'Ease out for things that arrive, ease in for things that leave. Keep it under 300 milliseconds.',
    [4, 29, 6],
  ),
  post(
    'p13',
    '2026-05-28',
    'ana',
    'en',
    ['system', 'a11y', 'focus'],
    'Focus ring or outline? Pick one, then use it on every button, link and field in the design system.',
    [13, 58, 17],
  ),
  post(
    'p14',
    '2026-05-11',
    'fay',
    'es',
    ['system'],
    'Un buen sistema de diseño empieza por los botones y los enlaces.',
    [2, 14, 3],
  ),
  post(
    'p15',
    '2026-04-30',
    'eli',
    'en',
    ['forms', 'mobile'],
    'Use the right keyboard on a phone: numbers for counts, email for addresses.',
    [7, 33, 8],
    { mentions: ['bo'] },
  ),
  post(
    'p16',
    '2026-04-17',
    'bo',
    'en',
    ['modal', 'a11y'],
    'A modal must trap focus, return it on close, and close with Escape. The focus ring should be easy to see.',
    [10, 47, 9],
  ),
  post(
    'p17',
    '2026-04-02',
    'dee',
    'en',
    ['layout'],
    'A sidebar and a top bar can share one design system if they share spacing.',
    [1, 12, 0],
  ),
  post(
    'p18',
    '2026-03-19',
    'cy',
    'ja',
    ['dark'],
    'デザインシステムの色は、暗い背景でもコントラストを確かめる。',
    [0, 8, 1],
  ),
  post(
    'p19',
    '2026-03-05',
    'ana',
    'en',
    ['system', 'forms'],
    'Design system tip: put the label above the field, never inside it.',
    [6, 30, 5],
  ),
  post(
    'p20',
    '2026-02-21',
    'fay',
    'en',
    ['type'],
    'Line length matters more than font choice. Keep body text near sixty characters.',
    [5, 25, 5],
  ),
  post(
    'p21',
    '2026-02-09',
    'eli',
    'en',
    ['search'],
    'Search results should show why they matched. Mark the words that were found.',
    [18, 83, 24],
    { mentions: ['dee'] },
  ),
  post(
    'p22',
    '2026-02-02',
    'ana',
    'en',
    ['a11y', 'modal'],
    'In the design system the modal moves focus in, and its focus ring is thick enough to see on a dark scrim.',
    [4, 23, 4],
  ),
  post(
    'p23',
    '2026-01-26',
    'bo',
    'en',
    ['a11y'],
    'A link that looks like a button still needs the focus ring of a link.',
    [3, 19, 2],
    { replyTo: 'ana', mentions: ['cy'] },
  ),
  post(
    'p24',
    '2026-01-14',
    'ana',
    'en',
    ['system', 'focus', 'a11y'],
    "Shipped: the design system focus ring now follows each button's radius.",
    [8, 41, 10],
  ),
  post(
    'p25',
    '2026-01-05',
    'dee',
    'es',
    ['dark'],
    'El modo oscuro necesita contraste suficiente en cada borde.',
    [1, 6, 0],
  ),
  post(
    'p26',
    '2025-12-18',
    'ana',
    'en',
    ['system', 'focus'],
    'Before the new year: the design system focus ring, button and link all pass contrast.',
    [9, 37, 8],
  ),
  post(
    'p27',
    '2025-12-03',
    'cy',
    'en',
    ['tables'],
    'Sortable columns say their order in words as well as with an arrow.',
    [4, 20, 3],
  ),
  post(
    'p28',
    '2025-11-20',
    'fay',
    'en',
    ['layout', 'mobile'],
    'Bento grids fall apart on a phone unless every tile has a minimum height.',
    [12, 54, 15],
  ),
  post(
    'p29',
    '2025-11-06',
    'eli',
    'ja',
    ['tables'],
    '表の列見出しは、並べ替えの状態を言葉でも伝える。',
    [0, 5, 0],
  ),
  post(
    'p30',
    '2025-10-24',
    'bo',
    'en',
    ['motion', 'a11y'],
    'Parallax makes some readers sick. Offer a calm version and respect the setting.',
    [17, 66, 22],
  ),
  post(
    'p31',
    '2025-10-09',
    'dee',
    'en',
    ['forms'],
    'Do not clear a form because of one error. Keep what was typed.',
    [25, 110, 38],
  ),
  post(
    'p32',
    '2025-09-26',
    'cy',
    'en',
    ['system'],
    'A design system without a changelog is a rumour.',
    [6, 28, 6],
  ),
  post(
    'p33',
    '2025-08-30',
    'bo',
    'es',
    ['forms'],
    'Probé el formulario con el teclado y nada se perdió.',
    [3, 11, 1],
  ),
  post(
    'p34',
    '2025-08-18',
    'fay',
    'ja',
    ['empty'],
    '空の状態には、次にできることを一つ置く。',
    [0, 7, 1],
  ),
  post(
    'p35',
    '2025-08-04',
    'eli',
    'es',
    ['tables'],
    'Una tabla sin resultados debe decir qué hacer a continuación.',
    [2, 10, 2],
  ),
  post(
    'p36',
    '2025-07-22',
    'dee',
    'en',
    ['type'],
    'Two weights and three sizes are enough to start a type scale.',
    [8, 39, 9],
  ),
  post(
    'p37',
    '2025-07-10',
    'cy',
    'en',
    ['color'],
    'Pick one accent colour and let everything else stay quiet.',
    [5, 26, 4],
  ),
  post(
    'p38',
    '2025-06-27',
    'ana',
    'en',
    ['search'],
    'People do not know your search syntax. Show examples under the field.',
    [10, 49, 12],
    { replyTo: 'dee' },
  ),
  post(
    'p39',
    '2025-06-13',
    'bo',
    'en',
    ['layout'],
    'Cards need a clear edge: a border, a shadow, or a change of background, not all three.',
    [7, 31, 6],
  ),
  post(
    'p40',
    '2025-06-01',
    'fay',
    'ja',
    ['forms'],
    '必須ではない欄には、必須ではないと書く。',
    [1, 9, 0],
  ),
]
