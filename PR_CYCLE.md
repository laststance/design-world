# The PR cycle

Every pull request of Design World follows this one procedure. It is kept in the repository, so that the cycle does not
depend on a prompt. CI runs the parts it can; whoever opens the pull request does the rest. Nothing in it waits for the
owner (`PRODUCT_GOAL.md`).

Every step judges by the purpose (`PRODUCT_GOAL.md`, "The purpose"): Design World is where you find the name of a
design or a UI part that you have seen and cannot name. Before a feature, an issue, a rule, a check or a review finding
is taken on, the step asks **what does this do for a person who is looking for a name?** Step 1 files no issue without
a "Purpose:" line, step 3 makes each choice the issue leaves open by it, step 5's template asks it of the pull request,
step 6 lets a check leave only for it, and steps 4 and 7 make a review finding an issue only when it passes it.

| Step | What                                                  | Who                                         |
| ---- | ----------------------------------------------------- | ------------------------------------------- |
| 1    | Spec: `/spec` files the issue                         | The author                                  |
| 2    | Plan: the plan reviews of the issue                   | The author                                  |
| 3    | Implement: `/pstack:poteto-mode` builds the issue     | The author                                  |
| 4    | Review the local build                                | The author, and one fresh subagent          |
| 5    | Open the pull request: `/gstack-ship`                 | The author; CI runs the checks              |
| 6    | Merge, through the merge queue                        | The author, once every check of CI is green |
| 7    | Close every finding                                   | The author, in a pull request               |
| 8    | Version: a round on the commit to be tagged, then tag | The author, with `pnpm qa:release`          |

Every review reads a local build of the commit, never the deployed site. The owner, 2026-12-15:
"VercelのCDN料金が40ドルを超えたので、Productionレビューは中止し、ローカルホストでのデザインレビューに着替えてください。"
Each request to the deployed site is billed, and a build of the commit holds the same pages. A merge to `main` still
deploys the site, and nothing judges the deployed pages after it: the reviews of a pull request run before its merge
(step 4), a version's round opens a local build of its commit (step 8), and Page QA opens every page of a local build
once a week ("Page QA", below). No command, workflow or reviewer asks the host for anything, after a deploy neither. The
owner, 2026-12-31: "速やかにこのプロジェクトからVercelにアクセスして検証するルール、メモリ、ドキュメント、コードを削除し、かならずデザインレビューはローカルで行うようCLAUDE.mdに記載してください。"
`deployed-site.test.ts` fails when a workflow, a script, a skill or a browser test names it.

Ahead of the merge, CI is the gate: a pull request merges only when every check of its CI is green and its diff is
read, and a branch rule on `main` holds it (step 6). The rule is on since 2026-12-11 00:35 JST. A pull request merges
through the merge queue of `main`, which runs the checks once more on the commit that becomes `main`: the pull request
on top of `main` and of the pull requests ahead of it in the queue (step 6).

Steps 1 to 5 are the chain of skills below, in this order, for every pull request. A fix for a review finding follows
them too: its issue names the finding's id (`pr73-dr-1`) and says how the finding is closed (step 7). A pull request
that is open already and needs more work does not file a second issue: it goes on in step 3 and pushes through step 5.

## The chain of skills

Each skill is a file: read `~/.claude/skills/<name>/SKILL.md` and the sections it tells you to read, and follow it. The
Skill tool may not run it for you. One row is no skill: `coderabbit review` is the command of the CodeRabbit CLI
(step 4, "The CodeRabbit CLI").

