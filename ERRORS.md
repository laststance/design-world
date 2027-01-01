# Errors

Every command that loads the configuration (`pnpm dev`, `pnpm build`, `pnpm check` and the rest) has the catalog read
each file under `content/` and `variants/`. The command fails when one of them is wrong. It lists every problem at
once, one on a line:

```text
The content has 2 problems:
- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: no entry "modl" exists: an entry id is the name of its file under content/atlas/<area>/. (DW1208)
- variants/drawer/drawer--dimmed.json, id: is "drawer--overlay", but the file is named "drawer--dimmed.json". (DW1302)
ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1208, ERRORS.md#dw1302
```

A line names the file, the key in it, what is wrong with the value that caused it, and what to do. It ends with the
problem's code. The command ends with status 1 and writes the list to standard error. Blume prints it inside a message
of its own (`Failed to load config`): the lines above are the ones to read.

A code never changes and never gets a second meaning. `lib/content-problems.ts` holds the live codes
(`CONTENT_PROBLEMS`) and the retired ones (`RETIRED_CONTENT_PROBLEMS`). A retired code belonged to a rule that no
longer exists (drafts, the owner's reviews, source files, the review helper). It has no heading here, and no new
problem takes its number. `errors-document.test.ts` fails when this document and the live codes differ.

## A file that cannot be read

### DW1001

**A file or a folder of the content is a link.**

What the site publishes is a file of the project. A symbolic link would publish a file of the machine that builds the
site in its place, or let the recording of the specimens write over one. Put the file itself there.

### DW1002

**The frontmatter of a page is not YAML.**

The lines between the two `---` at the top of the page could not be parsed. The message quotes the parser, which names
the line. The usual causes are a colon in a value that is not quoted, a tab used to indent, and a quote left open.

### DW1003

**A variant file is not JSON.**

A file `variants/<entry-id>/<variant-id>.json` could not be parsed. The message quotes the parser. The usual causes are
a comma after the last key, a comment, and single quotes.

## A key or a value

### DW1101

**A key is missing.**

The file lacks a key that its schema requires (`lib/schemas.ts`). The message says what belongs there: `expected
string`, or the values to choose from. Add the key. An entry needs `area`, `otherNames`, `describedAs`, `describedAsJa`,
`usedFor`, `checks` and `read`. A variant file needs every key of `VARIANT` except `position`, `chosen`, `sourceHash`,
`siteKinds`, `areaCover` and `areaCrop`. Its `added` is the day the file first entered `main` (`TZ=JST-9 git log
--diff-filter=A --follow --format=%cd --date=short-local -- <file>`, the day in Japan time; today for a new file), and a
decision's `date` the day it was published: the indexes list the newest first, so neither can be left out.

### DW1102

**A file has a key it cannot have.**

The schemas are strict, so that a misspelt key is found and not passed over. Correct the spelling or remove the key. A
key that is new on purpose is declared in `lib/schemas.ts` first.

### DW1103

**A value does not fit its key.**

The message quotes the value (its first 80 characters) and then says what the schema expects: another type, one of a
list of values, a longer or a shorter list, a full web address, a text of one line. Two examples: a phrase of
`describedAsJa` must hold hiragana, katakana or a kanji, and `specimen` must be a path such as `drawer/Push.tsx` or
`badge/dot.html`, with lowercase folders.

### DW1104

**A check is written twice.**

The `checks` of an entry or of a decision are sentences that are true or false of the result. The page knows each one
by its words, so each is written once. Remove the one the key names:
`checks[3]` is the fourth.

### DW1106

**A variant id does not start with its entry id.**

A variant id is its entry's id, two hyphens and a slug of its own: `drawer--overlay`. The message quotes both the id
and the entry. Correct the one that is wrong.

### DW1107

**A variant that is no trial says whether it was chosen.**

`chosen` records which variant of a trial was picked. A variant with an `origin` of `found` or `original` has nothing
to record. Remove `chosen`, or correct `origin`.

### DW1108

**A find or a trial lacks the hash of its source.**

A variant with an `origin` of `found` came from a capture, and one with an `origin` of `trial` from a session. Neither
is in the repository, so the variant names it by `sourceHash`: the SHA-256 of that file, 64 characters of 0-9 and a-f,
and never its name, its path or anything taken from it. Add the hash, or correct `origin`.

### DW1109

**A variant made for this site has the hash of a source.**

A variant whose `origin` is `original` came from no capture and no session. Remove `sourceHash`, or correct `origin`.

## Entries

### DW1112

**The Used for of an entry breaks its writing rule.**

An entry's `usedFor` says where the thing is usually used and the job it does there (feedback, choice, navigation,
waiting and so on), in the site's own words. It has 2 to 4 sentences and 200 to 400 characters, and it never holds the
word the site retired on 2026-12-05 outside the entry's own `title` or `otherNames` (the message names it as the text
writes it). The message says which of the three rules the text breaks, and a text can break more than one. Rewrite the
text. A missing key is `DW1101`.

