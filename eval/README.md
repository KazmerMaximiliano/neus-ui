# Design evaluation

Eight fixed briefs measure the AI design kit end to end: the `neus-design` skill builds a page from
a brief, and the page, the process and the review tools are scored. Nothing here ships in the npm
package.

You start with no projects: `score.mjs` creates a clean one for each run from the briefs in
[`briefs/`](./briefs/). Every evaluation follows the same steps:

| Step | What happens | Command |
| --- | --- | --- |
| 1. Pack | The library and the kit as they are in this repository become a tarball | `pnpm build && pnpm pack` |
| 2. Create | One clean Vite project per run, with the tarball installed and `neus-ui init` done | `prepare` |
| 3. Generate | An agent builds the brief's page in that project | By hand, or `run` |
| 4. Capture | Screenshots, code, transcript and process checks are saved in `runs/` | `capture` |
| 5. Score | A judge scores the page; the summary checks the release gates | `judge`, `summary` |

`run` does steps 2, 3 and 4 without a person.

## Names

| Term | Meaning |
| --- | --- |
| Brief | A file in `briefs/`, named by its `id` (`05`) |
| Variant | `brand`: the built-in Neus system with a brand. `derived`: a system derived in None mode |
| Run | `<brief>-<variant>`, such as `05-brand`; Codex runs end in `-codex` |
| Label | Any name you choose for a round of runs, such as `v4.1`. It groups the projects and the results |

The project of a run goes to `../neus-eval-runs/<label>/<run>`, outside this repository, and its
results to `eval/runs/<label>/<run>`, which git ignores.

## Requirements

- Node and pnpm in the versions `package.json` names, and `pnpm install` done in this repository.
- Claude Code (`claude`) installed and signed in. It builds the pages and judges them.
- Chrome, Edge or Chromium, for the screenshots.
- The `v2.15.0` git tag (`git fetch --tags`), which holds the pages `judge` compares with.
- Codex (`codex`), only for the Codex runs.

## Quick start

One run from nothing to a score, from the root of this repository:

```bash
pnpm install
pnpm build && pnpm pack                                   # writes neus-ui-<version>.tgz
node eval/score.mjs run 05-brand --label v4.1             # creates the project, builds the page, captures it
node eval/score.mjs judge --label v4.1
node eval/score.mjs summary --label v4.1                  # writes eval/runs/v4.1/summary.md
```

`run` and `judge` start real Claude sessions, which cost money or plan usage. To build the page
yourself instead of with `run`, follow the next two sections.

## Which runs

