import { readFileSync } from 'node:fs'

import { Window } from 'happy-dom'
import ts from 'typescript'
import { expect, test } from 'vitest'
import { z } from 'zod'

import { projectFiles } from '../git-files.ts'
import { mayHold } from '../text-words.ts'

/**
 * What a specimen may show of the world's products. `PRODUCT_GOAL.md` bars every real product name from the site: a
 * specimen is made for it, and its words name no real operating system, device, browser, store, company, service, font
 * or brand. A reader meets those words as text, so this test reads what a reader sees or hears of a specimen (the text
 * of an `.html` specimen, the strings and the text between tags of a `.ts` or `.tsx` one with its data files and
 * `specimens/shared/`, the `aria-label`, `alt`, `title` and `placeholder` of both, the words that a style sheet paints
 * with `content`, and the words of the variants' files) and fails on a name of {@link REAL_NAMES} written as a whole
 * word. What a platform is to the reader is said by its form ("a phone", "the desktop app", "a rounded-square mask",
 * "one browser and another"), never by its maker (`DESIGN.md`, "Specimens").
 *
 * A code comment is no text a reader sees, so it may name a browser engine to say why the code is as it is, and the
 * CSS of a style sheet is no text either (`-webkit-` stays). A name that is also an ordinary word of the interface
 * (`chrome`, `windows`, `stripe`) is read with its capitals, and a name that is the ordinary word everywhere
 * (`zoom`, `linear`, `edge`, `square`) is on the list only in the form that names the product (`Microsoft Edge`). The
 * few places where a name is no real name stand in {@link ALLOWED_WORDS}, each with its reason, and a proof fails on an
 * allowance that no longer finds its words.
 *
 * The parser is the cost of the test (the TypeScript parser reads a module, happy-dom a fragment of markup), so a file
 * is parsed only when its text can hold one of the names ({@link mayHold}). The words are sound because every name is
 * written out in the text of each file that shows it, which the last proof shows name by name.
 */

/** A kind of real name, with the names of it that no specimen shows. */
interface KindOfName {
  /** What the names are, in the words of a failure's message. */
  readonly kind: string
  /** The names, matched as whole words in any capitals, with an `s` allowed after them (`iPhones`). */
  readonly names: readonly string[]
  /**
   * The names that are an ordinary word in lower case (`chrome`, `windows`, `stripe`): matched with their capitals as
   * written here, so the ordinary word does not fail the test and the product does.
   */
  readonly exactCase: readonly string[]
}