### DW1201

**An entry is not at `content/atlas/<area>/<entry-id>.mdx`.**

A page with `type: term` is an entry, and an entry's address comes from its file. The folder is one of the fourteen
areas (`AREA_IDS` in `lib/schemas.ts`), and the file's name is the entry id: lowercase words joined by single hyphens,
starting with a letter, and never `index`. Move or rename the file, or take `type: term` off a page that is no entry.

### DW1202

**An entry names another area than its folder.**

The `area` key and the folder both say where the entry belongs. Move the file, or correct `area`.

### DW1203

**A page whose address comes from its file sets a slug.**

An entry's address and a decision's come from where their files are. A `slug` would move the page away from the
address the catalog gives it, and from every link to it. Remove it.

### DW1204

**The search keywords of an entry differ from the derived ones.**

`search.keywords` are the words derived from `otherNames`, `kinds`, `namesJa`, `describedAs` and `describedAsJa`. The message gives the
whole list. Run `pnpm keywords:fix`, which writes the list into every entry that differs, or paste the list in.

### DW1205

**Two entries have one id.**

An entry id is the name of its file. Variants and near entries refer to an entry by it, so it is unique across the
areas. Rename one of the two files.

### DW1206

**Two entries have one title.**

The Markdown copy of a page finds its entry by the title. Give one of the two another title.

### DW1207

**An entry names itself as a near entry.**

`notTheSameAs` lists the other entries that readers confuse with this one. Name another entry, or remove the line.

### DW1208

**A near entry does not exist.**

The `entry` of a line of `notTheSameAs` is the id of another entry: the name of its file under
`content/atlas/<area>/`. Correct the id, or write that entry first.

### DW1209

**An other name of an entry is the name of another entry.**

The A to Z index lists every title and every other name, so a name that is another entry's title, in any letters,
spaces or hyphens or as its plural, would lead a reader to two entries. A name leads to one entry. Read the sources: if the name belongs to the
other entry, remove it from `otherNames`, and where readers confuse the two, add a line for that entry under
`notTheSameAs`.

### DW1210

**Two entries hold one other name or kind.**

The A to Z index lists every other name and every kind as a pointer to its entry, so a name that two entries hold, in
any letters, spaces or hyphens or as its plural, leads a reader to both ("Label" of Form label and of Tag). A name leads to one entry. Read
the two entries' sources: keep the name on the entry whose sources call the thing by it, remove it from the other's
`otherNames` or `kinds`, and where readers confuse the two, add a line for the first under the other's `notTheSameAs`.

### DW1211

**A kind of an entry is the name of another entry.**

A kind points to its entry in the A to Z index, so a kind that is another entry's title, in any letters, spaces or
hyphens or as its plural, would lead a reader to two entries. Remove it from `kinds`, and where readers confuse the two entries, add a line
for the other under `notTheSameAs`.

## Variants

### DW1301

**A variant file is not at `variants/<entry-id>/<variant-id>.json`.**

Each variant has a file of its own, in the folder of its entry. Move the file there.

### DW1302

**A variant id differs from its file name.**

The file's name without `.json` and the `id` key both name the variant. Rename the file, or correct `id`.

### DW1303

**A variant names another entry than its folder.**

The folder and the `entry` key both name the variant's entry. Move the file, or correct `entry`.

### DW1304

**The entry of a variant does not exist.**

`entry` is the id of an entry: the name of its file under `content/atlas/<area>/`. Correct it, or write that entry
first.

### DW1305

**Two variants of an entry claim one position.**

`position` puts an entry's variants in order: 1 comes first, and the stage opens on the first one. Give each variant a
place of its own, or leave `position` out: the variants without one follow the others by title.

### DW1308

**The specimen file of a variant does not exist.**

