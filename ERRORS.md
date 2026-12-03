# Errors

Every command that loads the configuration (`pnpm dev`, `pnpm build`, `pnpm check` and the rest) has the catalog read
each file under `content/` and `variants/`, and fails when one of them is wrong. It lists every problem at once, one on
a line:

```text
The content has 2 problems:
- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: no entry "modl" exists: an entry id is the name of its file under content/atlas/<area>/. (DW1208)
- variants/drawer/drawer--dimmed.json, id: is "drawer--overlay", but the file is named "drawer--dimmed.json". (DW1302)
ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1208, ERRORS.md#dw1302
```

A line names the file, the key in it, what is wrong with the value that caused it, and what to do; it ends with the
problem's code. The command ends with status 1 and writes the list to standard error. Blume prints it inside a message
of its own (`Failed to load config`), whose link leads to Blume's documentation of the configuration: the lines above
are the ones to read.

A code never changes and never gets a second meaning. `lib/content-problems.ts` holds the codes of the content, and
`lib/review-errors.ts` those of the review helper (`pnpm review`), whose errors are a sentence of their own on
standard error: what failed, what to do, the code, and where this document explains it. `errors-document.test.ts`
fails when this document and those two lists differ.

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

### DW1004

**A source file is not YAML.**

A file under `content/sources/` could not be parsed. The message quotes the parser, which names the line. A source
file is four lines, `title`, `url`, `publisher` and `kind`; a value with a colon followed by a space stands in quotes.

### DW1005

**The list of checked variants is not JSON.**

`content/checked-variants.json` could not be parsed. The message quotes the parser. The file is one list of variant
ids in quotes, as `["drawer--overlay", "modal--confirm"]`.

## A key or a value

### DW1101

**A key is missing.**

The file lacks a key that its schema requires (`lib/schemas.ts`). The message says what belongs there: `expected
string`, or the values to choose from. An entry without `draft` gets this code too: write `draft: true`, since only the
owner publishes an entry.

### DW1102

**A file has a key it cannot have.**

The schemas are strict, so that a misspelt key is found and not passed over. Correct the spelling or remove the key. A
key that is new on purpose is declared in `lib/schemas.ts` first.

### DW1103

**A value does not fit its key.**

The message quotes the value (its first 80 characters) and then says what the schema expects: another type, one of a
list of values, a longer or a shorter list, a full web address, a text of one line.

### DW1104

**A check is written twice.**

An entry's `checks` are sentences that are true or false of the result. The copied Prompt lists every check, and the
page knows each one by its words, so each is written once. Remove the one the key names: `checks[3]` is the fourth.

### DW1105

**A lastSeen is later than tomorrow.**

`lastSeen` is the day the owner last opened a source and found what `lookFor` names. A build judges it from the moment
it runs, in UTC, and takes any day up to tomorrow, because the owner's clock can be a day ahead of the build's. A later
day is a slip of the keyboard: write the day the source was opened.

### DW1106

**A variant id does not start with its entry id.**

A variant id is its entry's id, two hyphens and a slug of its own: `drawer--overlay`. The message quotes both the id
and the entry. Correct the one that is wrong.

### DW1107

**A variant that is no trial says whether it was chosen.**

`chosen` records which variant of a trial was picked. A variant found elsewhere or made for this site (an `origin` of
`found` or `original`) has nothing to record. Remove `chosen`, or correct `origin`.

### DW1108

**A find or a trial lacks the hash of its source.**

A variant found in another product came from a capture, and one kept from a trial from a session. Neither is in the
repository, so the variant names it by `sourceHash`: the SHA-256 of that file, 64 characters of 0-9 and a-f, and never
its name, its path or anything taken from it. Add the hash, or correct `origin`.

### DW1109

**A variant made for this site has the hash of a source.**

A variant whose `origin` is `original` came from no capture and no session. Remove `sourceHash`, or correct `origin`.

### DW1110

**A use has the day of a review or its hash without the other.**

The review helper (`pnpm review`) writes `lastSeen` and `reviewHash` together as the owner answers yes: the day the
source was opened, and the hash of its address and of what was looked for. A day without a hash was typed by hand, and
a hash without a day vouches for nothing. Remove the one that stands alone; only the helper writes the two.

### DW1111

**A variant is checked without the hash of its review, or a draft with one.**

The review helper writes `reviewHash` as it marks a variant `checked`, and takes it away when the variant is taken
down. A `checked` without a hash was typed by hand: write `draft`. A hash on a draft vouches for nothing: remove it.
Only the helper writes the two.

## Entries

### DW1201

**An entry is not at `content/atlas/<area>/<entry-id>.mdx`.**