/** The real names that no specimen shows, by kind. */
const REAL_NAMES: readonly KindOfName[] = [
  {
    kind: 'operating system or device',
    names: [
      'macOS',
      'Mac OS',
      'OS X',
      'MacBook',
      'iMac',
      'iPhone',
      'iPad',
      'iPadOS',
      'iOS',
      'watchOS',
      'tvOS',
      'visionOS',
      'Apple Watch',
      'Apple Vision',
      'Vision Pro',
      'AirPods',
      'AirDrop',
      'Siri',
      'Touch ID',
      'Face ID',
      'Android',
      'Linux',
      'Ubuntu',
      'Debian',
      'Fedora',
      'ChromeOS',
      'Chrome OS',
      'Windows Phone',
      'Samsung',
      'Huawei',
      'Xiaomi',
      'Microsoft',
      'Google',
    ],
    exactCase: ['Mac', 'Windows', 'Apple'],
  },
  {
    kind: 'browser or engine',
    names: [
      'Safari',
      'Firefox',
      'Google Chrome',
      'Microsoft Edge',
      'Vivaldi',
      'Internet Explorer',
      'Samsung Internet',
    ],
    exactCase: ['Chrome', 'Chromium', 'WebKit', 'Gecko'],
  },
  {
    kind: 'package manager or store',
    names: [
      'Homebrew',
      'brew install',
      'npm',
      'pnpm',
      'App Store',
      'Play Store',
      'Google Play',
      'TestFlight',
      'Microsoft Store',
      'winget',
      'Chocolatey',
      'Flathub',
    ],
    exactCase: [],
  },
  {
    kind: 'toolkit or design system',
    names: [
      'React Native',
      'Jetpack Compose',
      'Jetpack',
      'SwiftUI',
      'UIKit',
      'AppKit',
      'Flutter',
      'Electron',
      'Xamarin',
      'Material Design',
      'Material UI',
      'Human Interface Guidelines',
      'Atlassian',
      'Storybook',
      'Bootstrap',
      'Tailwind',
    ],
    exactCase: ['MUI'],
  },
  {
    kind: 'company, product or service',
    names: [
      'Gmail',
      'iCloud',
      'Figma',
      'GitHub',
      'GitLab',
      'Bitbucket',
      'AWS',
      'Netflix',
      'Spotify',
      'Twitter',
      'Facebook',
      'Instagram',
      'LinkedIn',
      'YouTube',
      'Dropbox',
      'Airbnb',
      'Uber',
      'Shopify',
      'Vercel',
      'OpenAI',
      'ChatGPT',
      'Anthropic',
      'Discord',
      'Adobe',
      'Photoshop',
      'Salesforce',
      'Jira',
      'Trello',
      'Asana',
      'Duolingo',
      'TikTok',
      'WhatsApp',
      'Telegram',
      'Twitch',
      'Reddit',
      'Pinterest',
      'Snapchat',
      'Wikipedia',
      'Tesla',
      'Nike',
      'Adidas',
      'IKEA',
      'Starbucks',
      'Disney',
      'Nvidia',
      'IBM',
      'Nintendo',
      'PlayStation',
      'Xbox',
      'WordPress',
      'Squarespace',
      'Mailchimp',
      'HubSpot',
      'Zendesk',
      'Twilio',
      'Cloudflare',
      'Netlify',
      'Heroku',
      'Supabase',
      'Firebase',
      'MongoDB',
      'Docker',
      'Kubernetes',
      'Xcode',
      'VS Code',
      'Visual Studio',
      'JetBrains',
      'Bing',
      'Yahoo',
      'WeChat',
      'Rakuten',
      'Mercari',
      'Uniqlo',
      'Google Maps',
      'Google Docs',
      'Google Drive',
      'Microsoft Teams',
      'Mozilla',
      'MDN',
      'Nielsen Norman Group',
      'easings.net',
      'apcacontrast.com',
    ],
    exactCase: ['Slack', 'Notion', 'Stripe', 'Amazon', 'Claude', 'Outlook'],
  },
  {
    kind: 'author of a published method',
    names: ['Machado', 'Oliveira', 'Fernandes'],
    exactCase: [],
  },
  {
    kind: 'payment brand',
    names: [
      'PayPal',
      'Mastercard',
      'Amex',
      'American Express',
      'Apple Pay',
      'Google Pay',
      'Venmo',
      'Klarna',
    ],
    exactCase: ['Visa'],
  },
  {
    kind: 'font or foundry',
    names: [
      'Helvetica',
      'Times New Roman',
      'Segoe UI',
      'SF Pro',
      'SF Mono',
      'San Francisco',
      'Roboto',
      'Futura',
      'Gotham',
      'Garamond',
      'Verdana',
      'Tahoma',
      'Calibri',
      'Consolas',
      'Courier New',
      'Comic Sans',
      'Open Sans',
      'Source Sans',
      'Fira Code',
      'JetBrains Mono',
      'IBM Plex',
      'Poppins',
      'Montserrat',
      'Avenir',
      'Proxima Nova',
    ],
    exactCase: ['Arial'],
  },
]

/** The letters, digits and underscore that a name's edge may not touch: a name is found as a whole word only. */
const WORD_EDGE = String.raw`[\p{L}\p{N}_]`

/**
 * Writes a name as the source of a regular expression: its marks stand for themselves, and a space stands for any
 * spacing.
 *
 * @param name - A name of {@link REAL_NAMES}.
 * @returns The source of an expression that matches the name.
 *
 * @example
 * ```ts
 * patternSourceOf('easings.net') // => 'easings\\.net'
 * patternSourceOf('Google Play') // => 'Google\\s+Play'
 * ```
 */
function patternSourceOf(name: string): string {
  return name
    .replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)
    .replaceAll(/\s+/gu, String.raw`\s+`)
}

/** A name as the test reads it: its kind, its words and the expression that finds it in a text. */
interface NameToFind {
  readonly kind: string
  readonly name: string
  readonly pattern: RegExp
}