The `specimen` key of a variant file names a file under `specimens/` that is not there. Write the path from
`specimens/`, such as `drawer/Overlay.tsx` or `badge/dot.html`, or add the file. A `.tsx` file is a React component. An
`.html` file is a fragment of markup with an optional `<style>` block and no script.

### DW1309

**The added day of a variant is not a day its file could have entered main.**

`added` is the day the variant's file first entered `main` (`DW1101`), and the Variants index lists the newest first. A
file copied from another variant keeps that file's day and lands in the middle of the list, and a day in the future
holds a tile at the top until that day. So a file on `main` names the day its file first entered it, following a move to
another entry as `git log --follow` does; a file that is not on `main` yet names today, the day it enters `main` if it
is merged now. Every day is read in Japan time (UTC+9, the zone of every commit of `main` before the merge queue, which
dates its commits in UTC), so that a pull request, its merge group and `main` agree on the day. The catalog cannot see
git's history, so the unit test `scripts/content/check-variant-days.test.ts` reports this code: CI's `Unit tests` check out the
whole history (`fetch-depth: 0`), and a shallow clone fails the test rather than pass it. A pull request that waits past
midnight in Japan before it merges writes the day again: the merge queue's run checks the day on which the group becomes
`main`. A group made in the last minutes before midnight and checked after it fails once; queue it again with the new
day.

## Pages

### DW1401

**An index page the site links to is missing.**

The top bar and the lists link to the index of the Atlas (`content/atlas/index.mdx`) and to the index of each area
that holds an entry (`content/atlas/<area>/index.mdx`). Copy the index page of another area and change its area.

### DW1403

**A page in the Atlas is no entry.**

Every page in the Atlas's folders but the indexes is an entry. Without `type: term` its keys are not checked, and Blume
would publish the page as it is. Add `type: term` and the entry's keys, or move the page out of `content/atlas/`.

### DW1405

**A page says it is a draft.**

A page has `draft: true`. Blume leaves such a page out of the build, and the site would link to a page that is not
there. The site has no drafts: what is written is published at once. Remove the `draft` key from the page's
frontmatter, or take the page out of `content/` until it is ready.

## Decisions

### DW1601

**A decision is not at `content/decisions/<slug>.mdx`.**

A page with `type: decision` is a decision, and its address comes from its file: it stands in `content/decisions/`
itself, and its name is the decision's id, lowercase words joined by single hyphens, starting with a letter and never
`index`. Move or rename the file, or take `type: decision` off a page that is no decision.

### DW1602

**A decision names a variant that does not exist.**

Under `variants`, `id` is the id of a variant: the name of its file under `variants/<entry-id>/`, without `.json`.
Correct the id, or write the variant first.

### DW1603

**A decision names a variant twice.**

A decision compares two or three variants, each once. Name another variant in the place the key points at, or remove
the line.

### DW1605

**A page in the decisions' folder is no decision.**

Every page in `content/decisions/` but its index is a decision. Without `type: decision` its keys are not checked. Add
`type: decision` and the decision's keys, or move the page elsewhere.

### DW1606

**Two decisions have one title.**

The Markdown copy of a decision's page finds its decision by the title. Give one of the two another title.

## Systems

### DW1701

**A system is not at `content/systems/<slug>.mdx`.**

A page with `type: system` is a system, and its address comes from its file: it stands in `content/systems/` itself, and
its name is the system's id, lowercase words joined by single hyphens, starting with a letter and never `index`. Move or
rename the file, or take `type: system` off a page that is no system.

### DW1702

**A page in the systems' folder is no system.**

Every page in `content/systems/` but its index is a system. Without `type: system` its keys are not checked. Add
`type: system` and the system's keys, or move the page elsewhere.

### DW1703

**Two systems have one title.**

The Markdown copy of a system's page finds its system by the title. Give one of the two another title.

## Galleries and picks

### DW1801

**A pick is not at `content/galleries/picks/<slug>.mdx`.**

A page with `type: pick` is a pick, and its address comes from its file: it stands in `content/galleries/picks/`
itself, and its name is the pick's slug, lowercase words joined by single hyphens, starting with a letter and never
`index`. Move or rename the file, or take `type: pick` off a page that is no pick.

### DW1802

**The galleries are not on `content/galleries/index.mdx`.**

A page with `type: galleries` lists the galleries of the site, and there is one such page: `content/galleries/index.mdx`,
the Galleries page at `/galleries`. Move the page there, or take `type: galleries` off a page that lists none.

