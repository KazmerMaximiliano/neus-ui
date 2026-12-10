# Taste: avoiding the generated look

A model left to its defaults builds the average of every interface it has
seen. These rules replace defaults with decisions. The neus-audit skill
checks part of them with searches and screenshots; the rest you check by
looking.

Adapted from taste-skill (MIT, github.com/Leonxlnx/taste-skill), the Open
Design craft rules (Apache 2.0, github.com/nexu-io/open-design, Copyright
2026 Open Design contributors; rewritten for neus-ui) and the neus systems'
own do's and don'ts. The taste-skill license is at the end of this file.

## The system and the brand decide first

The active DESIGN.md decides how components are built; the brand in
`neus.config.json` (see [brand.md](brand.md)) decides the action color, the
ground, the display face and the button case on top of it. When the brand is
`"system"`, or a direction keeps one of the system's devices, the system's
look stands. When the active DESIGN.md defines a device that appears below as
a tell (the Neus pill buttons with tracked uppercase labels, its brand
gradient tokens, a purple Material primary), keep it where the components use
it unless the brand changed it. Do not amplify it in your own markup, and never add a
tell the system does not define. Its Do's and Don'ts decide which devices
your own markup may use (overlines above titles, bordered cards, gradients,
uppercase); when they are silent, leave the device out. With an inspiration
board the lead's look is the other source: a gradient ground, translucent
panels, icon tiles or stickers it shows inside its page (never the shot's
backdrop or frame) go into the page in the brand's hues
([inspiration.md](inspiration.md)). When `derivedSystem`
is set (base: `designSystem`), these rules also apply to the system you are
writing.

## Product screens (apps, dashboards, back-office, settings)

| Tell | Instead |
| --- | --- |
| Every block wrapped in a bordered, shadowed card; cards inside cards | Sections separated by space and one tone step; a Card only where the content is a discrete object (a record, a widget, a group of settings), never a Card inside a Card |
| A row of four KPI tiles with icons and invented percentage deltas at the top of every dashboard | The two or three numbers this user acts on, with their real source and period; or no tiles |
| An icon beside every heading and nav item | Icons only where they speed recognition (navigation, row actions) |
| Two or more solid buttons for the same action in one view | One solid primary; the rest `secondary`, `tonal`, `outlined` or `text` |
| Gradient, glow or glass on product chrome; gradient headline text | Flat surfaces. Gradients only if the system's DESIGN.md asks for them, and never on controls |
| Tracked uppercase eyebrow above every section title | Put the information in the title, or drop it |
| Emoji as icons or status | Icons from the project's icon set, or words |
| Decorative charts with made-up data | A real chart of real data, or a designed empty state that says what will appear |
| Badges on everything | Status badges only where status changes what the user does; always with text |
| Grey-on-grey text everywhere | Running text in the full ink; muted color only for secondary notes |
| Hover that makes text lighter | Hover moves the surface, not the ink |
| Monospace for labels and captions | Monospace only for code, IDs and aligned figures (unless the system defines it) |
| "Welcome back, John!", "Elevate your workflow", "Seamless", "Acme Corp", lorem ipsum | Plain, specific language from the domain; realistic names for this context |
| Title Case in headings, buttons or labels | Sentence case, in every language |

### Craft for product screens

- Hierarchy from two or three type sizes per view (`Heading` sizes and `Text`
  variants), weight and space. Borders and boxes are the last resort.
- Density follows the task: tables and forms compact, settings standard,
  onboarding relaxed. Pick one per screen and keep it.
- Shell: AppTemplate. The sidebar's top block and the header are one band, the
  content its own surface, the Neus sidebar a solid primary panel. Context and
  global actions in the header; page title and page actions in the content.
- Numbers: tabular figures (`Text numeric`), right-aligned in columns, formatted with
  `Intl.NumberFormat` / `Intl.DateTimeFormat` in the project's locale.
- Color: the accent marks actions and selection; status colors always come
  with text or an icon.
- Every list has designed empty, loading and error states with a next step.
- One signature move for the product (a type choice, a surface treatment,
  the sidebar), recorded in the spec and repeated consistently. Not a new
  flourish per screen.

## Public pages (landing, marketing, product pages)

For a public page, the composition carries the result more than any single
component. Follow this order:

1. **Inventory the subject.** Eight to twelve facts that belong to this
   product and no competitor: its name, its numbers, its constraint, its
   materials, its real interface. Take them from the brief and the product,
   never from imagination.