/**
 * Turns {@link REAL_NAMES} into one expression for each name: a whole word, in any capitals with an `s` allowed after
 * it (`iPhones`) or, for a name of {@link KindOfName.exactCase}, with its capitals and no `s` (`Apples` is a fruit).
 */
const NAMES_TO_FIND: readonly NameToFind[] = REAL_NAMES.flatMap(
  ({ kind, names, exactCase }) => [
    ...names.map((name) => ({
      kind,
      name,
      pattern: new RegExp(
        `(?<!${WORD_EDGE})${patternSourceOf(name)}s?(?!${WORD_EDGE})`,
        'giu',
      ),
    })),
    ...exactCase.map((name) => ({
      kind,
      name,
      pattern: new RegExp(
        `(?<!${WORD_EDGE})${patternSourceOf(name)}(?!${WORD_EDGE})`,
        'gu',
      ),
    })),
  ],
)

/** A block of a module that opens with `/**` and a line that begins with `//`: a docstring and a comment of its own. */
const COMMENT_BLOCK_OR_LINE = /\/\*\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gmu

/**
 * Takes the docstrings and the lines of comment out of a module's text. No string of the project holds a line that
 * begins with `//` or a block that opens with `/**`, and a comment after code on the same line stays in the text.
 *
 * @param text - The text of a module.
 * @returns The text without them.
 *
 * @example
 * ```ts
 * withoutComments('// Safari\nconst a = 1') // => ' \nconst a = 1'
 * ```
 */
function withoutComments(text: string): string {
  return text.replaceAll(COMMENT_BLOCK_OR_LINE, ' ')
}

/**
 * The words of the names that match in any capitals, as a whole word with the `s` that may follow it: what a text holds
 * if it can show one of them ({@link mayHold}).
 */
const ANY_CAPITALS = new RegExp(
  `(?<!${WORD_EDGE})(?:${REAL_NAMES.flatMap(({ names }) => names)
    .map(patternSourceOf)
    .join('|')})s?(?!${WORD_EDGE})`,
  'iu',
)

/**
 * The words of the names that keep their capitals, as a whole word: what a text holds if it can show one of them
 * ({@link mayHold}).
 */
const KEPT_CAPITALS = new RegExp(
  `(?<!${WORD_EDGE})(?:${REAL_NAMES.flatMap(({ exactCase }) => exactCase)
    .map(patternSourceOf)
    .join('|')})(?!${WORD_EDGE})`,
  'u',
)

/**
 * Tells whether a file's text can show a name, so that a file is parsed only when it can. The words are written in the
 * text of every file that shows a name, in the capitals the name is matched with.
 *
 * @param file - The file's path, which tells markup from a module.
 * @param text - The text of a file.
 * @returns Whether the file has to be parsed.
 */
function mayShowAName(file: string, text: string): boolean {
  // The comments of a module are no text a reader sees, and the parser is what a comment would cost
  const words = file.endsWith('.html') ? text : withoutComments(text)
  return mayHold(words, ANY_CAPITALS) || mayHold(words, KEPT_CAPITALS)
}

/** A place where the words of a name are no real name. */
interface AllowedWords {
  /** A file's path, or the beginning of the paths of a folder (`specimens/easing/`). */
  readonly scope: string
  /** The words as written where the name stands. */
  readonly phrase: string
  /** Why the words are no real name. */
  readonly reason: string
}

/**
 * The words that hold a name of the list and are no real name: an ordinary word at the start of a sentence, which the
 * capitals cannot tell from the product, the credit that a name of a variant's idea owes, or the source of a name that
 * an exhibition shows beside it (a name is a word that a source holds: `PRODUCT_GOAL.md`). Each is a decision of its own
 * and carries its reason.
 */