### DW1803

**Two galleries have one id or one name.**

A pick names a gallery by its id, and the Galleries page shows each gallery by its name. Give one of the two galleries
another id, or another name.

### DW1804

**A pick names a gallery that does not exist.**

Under `findIn`, `gallery` is the id of a gallery on the Galleries page (`content/galleries/index.mdx`, under
`galleries`). Correct the id, or add the gallery to the page first.

### DW1805

**An address of a pick is not on its gallery's site.**

A pick sends the reader to the gallery or to one of the gallery's own pages for that kind of screen. The `url` of a line
of `findIn` has to be on the same site as the `url` of the gallery it names under `gallery`. Correct the address, or
name the gallery whose site it is on.

### DW1806

**Two picks have one title.**

The Markdown copy of a pick's page finds its pick by the title. Give one of the two another title.

### DW1807

**A page in the galleries' folder is no galleries page and no pick.**

Every page in `content/galleries/` is the Galleries page (`type: galleries`) or a pick (`type: pick`). Without a type
its keys are not checked. Add `type: galleries` or `type: pick` and the keys of that type, or move the page elsewhere.

### DW1808

**A pick gives one address twice.**

A pick lists each address once, under `findIn`. Remove the line that repeats an address, or give it the address of
another page of the gallery.

## Exhibitions

### DW1901

**An exhibition is not at `content/exhibitions/<slug>.mdx`.**

A page with `type: exhibition` is an exhibition, and its address comes from its file: it stands in
`content/exhibitions/` itself, and its name is the exhibition's slug, lowercase words joined by single hyphens, starting
with a letter and never `index`. Move or rename the file, or take `type: exhibition` off a page that is no exhibition.

### DW1902

**A page in the exhibitions' folder is no exhibition.**

Every page in `content/exhibitions/` but its index is an exhibition. Without `type: exhibition` its keys are not
checked. Add `type: exhibition` and the exhibition's keys, or move the page elsewhere.

### DW1903

**Two exhibitions have one title.**

The Markdown copy of an exhibition's page finds its exhibition by the title. Give one of the two another title.

### DW1904

**An exhibition names an entry that does not exist.**

Under `entries`, each item is the id of an entry of the Atlas: the name of its file under `content/atlas/<area>/`,
without `.mdx`. Correct the id, or write the entry first. An exhibition names each entry once.

### DW1905

**A piece id does not start with its exhibition, or two pieces share it.**

A piece's `id` is its exhibition's slug, two hyphens and a slug of its own (`liquid-glass-layer-by-layer--layers`), and
no two pieces of the site have one id: the page addresses a piece by it, and the body of the exhibition places it with
`<ExhibitionPiece id="…" />`. Rename the piece.

### DW1906

**The specimen file of a piece does not exist.**

A piece's `specimen` is the path of a React file under `specimens/`, such as `exhibitions/easing/Curves.tsx`, whose
default export runs the piece on the page. Write the file, or correct the path.

### DW1907

**The index page of the exhibitions is missing.**

The top bar links to `/exhibitions` while the site holds an exhibition, and that page is `content/exhibitions/index.mdx`,
with the body `<ExhibitionsIndex />`. Copy the index page of the exhibitions from the repository and keep its body.

## The changelog

`CHANGELOG.md` at the project's root is read the same way, by the same commands, and a mistake in it fails them with
a line of its own: the file, the line (`line 14`) and the code. Its format is in the file's own opening lines, and
`pnpm changelog:draft` prints a section of the next version that follows it.

### DW2201

**A line of CHANGELOG.md is not in the format of a version.**

After the opening lines, the file holds versions, each under a heading `## v1 (2026-12-06)` (the first, oldest version
is `## Baseline (2026-12-03)`) with the fields and lists of the format. The message names the line and what the
format wants there: a heading, a field, a list line such as `- components: 12`, or a blank line. Correct the line, or
take it out.

### DW2202

**A version of CHANGELOG.md lacks a field or a section, or has one twice.**

A version has the fields Commit, Entries, Variants, Areas and Findings (with the four reviews under it), then the
sections `### Entries by area` and `### Names added`, each once. Write the one the message names, once, or remove the
second.

### DW2203

**A number or a date of CHANGELOG.md is not valid.**