| Skill or command             | Step | When it runs                                                                                                                                                                 |
| ---------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/spec`                      | 1    | Always, with `--no-execute`. A task whose issue exists adds its spec as a comment on that issue                                                                              |
| `/plan-ceo-review`           | 2    | When the task changes what the site offers a reader: a new section, a new kind of page, a change of scope                                                                    |
| `/plan-devex-review`         | 2    | When the task changes what a developer or a coding agent who uses the site's files meets: the MCP server, the registry, the `.md` copies, `llms.txt`                         |
| `/plan-design-review`        | 2    | When the task changes what a page shows                                                                                                                                      |
| `/plan-eng-review`           | 2    | Always                                                                                                                                                                       |
| `/pstack:poteto-mode`        | 3    | Always                                                                                                                                                                       |
| `/design-review`             | 4    | When the task changes what a page shows: on the local build, at 390, 768 and 1280 px, on the pages `pnpm qa:plan` lists                                                      |
| `/devex-review`              | 4    | When `/plan-devex-review` ran                                                                                                                                                |
| `/open-code-review-delegate` | 4    | Always, in one fresh subagent that did not write the change                                                                                                                  |
| `/qa`                        | 4    | Always, on the local build. When it checked the site in a browser, `/qa-video-evidence` before its report; a task with no page to open runs the commands it changed for real |
| `coderabbit review`          | 4    | Always, last of the reviews: the CodeRabbit CLI on the branch's commits, before the pull request opens                                                                       |
| `/gstack-ship`               | 5    | Always                                                                                                                                                                       |

"Changes what a page shows" is the repository's own rule, `changesWhatAPageShows` of `scripts/pull-request-qa.ts`: the
theme, a component, a feature, a specimen, a page, the content, a variant, a patch of a package the site is built with,
or a file of `lib/` that a page is rendered from; a unit test shows nothing. In step 2 it is read on the files the
issue names; from step 4 on, `pnpm qa:plan` reads it on the files the branch changed.

A step skipped is one line in the pull request's body: the step and why it was not needed. A skill's own wish to commit
to `main`, to bump a version, to write `TODOS.md`, to open a browser window on screen or to deploy is refused the same
way, in one line. No skill opens a page of the deployed site.

## Nobody answers a question

The owner is away, and every skill of the chain asks questions. Nobody answers them, in any of them. At every question:

1. Take the option marked recommended, and go on. Never stop to wait.
2. Write the choice down where the next reader finds it: in the issue (steps 1 and 2) or in the pull request's body
   (steps 3 to 5), one line for each: the question, the option taken, why.
3. Never take a destructive or irreversible option on your own. Take the conservative one, and say so in the same line.
4. A question with no recommended option is decided with your own judgment, and written down the same way.

## 1. Spec: `/spec` files the issue

The skill is `~/.claude/skills/spec/SKILL.md`. It turns the intent into a precise spec and files it as a GitHub issue.
Read the file and follow it.

An issue opens with a line "Purpose:" that says what the change does for a person who is looking for a name. Work that
has no such line is not filed; an open issue that has none is closed as not planned, with the purpose as the reason.

1. Start it with the intent: what is wanted and why, in your own words. Run it with `--no-execute`: step 3 builds the
   issue, so `/spec` must not spawn an agent for it. A task whose issue exists already adds its spec to that issue as a
   comment.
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

## 2. Plan: the plan reviews of the issue

The skills are `~/.claude/skills/plan-ceo-review/SKILL.md`, `plan-devex-review`, `plan-design-review` and
`plan-eng-review` in the same folder. Each reviews the issue's plan before any code. Read each file and follow it.

1. `/plan-eng-review` runs for every issue. The other three run only when their rule in "The chain of skills" holds;
   one that does not run is one line in the pull request's body, with the rule that did not hold.
2. Answer every question as "Nobody answers a question" says, and add each choice, and each finding the review accepts
   into the plan, to the issue as a comment.
3. A plan review changes no code and files no pull request: step 3 builds what the issue and its comments say.

## 3. Implement: `/pstack:poteto-mode` builds the issue

The skill is the `poteto-mode` skill of the `pstack` plugin: `skills/poteto-mode/SKILL.md` in the plugin's folder under
`~/.claude/plugins/cache/cursor-plugins/pstack/` (whichever version is installed there), with its Claude Code adapter,
`docs/harness/claude-code.md` of the same plugin. The Skill tool does not run it. Read both files and follow them. Its
delegates are `pstack:poteto-agent` subagents.

1. Work in your own worktree under `.claude/worktrees/<name>`. Branch from `origin/main`, then `pnpm install`.
2. Read `CLAUDE.md`, `DESIGN.md` and `PRODUCT_GOAL.md`. Every rule in them binds you.
3. `DESIGN.md` is what you build from: its tokens, its rules and its patterns. A value that the tokens already hold is
   never written out. A pattern that `DESIGN.md` names is used, not made again.
4. Build what the issue's acceptance criteria say, and the comments of its plan reviews (step 2), no more. Its questions
   are answered as "Nobody answers a question" says.
5. Stop at a committed branch that is green (below). Step 4 reviews it on a local build, and step 5 opens the pull
   request, not the playbook "Opening a PR" of poteto-mode.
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
  tracked file `.gstack/pregate.json` (step 5).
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
- Never run `vercel deploy`. Never commit `.vercel/` or `.env.local`. Never open a page of the deployed site, in a
  browser, a script, `curl` or a skill: each request to it is billed. Everything you look at is a build of your own.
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
commit that file. A pull request's CI runs the Chromium project alone, and the five projects run whole only in the
daily run of E2E, so a change to a spec or a helper of `tests/site/` runs on GitHub's runners before it merges, through
a `diag/` branch, in every project its tests belong to and as often as its claim needs (`CLAUDE.md`, "Testing", #1061):
a proof in one project says nothing of another.

Several agents often share one machine. A local Playwright run therefore takes a small fixed number of workers
(`--workers=2`), never every core. A local timeout under load is no proof of a fault: run that test once more with
`--workers=1` before you change any code. CI is not affected, and no check changes.

## 4. Review the local build

The reviews of a pull request run before its merge, on a build of the branch on your own machine. Never open a page of
the deployed site for them.

1. Build and serve the branch: `pnpm build:e2e` (the build `pnpm preview` serves, and the hosted build whose sitemap
   `pnpm qa:plan` reads), then `pnpm preview --host 127.0.0.1 --port <a port of your own>`, or the project skill
   `verify` (`.claude/skills/verify/SKILL.md`), which builds `dist/` alone and serves it on a port of 8830 to 8899: run
   `pnpm build:hosted` before its `build`, since `build:hosted` builds into `dist/` and moves it away. Give that address
   to every skill and reviewer that asks for one.
2. `pnpm qa:plan` says whether the branch changes what a page shows and lists the pages to open: the pages of the
   changed files, and the fixed sample when a changed file shapes pages and names none of its own. It reads the hosted
   build of the tree as it is now: a hosted build left from an older tree lists that tree's pages.
3. `/design-review`, when the branch changes what a page shows: on the local build, at 390, 768 and 1280 px, on the
   pages `pnpm qa:plan` lists, by the method below.
4. `/devex-review`, when step 2 ran `/plan-devex-review`.
5. `/open-code-review-delegate`, always, in one fresh subagent that did not write the change. Fix what it finds that is
   real; say in the pull request's body why the rest is not.
6. `/qa`, always, on the local build. When it checked the site in a browser, run `/qa-video-evidence` before its report
   (`--out` the report's folder) and attach the video to the pull request (step 5). A change with no page to open runs
   the commands it changed for real and reads their output.
7. The CodeRabbit CLI, always, last: it reviews the branch's commits before step 5 opens the pull request ("The
   CodeRabbit CLI", below).

A finding of these reviews is fixed on the branch, or, when it is not the branch's own, filed as step 7 says.

### The CodeRabbit CLI

The owner, 2026-12-16: "CoderabbitはCoderabbit CLIに置き換えてください". The CodeRabbit CLI is the last review. It reads the
branch's commits after `/qa`, and step 5 opens the pull request after it. The CodeRabbit bot reviews no pull request on
its own (`reviews.auto_review.enabled: false` in `.coderabbit.yaml`): once its limit was reached it reviewed nothing
(#1076), and a review past the limit is paid.

1. Work in the branch's worktree, never in the main checkout. Commit first. The review reads committed changes alone,
   so it reviews what the pull request will hold, and nothing uncommitted leaves the machine.
2. Run `coderabbit usage`. Go on when it shows an included review left, and otherwise wait for the time it names. Never
   pass `--use-credits`, which pays for a review past the limit.
3. Run the review in the background with a limit of 30 minutes or more, and write its output to a file outside the
   repository. Stopping it early discards the review. The first line it prints says that a review takes 2 to 6 minutes
   and up to 15, and CodeRabbit's documentation says 7 to 30 minutes or more.

   ```sh
   coderabbit review --agent --committed --fresh --base-commit "$(git merge-base HEAD origin/main)" > <file>
   ```

   The first run takes `--fresh`, so that it reviews the branch's whole diff, whatever ran on the branch before.

4. Pass no `-c`. The CLI finds `.coderabbit.yaml` in the commit it reviews and takes its review policy from it, the
   path instructions among them. It looks for that file only "without explicit `--config` files" (CodeRabbit's CLI
   documentation, "Configuration discovery during local reviews").
5. Read the last line of the output, the `complete` line. A run that exits with 1, or whose last line holds
   `outcome: "failed"` or a positive `unreviewedFileCount`, reviewed only a part of the diff: run it again. When its
   `error` line says that the diff holds too many files, the same command fails again. Review the diff in parts
   instead, one run for each folder with `--dir <folder>`, until every changed file was in a reviewed part; the
   `candidates` of that line suggest parts that fit. A changed file at the root has no folder of its own, and `--dir .`
   is the whole diff again: when such a file is left, split the pull request. A last line that holds `reused: true`
   gives an earlier review of
   the same diff, and its findings are handled as a new run's. A run that ends with `action_required` asks for a paid
   review: it is no review, and its `--use-credits` command is never run. Wait for an included review instead.
6. Judge each finding by the purpose, as every finding of a review is judged. Fix a finding that is right, on the
   branch. Write each finding you decline, with its reason, in the pull request's body under "CodeRabbit CLI". A real
   finding that is not the branch's own is filed as step 7 says.
7. The CLI reviews a branch twice at most: the first run, and, when its findings changed the branch, one more on the
   head that fixes them. That second run takes no `--fresh`, so that it reviews what changed. What it finds is fixed,
   or declined with its reason in the pull request's body, and no third run follows, unless it calls a finding critical
   or major: that finding is fixed and checked by one more run. No later commit gets a run of its own (a fix of CI, an
   edit of the ship step's documentation audit, a merge of `origin/main`). Each run finds something new, so a loop of
   fixing and running again does not end, and every worktree draws on one pool of included reviews. A run that reviewed
   only a part of the diff (item 5) is completed, not counted, and the parts of a diff of too many files count as one.

The step runs the plain review, not `--deep`, which takes the policy that CodeRabbit uses for a pull request. Both ran
once on the diff of #1084 itself (documents, configuration and tests, at 9ec0a362). The plain review took 6.3 minutes
and made one finding, which the branch fixed. `--deep` took 6.1 minutes and made none. The plain run spent one included
review. The deep run came second on the same commits and spent none that `coderabbit usage` showed, while CodeRabbit's
documentation says that `--deep` keeps the CLI's limits and billing, so the order and not the mode may explain that
difference, and the cost decided nothing. The finding decided, by the rule written before the runs: fewer included
reviews spent, then more findings that the branch fixes, then the shorter run. That is one run of each on one diff, and
a later measure may choose otherwise.

The check of `coderabbit usage` reserves nothing: other worktrees draw on the same pool (10 included reviews in a
rolling hour for this repository on 2026-12-16), and two of them can both see the last review left. What keeps a review
unpaid is CodeRabbit's setting "After included review limits", which covers the reviews of pull requests and of the CLI
alike (CodeRabbit's documentation, "Usage-based reviews"). With "Off", or with usage-based reviews not turned on, a
review past the limit stops with a rate-limit error: wait for the time that it names, and never retry in a loop. With
"On demand" it ends with `action_required` (item 5). With "Automatic" it is billed. On 2026-12-16 the bot's notice on
#1076 offered only to turn usage-based reviews on, which neither "On demand" nor "Automatic" would show. Nobody changes
that setting (`PRODUCT_GOAL.md`: no paid plan).

### What a review opens, judges against, finds and returns

This is the method of `/design-review` in step 4 and of the four reviews of a version's round (step 8).

**What a reviewer opens.** The local build of the commit, as a reader sees it, never the deployed site. The pages it is
given, at 390, 768 and 1280 px, with Playwright in Chromium; anything doubtful also in WebKit and Firefox. For a change
of `theme.css`, of `components/` or of a feature shared by many pages, one page of every type: the home page, an index,
an entry page with its stage and its variants, a specimen page, the 404 page, the search dialog (a word that finds
something and a word that finds nothing), and the menu below 64rem. Look at every screenshot you take: a finding needs
something you saw. Judge motion from a recorded video or a series of frames, never from one still, and check it again
with `reducedMotion: 'reduce'`.

**What it judges against.**

- The purpose (`PRODUCT_GOAL.md`, "The purpose"): what does the page do for a person who is looking for a name?
- `DESIGN.md`: the tokens, the type table, the rules and the patterns.
- The mockups named in `PRODUCT_GOAL.md`, read only. The site follows the look of openai.com and the structure of
  nextra.site. Sample copy and counts may differ.
- The goal's bar for every entry: the specimen works by mouse, keyboard and touch, shows and names its states, and holds
  at 390, 768 and 1280 px.
- The review's own method.

**Limits.** A reviewer of a version's round finds only: it does not edit the repository, commit, or open a pull request
or an issue. The run is unattended: never ask a question. Never touch `reference/` or `.gstack/`, never read the owner's
source folders, never print a secret, and send nothing about the project to an outside service.

**What a finding holds.**

- An id: `pr<number>-<review>-<n>` for a pull request's review, with `dr`, `vl`, `wd` or `mi` for the review, and
  `v<version>-<review>-<n>` for a round over a whole version.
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
as step 6 says.

**What a reviewer returns.** First line `PASS` (no finding), `ISSUES` or `BLOCKED`; the commit the build was of, the
pages and widths opened and how many screenshots were looked at; the table of findings; the count by severity; what
could not be checked, and why.

## 5. Open the pull request: `/gstack-ship`

The skill is `~/.claude/skills/gstack-ship/SKILL.md`. It merges the base, runs the tests, reviews the diff, pushes the
branch and opens the pull request. Read the file and follow it, and read each section it tells you to read.

1. The pull request closes the issue of step 1: its body holds `Closes #<n>`. The skill adds the line only when it finds
   the spec of that issue and every criterion is met. Look at the body when it is open, and add the line (`gh pr edit`)
   if it is missing.