const ALLOWED_WORDS: readonly AllowedWords[] = [
  {
    scope: 'specimens/app-silhouette/four-outlines.html',
    phrase: 'Chrome is the single pieces',
    reason:
      'The ordinary word chrome (the frame of an app: its bars and controls) at the start of a sentence.',
  },
  {
    scope: 'variants/',
    phrase: 'laststance/mui-storybook',
    reason:
      "The credit of a variant made from a design seen in the owner's own repository, which is named by its address.",
  },
  {
    scope: 'specimens/exhibitions/easing/',
    phrase: 'MDN',
    reason:
      'The label of the source that holds the name of a curve and its numbers, which the exhibition shows beside the curve.',
  },
  {
    scope: 'specimens/exhibitions/easing/',
    phrase: 'easings.net',
    reason:
      'The label of the source that holds the name of a curve and its numbers, which the exhibition shows beside the curve.',
  },
]

/** The attributes whose value a reader sees or hears: a name, a label, a description or a hint. */
const SHOWN_ATTRIBUTES = new Set([
  'aria-label',
  'aria-description',
  'aria-roledescription',
  'aria-valuetext',
  'aria-placeholder',
  'alt',
  'title',
  'placeholder',
  'value',
  'label',
])

/** The elements whose text is code, which a reader never sees as words. */
const CODE_ELEMENTS = new Set(['style', 'script'])

/** Reads markup as a browser does, and runs none of it. */
const PARSING_WINDOW = new Window()

/** A string of a rule's `content` property, which a style sheet paints as text. */
const CSS_CONTENT = /content\s*:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/gu

/** A reference to an attribute in a style sheet (`attr(data-state)`), whose value a rule paints as text. */
const CSS_ATTR = /attr\(\s*([\w-]+)\s*\)/gu

/** A comment of a style sheet, which a template string of a module may hold. */
const CSS_COMMENT = /\/\*[\s\S]*?\*\//gu

/**
 * Lists what a reader sees or hears of a fragment of markup: its text (not the text of a `<style>` or a `<script>`),
 * the attributes of {@link SHOWN_ATTRIBUTES}, the strings that its style sheet paints with `content`, and the
 * attributes that a rule reads with `attr()`.
 *
 * @param markup - The text of a static specimen (`.html`).
 * @returns The shown strings, in the order of the document: the painted ones first.
 *
 * @example
 * ```ts
 * shownInMarkup('<button aria-label="Get it">Go</button>') // => ['Get it', 'Go']
 * ```
 */
function shownInMarkup(markup: string): string[] {
  const document = new PARSING_WINDOW.DOMParser().parseFromString(
    markup,
    'text/html',
  )
  const css = [...document.querySelectorAll('style')]
    .map((style) => style.textContent)
    .join('\n')
  const paintedAttributes = new Set(
    [...css.matchAll(CSS_ATTR)].map((match) => match[1] ?? ''),
  )
  const painted = [...css.matchAll(CSS_CONTENT)].map((match) =>
    (match[1] ?? '').slice(1, -1),
  )
  // The value of each attribute that a reader sees or hears, or that a rule paints
  const attributes = [...document.querySelectorAll('*')]
    .filter((element) => !CODE_ELEMENTS.has(element.localName))
    .flatMap((element) =>
      [...element.attributes]
        .filter(
          (attribute) =>
            SHOWN_ATTRIBUTES.has(attribute.name) ||
            paintedAttributes.has(attribute.name),
        )
        .map((attribute) => attribute.value ?? ''),
    )
  // The text of the document, but not what a style sheet or a script holds
  const texts: string[] = []
  const walker = document.createTreeWalker(
    document.documentElement,
    PARSING_WINDOW.NodeFilter.SHOW_TEXT,
  )
  // Each run of text, one after the other
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    // A run inside a style sheet or a script is code
    if (!CODE_ELEMENTS.has(node.parentElement?.localName ?? '')) {
      texts.push(node.textContent ?? '')
    }
  }
  return [...painted, ...attributes, ...texts]
}

/** The JSX attributes whose value is a list of class names, which a reader never sees as words. */
const CLASS_ATTRIBUTES = new Set(['className', 'class'])

/**
 * Tells whether a node of a module is read by a machine and never seen as words: the module specifiers of an import or
 * an export, and the list of class names of a JSX element.
 *
 * @param node - A node of the code.
 * @returns Whether the node and what it holds are left out.
 */
function isForTheMachine(node: ts.Node): boolean {
  return (
    ts.isImportDeclaration(node) ||
    ts.isExportDeclaration(node) ||
    (ts.isJsxAttribute(node) && CLASS_ATTRIBUTES.has(node.name.getText()))
  )
}