| Set | Runs | When |
| --- | --- | --- |
| `smoke` | `01-brand`, `03-derived`, `05-brand`, plus the [review](#review-with-seeded-defects) | Any change to the skills, the reviewer or `score.mjs` |
| `likeness` | `07-brand` and `08-brand`: whole public pages | A change to how pages take their references (inspiration, likeness) |
| Full | Briefs 01 to 06 in both variants (12), and Codex on `03-brand` and `05-brand` | Before a release that reworks the kit |

`prepare` and `run` accept `smoke`, `likeness` or one run. The full set has no name: create its
runs one by one, as shown below.

The smoke set covers every path of the kit:

| Run | What it exercises |
| --- | --- |
| `01-brand` | Full mode on a product's public page: brand question, composition, spec, the product's own interface in the hero, audit and reviewer |
| `03-derived` | Quick mode on a widget in None mode: the whole derivation (directions, DESIGN.md, build, specimen), lint after the last edit, no audit |
| `05-brand` | Full mode on a local business: the project's language without asking, missing facts left out, sample content, audit and reviewer |
| review | `neus-reviewer` (Claude Code and Codex) and `neus-ui-audit` against `defects.json`, with the kit as it is in this repository |

## Create the projects

Skip this section if you use `run`: it creates the projects itself, and stops if they already exist.

1. Pack the library from this repository (then `git checkout pnpm-lock.yaml` if it changed). Do it
   again after any change to `skills/`, `agents/` or `cli/`: `prepare` refuses an older tarball.

   ```bash
   pnpm build && pnpm pack
   ```

2. Create the projects with a set or one run:

   ```bash
   node eval/score.mjs prepare smoke --label v4.1                      # three projects
   node eval/score.mjs prepare 05-brand --label v4.1                   # one project
   node eval/score.mjs prepare 05-brand --label v4.1 --agent codex     # one project for Codex
   ```

   For the twelve Claude Code runs of the full set:

   ```bash
   for brief in 01 02 03 04 05 06; do
     for variant in brand derived; do
       node eval/score.mjs prepare $brief-$variant --label v4.1
     done
   done
   ```

For each run, `prepare`:

- creates a Vite React project in `../neus-eval-runs/<label>/<run>`;
- installs the tarball and runs `neus-ui init --system neus|none --language en`;
- writes the prompt (`/neus-design` and the brief) to `../neus-eval-runs/<label>/<run>.prompt.md`,
  beside the project so the agent does not find it;
- prints the commands for the next steps. On macOS, with a single project, it also copies the prompt
  to the clipboard.

It never overwrites a project: delete the folder or choose another label to repeat a run. Keep the
projects while you work with their results, because `reprocess` and `review` read them.

## Generate the pages by hand

Repeat these steps for each project:

1. Start the agent in the project without your user plugins and hooks, so only the kit shapes the
   result:

   ```bash
   cd ../neus-eval-runs/v4.1/05-brand
   NEUS_KEEP_ARTIFACTS=1 claude --setting-sources project,local
   ```

   `NEUS_KEEP_ARTIFACTS=1` makes the skill's closing `npx neus-ui clean` keep `.neus/`, which
   `capture` reads (the reference captures and the section pictures).

2. Paste the contents of `05-brand.prompt.md` without adding instructions.

3. Answer every question with the recommended option (first in each list). For pictures choose
   placeholders, and for facts the brief lacks choose to leave them out. Allow the web searches and
   `npx neus-ui inspire` when it asks for permission. Do not intervene until it delivers. The briefs
   give no references, so every run exercises automatic inspiration.

4. Back in the root of this repository, capture the run with the command `prepare` printed:

   ```bash
   node eval/score.mjs capture ../neus-eval-runs/v4.1/05-brand --brief 05 --variant brand --label v4.1
   ```

   It runs `neus-ui shot` on the brief's route with the project's own CLI (reusing the server the
   session left, or starting the dev script), stops the server, runs `neus-ui lint`, copies the
   screenshots, the code and the session transcript (Claude Code deletes transcripts after 30
   days), and checks the process the skill followed. It refuses a project whose neus-ui version
   differs from this repository's.

**Codex.** Create the project with `--agent codex`, start it with
`NEUS_KEEP_ARTIFACTS=1 codex --search` (web search for the inspiration step) and add
`--agent codex` to `capture`. The prompt starts with `$neus-design`. These runs check that the skills
and `neus-reviewer.toml` work there. Codex has no `--setting-sources`: turn off your own Codex
plugins for the run, or the session may load their skills.

## Generate the pages unattended

`run` creates the projects, drives Claude Code through the Agent SDK (installed on first use in
`runs/.sdk`, which git ignores) and captures each one. It needs the tarball of step 1 and takes the
same sets and runs as `prepare`, for Claude Code only:

```bash
node eval/score.mjs run smoke --label v4.1
```

To compare the kit before and after a change, keep a tarball from before it:

```bash
mkdir -p eval/runs/kits
cp neus-ui-<version>.tgz eval/runs/kits/before.tgz                     # before the change
# make the change, then pnpm build && pnpm pack
node eval/score.mjs run likeness --label before --kit eval/runs/kits/before.tgz
node eval/score.mjs run likeness --label after                         # the tarball of this repository
node eval/score.mjs judge --label after --versus before                # head to head between the two kits
node eval/score.mjs summary --label after --against before
```

Both tarballs must have the version in this repository's `package.json`: `capture` refuses any other,
and `run` captures after the session has already been paid for.

The session runs Opus 5.5 at high effort with the project's settings only (no user plugins or
hooks), allows every tool, and answers each question the way the manual runs do: the recommended
option, placeholders for pictures, leaving out facts the brief lacks, and the likeness level
`--likeness` names (3 by default; the closest level offered when that one is not). When the session
stops before a page shot it is continued once with "Go on with your recommendation", which the
process checks count as an intervention. `--budget` caps the estimated cost of each run in US
dollars (60 by default). The progress log is beside the project (`<project>.log`), and
`metrics.json` records the kit, the cost, the turns and every answer given.

With a Pixabay key in `PIXABAY_KEY`, `run` sets up the project with `init --photos pixabay` (through
`NEUS_PHOTOS_KEY`), as a user who set previews up, so a kit from before `init --photos` cannot take
it. The key is never written to `metrics.json`, which only records that previews were on.

## Score

```bash
node eval/score.mjs judge --label v4.1                       # rubric, invented facts and head to head
node eval/score.mjs summary --label v4.1 --against v4.0      # runs/v4.1/summary.md with the gates
```

`judge` tiles the screenshots so the judge can read 16px text, asks `claude -p` (Opus, read-only,
without user settings) for the rubric and the invented facts, then compares the run with the
`v2.15.0` baseline, or with the same run in the label `--versus` names, in both positions, up to
three times, and keeps the majority. Briefs 06 to 08 have no baseline: without `--versus` they get
no head to head. It skips runs that already have `judge.json`; `--force` judges them again and
`--run <id>` judges one.

