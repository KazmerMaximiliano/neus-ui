# Design with AI

[Getting started](./README.md) · [Documentation](../README.md)

Neus UI ships the knowledge an AI coding agent needs to design with it: the six DESIGN.md
specifications, the component guides, a design skill, an audit skill and a review
subagent. `npx neus-ui init` installs them in your project for Claude Code and Codex, so
`/neus-design` in Claude Code, or `$neus-design` in the Codex CLI, designs screens with your
system, your components and your tokens.

## Set up

```bash
npm install neus-ui
npx neus-ui init
```

`neus-ui init` detects the framework and how it renders, then asks, with arrow-key choices
(↑/↓ to move, Enter to confirm, Ctrl+C to cancel without writing anything):

1. **Design system**: one of the six, or **None** to let the agent derive one for the project.
2. **Color scheme**: light or dark.
3. **Action colors**: keep the system's (the `neus-design` skill can choose a brand later), or
   type primary, success, error, info and warning.
4. **Language** of user-facing copy.
5. **Agents**: Claude Code, Codex or both.
6. **Photo previews while designing**: none (labelled placeholders until your photos arrive),
   Pixabay, Unsplash or Openverse. Pixabay and Unsplash ask for their free key without echoing
   it; Openverse needs none.

| Service | Key | Limits | Cut-outs |
| --- | --- | --- | --- |
| [Pixabay](https://pixabay.com/api/docs/) | Free | 100 searches a minute per key | Yes |
| [Unsplash](https://unsplash.com/documentation) | Free Access Key | 50 searches an hour until Unsplash approves the app | No |
| [Openverse](https://api.openverse.org/) | None | A daily limit of anonymous searches per address | No |

The key goes to `.env.development.local`, under the variable the host exposes to the browser
(`VITE_UNSPLASH_KEY`, `PUBLIC_PIXABAY_KEY` in Astro, `NEXT_PUBLIC_…` in Next.js), and init adds the
file to `.gitignore` when git does not ignore it; `neus.config.json` records only the service
(`photos`). With `--yes`, `--photos <service>` takes the key from `NEUS_PHOTOS_KEY`, never from a
flag, so it stays out of the shell history. Your own photos always come first: previews only fill
the frames you have no photo for, and each stays marked `SAMPLE:`. Each service's terms are in
[MediaPlaceholder](../components/MediaPlaceholder.md).

`npx neus-ui init --yes` accepts the defaults; flags such as `--system carbon` or
`--primary "#0f766e"` set values directly. Run `npx neus-ui init --help` for all of them. Run
it again at any time to change the system or colors: it rewrites the managed files, removes
the skills an earlier version installed under another name, keeps yours and updates the
`data-design-system` / `data-color-scheme` values it finds in the root layout.

In a terminal, every `neus-ui` command opens with a half-second NEUS banner and the version.
Pipes, agents and `--json` get the output alone.

## What it writes

| File | Owner | Purpose |
| --- | --- | --- |
| `neus.config.json` | `neus-ui init` | Framework, rendering mode, system, derived system, scheme, colors, brand, language, agents and paths |
| `<styles>/neus.theme.css` | `neus-ui init` | Custom action colors as static CSS (server-rendered hosts) |
| `<source>/neus/neus.theme.ts` + `NeusRoot.tsx` | `neus-ui init` / you | Global ThemeProvider values and root (client-only hosts) |
| `<styles>/neus.overrides.css` | You | Project-wide token overrides, including the brand's ground, ink and faces |
| `<styles>/neus.system.css` | `neus-ui design build` | None mode: the derived system, compiled from `design/system/DESIGN.md` |
| `src/layouts/NeusLayout.astro` | You | Astro layout with theme attributes, fonts and stylesheets |
| `.claude/skills/neus-design`, `.claude/skills/neus-ui-audit` | `neus-ui init` | Skills for Claude Code |
| `.agents/skills/neus-design`, `.agents/skills/neus-ui-audit` | `neus-ui init` | The same skills for Codex |
| `.claude/agents/neus-reviewer.md`, `.codex/agents/neus-reviewer.toml` | `neus-ui init` | Fresh-eyes review subagent |
| `AGENTS.md` block, `CLAUDE.md` | `neus-ui init` (block only) | Points every agent session to the skills |

Managed files are copies, not symlinks, and are replaced on every run: keep project rules
in `AGENTS.md` outside the `neus-ui` markers. Commit all of them.

## How a design session runs

The `neus-design` skill runs in the main conversation, where it can ask and iterate. It
works in full mode for new public pages, new products and multi-screen flows, and in quick
mode for one screen, a widget or a change: quick mode skips the spec file, the audit and the
reviewer, and keeps the brand question, `neus-ui lint` and the screenshots.

1. **Contract.** Runs `npx neus-ui context` (the active system, key tokens, catalog,
   which component answers which need, the icon set the project depends on and the stock
   photo service init set, with the props that turn on MediaPlaceholder previews) and `npx neus-ui docs <Name>` for each component it
   will use.
2. **Inspiration**, while the brand or the system is still open (below): pictures of real
   designs, searched automatically or supplied by you, screened and recorded in
   `design/inspiration/board.md` before any brand or brief.
3. **One round of questions** for every new page, screen or product: the brand when it was
   never decided (two or three directions built for the subject, or the system as it is),
   the composition of a public page, pictures (your own photos or labelled placeholders; it
   never asks for a stock photo key, which init sets), the icon set when the project has none
   (`@fluentui/react-icons` recommended, `@phosphor-icons/react`, `lucide-react` or
   `@tabler/icons-react`; the installed dependency records the choice) and missing facts. The chosen brand is applied
   with `npx neus-ui init --primary <hex> --brand "..."` and a block of ground, ink and font
   tokens in `neus.overrides.css`, and recorded in `neus.config.json`.
4. **System derivation**, in None mode only (below).
5. **Spec.** Writes `design/specs/<slug>.md`, so another session, in Claude Code or Codex,
   continues in the same direction.
6. **Build.** Composes Neus components, choosing the lowest step of the customization
   ladder: props, palette, tokens, part classes, part styles.
7. **Verify.** Runs `neus-ui lint` and the `neus-ui-audit` skill, looks at the render with `neus-ui shot` (up to
   three rounds of screenshots and fixes), then asks the `neus-reviewer` subagent for an
   independent review of new public pages, products and multi-screen flows.

## Screenshots: `neus-ui shot`

```bash
npx neus-ui shot /                       # starts the dev script if needed
npx neus-ui shot / /pricing --widths 1440,768,390
npx neus-ui shot / --url http://localhost:3000 --json
npx neus-ui shot / --compare .neus/inspiration/1-dribbble-com.jpg --frame 64,56,896,460
npx neus-ui shot / --sections            # also one picture per top-level block of the page
npx neus-ui shot / --widths 1440 --compare .neus/inspiration/1-dribbble-com-2.jpg --frame 0,0,1280,900 --section 3
npx neus-ui shot --stop                  # stops the server neus-ui shot started
npx neus-ui clean                        # stops it and deletes .neus/ (captures, shots, logs)
```

`neus-ui shot` captures every route full page at each width into `.neus/shots/<route>-<width>.png`
and reports horizontal scroll, content cut off by `overflow: hidden`, FormTemplate rows with fields of uneven height, console errors, the body text size, fonts that did
not load, solid buttons per viewport, blocks laid over the top third of a picture (where a card
would hide a face or a head) or over text (a card under the picture it should hang from, a
cut-out over a card), cards of one list off its grid (a staircase, a zig-zag, a centered last row) or
with titles at different depths, MediaPlaceholders that previewed no photo though the project has a stock
photo service, and the active system, scheme and primary color. With a service it waits for the previews to
load, and it keeps the page's storage in `.neus/browser-state.json`, so previews stay cached
between rounds. Without
`--url` it runs the project's `dev` script, reads the URL it prints and leaves it running for
the next round; the skill stops it when it delivers. `--compare <image>` also writes `.neus/shots/<route>-compare.png`: the image on
the left and the top of the first route's widest shot on the right, cut to the image's
proportions, so a reference and the build can be read side by side. `--frame x,y,width,height`
crops the image to the page first, leaving out how a gallery shot presents it (a backdrop, a
browser frame, a device). `--sections` also cuts every top-level block of the page (the header,
each section, the footer) into `.neus/shots/sections/<route>-<width>-<n>-<name>.png`, named after
its label or first heading, so each one can be read at full size; the skill reviews them one by one
against its inspiration board. `--section <n>` with `--compare` puts the page's nth block, whole, on
the right instead of the top of the page, in `.neus/shots/<route>-compare-<n>-<name>.png`, so a
section below the hero can be read beside the part of a reference it follows; it leaves
`.neus/shots/sections/` as the last `--sections` round wrote it. `.neus/` ignores itself in git.

A design session leaves tens of megabytes there. `npx neus-ui clean` stops the dev server and
deletes `.neus/`; the skill runs it once the reviewer's fixes, the last shot and lint are done,
and a later round captures again. With `NEUS_KEEP_ARTIFACTS` set it only stops the server.

It uses an installed Chrome, Edge or Chromium (or `--browser <path>`) through
`playwright-core`, an optional dependency of neus-ui, and never downloads a browser. When it
finds none it exits with code 2, and the skill says so instead of claiming it reviewed the
render.

## Inspiration: `neus-ui inspire`

When the brand or the system is still open, the skill starts from pictures of real designs.
It infers the mode from your request:

| Mode | When | What happens |
| --- | --- | --- |
| Automatic | You give no references | It writes three queries from the subject (what it is in its field, the same kind of page or interface in any field, its tone in another field), finds two or three entries each on Dribbble, Pinterest, Awwwards, One Page Love and Contra, plus two or three live sites of the best-known products or events of the field (never a direct competitor as the lead), with the agent's web search, captures them in random order, screens them and scores the survivors (how far they move from the default look, how finished they are, how much of the page they show flat, their fit with the subject). When none clears the bar it searches again from other angles, up to three rounds; then it keeps the final two or three, the highest score as the lead |
| Manual | You attach images or paste URLs or files | It captures and screens those, and says which parts of them cannot be built |
| Exact | You ask to follow a design exactly (a Claude Design or Open Design link or export, your mockup) | The design is the spec: measured, built as it is, compared screenshot by screenshot; no brand question |

```bash
npx neus-ui inspire --shuffle https://dribbble.com/shots/<id> https://www.pinterest.com/pin/<id>/
npx neus-ui inspire https://example.com ./export.html ./moodboard.png --json
```

`neus-ui inspire` captures each input into `.neus/inspiration/`: the pictures of a gallery entry
(Dribbble, Pinterest, One Page Love, Contra), the live site an entry links to when its pictures
show one screen (Awwwards), the whole of any other page or `.html` export at 1440 px, scrolled
first so lazy content loads, together with the faces, colors and button its browser computed, or
a local image. A capture taller than three screens is cut into parts read top to bottom
(`<n>-<name>.png`, `<n>-<name>-2.png`...), so the sections below the hero stay legible. It prints
the dominant colors of each capture and writes `sheet.png`, a numbered contact sheet of the first
part of each that the agent reads to choose. `--shuffle` numbers the captures in a random order,
so a search's ranking does not become their order on the sheet. Pages behind a bot
check or a login are reported as blocked; Behance blocks automated visits, so give it
screenshots of Behance projects. It uses the same browser as `neus-ui shot` and exits with 2
without one.

Before it chooses, the skill screens every candidate and rejects concept art that cannot ship:
no grid, an interface laid over one bespoke illustration or 3D scene, pictures nobody can
source, a widget of every kind with navigation twice, an unclear device, or two or more of the
generated-look tells. The lead reference is the visual target: the page reads as its sibling,
with its hero anatomy (container, picture treatment such as a cut-out over an arch, overlapping
cards, secondary row), its sizes measured at 1440 px, its ground and surfaces, type voice, card
style, icons and decoration, carried into every section by reshaping the neus sections with
their slots, class hooks and page CSS. The other references only arrange the sections the lead
does not show. Four things are the project's own: the brand's hues, a new identity that moves
away from the references' palettes, the display face's family, the pictures and the copy. Each
render is compared with the lead's page, cropped out of its presentation (a gallery shot's
backdrop, browser frame or device mockup is never design), side by side (`npx neus-ui shot
--compare --frame`) until only those
differ, with design judgment as the gate: no element covering another's text, the header keeping
its behavior, no element added only to match the lead's count. It records the references it kept (with their authors), the ones it rejected and why,
and the look and structure it took in `design/inspiration/board.md`; later sessions read the
board instead of searching again, and capture its reference URLs again when a round needs to
compare (the captures are deleted with `.neus/` at delivery).

Captures are references, not assets: they stay in `.neus/`, which git ignores, and never reach
the page. Dribbble's and Pinterest's terms restrict automated access; the command visits only
the entries passed to it, once per run, when you start a design.

## Context, guides and lint

```bash
npx neus-ui context                      # system, key tokens, catalog, need → component
npx neus-ui context --for page           # adds the system's guidance for public pages
npx neus-ui docs Button                  # usage, behavior, props and parts of one guide
npx neus-ui docs Button --full           # the whole guide, with its CSS tokens
npx neus-ui lint                         # src, app, pages and components
npx neus-ui lint src/pages --json
```

`neus-ui context` and `neus-ui docs` read the DESIGN.md and guides shipped in the package, or the
project's derived system, so they always match the installed version. `neus-ui lint` checks
the code against the contract with per-line patterns, no type checker needed. P0 findings
are unknown tokens, raw colors outside `neus.overrides.css`, hand-written palette
variables, inline colors on interactive components, private neus classes, `!important`,
deep imports and theme owners the rendering mode does not allow. P1 findings are raw
elements a neus component replaces (headings, paragraphs, sections, lists, buttons, fields,
links), filler copy, emoji and selectors on third-party internals. It also reports
component coverage: neus component tags over neus tags plus those raw elements. It exits
with 1 when it finds a P0.

## Quality layers

| Layer | What it does |
| --- | --- |
| Taste | Product-screen rules against the generated look (card-in-card layouts, invented KPI tiles, gradient chrome, filler copy) and, for public pages, substance rules (Heading display, 16px Text, Section bands at the system's width, an anchor per section) and a sample-content policy, adapted from taste-skill (MIT) and Open Design (Apache 2.0); see [third-party notices](../../THIRD_PARTY_NOTICES.md) |
| Brand | Two or three brand directions built for the subject (action color, ground, display face, button case), offered as a question with the system as it is; applied through `neus-ui init` and `neus.overrides.css` |
| Directions | `scripts/deal-directions.mjs` deals the hero, features, testimonials and call-to-action layouts of a public page; in None mode it also deals palette, type pairing, shape, density and elevation for the derived system |
| Inspiration | Pictures of real designs found automatically, supplied by you or followed exactly, captured by `neus-ui inspire`, screened for over-design and unbuildable concept art and recorded in a board; the VoltAgent/awesome-design-md index as a fallback; concepts, never identities |
| Audit | Type checks, `neus-ui lint`, the Vercel Web Interface Guidelines and the design contract, reported as `file:line` with P0/P1/P2 |
| Review | The `neus-reviewer` subagent judges the result against the spec without the conversation that produced it |

## None: a system of your own

Choosing None leaves `derivedSystem: "design/system/DESIGN.md"` in the configuration. On
its first run the skill picks the closest built-in system as the base, gathers one to three
references, deals three directions, asks you to choose, and writes the derived system:

- `design/system/DESIGN.md` in Google's DESIGN.md format, validated with
  `npx @google/design.md lint`, with an `x-neus` block that names the base (`extends`) and
  overrides its tokens and component recipes;
- the base and palette through `npx neus-ui init --base <id> --primary …`;
- `npx neus-ui design build`, which validates that block and compiles it into
  `<styles>/neus.system.css`, scoped to the base system's attribute so it applies at the root
  and in every local provider.

It then runs `npx neus-ui specimen`, which writes a page with the type scale, palette, buttons
beside fields, fields, alerts, cards and section tones in light and dark, looks at it with
`neus-ui shot` and iterates with you before designing screens.

```bash
npx neus-ui design build    # design/system/DESIGN.md → <styles>/neus.system.css
npx neus-ui specimen        # writes the specimen page and prints its route
npx neus-ui shot /neus-specimen.html
```

Load `neus.system.css` after `neus-ui/dist/neus-ui.css` and before `neus.theme.css`. The
document attribute keeps the base system's id, so one derived system per project replaces
its base everywhere.

[Frameworks](./frameworks.md) · [Customization](../design/customization.md) ·
[Design systems](../design/systems.md)