/**
 * Gives the words of a node that holds some: a string, a piece of a template, or the text between JSX tags.
 *
 * @param node - A node of the code.
 * @returns The words, or `undefined` for any other node.
 */
function textOfNode(node: ts.Node): string | undefined {
  // A string literal, and a template with no substitution
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text
  }
  // A piece of a template with substitutions
  if (
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  ) {
    return node.text
  }
  return ts.isJsxText(node) ? node.text : undefined
}

/**
 * Lists the strings of a module that a reader may see or hear: the string literals, the pieces of a template and the
 * text between JSX tags, without the module specifiers of an import or an export, the class names of a JSX element and
 * the comments of the CSS that a template may hold. A comment of the code is no node of it, so it is left out.
 *
 * @param file - The file's path, which tells a `.tsx` module from a `.ts` one.
 * @param text - The file's text.
 * @returns The strings, in the order of the code.
 *
 * @example
 * ```ts
 * shownInModule('x.tsx', "// Safari\nexport const a = <b aria-label='Get it'>Go</b>") // => ['Get it', 'Go']
 * ```
 */
function shownInModule(file: string, text: string): string[] {
  const code = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const shown: string[] = []
  /**
   * Collects the strings of a node and of what it holds.
   *
   * @param node - A node of the code.
   */
  const visit = (node: ts.Node): void => {
    // What the style sheet or the loader reads holds no word a reader sees
    if (isForTheMachine(node)) {
      return
    }
    const words = textOfNode(node)
    // A string, a piece of a template or a run of JSX text
    if (words !== undefined) {
      shown.push(words.replaceAll(CSS_COMMENT, ' '))
    }
    ts.forEachChild(node, visit)
  }
  visit(code)
  return shown
}

/** What a variant's file says in words: the title, the line that says why it is kept and the credit. */
const VARIANT_WORDS = z.object({
  title: z.string(),
  keptBecause: z.string(),
  credit: z.string(),
})

/**
 * Lists the words of a variant's file that a reader sees: its title, the line that says why it is kept and its credit.
 *
 * @param text - The file's JSON.
 * @returns The three strings.
 * @throws When the file is no variant's: it lacks one of the three.
 *
 * @example
 * ```ts
 * shownInVariant('{"title":"A","keptBecause":"B","credit":"C","id":"x"}') // => ['A', 'B', 'C']
 * ```
 */
function shownInVariant(text: string): string[] {
  const { title, keptBecause, credit } = VARIANT_WORDS.parse(JSON.parse(text))
  return [title, keptBecause, credit]
}

/**
 * Lists what a reader sees or hears of a file of a specimen or of a variant.
 *
 * @param file - The file's path from the project's root: `.html`, `.ts`, `.tsx` or a variant's `.json`.
 * @param text - The file's text.
 * @returns The shown strings.
 */
function shownIn(file: string, text: string): string[] {
  // A fragment of markup
  if (file.endsWith('.html')) {
    return shownInMarkup(text)
  }
  // A variant's data
  if (file.endsWith('.json')) {
    return shownInVariant(text)
  }
  return shownInModule(file, text)
}

/**
 * Takes the words that {@link ALLOWED_WORDS} allows in a file out of a shown string.
 *
 * @param file - The file's path.
 * @param shown - A string a reader sees.
 * @returns The string without the allowed words of the file.
 */
function withoutAllowedWords(file: string, shown: string): string {
  return ALLOWED_WORDS.filter(({ scope }) => file.startsWith(scope)).reduce(
    (rest, { phrase }) => rest.replaceAll(phrase, ' '),
    shown,
  )
}

/**
 * Finds the real names in a file of a specimen or of a variant.
 *
 * @param file - The file's path from the project's root: `.html`, `.ts`, `.tsx` or a variant's `.json`.
 * @param text - The file's text.
 * @returns One line for each name found, naming the file, the kind, the name and the words around it. None for a file
 *   that shows no name, and none for a file whose text holds no word of the list (it is not parsed).
 *
 * @example
 * ```ts
 * realNamesIn('specimens/hero/x.html', '<a>Download for macOS</a>') // => ['specimens/hero/x.html: operating system or device "macOS" in "Download for macOS"']
 * ```
 */