`--against <label>` is optional: it adds a table of what moved in the runs both labels share, so that
label must have captured runs in `eval/runs/`. [`rubric.md`](./rubric.md) explains the axes, the
process checks and the gates.

After a change to the checks in `score.mjs`, `node eval/score.mjs reprocess --label v4.1`
computes them again from the saved transcripts, without a new shot.

## Review with seeded defects

`review` copies a finished project, injects the defects in `defects.json` and measures how many the
reviewer finds. The defects are exact text replacements written against one page, the `v2.15`
`05-brand` run, so a new `05-brand` page does not work with them.

### Get the project it reviews

That run is not in git. With its saved code in `eval/runs/v2.15/05-brand/code`, rebuild the project
under the label `fixture`:

```bash
node eval/score.mjs prepare 05-brand --label fixture
rm -r ../neus-eval-runs/fixture/05-brand/src
cp -R eval/runs/v2.15/05-brand/code/. ../neus-eval-runs/fixture/05-brand
(cd ../neus-eval-runs/fixture/05-brand && pnpm add lucide-react)      # the page's icons
node eval/score.mjs capture ../neus-eval-runs/fixture/05-brand --brief 05 --variant brand --label fixture
```

`capture` reports that it found no transcript, which is expected: no session ran here.

Without that code, create and capture any run of your own, rewrite `defects.json` against its files
([format](./rubric.md#review-with-seeded-defects)) and pass that run to `--from`.

Check the project before paying for a review. `--dry` injects the defects and confirms that lint and
the render catch the ones they should, without running a reviewer:

```bash
node eval/score.mjs review --from fixture/05-brand --label v4.1 --runner claude-reviewer --dry
```

### Run the review

```bash
node eval/score.mjs review --from fixture/05-brand --label v4.1 --runner claude-reviewer --runs 1
node eval/score.mjs review --from fixture/05-brand --label v4.1 --runner claude-audit --runs 1
node eval/score.mjs review --from fixture/05-brand --label v4.1 --runner codex-reviewer --runs 1
node eval/score.mjs review --from fixture/05-brand --label v4.1 --runner claude-reviewer --runs 1 --control
```

One run per runner is enough for the smoke set; use `--runs 3` for a release. `--control` reviews the
page without defects, to count false positives. Each run copies the project beside it, installs its
dependencies, replaces the skills and the reviewer with this repository's for both agents, commits it
in a throwaway repository, injects the defects and repeats the `--dry` check. It then starts the dev
server, runs the reviewer on the changed files and scores its report against the key. Results go to
`runs/<label>/review/summary.md`.

After a change to the parser or the matching,
`node eval/score.mjs rescore --from fixture/05-brand --label v4.1 [--runner codex-reviewer]`
scores the saved reports again without running the reviewers.

## Add a brief

1. Create `briefs/<id>-<name>.md` with the next free two-digit `id`. The text after the front matter is
   the prompt, pasted verbatim:

   ```markdown
   ---
   id: 09
   slug: <name>
   surface: page
   mode: full
   route: /
   leaks: <brand>, <subject>*
   ---

   A page for '<Brand>', <who or what, doing what, where>.
   It must include <the sections or controls the page needs>.
   ```

   | Field | Value |
   | --- | --- |
   | `id` | The number used in run names and in `--brief` |
   | `slug` | The brief's folder in `docs/examples` at the `v2.15.0` tag; a new brief has none, so any name works |
   | `surface` | `page` (public page) or `app` (product screen) |
   | `mode` | The mode the skill should pick: `quick` or `full` |
   | `route` | The route `capture` opens |
   | `leaks` | Words of this brief that nothing an agent reads may contain; `*` ends a stem |

2. Check that the kit's own examples do not give the brief away:

   ```bash
   pnpm exec vitest run cli/neutral-kit.test.mjs
   ```

3. Use it like any other: `node eval/score.mjs run 09-brand --label v4.1`. To include it in a set, add
   the run to `SUITES` in `score.mjs`.

## Files

| Path | Contents |
| --- | --- |
| `briefs/` | The prompts, with the front matter described in [Add a brief](#add-a-brief) |
| `rubric.md` | Axes, invented facts, the blind head to head, process checks, review metrics and release gates |
| `score.mjs` | `prepare`, `run`, `capture`, `reprocess`, `judge`, `summary`, `review`, `rescore` and `selftest` |
| `defects.json` | Defects `review` injects |
| `runs/<label>/<run>/` | One run: `metrics.json`, `judge.json`, `shots/`, `code/`, `transcript/` and `inspiration/` (what `neus-ui inspire` captured), kept out of git |
| `runs/<label>/review/` | One folder per review run and `summary.md` |

`node eval/score.mjs selftest` checks the transcript, defect and verdict logic without running
anything.