2. The body is `.github/pull_request_template.md`: fill every line of it, list the choices taken without an answer
   ("Nobody answers a question"), and give each skill of the chain that did not run its one line. Its section
   "CodeRabbit CLI" holds the CLI's result (step 4): the commit each run reviewed, its findings, and for each finding
   the fix or the reason it was declined.
3. Attach screenshots of each changed screen at 390, 768 and 1280 px (`--attach`), taken on the local build. Attach a
   video for anything that moves: motion is judged on frames, never on one still. The video of `/qa-video-evidence`
   (step 4) goes in too.
4. Wait for every check of the pull request (`gh pr checks <number>`; step 6 lists the ones the branch rule requires),
   E2E and Walk with the rest: E2E's Chromium jobs take about 18 minutes once they have runners (a build of 2 to 3
   minutes, then 48 jobs, each inside the 18 minutes of its tests), longer while other pull requests' runs hold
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
- **The live site.** The skill wants to look at the live site and its logs ten minutes after the release. Never do it:
  each request to the deployed site is billed (`CLAUDE.md`, "Never"). The work ends when the merge queue has merged the
  pull request.
- **Documents.** The skill runs a documentation audit before the push, and it may edit documents. Its edits follow
  `CLAUDE.md` and add no `CHANGELOG.md` row.