function realNamesIn(file: string, text: string): string[] {
  // A text that holds no word of the list shows none, and is never parsed
  if (!mayShowAName(file, text)) {
    return []
  }
  return shownIn(file, text).flatMap((raw) => {
    const words = withoutAllowedWords(file, raw).replaceAll(/\s+/gu, ' ')
    const matches = NAMES_TO_FIND.flatMap(({ kind, name, pattern }) =>
      [...words.matchAll(pattern)].map((found) => ({
        kind,
        name,
        start: found.index,
        end: found.index + found[0].length,
      })),
    )
    return (
      matches
        // A name inside a longer name found at the same place is one finding (Google in Google Play)
        .filter(
          (match) =>
            !matches.some(
              (other) =>
                other.start <= match.start &&
                other.end >= match.end &&
                other.end - other.start > match.end - match.start,
            ),
        )
        .toSorted((first, second) => first.start - second.start)
        .map((match) => {
          const around = words.slice(
            Math.max(0, match.start - 24),
            match.end + 24,
          )
          return `${file}: ${match.kind} "${match.name}" in "${around.trim()}"`
        })
    )
  })
}

/** A file of a specimen's markup or code, or of a variant's data. */
const SHOWN_FILE =
  /^(?:specimens\/[^/]+\/.+\.(?:html|tsx?)|variants\/[^/]+\/[^/]+\.json)$/u

/** A file that is a test, or a declaration of types, which no reader sees. */
const NOT_SHOWN = /(?:\.test\.tsx?|\.d\.ts)$/u

/**
 * Lists the files whose words a reader sees: every specimen's markup and code (not a test, not a declaration of types,
 * and none of the files at the top of `specimens/`, which are the machinery that runs a specimen) and every variant's
 * file.
 *
 * @returns The files' paths from the project's root, sorted.
 */
function shownFiles(): string[] {
  return projectFiles().filter(
    (file) => SHOWN_FILE.test(file) && !NOT_SHOWN.test(file),
  )
}

test('shows no real operating system, device, browser, store, toolkit, company, service, font or brand in any specimen or variant file', () => {
  // Arrange
  const files = shownFiles()

  // Act
  const found = files.flatMap((file) =>
    realNamesIn(file, readFileSync(file, 'utf8')),
  )

  // Assert
  expect(found).toEqual([])
})

test('keeps every allowance of words, each still written in a file of its scope', () => {
  // Arrange
  const files = shownFiles()

  // Act
  const unused = ALLOWED_WORDS.filter(
    ({ scope, phrase }) =>
      !files
        .filter((file) => file.startsWith(scope))
        .some((file) =>
          shownIn(file, readFileSync(file, 'utf8')).some((shown) =>
            shown.includes(phrase),
          ),
        ),
  ).map(({ scope, phrase }) => `${scope}: ${phrase}`)

  // Assert
  expect(unused).toEqual([])
})

test('finds a name in the text of a fragment of markup, in its attributes and in the words its style sheet paints', () => {
  // Arrange
  const inText = '<a href="#top">Download for macOS</a>'
  const inAttributes =
    '<button aria-label="Open in Safari" title="Get it on Google Play">Go</button><img alt="A Windows laptop" src="x.svg"><input placeholder="Search Gmail">'
  const inContent =
    '<style>.badge::after { content: "On the App Store"; }</style><p class="badge"></p>'
  const inPaintedAttribute =
    '<style>.tag::before { content: attr(data-store); }</style><span class="tag" data-store="Play Store"></span>'

  // Act
  const found = {
    inText: realNamesIn('specimens/x/a.html', inText),
    inAttributes: realNamesIn('specimens/x/a.html', inAttributes),
    inContent: realNamesIn('specimens/x/a.html', inContent),
    inPaintedAttribute: realNamesIn('specimens/x/a.html', inPaintedAttribute),
  }

  // Assert
  expect(found).toEqual({
    inText: [
      'specimens/x/a.html: operating system or device "macOS" in "Download for macOS"',
    ],
    inAttributes: [
      'specimens/x/a.html: browser or engine "Safari" in "Open in Safari"',
      'specimens/x/a.html: package manager or store "Google Play" in "Get it on Google Play"',
      'specimens/x/a.html: operating system or device "Windows" in "A Windows laptop"',
      'specimens/x/a.html: company, product or service "Gmail" in "Search Gmail"',
    ],
    inContent: [
      'specimens/x/a.html: package manager or store "App Store" in "On the App Store"',
    ],
    inPaintedAttribute: [
      'specimens/x/a.html: package manager or store "Play Store" in "Play Store"',
    ],
  })
})

