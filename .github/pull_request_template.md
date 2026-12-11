## What changed, and why

<!-- One or two sentences. Follow-up work goes into an issue, not into this body. -->

Closes #

## Checklist

Every pull request follows `PR_CYCLE.md`.

- [ ] Purpose: what does this pull request do for a person who is looking for a name? One line, from the issue's
      "Purpose:" line (`PR_CYCLE.md`, step 1; `PRODUCT_GOAL.md`, "The purpose"):
- [ ] Spec: the issue above was filed with `/spec`. A fix for a review finding names the finding's id in it.
- [ ] Implement: built from that issue with `/pstack:poteto-mode`. Every question was answered with the recommended
      option and written down, here or in the issue.
- [ ] Open: this pull request was opened with `/gstack-ship`. It changes no version and no `CHANGELOG.md`, makes no
      `TODOS.md`, and links an issue for each follow-up.
- [ ] I read `DESIGN.md` and built from its tokens, rules and patterns.
- [ ] `pnpm exec vitest run`, `pnpm check`, `pnpm lint`, `pnpm exec fallow` and `pnpm format:check` are green.
- [ ] Every check of this pull request's CI is green, E2E and Walk among them. The branch rule of `main` holds the merge
      until the checks of `PR_CYCLE.md`, step 4, are green, and the merge queue runs them again on the merge group
      (`gh pr merge <number> --auto`).
- [ ] Screenshots of each changed screen at 390, 768 and 1280 px are attached, and a video where something moves.
- [ ] If this fixes a class of fault (not a one-off), `DESIGN.md` holds the rule (a token, a rule or a pattern), and a
      test measures it where it can be measured.
- [ ] After the deploy, the production QA comment is green. If the pull request carries `qa: visual pending`, its
      visual review is recorded with `pnpm qa:record`.