A date is a day of the calendar in the form `2026-12-06`. A commit is 7 to 40 characters of 0-9 and a-f. Entries,
variants and findings are whole numbers (a review that has not run says `not run` where it would give a number), and
`Areas` is two numbers with `of` between them, the first not above the second.

### DW2204

**The versions of CHANGELOG.md are repeated or out of order.**

The versions stand newest first: `v2` above `v1`, `v1` above `Baseline`, and no version twice. A later version has
the same day or a later one, never an earlier one. The Baseline is the oldest, so it is the last.

### DW2205

**A version of CHANGELOG.md names an area that does not exist, or one twice.**

A list line starts with an area's id: one of the fourteen the Atlas has (`AREA_IDS`, `components` and the rest), each
at most once in a list. Correct the id, or merge the two lines.

### DW2206

**The numbers of a version of CHANGELOG.md do not add up.**

The entries by area must add up to `Entries`, `Areas` counts the areas that have an entry, and the names added in an
area cannot be more than the area's entries, nor stand twice. Count again from the catalog: `pnpm changelog:draft`
does.

## The site's words

The words of the site follow three rules (`DESIGN.md`, "The site's words"): a title is in sentence case, a text holds the
straight marks of quotation, and a sentence of the site's own is in British spelling. `pnpm writing:fix` writes the fix
of all three into the files; it names every text it could not write, and the author writes those by hand.

### DW3101

**A title is not in sentence case.**

The title of an entry, a decision, a pick and an exhibition starts with a capital and has no other capital in it, unless
a word is an initialism (`CSS`, `HUD`), holds a digit (`Y2K`), holds a capital after its first letter (`iOS`) or is part
of a proper name. The message gives the title to write: `Bar chart` for `Bar Chart`, `Hide-on-scroll header` for
`Hide-on-Scroll Header`. A colon starts no sentence, so `Easing drawn: twelve curves` is right. A proper name (a person,
a product, a design language) that a source writes with capitals goes into `PROPER_NAMES` in `lib/writing-rules.ts`, with
the reason it is one. A common noun never does: the case of a common noun is no part of the name a source holds.

### DW3102

**A text holds a curly quotation mark.**

Every text of a page and of a variant file, the phrases a searcher types and the body of a page included, holds the
straight marks: `'` for `’` and `‘`, `"` for `“` and `”`. The search keeps `person's` as one word and splits `person’s`
at the mark, and a keyboard gives only the straight one. The message names the key (the body's line for a body) and the
first mark found. Code, in a fence or between backticks in a body, is left as written.

### DW3103

**A sentence of the site's own has an American spelling.**

The site's own sentences (the definition, Used for, the checks, what to look for in a source, a variant's reason and the
body of a page) are in British spelling: `colour`, `centre`, `grey`, `behaviour`, `labelled`. The message names the word
to write. What keeps the spelling of its source is left alone: a title, an other name, a source's title and its
publisher, a CSS name with hyphens (`accent-color`, `prefers-color-scheme`, `color-mix()`), a term between double
quotes, code, an address, and the page's own title and other names where a sentence repeats them. The verbs ending in
`-ize` are British too, and are not flagged. A word the list in `lib/writing-rules.ts` lacks is added there, with its
British form.

## Japanese names

An entry may hold the names that Japanese pages write for it, in `namesJa`: each a `name` and the `url` of a Japanese
page that holds it. The search puts the entry first for a name typed whole (`DESIGN.md`, "Search"), and the build keeps
the names to what a name is.

### DW3401

**A Japanese name of an entry is no name.**

A name holds at least one hiragana, katakana or kanji, is at most 24 characters long and holds no stop (`。`, `.`) and no
comma (`、`, `,`): it is the few words that a Japanese page calls the thing by, such as `ドロワー` or `パンくずリスト`. A
sentence that describes the thing belongs in `describedAsJa`. A name that Japanese writes only in Latin letters
(`z-index`) is no entry of `namesJa`: the English name already finds the entry.

### DW3402

**A Japanese name of an entry is written twice.**

Write each name of `namesJa` once: a second line of the same name adds nothing to the index. The message names the line
to remove. Two names that differ in a letter, a long vowel mark or the width of a letter are two names, and both may stay
where a Japanese page writes each.

### DW3403

**The address of a Japanese name is no https address.**

The `url` of a name is the full address of the page that holds the name, starting with `https://`, so that a reader
can open it and see the name in use. A name no page holds is never written: the entry keeps the names it has.