test('finds a name in the strings and the text between tags of a module, and not in its comments, class names or import paths', () => {
  // Arrange
  const inString = "export const LABEL = 'Download for Windows'"
  const inTemplate = 'export const note = (n: number) => `${n} files on iPhone`'
  const inJsxText = 'export const A = () => <b>Chrome and Firefox differ</b>'
  const inJsxAttribute =
    'export const A = () => <input aria-label="Search Gmail" />'
  const inDataFile =
    "export const SAMPLE = { store: 'Google Play', note: 'Cards' }"
  const notShown = `// Safari and Firefox disagree here
/** Chromium draws it with -webkit- rules. */
import { chromeLauncher } from 'macos-launcher'
export const A = () => <b className="windows chrome mac-os">Ready</b>
export const RULES = \`/* Safari draws this */ .a { -webkit-appearance: none; }\``

  // Act
  const found = {
    inString: realNamesIn('specimens/x/data.ts', inString),
    inTemplate: realNamesIn('specimens/x/data.ts', inTemplate),
    inJsxText: realNamesIn('specimens/x/A.tsx', inJsxText),
    inJsxAttribute: realNamesIn('specimens/x/A.tsx', inJsxAttribute),
    inDataFile: realNamesIn('specimens/shared/data.ts', inDataFile),
    notShown: realNamesIn('specimens/x/A.tsx', notShown),
  }

  // Assert
  expect(found).toEqual({
    inString: [
      'specimens/x/data.ts: operating system or device "Windows" in "Download for Windows"',
    ],
    inTemplate: [
      'specimens/x/data.ts: operating system or device "iPhone" in "files on iPhone"',
    ],
    inJsxText: [
      'specimens/x/A.tsx: browser or engine "Chrome" in "Chrome and Firefox differ"',
      'specimens/x/A.tsx: browser or engine "Firefox" in "Chrome and Firefox differ"',
    ],
    inJsxAttribute: [
      'specimens/x/A.tsx: company, product or service "Gmail" in "Search Gmail"',
    ],
    inDataFile: [
      'specimens/shared/data.ts: package manager or store "Google Play" in "Google Play"',
    ],
    notShown: [],
  })
})

test('finds the authors of a published simulation named in the note of a colour specimen, so that the method is said without its authors', () => {
  // Arrange
  const withAuthors =
    '<p class="note">Simulated with the matrices of Machado, Oliveira and Fernandes (2009) at full severity.</p>'
  const withoutAuthors =
    '<p class="note">Simulated with a published physiologically-based model of colour-vision deficiency (2009) at full severity.</p>'

  // Act
  const found = {
    withAuthors: realNamesIn('specimens/x/a.html', withAuthors),
    withoutAuthors: realNamesIn('specimens/x/a.html', withoutAuthors),
  }

  // Assert
  expect(found).toEqual({
    withAuthors: [
      'specimens/x/a.html: author of a published method "Machado" in "ed with the matrices of Machado, Oliveira and Fernandes"',
      'specimens/x/a.html: author of a published method "Oliveira" in "he matrices of Machado, Oliveira and Fernandes (2009) at"',
      'specimens/x/a.html: author of a published method "Fernandes" in "f Machado, Oliveira and Fernandes (2009) at full severity"',
    ],
    withoutAuthors: [],
  })
})