2. **Write the argument.** One claim per section with its proof. When the
   brief lists sections, build every one of them: the inventory and the
   argument decide how each section is executed, never whether it exists.
   Without a list, a section with no claim is cut, which is how you avoid the
   stock sequence of hero, logos, three features, testimonial, pricing and
   call to action.
3. **Deal the composition, do not pick it.** With a locked system
   (`derivedSystem` is `null`), palette, type, shape, density and elevation
   belong to the system; deal only the composition and the signature move:

   ```sh
   node <this skill>/scripts/deal-directions.mjs --surface marketing --options 3 --keep palette,type,shape,density,elevation
   ```

   Each option names a curated layout for the hero, the features, the
   testimonials and the call to action. Deal after the inspiration board
   exists, never beside the search. With a board, the first option is the
   board's structure (inspiration.md, "Design every section"): the lead's
   hero anatomy, its page kit and each section's arrangement, recommended
   and described by what the page will look like, never by the references'
   names; two dealt options follow for contrast. Without a board, offer the dealt options in the
   Phase 1 question (SKILL.md) with the one that can carry something only
   this subject has recommended. Record the choice and why. In exact mode
   ([inspiration.md](inspiration.md)) the reference's sections decide the
   composition: deal nothing. Palette and type are
   dealt only in None mode, while deriving the system
   ([system-derivation.md](system-derivation.md)). If the
   `design-taste-frontend` skill (taste-skill) is installed you may use its
   layout step instead, never its palette or fonts over a locked system.
4. **Write the idea sentence**: "On this page, [something only this subject
   has] becomes [the device the direction calls for]". If the sentence still
   works with the nearest competitor's name in it, it is a category idea:
   find another.
5. **Write the copy deck before markup.** Headlines fit in two lines at every
   width; one primary action named for what it does, with microcopy beside it
   (what happens next, what it asks of the user); full content in every
   section. Proof follows the sample-content policy in SKILL.md: realistic
   social proof marked `SAMPLE:` in the code, business facts only from the
   brief.
6. **Build, then look.** Run the visual loop in SKILL.md Phase 5
   (`npx neus-ui shot`) and judge the screenshots against the substance rules
   below.

### Substance rules for public pages

A page that loses decoration and gains nothing in its place looks poor: in
blind comparisons people prefer the richer page even when it has a tell or
two. For every device you leave out, something must take its place.

- **Scale.** One `Heading as="h1" size="display"`, a `Text variant="lead"`
  under it, running text as `Text` (16px or more in every system). Section
  titles keep the default `h2`. Five type sizes at most; headlines in two
  lines or fewer at every width. With a board, the sizes come from the
  lead's Look line: the logo, the action, the cards, the avatars and the
  icon tiles are never smaller than their counterparts in the lead.
- **Width.** `Section` and `Container` hold content at the system's page
  width (1120px in Neus) with responsive side margins; never one narrow
  column in the middle of a wide screen. With a board, the same holds: a
  gallery shot's margin, radius and shadow around the page are its
  presentation, never a reason to shrink the page's sections into panels.
- **Anchor.** Every section has a visual anchor: a group of cards, a real
  picture or interface, or large type.
- **Bands.** Separate sections by alternating `Section tone="default"` and
  `tone="subtle"`, not with rules. One or two bands of strong color
  (`tone="brand"` or `tone="inverse"`) give the page its rhythm: the list of
  what the subject offers, the final call to action.
- **Quotes.** Every testimonial reads as one unit with its author: avatar,
  name and role next to the quote, in a card (`TestimonialList variant="card"`
  or `"featured"`). `plain` only when the system's DESIGN.md favors no
  surfaces.
- **Groups.** Features and testimonials as `Card variant="auto"` in a
  `Grid as="ul"`:
  the system decides whether a card looks bordered, filled or flat. What
  reads as generated is nesting cards or wrapping every block in one.
- **Content.** Every section complete, with microcopy beside the primary
  action. One ground, one ink, one accent; the accent on the action and at
  most one other thing. With a board, the lead's color roles decide.
