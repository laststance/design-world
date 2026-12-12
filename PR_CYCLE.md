# The PR cycle

Every pull request of Design World follows this one procedure. It is kept in the repository, so that the cycle does not
depend on a prompt. CI runs the parts it can; whoever opens the pull request does the rest. Nothing in it waits for the
owner (`PRODUCT_GOAL.md`).

Every step judges by the purpose (`PRODUCT_GOAL.md`, "The purpose"): Design World is where you find the name of a
design or a UI part that you have seen and cannot name. Before a feature, an issue, a rule, a check or a review finding
is taken on, the step asks **what does this do for a person who is looking for a name?** Step 1 files no issue without
a "Purpose:" line, step 2 makes each choice the issue leaves open by it, step 3's template asks it of the pull request,
step 4 lets a check leave only for it, and steps 5 and 7 make a review finding an issue only when it passes it.

| Step | What                                                  | Who                                         |
| ---- | ----------------------------------------------------- | ------------------------------------------- |
| 1    | Spec: `/spec` files the issue                         | The author                                  |
| 2    | Implement: `/pstack:poteto-mode` builds the issue     | The author                                  |
| 3    | Open the pull request: `/gstack-ship`                 | The author; CI runs the checks              |
| 4    | Merge, through the merge queue                        | The author, once every check of CI is green |
| 5    | Production QA, after the deploy                       | CI (mechanical), the author (visual)        |
| 6    | Record the visual review                              | The author, with `pnpm qa:record`           |
| 7    | Close every finding                                   | The author, in a pull request               |
| 8    | Version: a round on the commit to be tagged, then tag | The author, with `pnpm qa:release`          |

Production is this project's staging. A merge to `main` is the production deploy, and the production QA (step 5) judges
the real site after it. Ahead of the merge, CI is the gate: a pull request merges only when every check of its CI is
green and its diff is read, and a branch rule on `main` holds it (step 4). The rule is on since 2026-12-11 00:35 JST. A
pull request merges through the merge queue of `main`, which runs the checks once more on the commit that becomes
`main`: the pull request on top of `main` and of the pull requests ahead of it in the queue (step 4).

Steps 1 to 3 are three skills, in this order, for every pull request. A fix for a review finding follows them too: its
issue names the finding's id (`pr73-dr-1`) and says how the finding is closed (step 7). A pull request that is open
already and needs more work does not file a second issue: it goes on in step 2 and pushes through step 3.

## Nobody answers a question

The owner is away, and every one of the three skills asks questions. Nobody answers them, in any of the three. At every
question:

1. Take the option marked recommended, and go on. Never stop to wait.
2. Write the choice down where the next reader finds it: in the issue (step 1) or in the pull request's body (steps 2
   and 3), one line for each: the question, the option taken, why.
3. Never take a destructive or irreversible option on your own. Take the conservative one, and say so in the same line.
4. A question with no recommended option is decided with your own judgment, and written down the same way.

## 1. Spec: `/spec` files the issue

The skill is `~/.claude/skills/spec/SKILL.md`. It turns the intent into a precise spec and files it as a GitHub issue.
Read the file and follow it.

An issue opens with a line "Purpose:" that says what the change does for a person who is looking for a name. Work that
has no such line is not filed; an open issue that has none is closed as not planned, with the purpose as the reason.

1. Start it with the intent: what is wanted and why, in your own words. Run it with `--no-execute`: step 2 builds the
   issue, so `/spec` must not spawn an agent for it.
2. It interrogates in phases (why, scope, the code, a draft). Answer every question as "Nobody answers a question" says:
   the recommended option. The draft's "does this capture what you want?" is a question too: take the recommended
   answer and let it file.
3. Every choice it makes goes into the issue, in a section "Decisions taken without the owner".
4. The issue holds what the skill's template holds (context, current state, change, numbered pass/fail acceptance
   criteria, testing plan, out of scope) and, for this repo, the pages and widths to look at (390, 768 and 1280 px).
5. A fix for a review finding names the finding's id in the issue's title or first line, copies its sentence and
   evidence, and says whether it closes as `fixed` or as `fixed-with-rule`, with the `DESIGN.md` heading and the test it
   will add (step 7).
6. Work that is not this pull request's own goes into issues of its own, now.

## 2. Implement: `/pstack:poteto-mode` builds the issue

The skill is the `poteto-mode` skill of the `pstack` plugin: `skills/poteto-mode/SKILL.md` in the plugin's folder under
`~/.claude/plugins/cache/cursor-plugins/pstack/` (whichever version is installed there), with its Claude Code adapter,
`docs/harness/claude-code.md` of the same plugin. The Skill tool does not run it. Read both files and follow them. Its
delegates are `pstack:poteto-agent` subagents.

1. Work in your own worktree under `.claude/worktrees/<name>`. Branch from `origin/main`, then `pnpm install`.
2. Read `CLAUDE.md`, `DESIGN.md` and `PRODUCT_GOAL.md`. Every rule in them binds you.
3. `DESIGN.md` is what you build from: its tokens, its rules and its patterns. A value that the tokens already hold is
   never written out. A pattern that `DESIGN.md` names is used, not made again.
4. Build what the issue's acceptance criteria say, no more. Its questions are answered as "Nobody answers a question"
   says.