test('finds a name in the title, the reason and the credit of a variant', () => {
  // Arrange
  const inTitle =
    '{"id": "x--y", "title": "Linux card", "keptBecause": "A card", "credit": "Made for this site"}'
  const inReason =
    '{"id": "x--y", "title": "A card", "keptBecause": "Seen on Android first", "credit": "Made for this site"}'
  const inCredit =
    '{"id": "x--y", "title": "A card", "keptBecause": "A card", "credit": "From a page on Notion"}'
  const clean =
    '{"id": "x--y", "title": "A card", "keptBecause": "A card", "credit": "Made for this site"}'

  // Act
  const found = {
    inTitle: realNamesIn('variants/x/x--y.json', inTitle),
    inReason: realNamesIn('variants/x/x--y.json', inReason),
    inCredit: realNamesIn('variants/x/x--y.json', inCredit),
    clean: realNamesIn('variants/x/x--y.json', clean),
  }

  // Assert
  expect(found).toEqual({
    inTitle: [
      'variants/x/x--y.json: operating system or device "Linux" in "Linux card"',
    ],
    inReason: [
      'variants/x/x--y.json: operating system or device "Android" in "Seen on Android first"',
    ],
    inCredit: [
      'variants/x/x--y.json: company, product or service "Notion" in "From a page on Notion"',
    ],
    clean: [],
  })
})

test('reads the ordinary words, the names of the entry itself and the allowed words as no real name', () => {
  // Arrange
  const ordinary =
    '<p>Liquid chrome on a stripe of windows, the zoom of a linear edge. A fruit stand: Apples, pears.</p><style>.a { -webkit-box-shadow: none; }</style>'
  const allowed = '<p>Chrome is the single pieces.</p>'
  const allowedElsewhere = '<p>Chrome is the single pieces.</p>'
  const credit = JSON.stringify({
    id: 'x--y',
    title: 'A',
    keptBecause: 'B',
    credit: 'From a design seen in a story in laststance/mui-storybook',
  })

  // Act
  const found = {
    ordinary: realNamesIn('specimens/x/a.html', ordinary),
    allowed: realNamesIn(
      'specimens/app-silhouette/four-outlines.html',
      allowed,
    ),
    allowedElsewhere: realNamesIn('specimens/x/a.html', allowedElsewhere),
    credit: realNamesIn('variants/x/x--y.json', credit),
  }

  // Assert
  expect(found).toEqual({
    ordinary: [],
    allowed: [],
    allowedElsewhere: [
      'specimens/x/a.html: browser or engine "Chrome" in "Chrome is the single pieces."',
    ],
    credit: [],
  })
})

test('holds each name in the words that decide whether a file is parsed: in any capitals, or in the capitals it keeps', () => {
  // Arrange
  const anyCapitals = REAL_NAMES.flatMap(({ names }) => names)
  const keptCapitals = REAL_NAMES.flatMap(({ exactCase }) => exactCase)

  // Act
  const missed = [
    ...anyCapitals.filter(
      (name) =>
        !mayShowAName('x.tsx', `const a = '${name}'`) ||
        !mayShowAName('x.tsx', `const a = '${name.toLowerCase()}'`) ||
        !mayShowAName('x.tsx', `const a = '${name.toUpperCase()}s'`) ||
        !mayShowAName('x.html', `<p>${name}</p>`),
    ),
    ...keptCapitals.filter(
      (name) =>
        !mayShowAName('x.tsx', `const a = '${name}'`) ||
        !mayShowAName('x.html', `<p>${name}</p>`),
    ),
  ]

  // Assert
  expect(missed).toEqual([])
})

test('leaves a file unparsed when it holds a name only in part of a word, in other capitals than the name keeps, or in a comment of a module', () => {
  // Arrange
  const partOfAWord = "const a = 'a machine of binding laws, Applesauce'"
  const otherCapitals = "const a = 'A MAC address, the windows of a frame'"
  const docstring = "/** Safari draws it. */\nconst a = 'Plain'"
  const commentLine = "  // Firefox leaves it\nconst a = 'Plain'"
  const markupComment = '<!-- Safari --><p>Plain</p>'

  // Act
  const parsed = {
    partOfAWord: mayShowAName('x.ts', partOfAWord),
    otherCapitals: mayShowAName('x.ts', otherCapitals),
    docstring: mayShowAName('x.ts', docstring),
    commentLine: mayShowAName('x.ts', commentLine),
    markupComment: mayShowAName('x.html', markupComment),
  }

  // Assert
  expect(parsed).toEqual({
    partOfAWord: false,
    otherCapitals: false,
    docstring: false,
    commentLine: false,
    markupComment: true,
  })
})