A page with `type: term` is an entry, and an entry's address comes from its file. The folder is one of the twelve
areas, and the file's name is the entry id: lowercase words joined by single hyphens, starting with a letter, and never
`index`. Move or rename the file, or take `type: term` off a page that is no entry.

### DW1202

**An entry names another area than its folder.**

The `area` key and the folder both say where the entry belongs. Move the file, or correct `area`.

### DW1203

**A page whose address comes from its file sets a slug.**

An entry's address and a decision's come from where their files are. A `slug` would move the page away from the
address the catalog gives it, and from every link to it. Remove it.

### DW1204

**The search keywords of an entry differ from the derived ones.**

`search.keywords` are the words derived from `otherNames` and `describedAs`. The message gives the whole list: paste it
in.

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

`position` puts an entry's variants in order: 1 comes first, and the stage opens on the first one a build shows. Give
each variant a place of its own, or leave `position` out: the variants without one follow the others by title.

### DW1306

**A checked variant is not on the list of checked variants.**

A variant's id is part of addresses people keep: its own page, its JSON file, its still. So it never changes once the
owner has checked the variant, and `content/checked-variants.json` is what remembers it. Add the id to that list in
the change that marks the variant `checked`.

### DW1307

**An id on the list of checked variants names no variant.**

A variant that was checked has been renamed or removed, and every address that holds its id would break. Give the
variant its id back: the name of its file and its `id` key. A variant that is withdrawn for good keeps its file as a
draft, or leaves the list in the same change, on purpose.

## Pages

### DW1401

**An index page the site links to is missing.**

The top bar and the lists link to the index of the Atlas (`content/atlas/index.mdx`) and to the index of each area
that holds an entry (`content/atlas/<area>/index.mdx`). Copy the index page of another area and change its area.

### DW1402

**An index page is a draft.**

An index page needs no `draft`: a build that shows none of its entries leaves the page out by itself. Remove the key.

### DW1403

**A page in the Atlas is no entry.**

Every page in the Atlas's folders but the indexes is an entry. Without `type: term` its keys are not checked, and Blume
would publish the page as it is. Add `type: term` and the entry's keys, or move the page out of `content/atlas/`.

### DW1404

**A page does not say whether it is a draft.**

Blume publishes every page that does not say `draft: true`, and only the owner publishes. Write `draft: true`.

## Sources

### DW1501

**A source file is not at `content/sources/<id>.yaml`.**

A source is a file of its own that every page which uses it shares, and a page names it by the file's name. So the
file stands in `content/sources/` itself, in no folder of its own, ends in `.yaml`, and has an id for its name:
lowercase words and numbers joined by single hyphens, as `mdn-dialog-element`. Move or rename the file.

### DW1502

**A use names a source that does not exist.**

Under `read` or `see`, `source` is the id of a source: the name of its file under `content/sources/`, without
`.yaml`. Correct the id, or write the source's file first: its `title`, `url`, `publisher` and `kind`.

### DW1503

**Two source files have one address.**

One source has one file, so that the pages which use it agree on what it is called and who publishes it. The message
names the file that had the address first. Remove one of the two, and have every use name the one that stays.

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

### DW1604

**A published decision compares a variant that production does not show.**

Production shows a variant once the owner has checked it and has published its entry. A published decision with any
other variant would hold a stage with nothing on it. The message names the variant, and its entry where the entry is
the draft. Only the owner publishes: until every variant the decision compares is checked and its entry published, the
decision says `draft: true`.

### DW1605

**A page in the decisions' folder is no decision.**

Every page in `content/decisions/` but its index is a decision. Without `type: decision` its keys are not checked. Add
`type: decision` and the decision's keys, or move the page elsewhere.

### DW1606

**Two decisions have one title.**

The Markdown copy of a decision's page finds its decision by the title. Give one of the two another title.

## The review helper

### DW2001

**The review helper was started without a terminal.**

`pnpm review` publishes: on the owner's yes it writes `lastSeen` or `checked`. That needs the owner at a keyboard, so
the helper looks for a terminal on its input and its output, and stops at once without one: an agent, a script or a
pipe started it. Nothing was changed. A retry ends the same way: ask the owner to run the command in a terminal.
`pnpm review:summary` prints what waits and needs no terminal.

### DW2002

**The review helper was given an argument it does not know.**

It takes none (the review), `--summary` (what waits, alone), or `--take-down <variant-id>` (one published variant
back to draft, with the decisions that compare it). The message quotes what it was given. Nothing was changed.

### DW2003

**A variant to take down does not exist.**

`pnpm review --take-down <variant-id>` names a variant by its id, which is the name of its file under
`variants/<entry-id>/` without `.json`. No variant has the id given. Nothing was changed.

### DW2004

**A variant to take down is not published.**

Only a variant whose file says `checked` is on the public site. The file of the variant given says `draft`, so there
is nothing to take down. Nothing was changed.