5. Stop at a committed branch that is green (below). Step 3 opens the pull request, not the playbook "Opening a PR" of
   poteto-mode.
6. Where the skill and this repo disagree, the repo wins. This repo requires a docstring on every exported function and a
   comment before every branch and loop (`code-rules.test.ts`): skip any pass of the skill that strips comments
   (`/no-comments`, and the comment part of `/deslop`). The repo's own rules below hold whatever the skill's style says.
7. A choice the issue leaves open is made by the purpose's question (`PRODUCT_GOAL.md`, "The purpose"): what does this
   do for a person who is looking for a name?

### Rules that hold in every pull request

- A check that serves the purpose is never weakened, silenced or skipped (fallow at its defaults, no baseline, no
  suppression, no skipped test). A check that does not serve the purpose is removed whole, in a pull request whose
  issue names the purpose as the reason.
- Never weaken a check: no fallow baseline, no suppression or disabling comment, no skipped test, no lowered threshold,
  no raised timeout. Fix the code.
- Never touch `reference/` or `.gstack/`, and never run a command that walks `reference/`. The one exception is the
  tracked file `.gstack/pregate.json` (step 3).
- Names and definitions are never invented. An entry's name is a word that a source holds. Open the source before you
  cite it. Every source must pass the link check.
- Other people's material stays out: no real product name, text, logo, picture or personal data in a specimen or a page.
  Every specimen, picture and sample text is made for this site. Never copy a sentence of a source.
  A real name in what a specimen shows (an operating system, a device, a browser, a package manager, a store, a toolkit,
  a company, a service, a font, a payment brand) fails `specimens/real-names.test.ts`: say a platform by its form ("the
  desktop app", "a phone", "the command line", "one browser and another"), never by its maker (`DESIGN.md`,
  "Specimens").
- The owner's source folders (the captures, the trials and the inspiration folders `PRODUCT_GOAL.md` names) are off
  limits: do not read them, and put nothing of them in the repository, a pull request or a build.
- No purchase and no paid plan. Never change a licence.
- Never run `vercel deploy`. Never commit `.vercel/` or `.env.local`.
- Never print a secret, a token or a whole environment.
- In a checkout that has uncommitted work, never run `git stash`, `git reset --hard`, `git checkout .` or `git clean`.
- Work only in your own worktree. Never edit, clean or delete another worktree or branch.
- No OS-specific test code and no local Linux container runs.

### What every entry holds

- `title`: a name a source holds. `otherNames` where sources give them.
- 10 to 20 `describedAs` and 10 to 20 `describedAsJa`: vague descriptions in your own words, the way someone who does not
  know the name would say it (five describing what it looks like or does, plus five covering the viewpoints those leave
  out: someone who wants to build it, someone who has the problem it solves, someone who saw it and says what it did).
  A phrase past the tenth brings words that no other field of the entry holds yet: another noun for the thing, another
  verb for what it does, the moment one meets it, what one would say to a colleague or type into a search box when the
  name is gone. Never a question's words, never another entry's thing as its own. Then run `pnpm keywords:fix`.
- A one-sentence definition, and `usedFor`: 2 to 4 sentences in your own words on where it is commonly used and what it
  does there. Never the word "prompt".
