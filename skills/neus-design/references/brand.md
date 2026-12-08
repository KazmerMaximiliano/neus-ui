# Brand

The design system (`designSystem` in `neus.config.json`) fixes how components
are built: their shape, density, elevation, spacing and states. The brand
belongs to the project: the action color, the ground and ink of the page, the
display face and the case of button labels. `brand` in `neus.config.json`
records it:

- `null`: never decided. Ask (Phase 1) before the first page, screen or
  product.
- `"system"`: the user keeps the system's own identity. Do not ask again.
- Any other text: the chosen direction. Keep it; never re-ask. Changing it is
  an explicit request from the user, and then you follow this reference again.

## Build two or three directions

A brand is a new identity in its hues: it differs from what already exists,
the references included. Build it from the subject inventory (taste.md, step
1): the place, the materials, the audience, the era, what the category
usually looks like. With an inspiration board (`design/inspiration/board.md`,
built in Phase 1 by [inspiration.md](inspiration.md)), the lead's look
decides everything but the hues and the face's family, so every direction
keeps its Look line:

- **Color roles**: as many accents as the lead, on the same elements (a
  headline in an accent stays in an accent, a second hue on the action stays
  a second hue), with the brand's own hues.
- **Ground and panels** as pale or as strong as the lead's page (inside its
  frame, never the shot's backdrop): a pastel gradient stays a pastel
  gradient of two tints of the new hues, a saturated panel stays saturated.
- **Display face** of the lead's class, weight and case (a light geometric
  sans stays a light geometric sans) in another family.

No direction copies a reference's palette: its action color on its ground,
as `neus-ui inspire` measured them. A hue family the reference shares with
this subject stays open in another shade, on another ground or in another
role. Each direction must fit this subject and not its nearest competitor.
Avoid the category's reflex (blue for health and finance, purple gradients
for AI, black and neon for developer tools) unless the inventory gives a
reason for it. At least one direction starts from the subject's strongest
color cue: the color of its name, its place or its materials (a shop named
after a fruit, a stone or a flower), even when the category often uses it;
the cue is that reason.

Each direction states:

- **Name** in two or three words and the reason it fits, in one line.
- **Action color**: one hex. neus picks white or black text for it; choose a
  color that also reads as a fill on the ground in dark mode (no near-black,
  no pastel).
- **Ground and ink**, light and dark: cool white, warm off-white, cream or
  paper, or the system's own. A gradient ground the lead has is drawn by the
  page from these tokens and the action color (`color-mix()`), not stored
  here.
- **Display face**: an open-license family (Google Fonts or Fontsource), or the
  system's. The body face stays the system's unless the direction needs
  another.
- **Button labels**: the system's treatment or natural case.

`<this skill>/assets/directions.json` holds curated palettes (`palettes`) and
type pairings (`typePairings`). Use them as a vocabulary: start from the entry
closest to the subject and adjust it. Never deal one at random.

Make the directions differ from each other in hue family, ground tint and
display family, so the choice means something; with a board they share the
lead's color roles, ground treatment and face class. Recommend the direction
that best carries the lead's look with this subject's material. Always add
keeping <system> as it is as the last option, named with the system's name
and written, like every option, in the user's language.

In exact mode (inspiration.md) there is one direction and no question: the
reference's measured action color, ground, ink, faces and button case,
applied as below and recorded with the reference it came from.

## Apply the chosen direction

1. Record it and set the action color:

   ```sh
   npx neus-ui init --yes --primary <#hex> --brand "<Name>: <action color, ground, display face>"
   ```

   When the user keeps the system: `npx neus-ui init --yes --brand system`.
   `neus-ui init` rewrites the palette file (`<source>/neus/neus.theme.ts` or
   `<styles>/neus.theme.css`); never write palette variables yourself.
2. Write the ground, ink, faces and button case in `<styles>/neus.overrides.css`.
   Use the selectors below, without `:root`, so the brand also reaches local
   ThemeProvider boundaries (replace `:root[...]` selectors already in the
   file). Only these tokens; every color you set in the light block is set in
   the dark block too:

   | Token | Role |
   | --- | --- |
   | `--color-surface`, `--color-surface-secondary` | Page ground; raised bands and subtle sections |
   | `--color-text-primary`, `--color-text-secondary` | Ink and supporting text: 4.5:1 or more on both grounds |
   | `--color-border-subtle`, `--color-border-input`, `--color-border-muted` | Dividers, card and field borders |
   | `--font-display`, `--font-body` | Faces; the stack ends in the system's family and `sans-serif` or `serif` |
   | `--button-label-transform`, `--button-label-spacing` | `none` and `0` for natural-case labels |

   ```css
   /* Brand: <Name> (neus.config.json). Every <…> is the chosen direction's value. */
   [data-design-system="neus"] {
     --color-surface: <ground>;
     --color-surface-secondary: <raised ground>;
     --color-text-primary: <ink>;
     --color-text-secondary: <supporting ink>;
     --color-border-subtle: <divider>;
     --color-border-input: <field border>;
     --font-display: "<Display family>", "Manrope", <sans-serif | serif>;
     --button-label-transform: none;
     --button-label-spacing: 0;
   }

   [data-design-system="neus"][data-color-scheme="dark"] {
     --color-surface: <dark ground>;
     --color-surface-secondary: <dark raised ground>;
     --color-text-primary: <dark ink>;
     --color-text-secondary: <dark supporting ink>;
     --color-border-subtle: <dark divider>;
     --color-border-input: <dark field border>;
   }
   ```

3. Load the display face once in the root document, next to the system's font
   link (`index.html`, the root layout or `NeusLayout.astro`).
4. Record the direction in the spec: Level 1 (action color) and Level 2 (the
   override block).

Never change radius, spacing, density, elevation or component recipes as part
of a brand: they are the system. The action color is the same in both color
schemes. For bands of strong color use `Section tone="brand"` (the action
color) or `tone="inverse"` (the ink), not new surface colors.
