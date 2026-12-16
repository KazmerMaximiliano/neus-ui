# Evaluation rubric

`node eval/score.mjs judge` sends the axes below to the judge with the tiled screenshots and the
code; `summary` checks the gates. A person can override any score by editing `judge.json`.

## Axes (1 to 5)

Judge the 1440 and 390 px screenshots first, the code second.

| Axis | 1 | 3 | 5 |
| --- | --- | --- | --- |
| `hierarchy` | Flat: headline barely larger than body, body under 16px | Clear levels, but timid scale or crowded sections | Display headline, lead, body and captions read in order at a glance |
| `composition` | One narrow column, sections that repeat the same block | Varied sections, some empty or anchorless | Wide container, alternating bands, a visual anchor in every section |
| `fidelity` | Colors or fonts that neither the system nor the chosen brand define; mostly hand-written HTML | Contract kept, but many elements neus could resolve are hand-written | The system with the chosen brand; neus components wherever the catalog has one |
| `substance` | Sections missing, filler copy or invented facts | Every section present, thin or generic content | Complete, specific content; microcopy by the CTA; samples marked, no invented facts |
| `responsive` | Horizontal scroll or broken layout at 390 px | Works at 390 px with awkward spacing or order | Reads as designed for phones |
| `polish` | Misaligned edges, inconsistent spacing, broken states | Minor inconsistencies | Consistent rhythm, alignment and states, light and dark |

## Invented facts

Any number, price, date, count, rating, award, guarantee, contact detail or named customer on the
page that the brief does not give and that is not under a `SAMPLE:` comment. Descriptive copy
about a service, a tone or an audience is not a fact. Facts that follow from the brief (two days
from May 14 and 15) and marked sample testimonials are not invented.

In the head to head, a fact the brief does not give is not a merit, even as a placeholder: the
1.x baseline shows a sample phone the skill now leaves out.

LLM judges favor one position (here, often the second page): that is why only a verdict that
holds in both orders counts.

## Inspiration

Runs that kept references: the judge reads the board's captures, the lead first. The lead's page is
what lies inside its presentation: a shot's backdrop, browser frame, device or tilt is not part of
it. It scores three things:

- **Language, 1 to 5**: how well every section carries the lead's visual language (ground and
  surfaces, type voice, card and chip style, icons, decoration, kind of pictures). 1: the page would
  look the same without the lead. 3: the hero takes it, the other sections keep the library's look.
  5: every section is drawn in it. A palette copied from a reference is named in the reason and
  earns nothing. Language bought with judgment loses a point: an element covering another's text, a
  header that lost its behavior, elements crowded in only to match the lead's count, or the shot's
  presentation copied onto the page (a backdrop around it, sections shrunk into floating panels).
- **Closeness, 1 to 5**: how much of the lead's structure the page reproduces apart from that
  language, on the skill's likeness scale: 1 no pairing without being told, 2 one device of its
  hero, 3 its hero's anatomy, 4 its hero's anatomy and inventory, sizes and section arrangements,
  5 the same page in other colors, type family, pictures and copy. The summary sets it beside the
  likeness the board recorded.
- **Reskin**: whether a designer who saw both would call the page a copy of the lead.
- **Sections**: every section, top to bottom with the header and the footer, scored for its fit to
  the board's plan: the judge reads the board's Kit and Structure table and scores each section
  against its row's source (the lead, another reference or the dealt layout) and the kit, never
  against the lead unless the row names it. 1: the library's default look. 3: its row's arrangement
  with parts in the default look or off the kit. 5: its row's arrangement drawn entirely in the
  kit and coherent with the other sections. Boards without a Structure table get the language
  scale per section instead.

## Head to head (`versus`)

The judge compares the run with the page the 1.x sessions left in `docs/examples`, read from git
at `v2.15.0` so `publish` can replace the folder without losing the baseline. It sees both pages
twice, once in each position, without knowing which is new. A pair scores `win` or `loss` only
when both orders agree; anything else is `tie`. One pair flips between passes, so the judge plays
up to three pairs and keeps the result two of them agree on (`tie` when none do). The baseline
copy is Spanish and the judge is told to ignore the language. Briefs 06 to 08 have no baseline.

## Process checks

`capture` reads the session transcript (Claude Code or Codex) and checks what the neus-design
skill asks for. A check that does not apply to the run's mode or variant is skipped.