- The words follow `DESIGN.md`, "The site's words", which the catalog checks: the title in sentence case (`Bar chart`,
  `DW3101`), the straight marks `'` and `"` and never `’ “ ”` (`DW3102`), and British spelling in your own sentences
  (`colour`, `centre`, `DW3103`; a name, a CSS name and a quoted term keep their source's). `pnpm writing:fix` writes them.
- `namesJa`: the names that Japanese pages write for it, each with the address of a Japanese page that holds it (a
  platform's documentation in Japanese, a government or company design system, Japanese Wikipedia, a Japanese article).
  Open the page and see the name there before you write it; none where no page holds one, or where Japanese writes the
  name in Latin letters. Then `pnpm keywords:fix` (`DW3401` to `DW3403`).
- 3 checks, and 2 or more sources that pass the link check.
- 1 or more specimens that run on the page. A specimen works with mouse, keyboard and touch, shows every state the thing
  has (hover, focus, press, disabled, loading, empty, error, dragging, drop target, after paste) and names each state. It
  holds at 390, 768 and 1280 px. A thing whose form changes by device gets a variant per device.
- The variants of an entry run on one made-up application. A set of ideas tried in a product (`origin: trial`) added
  to an entry that already has a variant of another origin may run on its own application, shared inside the set: each
  such variant's `keptBecause` then opens with where it runs (`In a macro player's menu bar: …`), so that the reader
  knows before a tab change that the subject changes with the idea (`DESIGN.md`, "Specimens"; the test is
  `lib/trial-variants.test.ts`). A variant whose entry is wrong moves to the entry whose name a source holds for what
  it is, and leaves a redirect from each of its old addresses.
- A static specimen (`.html`, markup and style, no script) fits a thing that is only looked at. A thing whose defining
  behaviour needs script gets a React specimen (`.tsx`).
- A specimen keeps the rules of `DESIGN.md`, "Specimens: feedback, motion and states": every `:hover` of a static
  specimen under `@media (hover: hover)`; a held-on copy of the focus `inert`; no layout property animated (a specimen
  that is about one names it with `data-layout-motion`); every control answers a mouse with a hover, a press unlike it
  and an ease; an icon beside words with 2px less on its side; no class of a static specimen that a Tailwind utility
  draws; a static specimen's title and lead stand directly under its `.sp` (the title first, the `.lead` right after it), so
  that the stage can leave them out, and inline `code`, `kbd` and `samp` take no `vertical-align` of their own; no text a
  reader is meant to read is drawn under 13px (a picture whose subject is small text says so, `data-small-text="<why>"`).
  `specimen-rules.test.ts`, `tests/site/specimen-feedback.spec.ts`, `tests/site/specimen-controls.spec.ts`,
  `tests/site/specimen-utilities.spec.ts`, `tests/site/specimen-document.spec.ts`, `tests/site/specimen-text.spec.ts` and
  `specimen-keyboard.spec.ts` fail on a specimen that repeats one of these faults.
- Every page: every action by keyboard, a visible focus, 44 by 44 px touch targets, no link inside a sentence,
  motion only under `prefers-reduced-motion: no-preference`, no horizontal overflow at 390, 768 and 1280.
- `lib/inventory.json` holds a row that names the entry (`lib/inventory.test.ts`). If none does, add a row made from
  sources: the name, its spellings and the source addresses only. Update the counts in `lib/inventory.test.ts`.
- No box of a specimen depends on a machine's own measure (`DESIGN.md`, "Specimens"; the stills are recorded on one
  machine and compared on another): a field and a select have a `width`, no length is in `ch` or `ex`, no font family
  starts with a face the page does not serve, no character is one that the served faces lack (`← → ↑ ↓ ▾ › ‹ ✓`: draw
  an icon), no text sets a `text-rendering` of its own, no `line-height` is 0 on a block, and a row of different sizes
  does not stand on its baseline. `specimens/machine-measures.test.ts` reads every specimen for the first five; the daily
  Linux run of `tests/site/stills.spec.ts` measures the rest. A page whose subject is a machine's own face or the `ch`
  unit says so in its markup (`data-machine-face`, `data-machine-length`, with its reason).
- After adding or changing a specimen: `pnpm specimens:record`, look at the stills, commit what it writes.

### Before you push

Run these. All of them are green before the push:

```sh
pnpm exec vitest run
pnpm check
pnpm lint
pnpm exec fallow
pnpm format:check
```

Also run the end-to-end specs you touched, in Chromium, and once in Firefox and WebKit for a new operable specimen. Run
them on a port of your own: copy `playwright.config.ts` to an untracked `playwright.local-<port>.config.ts`, and never
commit that file. The full matrix runs in CI, not on your machine.

Several agents often share one machine. A local Playwright run therefore takes a small fixed number of workers
(`--workers=2`), never every core. A local timeout under load is no proof of a fault: run that test once more with
`--workers=1` before you change any code. CI is not affected, and no check changes.

## 3. Open the pull request: `/gstack-ship`

The skill is `~/.claude/skills/gstack-ship/SKILL.md`. It merges the base, runs the tests, reviews the diff, pushes the
branch and opens the pull request. Read the file and follow it, and read each section it tells you to read.

1. The pull request closes the issue of step 1: its body holds `Closes #<n>`. The skill adds the line only when it finds
   the spec of that issue and every criterion is met. Look at the body when it is open, and add the line (`gh pr edit`)
   if it is missing.
2. The body is `.github/pull_request_template.md`: fill every line of it, and list the choices taken without an answer
   ("Nobody answers a question").
3. Attach screenshots of each changed screen at 390, 768 and 1280 px (`--attach`). Attach a video for anything that
   moves: motion is judged on frames, never on one still.
4. Wait for every check of the pull request (`gh pr checks <number>`; step 4 lists the ones the branch rule requires),
   E2E and Walk with the rest: E2E's Chromium jobs take about 18 minutes once they have runners (a build of 2 to 3
   minutes, then 40 jobs at once, each inside the 18 minutes of its tests), longer while other pull requests' runs hold
   the account's 60 runners (GitHub Team, since 2026-12-10). Fix every failure. A check that fails for a reason outside your change: prove it (the same failure on
   `main`) and say so in the pull request, and name the issue that fixes it. The branch rule holds the merge until the
   check is green.
5. A conflict with `main` is solved with `git merge origin/main`, never a rebase of a pushed branch. In
   `lib/inventory.test.ts`, count again from the merged `lib/inventory.json`. In `tests/site/still-looks.json` and
   `.fallowrc.json`, keep both sides. Then run the checks again.
6. The first line of the template's checklist answers the purpose's question for the pull request, from the issue's
   "Purpose:" line (step 1).

### What is particular to this repo

- **Version and changelog.** The skill wants to bump `VERSION` and write a `CHANGELOG.md` entry. This repo has no `VERSION`
  file, and its `package.json` has no `version`, so the skill finds no version source and skips its version step and its
  changelog step (it prints `Version bump: skipped`). Leave both alone: never create `VERSION`, and never add a row, a
  section or an `## [Unreleased]` heading to `CHANGELOG.md`. The row of a version in `CHANGELOG.md` is written once, at
  release (step 8), from the counts of that version's reviews, never in a pull request. If the skill offers a bump or an
  entry, take the option that keeps the version and writes nothing. The title of the pull request has no version prefix.