## 6. Merge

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

2. Search proof fails when `lib/search-results.json` is not what the search gives now or the rate is under 95 in 100. A
   job of shards is required through the job that stands for it, never by a shard's name, which holds the number of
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
   with no such run came in another way and fails the gate. No review starts from a deploy: Page QA runs on its schedule
   and by hand, so a merge group starts none. A pull request that renames, adds or removes a required job changes both
   tables, and the branch rule on GitHub with them. A new check goes into the rule after the merge. A check that is
   renamed or removed changes in the rule just before the merge, because the rule would otherwise wait for a check that
   the pull request no longer runs.
3. No check is removed or weakened. `main` must be all green when a version is tagged (`PRODUCT_GOAL.md`, Proof), so
   step 8 checks every workflow of `main`. The one exception is a check that does not serve the purpose: it is removed
   whole, in a pull request whose issue names the purpose as the reason (step 3, "Rules that hold in every pull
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
6. The queue merges it, and a merge to `main` is the production deploy, which nothing reviews after it (the reviews ran
   in step 4). Delete the branch and the worktree.

## 7. Close every finding

Every finding is closed in one of three ways. None stays open.

- `fixed`: a one-off fault. A pull request fixes it.
- `fixed-with-rule`: a class of fault. The pull request that fixes it also changes `DESIGN.md`: a token in its table, a
  rule under the section it belongs to, or a pattern under "Patterns". Where the rule can be measured, it adds a test.
  The record names the `DESIGN.md` heading and the test.
- `declined`: with the reason.

A finding that is a class of fault and is fixed without a rule will come back: the next implementer builds from
`DESIGN.md`, and only what is written there reaches them.

A cause of a review is an issue from the day it is found: each cause of a pull request's reviews that the pull request
does not fix, or of the four reviews of a round over a whole version, that passes the purpose's question (step 4) is
filed that day as a GitHub issue of its own (label `bug`), which names its finding ids and stays open until the pull
request that closes them merges. A plan of fix slices, a scratch file or a version's record is no tracker: the 88 causes
of the third round of version 1 (parts C to E) were planned as slices and never filed, so "0 open issues" said nothing
of the 39 that nobody checked again (#528). The tracker shows every open finding, and `pnpm qa:release` fails while one
is open.

The findings of a cause that does not pass the purpose's question are recorded as `declined`, with the purpose as the
reason.

## 8. Version

A version is tagged on a commit that one round of the four reviews looked at: the round opens a share of the site that
holds every page type and every area, it looks at one commit, and between that commit and the tag stands the version's
own record and nothing else. Version 1 was first tagged before these rules (#510): each of its four reviews opened about
50 of 1,145 pages, on a commit nine merges before the tag. The round opens a local build of its commit. Version 1's
first look of its round (2026-12-12, at 838dc81d) was made on the deployed site, before the reviews moved to a local
build (2026-12-15).

### The round's pages

Each of the four reviews (`/design-review`, `/visual-lint`, the `web-designer` agent and `/make-interfaces-feel-better`,
each by a reviewer of its own who has not seen the others') opens every page of one list, on a local build of the
round's commit, at 390, 768 and 1280 px in Chromium, and in Firefox and WebKit where a press, a tap, the keyboard or the
focus is judged. Their method is step 4's ("What a review opens, judges against, finds and returns"). The round is
planned in parts of about 40 pages. The list:

1. The fixed sample (`fixedSample` in `scripts/page-plan.ts`): every page of the sitemap that is no
   entry, which is every page type but the entry page (the home page, the Atlas, each area's index, the A to Z index,
   the Variants index, the Decisions index and every decision, the Galleries page and every pick, the Exhibitions index
   and every exhibition, the Systems index and every system, About, For agents, the Changelog and the Licence), and each
   area's first and last entry by address, each with the specimen page of every variant.
2. A draw of each area's other entries: one in ten of the area's entries, rounded up and at least two, those whose
   SHA-256 of `v<N>:<the entry's address>` is lowest, each with the specimen page of every variant.
3. Version 1's round alone: the pages of each merged pull request that still carried `qa: visual pending` when the
   round was planned (2026-12-12), whose visual review then came after the merge. From 2026-12-15 a pull request's pages
   are reviewed before its merge (step 4), the label is gone, and no later round has such pages.
4. Opened on pages of the list: the 404 page (an address that is no page), the search dialog (a word that finds
   something and a word that finds nothing) and the menu below 64rem.

`pnpm qa:release <N> --round` prints the pages of 1 and 2, from the checkout's catalog and the sitemap of its local
hosted build (`pnpm build:hosted`), never the deployed site's: anyone who runs it again on the same commit gets the
same list. The version's file holds the pages its round opened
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
- A round asks the deployed site for nothing: the reviewers open a local build of the round's commit, so it bills no
  request. Its size is held by the reviewers' usage: 229 pages are about 24 reviewer runs (six parts, four reviews
  each), and the whole site would be about 116 reviewer runs, several windows of the account's five-hour usage limit.

### The round's commit

1. The round looks at one commit of `main`, the round's commit, built on the reviewers' machine (`pnpm build:e2e` in a
   checkout of that commit, served on a port of its own). The planner asks for `main`'s head when the round starts and
   when it ends, and both are the round's commit (`gh api repos/laststance/design-world/commits/main`). A merge while
   the round runs is looked at again as a fix is (3).
2. Between the round's commit and the tag stands one merge: the version's record, `reviews/v<N>.json` and the version's
   row of `CHANGELOG.md`, which change the page `/changelog` by that row and no other page (`lib/changelog.ts` and its
   tests hold the row). The tag stands on that merge. So the row's Commit, written before the merge, is the round's
   commit, the tag's parent.
3. A fix that a finding of the round needs is filed (step 7) and merged, and the four reviews look again, on a local
   build of its commit, at the pages it changed: those of its files (`changedPages` in `scripts/page-plan.ts`) and, when
   it changes a file that shapes every page and names no page of its own, the whole fixed sample
   (`pnpm qa:plan --base <the round's commit>` lists them). Merge every fix first and
   look once, on the last one's commit, which becomes the round's commit; that look's findings join the version's file.
   A page that no fix changed stands as the round saw it.
4. Page QA's run ("Page QA", below) is the workflow started by hand once the round's last fix has merged
   (`gh workflow run page-qa.yml`), so that it stands on the round's commit. E2E's whole run is started by hand beside
   it (`gh workflow run e2e.yml --ref main`, all five projects), so that it stands on the round's commit too; it takes
   43 to 96 minutes (the six runs by hand on `main` from 2026-12-12 to 2026-12-16).
5. `pnpm verify` runs whole on the commit the tag stands on, after the record's merge, since the build and the tests
   read `CHANGELOG.md`. Its log, with its exit status, is kept.
6. `pnpm qa:release <N>` fails when `main`'s head does not follow the round's commit, the commit of Page QA's newest
   run, or the commit of E2E's whole run that counts when it is green, with the version's record alone between them
   (#1080; a red whole run is named as red, whatever its commit). A merge that changes another file (a fix for
   `pnpm verify` or for the gate) is looked at again as in 3, and the record is written again on its commit.

### Before the tag

1. The round (above), and Page QA's run and E2E's whole run on the round's commit.
2. No finding is open.
3. Every workflow of `main` is green. A pull request runs E2E's Chromium project alone, and E2E's other four projects,
   Page QA and the weekly link check run on no pull request, so a version is where they are looked at. Start Page QA by
   hand (`gh workflow run page-qa.yml`) when its newest run is older than 7 days. A run of E2E by hand on `main` with
   all five projects (`gh workflow run e2e.yml --ref main`) counts as E2E's whole run, so a version need not wait for
   the daily run; a green run of fewer projects (`-f projects=`) does not count, and a red one does. A red one is fixed
   first. No check is removed or weakened to make it green; a check that does not serve the purpose leaves only as
   step 6 says.
4. The version's file is written: `reviews/v<N>.json`. It holds the round's date and commit, the pages it opened
   (`pages`), the four counts, and every finding of the version, each with its status (`open`, `fixed`,
   `fixed-with-rule` or `declined`) and its closing fields: `fixedBy` (the pull request that fixed it), `rule` (`heading`
   of `DESIGN.md`, and `test`, the test file, or `null` with `untested` saying why the rule cannot be measured) or
   `reason`. `lib/review-record.test.ts` holds the shape. The `CHANGELOG.md` row of the version takes its four counts
   from this file, and its Commit is the file's commit. The file and the row merge together, as the record (above).
5. `pnpm qa:release <N>` is the gate. It asks GitHub (`gh`) for the runs of every workflow of `.github/workflows/`
   (`REQUIRED_WORKFLOWS` of `scripts/release-gate.ts`: the eight of the merge queue by their runs of the commit at
   `main`'s head, the others by their newest runs on `main`), and names a workflow with no run, with only cancelled or
   skipped runs, still running, red, or, for Source links and Page QA, older than 7 days. E2E's whole run of the five
   projects counts on its own, so that a green run of a part never hides a red run of the whole: the newest run on
   `main` of the schedule or by hand, a green run by hand counting only when its jobs say that each of the five
   projects ran in it, and a red one whatever it ran; for the open issues (a version ships with none); and for the
   merged pull requests, which each `fixedBy` of `reviews/v<N>.json` must be. It names each problem and fails when
   there is one. One red run by hand of `main`'s head can show on both lines of E2E with one address, since the row E2E
   reads every run of the head. It also fails when `reviews/v<N>.json` is missing, has an open finding, lists no `pages` or
   lacks a page of the round, or when its commit, the commit of Page QA's newest run or the commit of a green whole run
   of E2E that counts does not stand for `main`'s head ("The round's commit", 6), naming the run and both commits. It
   reads the round's pages from the sitemap of the checkout's local hosted build
   (`pnpm verify` makes it), and fails when that sitemap is missing or lacks a page of the checkout. It cannot see
   `pnpm verify`, and its last line says so.
6. Once the record has merged: `pnpm verify` whole on `main`'s head, then `pnpm qa:release <N>` there, then the tag
   `v<N>` on that commit.

The tests keep the files honest. They fail on a wrong shape, an id used twice, a count that is not the number of
findings, a `fixed-with-rule` whose heading `DESIGN.md` does not have or whose test file does not exist, a `declined`
with no reason, and an `open` finding in a version that `CHANGELOG.md` lists.

## Page QA: every page of a local build

Page QA is the mechanical check of every page, on a local build of the commit. `pnpm qa:pages`, after `pnpm build:e2e`,
serves this checkout's `dist/` on a port of its own (8825; `--port` another) and opens every address of the hosted
build's sitemap (`.hosted-build/dist/sitemap.xml`) and every specimen page (`/specimens/<variant-id>`) in Chromium,
Firefox and WebKit in four windows: 390 px with a touch screen, 768 px with a touch screen, 768 px with a mouse and
1280 px with a mouse (`QA_WINDOWS` in `scripts/page-qa.ts`). It fails on any of:

- an answer that is not 200;
- horizontal overflow of the page, with the element that reaches furthest named;
- a console error or a page error.

E2E holds none of these on every page: no sweep of `tests/site/` fails on a console error of every page, and none reads
overflow at 768 px with a mouse or at 1280 px on every page in three engines. Page QA runs no axe (#794).

The 390 px width is opened as a phone: Chromium and WebKit with `isMobile` and `hasTouch` (a touch screen, so the
pointer is coarse, as a phone's is), Firefox with `hasTouch` alone, since Playwright's Firefox has no mobile mode (its
pointer is coarse, its layout viewport is not a phone's). A desktop window of that width has a fine pointer and read a
page as sound that was wider than a phone's window (`DESIGN.md`, "Text and controls fit a phone"). The 768 px width is
opened both ways (#507): as a tablet with `hasTouch` in all three engines (a coarse pointer, so touch-layout overflow
is measured there too), and as a narrow desktop window with a mouse (a fine pointer, as a desktop browser that a reader
makes narrow has), since a width is judged neither in a desktop window alone nor in a touch window alone. The 1280 px
width stays a desktop window. A failure names its window (`768 px mouse`).

A page with a problem is opened a second time. A fault that is there again fails the run. One that is gone (a browser or
a server that a load slowed past a limit) is listed as flaky, and fails nothing. At the second look an answer of 304 is
the page's own, as 200 is: Firefox asks the server again for the page it has just loaded and is told that it has not
changed, where Chromium and WebKit load it anew.

It also fails when it opened fewer pages than there are, and when the build's sitemap is missing or lacks a page of the
checkout (a build older than the checkout). It writes its result as JSON (`.qa-pages/result.json`). Options:
`--engine`, `--shard n/m`, `--port`, `--origin`, `--sitemap`, `--out` and `--concurrency` (2 pages at once for each
engine; the workflow takes 4 on a runner of its own).

**It asks the deployed site for nothing.** It has no default origin: with no `--origin` it serves the checkout's build
itself, and `--origin` takes a server of this machine alone, refusing the deployed site with the bill (`originProblem`).
A page of the build that asks the deployed site for a file fails, and the request is aborted
(`deployedSiteRequestProblem`).

**CI runs it once a week and when started by hand, never on a deploy or a pull request.** The workflow
`.github/workflows/page-qa.yml` builds the commit once (`pnpm build:e2e`) and hands the builds to 12 jobs (each engine
of `QA_ENGINES` in 4 shares), which serve them on the runner and open their share in the four windows: 13,776 page
loads for the 1,148 pages of 2026-12-11. It runs on Sunday, and by hand before a version, on the round's commit
(step 8), where the release gate reads its newest run. A share that fails fails the run, and its result is kept as an
artifact. Its time on a runner is not measured yet: its first runs measure it. Until 2026-12-15 it was Production QA,
which opened the deployed site after each deploy and once a week; the owner stopped that when the bill for the
deployed site's CDN passed 40 dollars.

A failing run is a fault of the commit. Fix it in a pull request of its own, now.

## Where the parts live

| Part                                     | File                                                |
| ---------------------------------------- | --------------------------------------------------- |
| Page QA, and its rules                   | `scripts/qa-pages.ts`, `scripts/page-qa.ts`         |
| Page QA's workflow, weekly and by hand   | `.github/workflows/page-qa.yml`                     |
| The plan of a review, and its rules      | `scripts/qa-plan.ts`, `scripts/page-plan.ts`        |
| The rule of what a page shows            | `scripts/pull-request-qa.ts`                        |
| The release gate                         | `scripts/qa-release.ts`, `scripts/release-gate.ts`  |
| A version's round of pages, and its draw | `versionRoundPages` of `scripts/release-gate.ts`    |
| The version files                        | `reviews/v<N>.json`, read by `lib/review-record.ts` |
| The checklist of a pull request          | `.github/pull_request_template.md`                  |
| The CodeRabbit CLI's review policy       | `.coderabbit.yaml`                                  |
| The pre-gate's list of root files        | `.gstack/pregate.json`                              |
| What a finding becomes                   | `DESIGN.md`, "Rules" and "Patterns"                 |
| No check asks the deployed site          | `deployed-site.test.ts`                             |