- **Pictures.** Real pictures of the subject or its real interface, never
  generic stock as the final picture, gradient blobs or fake dashboards built
  from grey bars standing in for the product. Every image local, sized and
  credited when it is not the client's own. Without them, a `MediaPlaceholder`
  labelled with the exact shot (who or what, doing what, where) holds the
  place, marked `SAMPLE:`. A subject the structure sets over a shape or lets
  break out of its frame (a person, an object, a product) is a
  `MediaPlaceholder cutout`. When `npx neus-ui context`
  prints a photo preview line, give each one that `pixabayKey` expression and
  a `query` in the page's language: a stock photo previews the shot while the
  page is designed, and the block stays `SAMPLE:` to replace. Until the
  client's photos arrive, the product the page sells takes one of two
  stand-ins, by what the picture does:
  - **It informs**: the page compares the product's versions or sizes, or
    shows a detail or a part. Another brand's model would tell the visitor
    something false about what they would buy, so draw it (an SVG of its
    outline at its true proportions, in the kit's colors) or give the frame
    no `pixabayKey`, so it stays a labelled placeholder.
  - **It sells a mood**: the hero, a scene of the product in use, a close-up
    in a marketing style. Preview the closest stock photo of its kind (the
    same category, shape and use; the material and color as close as the
    search finds), labelled with the client's shot to replace. Never an SVG
    drawing there: an outline where a photograph belongs reads as unfinished.

  Each query
  names a real photo of its own subject in two to four words (who or what,
  doing what, where), in the kind the board's pictures line names: a lone
  word also finds figurines, toys and renders. The component never shows one photo in two frames; a
  frame left striped needs other words. Open the shot and rewrite every query
  whose photo is an illustration, a toy, a render, another subject or another
  light and framing than the rest of the page.
  In islands, previews appear only inside a hydrated island. A page about
  people or a place needs pictures. A page about a software product shows
  the product: compose a working slice of its interface from neus components
  with sample data (what the user enters and what the product answers, a few
  of its real records) as the hero's media, marked `SAMPLE:`. A placeholder
  stands in for a photograph, never for the product's own interface.
- **Icons.** One set, the project's (`npx neus-ui context` names it; the
  Phase 1 questions ask for one when there is none), never emoji. Until the
  client's logo arrives, the brand mark is an icon from it (the one closest
  to what the subject makes or does) in the action color or in a tile beside the wordmark, at the lead's
  logo height, marked `SAMPLE:`. Cards, stickers and actions take icons in
  the lead's icon style (outline or filled, bare or in a round tile), sized
  with the text (`1em`) or the Look line and colored with `currentColor`.
- **Adapt the sections.** A neus section is where a section starts, not
  what it looks like. With a board, the page kit (inspiration.md, "Write
  the page kit") restyles every section once, and each section is built
  from its row in the board's Structure table: the hero's container,
  picture treatment, overlapping elements, secondary row and geometry; each
  other section's arrangement from the source its row names, and the kit
  items it shows.
  Use the section's props, `media` and `children` slots first, then its
  class hooks (`className`, `bodyClassName`, `mediaClassName`) with page CSS
  on tokens: grid placement, overlap with negative margins or shared grid
  areas, shapes with `border-radius` (an arch is a full radius on the top
  corners), a tinted ground the lead's page itself shows around a panel.
  When the
  sketch is not what a section's variants draw (a list of offers, reviews or
  a call to action as something other than a grid of cards, a list or a
  split), compose it from `Section`, `Grid`, `Stack`, `Heading`, `Text`,
  `Button`, `Card` and `MediaPlaceholder`, keeping one `h1` and the heading
  order. A section that would look the same as the neus section's default
  variant in another palette has not been adapted. Adapting changes what
  the cards look like and hold (surfaces, numbers, icons, type, a picture
  or a slice of the product), never their order: the cards of a list stay
  on one grid, every row from the first column. At 390 px the structure
  collapses in order: overlapping cards move under the picture, shapes
  shrink, nothing overflows.
- **Overlaps keep the subject clear.** A card, badge or avatar laid over a
  picture covers its shape, its background or its edge, never a face, a
  head, the hands at work or the product. With a cut-out, the head and face
  are usually in the top third: put overlapping elements in the lower two
  thirds, on the sides of the subject, half outside the shape. The subject a
  preview loads is unknown until the render, so `npx neus-ui shot` reports
  every block over the top third of a picture: open the shot and move the
  block when it hides the subject. The element that overlaps is painted above
  what it overlaps (`position: relative` and a `z-index`), and overlapping
  elements never overlap each other: no card on a card, no cut-out or
  sticker over a card's text (`neus-ui shot` reports covered text).
- **Motion.** Motion explains a change or performs the idea; `transform` and
  `opacity` only, with a `prefers-reduced-motion` fallback.

The active DESIGN.md's Do's and Don'ts decide every other device: overlines
above titles, index numbering, glass navigation, gradients, uppercase. With a
board, the lead's look decides them too. When both are silent, leave the
device out.

## License of the adapted taste-skill rules

```text
MIT License

Copyright (c) 2026 Leonxlnx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