- **`TODOS.md`.** Never create it. When the skill asks whether to create one, take "skip". Follow-up work and deferred
  findings go into GitHub issues, one for each, never into the pull request's body or a file: the owner's rule overrides
  the skill. The body links the issues.
- **The pre-gate.** The skill's pre-gate reads `.gstack/pregate.json`, the one tracked file of `.gstack/`, which lists the
  root files and folders it expects (`strays.allow`). A pull request that adds a file at the root, or a folder at the top
  level, adds its name there in the same pull request, and changes nothing else under `.gstack/`.
- **Documents.** The skill runs a documentation audit before the push, and it may edit documents. Its edits follow
  `CLAUDE.md` and add no `CHANGELOG.md` row.

## 4. Merge

1. Every check of the pull request's CI is green, and you have read the whole diff. A branch rule on `main` holds the
   merge until the checks below are green. The rule requires them of the pull request and of its merge group, and it
   lets nobody merge past it, an administrator neither (the owner,
   2026-12-10; on since 2026-12-11 00:35 JST). The merge itself goes through the merge queue of `main` (#625): put the
   pull request in it with `gh pr merge <number> --auto`, with no merge method, since the queue squashes every pull
   request into one commit. A pull request whose checks are still running waits for them and joins the queue when they
   are green. The queue makes a merge group, the pull request on top of `main` and of the pull requests ahead of it,
   pushes it to a branch of its own (`gh-readonly-queue/main/pr-<number>-<base>`) and runs the workflows of the checks
   below on it, each as a `merge_group` run. When they are green it merges the group into `main`, which is the
   production deploy. The branch needs no update with `main` before it joins: the group is the commit that is tested,
   so what lands is what was tested without a rerun of every other pull request at each merge. A required check
   matches a job by its name alone, so each name below is the `name` of one job of `.github/workflows/` that a pull
   request and a merge group run:

   | Required check        | Workflow        | What it is                                     |
   | --------------------- | --------------- | ---------------------------------------------- |
   | `Build`               | `build.yml`     | The build, `pnpm check` and `pnpm validate`    |
   | `Search proof`        | `build.yml`     | The search proof ranked again, after Build     |
   | `TypeCheck`           | `typecheck.yml` | `pnpm typecheck`                               |
   | `Lint`                | `lint.yml`      | `pnpm lint`                                    |
   | `Format`              | `format.yml`    | `pnpm format:check`                            |
   | `Unit tests`          | `test.yml`      | The unit tests' shards, coverage and health    |
   | `Fallow dupes`        | `fallow.yml`    | `pnpm dupes`                                   |
   | `Fallow dead-code`    | `fallow.yml`    | `pnpm dead-code`                               |
   | `Fallow architecture` | `fallow.yml`    | `pnpm architecture`                            |
   | `Report`              | `e2e.yml`       | E2E: `E2E build` and the Chromium project jobs |
   | `Walk (1/2)`          | `walk.yml`      | The walker's first half, in three engines      |
   | `Walk (2/2)`          | `walk.yml`      | The walker's second half, in three engines     |

2. Search proof fails when `lib/search-results.json` is not what the search gives now or the rate is under 95 in 100.
   A job of shards is required through the job that stands for it, never by a shard's name, which holds the number of
   shards and changes when the tests are dealt out anew: `Report` fails when `E2E build` or a Chromium job failed or was
   called off, and `Unit tests` when a shard did not pass. `Fallow analyses (report only)` judges nothing, so it is not
   required. `README.md` ("The branch rule of main") holds the same table, and `ci-workflows.test.ts` fails when the two
   differ, when a name is not the name of exactly one job a pull request runs, or when a job a pull request runs is
   neither in the table, nor needed by a job in it, nor report only. It also fails when a workflow of a required check
   does not run on `merge_group`, or when a job a required check stands on tells a merge group from a pull request in
   its condition: a check the group never reports holds the queue until its timeout. The queue moves `main` to the
   commit of the group it tested, and the push of that commit runs no workflow (#728): the workflows of the checks below
   run on no push, so each commit is tested once, as its group. `pnpm qa:release` reads their runs of the commit at
   `main`'s head (`gh run list --commit <sha>`), the group's among them; the rule lets nobody push past it, so a head
   with no such run came in another way and fails the gate. Production QA starts from the status Vercel gives the
   production deployment of a commit of `main`, so a merge group starts none. A pull request that renames, adds or removes a
   required job changes both tables, and the branch rule on GitHub with them. A new check goes into the rule after the
   merge. A check that is renamed or removed changes in the rule just before the merge, because the rule would
   otherwise wait for a check that the pull request no longer runs.
3. No check is removed or weakened. `main` must be all green when a version is tagged (`PRODUCT_GOAL.md`, Proof), so
   step 8 checks every workflow of `main`. The one exception is a check that does not serve the purpose: it is removed
   whole, in a pull request whose issue names the purpose as the reason (step 2, "Rules that hold in every pull
   request").
4. A pull request that fixes a class of fault changes `DESIGN.md` in the same pull request (step 7).
5. A merge group that fails takes its pull request out of the queue, and the pull request's timeline says why ("removed
   from the merge queue"). The group's runs are those of the event `merge_group` on its branch:
   `gh run list --event merge_group --json headBranch,workflowName,conclusion,url --jq '.[] | select(.headBranch | contains("/pr-<number>-"))'`.
   A failure of the change, alone or on top of the pull requests ahead of it, is fixed on the pull request's branch
   (`git merge origin/main` when the failure comes from `main`), pushed, and queued again with
   `gh pr merge <number> --auto` once its checks are green. A failure that is not the change's (the same test is red on
   `main`) is proved, named with the issue that fixes it, and queued again. A pull request ahead that failed does not
   take this one out: the queue builds the groups behind it again.
6. The queue merges it, and a merge to `main` is the production deploy. Delete the branch and the worktree.

## 5. Production QA, after the deploy

The production QA has two halves. Both look at the deployed site, never at a local build.

### Mechanical

`pnpm qa:production` opens every address of the deployed sitemap and every specimen page (`/specimens/<variant-id>`) in
Chromium, Firefox and WebKit in four windows: 390 px with a touch screen, 768 px with a touch screen, 768 px with a
mouse and 1280 px with a mouse (`QA_WINDOWS` in `scripts/production-qa.ts`). It fails on any of:

- an answer that is not 200;
- horizontal overflow of the page, with the element that reaches furthest named;
- a console error or a page error.

The production QA runs no axe (#794).

The 390 px width is opened as a phone: Chromium and WebKit with `isMobile` and `hasTouch` (a touch screen, so the
pointer is coarse, as a phone's is), Firefox with `hasTouch` alone, since Playwright's Firefox has no mobile mode (its
pointer is coarse, its layout viewport is not a phone's). A desktop window of that width has a fine pointer and read a
page as sound that was wider than a phone's window (`DESIGN.md`, "Text and controls fit a phone"). The 768 px width is
opened both ways (#507): as a tablet with `hasTouch` in all three engines (a coarse pointer, so touch-layout overflow
is measured there too), and as a narrow desktop window with a mouse (a fine pointer, as a desktop
browser that a reader makes narrow has), since a width is judged neither in a desktop window alone nor in a touch
window alone. The 1280 px width stays a desktop window. A failure names its window (`768 px mouse`).

A page with a problem is opened a second time. A fault that is there again fails the run. One that is gone (a
deployment swapped the page's files while it loaded) is listed as flaky, and fails nothing. At the second look an answer
of 304 is the page's own, as 200 is: Firefox asks the host again for the page it has just loaded and is told that it has
not changed, where Chromium and WebKit load it anew.

It also fails when it opened fewer pages than there are, and when the deployed site lacks a page of the commit (a
deployment older than the commit). It writes its result as JSON (`.qa-production/result.json`). Options: `--engine`,
`--shard n/m`, `--origin`, `--out`, `--wait-minutes`, `--commit`, `--plan` (a plan file, below), and `--concurrency`
(2 pages at once for each engine; the workflow takes 4 on a runner of its own).

**CI runs it after the merge, and no pull request waits for it.** The workflow `.github/workflows/production-qa.yml`
reads the status that Vercel gives the commit, as the Live workflow does. It must not lengthen the cycle, so on each
production deploy it opens the pages that the merge changed and a fixed sample, and the whole sitemap on a schedule.
Each page it opens is a request that Vercel bills, so a deploy asks production only what production alone can tell
(`QA_SCOPE_BROWSERS` in `scripts/production-qa.ts`, #794):

- **On a deploy:** a plan job (`pnpm qa:plan`) names the pages of the merged pull request (the page of each file of
  `content/`, and the specimen and entry pages of each variant or specimen folder it changed) and a fixed sample: each
  page of the sitemap that is no entry, and for each area its first and its last entry with their specimen pages. The
  sample stays the same size as the entries grow, and holds one page of every type, so a change of the theme or of a
  shared component is seen on each of them. It opens them in Chromium alone, in the phone's window (390 px, touch) and
  the laptop's (1280 px, mouse): each address answers 200, raises no console error and fits both. How a page draws in
  each engine at each width is the commit's HTML and CSS, which E2E reads on the runner before the merge, at no
  request to Vercel. The merge of #786 (2026-12-11) planned 137 addresses of the 1,148 of the whole sitemap: 274 page
  loads in two windows of one engine, where three engines in four windows made 1,644.
- **Once a week** (Sunday), **and when the workflow is started by hand:** the whole sitemap and every
  specimen page, in the three engines and the four windows: 13,776 page loads on 2026-12-11, which a daily run made seven
  times a week. So does `pnpm qa:production` on a machine. Before a version the workflow is started by hand on the
  round's commit (step 8): the release gate sees the workflow's run, and a machine's run it cannot.
- The jobs check out the commit the status is of. The plan job hands the page jobs the engines of its scope, and one job
  for each of those engines and each share (4 shares) opens its part of the plan, in the windows of the scope. The last
  job reads the plan, so that a share of an engine of the scope that did not report fails the run, finds the pull
  request that was merged with the commit and:
  - posts the mechanical result as a comment under the heading `## Production QA (mechanical)` (a rerun writes over
    it);
  - puts the label `qa: visual pending` on the pull request when the merge changed what a page shows: `theme.css`,
    `components.ts`, `blume.config.ts`, a file of `components/`, `features/`, `specimens/`, `pages/`, `content/`,
    `variants/` or `scripts/patches/` (the patches of Blume, Astro, its React renderer and Base UI, which change the
    search dialog, the page tree, the social cards and the hover of every page), or a file of `lib/` that a page is
    rendered from (`changesWhatAPageShows`, in
    `scripts/pull-request-qa.ts`). A unit test shows nothing.

**Why this scope: the times measured** (2026-12-05, from a machine under a load of 50 to 70 on 16 cores, 4 pages at a
time for each engine, so a runner of CI should do no worse):

| What                                            | Chromium | WebKit | Firefox |
| ----------------------------------------------- | -------- | ------ | ------- |
| One share of the whole sitemap (330 page loads) | 113 s    | 126 s  | 307 s   |
| One share of a deploy's plan (54 page loads)    | 24 s     | 31 s   | 97 s    |

The whole sitemap in one process took 2261 s (3393 page loads). With the set-up of each job (checkout, install, the
browser: about 3 minutes) and the plan and report jobs, the whole sitemap in 4 shares ends in about 10 to 12 minutes
today and grows with every entry: at 3000 entries it would take hours. A deploy's plan ends in about 6 to 8 minutes
and stays so. The times above are of three windows and of axe on every page; since #507 the whole sitemap opens a fourth
window (768 px with a mouse), so a share of it makes a third more page loads, and since #794 a deploy's plan is opened
in Chromium alone, in two windows, and no page runs axe (counted from the loads, not measured).

A failing run is a fault of the live site. Fix it in a pull request of its own, now.

### Visual

Four reviews, each by a reviewer of its own, who has not seen the others':

1. `/design-review`
2. `/visual-lint`
3. the `web-designer` agent
4. `/make-interfaces-feel-better`

**What a reviewer opens.** The deployed site, as a reader sees it. The pages the merge changed, at 390, 768 and 1280 px,
with Playwright in Chromium; anything doubtful also in WebKit and Firefox. For a change of `theme.css`, of `components/`
or of a feature shared by many pages, one page of every type: the home page, an index, an entry page with its stage and
its variants, a specimen page, the 404 page, the search dialog (a word that finds something and a word that finds
nothing), and the menu below 64rem. Look at every screenshot you take: a finding needs something you saw. Judge motion
from a recorded video or a series of frames, never from one still, and check it again with `reducedMotion: 'reduce'`.

**What it judges against.**

- The purpose (`PRODUCT_GOAL.md`, "The purpose"): what does the page do for a person who is looking for a name?
- `DESIGN.md`: the tokens, the type table, the rules and the patterns.
- The mockups named in `PRODUCT_GOAL.md`, read only. The site follows the look of openai.com and the structure of
  nextra.site. Sample copy and counts may differ.
- The goal's bar for every entry: the specimen works by mouse, keyboard and touch, shows and names its states, and holds
  at 390, 768 and 1280 px.
- The review's own method.

**Limits.** Find only: do not edit the repository, commit, or open a pull request or an issue. The run is unattended:
never ask a question. Never touch `reference/` or `.gstack/`, never read the owner's source folders, never print a
secret, and send nothing about the project to an outside service.

**What a finding holds.**

- An id: `pr<number>-<review>-<n>`, with `dr`, `vl`, `wd` or `mi` for the review (a round over a whole version uses
  `v<version>-<review>-<n>`).
- A severity: `high` (broken or unusable), `medium` (clearly wrong against `DESIGN.md`, the mockup or the method) or
  `polish` (small).
- The page and the width (390, 768 or 1280).
- One sentence that says what is wrong.
- Evidence: the measured value, or what was seen and where. A finding with no evidence is not a finding.
- Where it likely lives in the code (`theme.css`, a component, a specimen), when you can tell.

One finding for each cause: a fault of a shared template is one finding, and its sentence lists the pages it shows on.

A finding becomes an issue only when it passes the purpose's question: it says what the fault costs a person who is
looking for a name. A finding that only a screen reader or an audit tool would notice is recorded as `declined`, with
that reason. A fault that a check of the repository still catches is fixed while that check stands: a check leaves only
as step 4 says.

**What a reviewer returns.** First line `PASS` (no finding), `ISSUES` or `BLOCKED`; the commit the site was at, the pages
and widths opened and how many screenshots were looked at; the table of findings; the count by severity; what could not
be checked, and why.

## 6. Record

The visual review of a merged pull request is recorded as one comment on that pull request. Write the review as a JSON
file and run:

```sh
pnpm qa:record <pull request> <review.json>
```

It checks the file against its schema (`lib/review-record.ts`), posts it under the fixed heading
`## Visual review of the deployed pages` (a second record writes over the first), and takes the label
`qa: visual pending` off the pull request. It refuses a pull request that is not merged.

```json
{
  "commit": "<the 40 digits of the commit the site was at>",
  "pages": ["/atlas/components/drawer", "/specimens/drawer--push"],
  "reviews": {
    "design-review": {
      "count": 1,
      "findings": [
        {
          "id": "pr73-dr-1",
          "severity": "medium",
          "page": "/atlas/components/drawer",
          "width": 390,
          "sentence": "The close control sits under the top bar.",
          "evidence": "The control starts at y=40 and the bar ends at y=64."
        }
      ]
    },
    "visual-lint": { "count": 0, "findings": [] },
    "web-designer": { "count": 0, "findings": [] },
    "make-interfaces-feel-better": { "count": 0, "findings": [] }
  }
}
```

Each `count` is the number of findings listed under it. A review that found nothing says `0`: all four are always
there.

## 7. Close every finding

Every finding is closed in one of three ways. None stays open.

- `fixed`: a one-off fault. A pull request fixes it.
- `fixed-with-rule`: a class of fault. The pull request that fixes it also changes `DESIGN.md`: a token in its table, a
  rule under the section it belongs to, or a pattern under "Patterns". Where the rule can be measured, it adds a test.
  The record names the `DESIGN.md` heading and the test.
- `declined`: with the reason.

A finding that is a class of fault and is fixed without a rule will come back: the next implementer builds from
`DESIGN.md`, and only what is written there reaches them.

A cause of a review is an issue from the day it is found: each cause of the four reviews of a pull request, or of a
round over a whole version, that passes the purpose's question (step 5) is filed that day as a GitHub issue of its own (label `bug`), which names its finding ids and
stays open until the pull request that closes them merges. A plan of fix slices, a scratch file or a version's record is
no tracker: the 88 causes of the third round of version 1 (parts C to E) were planned as slices and never filed, so "0
open issues" said nothing of the 39 that nobody checked again (#528). The tracker shows every open finding, and
`pnpm qa:release` fails while one is open.

The findings of a cause that does not pass the purpose's question are recorded as `declined`, with the purpose as the
reason.

## 8. Version

A version is tagged on a commit that one round of the four reviews looked at: the round opens a share of the site that
holds every page type and every area, it looks at one commit, and between that commit and the tag stands the version's
own record and nothing else. Version 1 was first tagged before these rules (#510): each of its four reviews opened about
50 of 1,145 pages, on a commit nine merges before the tag.

### The round's pages

Each of the four reviews of step 5 opens every page of one list, at 390, 768 and 1280 px in Chromium, and in Firefox
and WebKit where a press, a tap, the keyboard or the focus is judged. The round is planned in parts of about 40 pages,
as the rounds of merged pull requests are. The list:

1. The fixed sample of step 5 (`fixedSample` in `scripts/production-plan.ts`): every page of the sitemap that is no
   entry, which is every page type but the entry page (the home page, the Atlas, each area's index, the A to Z index,
   the Variants index, the Decisions index and every decision, the Galleries page and every pick, the Exhibitions index
   and every exhibition, the Systems index and every system, About, For agents, the Changelog and the Licence), and each
   area's first and last entry by address, each with the specimen page of every variant.
2. A draw of each area's other entries: one in ten of the area's entries, rounded up and at least two, those whose
   SHA-256 of `v<N>:<the entry's address>` is lowest, each with the specimen page of every variant.
3. The pages of each merged pull request that still carries `qa: visual pending` when the round is planned, as step 5
   names them: one look serves both, and their records (step 6) come from the round.
4. Opened on pages of the list: the 404 page (an address that is no page), the search dialog (a word that finds
   something and a word that finds nothing) and the menu below 64rem.

`pnpm qa:release <N> --round` prints the pages of 1 and 2, from the checkout's catalog and production's sitemap: anyone
who runs it again on the same commit gets the same list. The version's file holds the pages its round opened
(`pages`), and `pnpm qa:release <N>` fails while that list lacks a page of the round.

On 2026-12-12 (464 entries in 13 areas, 635 variants: 1,148 pages with the specimen pages) the list of version 1 is 229
pages: 49 that are no entry, 82 entries (26 first and last, 56 drawn) and their 98 specimen pages, a fifth of the site.
Why that many:

- Every page type and every area is in it, so that a fault of a shared template or of the theme shows on each.
- The draw is a share of every area, so that a fault that one cause leaves on many specimens shows in it: a fault on
  one entry in ten escapes the 56 drawn entries with a chance of 0.9^56, about 0.3 %, and a fault on one entry in twenty
  with 0.95^56, about 6 %. The pages that pull requests changed since the last version and no round saw are not listed
  apart: the three rounds after the audit of version 1 opened 427 pages and left 3,008 of their pull requests' pages
  out, so such a list is most of the site, and the draw samples it as it samples the rest.
- Each request to production is billed (step 5). A page costs about twelve page loads (four reviews at three widths),
  more where a press is judged in two more engines: 229 pages are about 2,800 to 3,600 loads, a quarter of one whole run
  of Production QA (13,776 on 2026-12-11), once a version, and about 24 reviewer runs (six parts, four reviews each). The
  whole site would be 13,776 loads in Chromium alone, as many as a whole run of Production QA, and about 116 reviewer
  runs, several windows of the account's five-hour usage limit.

### The round's commit

1. The round looks at one commit of `main`, the round's commit, which production serves while it runs. The planner asks
   for `main`'s head when the round starts and when it ends, and both are the round's commit, built for production
   (`gh api repos/laststance/design-world/commits/main`). A merge while the round runs is looked at again as a fix is
   (3).
2. Between the round's commit and the tag stands one merge: the version's record, `reviews/v<N>.json` and the version's
   row of `CHANGELOG.md`, which change the page `/changelog` by that row and no other page (`lib/changelog.ts` and its
   tests hold the row). The tag stands on that merge. So the row's Commit, written before the merge, is the round's
   commit, the tag's parent.
3. A fix that a finding of the round needs is filed (step 7) and merged, and the four reviews look again, on its
   commit, at the pages it changed: those of its files (`changedPages` in `scripts/production-plan.ts`) and, when it
   changes a file that shapes every page and names no page of its own, the whole fixed sample. Merge every fix first and
   look once, on the last one's commit, which becomes the round's commit; that look's findings join the version's file.
   A page that no fix changed stands as the round saw it.
4. Production QA's whole run (step 5) is the workflow started by hand once the round's last fix has merged
   (`gh workflow run production-qa.yml`), so that it stands on the round's commit.
5. `pnpm verify` runs whole on the commit the tag stands on, after the record's merge, since the build and the tests
   read `CHANGELOG.md`. Its log, with its exit status, is kept.
6. `pnpm qa:release <N>` fails when `main`'s head does not follow the round's commit, or the commit of Production QA's
   newest whole run, with the version's record alone between them. A merge that changes another file (a fix for
   `pnpm verify` or for the gate) is looked at again as in 3, and the record is written again on its commit.

### Before the tag

1. The round (above), and Production QA's whole run on the round's commit.
2. No merged pull request still carries `qa: visual pending`.
3. No finding is open.
4. Every workflow of `main` is green. A pull request runs E2E's Chromium project alone, and E2E's other four projects,
   Production QA's whole sitemap and the weekly link check run on no pull request, so a version is where they are
   looked at. Start Production QA by hand (`gh workflow run production-qa.yml`) when its weekly whole run is older than
   7 days. A red one is fixed first. No check is removed or weakened to make it green; a check that does not serve the
   purpose leaves only as step 4 says.
5. The version's file is written: `reviews/v<N>.json`. It holds the round's date and commit, the pages it opened
   (`pages`), the four counts, and every finding of the version, each with its status (`open`, `fixed`,
   `fixed-with-rule` or `declined`) and its closing fields: `fixedBy` (the pull request that fixed it), `rule` (`heading`
   of `DESIGN.md`, and `test`, the test file, or `null` with `untested` saying why the rule cannot be measured) or
   `reason`. `lib/review-record.test.ts` holds the shape. The `CHANGELOG.md` row of the version takes its four counts
   from this file, and its Commit is the file's commit. The file and the row merge together, as the record (above).
6. `pnpm qa:release <N>` is the gate. It asks GitHub (`gh`) for merged pull requests that still carry the label; for the runs of
   every workflow of `.github/workflows/` (`REQUIRED_WORKFLOWS` of `scripts/release-gate.ts`: the eight of the merge
   queue by their runs of the commit at `main`'s head, the others by their newest runs on `main`), and
   names a workflow with no run, with only cancelled or skipped runs, still running, red, or, for Source links and for
   Production QA's whole sitemap, older than 7 days. The daily run of E2E (all five projects) and the weekly run of
   Production QA (the whole sitemap, on its schedule or started by hand) count on their own, so that a green run of a
   part never hides a red run of the whole; for the open issues (a version ships with none); and for the merged pull requests, which
   each `fixedBy` of `reviews/v<N>.json` must be. It names each problem and fails when there is one. It also fails when
   `reviews/v<N>.json` is missing, has an open finding, lists no `pages` or lacks a page of the round, or when its
   commit or the commit of Production QA's newest whole run does not stand for `main`'s head ("The round's commit",
   6). It cannot see `pnpm verify`, and its last line says so.
7. Once the record has merged: `pnpm verify` whole on `main`'s head, then `pnpm qa:release <N>` there, then the tag
   `v<N>` on that commit.

The tests keep the files honest. They fail on a wrong shape, an id used twice, a count that is not the number of
findings, a `fixed-with-rule` whose heading `DESIGN.md` does not have or whose test file does not exist, a `declined`
with no reason, and an `open` finding in a version that `CHANGELOG.md` lists.

## Where the parts live

| Part                                      | File                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| The mechanical QA, and its rules          | `scripts/qa-production.ts`, `scripts/production-qa.ts` |
| The plan of a run, and its rules          | `scripts/qa-plan.ts`, `scripts/production-plan.ts`     |
| The workflow after each production deploy | `.github/workflows/production-qa.yml`                  |
| The comment, the label and their rules    | `scripts/qa-report.ts`, `scripts/pull-request-qa.ts`   |
| Recording a visual review                 | `scripts/qa-record.ts`, `lib/review-record.ts`         |
| The release gate                          | `scripts/qa-release.ts`, `scripts/release-gate.ts`     |
| A version's round of pages, and its draw  | `versionRoundPages` of `scripts/release-gate.ts`       |
| The version files                         | `reviews/v<N>.json`, read by `lib/review-record.ts`    |
| The checklist of a pull request           | `.github/pull_request_template.md`                     |
| The pre-gate's list of root files         | `.gstack/pregate.json`                                 |
| What a finding becomes                    | `DESIGN.md`, "Rules" and "Patterns"                    |