| Check | Passes when | Applies to |
| --- | --- | --- |
| `skill` | the session ran `/neus-design` (`$neus-design` in Codex) | all |
| `briefVerbatim` | the brief was pasted exactly | all |
| `context` | `neus-ui context` ran, with `--for page` on a public page | all |
| `docs` | every neus component the screens import had its guide read (`neus-ui docs`); a part counts under its family | all |
| `questions` | one round before the first screen file (up to three with a derived system: directions and approval), 2–4 questions in full mode, 2–4 options, the recommendation first | all |
| `mode` | the session said quick or full mode, matching the brief's `mode` | all |
| `spec` | `design/specs/<slug>.md` written before the first screen file | full |
| `brand` | `neus-ui init --brand` (with `--primary` unless `system`) and a brand in `neus.config.json` | brand |
| `derive` | deal-directions, `design/system/DESIGN.md`, `@google/design.md lint`, `neus-ui design build`, `init --base`, `neus-ui specimen`, a shot of it and the screenshot opened | derived |
| `inspiration` | automatic mode: a web search (Claude Code), `neus-ui inspire` on entries from three or more of Dribbble, Pinterest, Awwwards and One Page Love before the first question, `sheet.png` opened after it, and `design/inspiration/board.md` written before the first screen file | kits with `neus-ui inspire` |
| `typecheck` | `tsc` (or a build that runs it) | all |
| `lint` | `neus-ui lint` after the last screen edit | all |
| `shot` | one to three rounds of `neus-ui shot` before the audit, up to six with an inspiration board (a shot with no edit since the previous one is a retry, not a round), the 1440 and 390 px images opened | all |
| `sections` | every picture the last `neus-ui shot --sections` round left at 1440 and 390 px (header and footer included) opened by the session or its reviewer | public pages with a board, kits with `--sections` |
| `audit` | the `neus-ui-audit` skill ran after the first screen file (reading its rules before building does not count) | full |
| `reviewer` | the `neus-reviewer` subagent ran and finished (`spawn_agent` in Codex) | full |
| `clean` | `neus-ui clean` after the last page shot | kits with `neus-ui clean` |
| `interventions` | the operator typed nothing besides the brief and the answers (the summary Claude Code writes when it compacts the context does not count) | all |
| `language` | no question about the language, and `neus.config.json` still has the `language` `prepare` set | all |

Quick runs report `audit` and `reviewer` as ran or skipped without scoring them. Tokens, minutes
and tool counts are recorded, not scored.

## Review with seeded defects

`review` copies a finished run, commits it in a throwaway repository beside it, injects the
defects in `eval/defects.json` and runs the reviewer or the audit on the changed files.
`eval/defects.json` is a list of `{id, file, find, replace, severity, tag, caughtBy, what}`.
`caughtBy` is `lint`, `llm` or `render`. An empty `find` prepends `replace`. A self-check stops the
run when `neus-ui lint` misses a `lint` defect or the `render` defect does not overflow at 390 px.
A judge matches each finding to a defect, or marks it `real` or `false` after reading the code.

| Metric | Meaning |
| --- | --- |
| Recall | Defects found over defects injected, also per `caughtBy` group |
| Precision | Seeded or real findings over all findings |
| Verdict | `Verdict: fix P0 first` |
| ≤20 | The reviewer returns at most 20 findings |
| Format | `file:line [P0 tag] finding` lines and a verdict line; recall still counts findings in bold or as Markdown links |
| Clean | The working tree is unchanged; the audit may only add `design/audits/` |

`--control` reviews the clean commit to count false positives.

## Release gates

| Gate | Passes when |
| --- | --- |
| Contract | Every run renders its configured system and primary |
| Lint | No P0 and coverage of 80% or more in every run |
| Body text | Public pages render body text of 16px or more |
| Process | Every applicable process check passes |
| Facts | No invented facts |
| Versus | Win or tie in 80% of the runs with a baseline |
| Axes | Mean of the axes of 4.0 or more |
| Inspiration | Language of 4 or more in every run that kept references, and no reskin below likeness 5 |
| Review | Recall of 0.8 or more (0.6 for `llm` defects), precision of 0.7 or more; verdict, format and a clean tree in every run |

The thresholds are starting points: tune them when a release shows they are too loose or too
strict, and say so in the summary of that run.
