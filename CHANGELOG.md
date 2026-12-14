# Changelog

All notable changes to Neus UI are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html); see the
[versioning policy](./docs/contributing/releasing.md#versioning-policy) for what counts as a
breaking change.

## [Unreleased]

## [4.0.0] - 2026-12-13

The audit skill is now `neus-ui-audit`, after the library it audits. Nothing else breaks:
components, props, tokens and the CLI are unchanged. To migrate, run `npx neus-ui init` once.

### Changed

- **Breaking:** the `neus-audit` skill is now `neus-ui-audit` (Claude Code: `/neus-ui-audit`;
  Codex: `$neus-ui-audit`). The old name read as a general audit, and the skill only audits
  interfaces built with neus-ui. Its passes, severities and report format are the same.
  `npx neus-ui init` installs it, updates `neus-design`, `neus-reviewer` and the `AGENTS.md`
  block to call it, and removes the `neus-audit` copy an earlier version installed; a skill of
  that name your project wrote stays. Replace the old name in your own prompts and scripts.

## [3.0.0] - 2026-12-10

The AI design kit's new workflow. neus-design gathers inspiration before the brand and the
brief, carries the lead reference into every section of the page and reviews each one against
the inspiration board; `npx neus-ui init` sets the stock photo service MediaPlaceholders preview
while a page is designed; `npx neus-ui clean` deletes what a session captured. Components keep
their API, and `pixabayKey` and an existing `*_PIXABAY_KEY` keep working. Run `npx neus-ui init`
again in a project to update its skills, agents and templates and to choose a photo service.

### Added

- `npx neus-ui shot --sections` also cuts every top-level block of the page (the header, each
  section, the footer) into `.neus/shots/sections/`, one picture per block named after its label
  or first heading, so each can be read at full size. `--compare <image> --frame <box> --section <n>`
  puts one of those blocks, whole, beside the reference's box in
  `.neus/shots/<route>-compare-<n>-<name>.png`, so a section below the hero can be compared with
  the part of a reference it follows.
- neus-design carries its inspiration into every section through a page kit written once from the
  lead reference (cards and chips, section titles, bands, pictures, icons, a recurring motif and
  controls, as page CSS on tokens), instead of restyling the hero and leaving the other sections
  in the system's default look. The board's Structure is a table that gives every section the
  source of its arrangement (the lead for the hero and at most two more sections, another
  reference's device, or the dealt composition) and a sketch, and the sections keep the brief's
  order. Each round reviews every section's picture against its row and the kit, and against the
  other sections for coherence, never against the lead unless the lead arranges it, so the page
  does not drift into a copy of the lead; `neus-reviewer` checks the same. The Structure table
  includes the header and the footer, a row the lead arranges names the capture and box of that
  section so it is compared beside it, each kit item says what it changes from the system's
  default look, and every round and the reviewer's report list each row's pictures at 1440 and
  390 px as checked or with their problem. A reference in the system's own default look (flat gray
  cards on white, a medium sans, a monochrome page) scores 0 on Distinct and is never the lead,
  the product the page sells is drawn at its true proportions (or stays a placeholder) where the
  page compares its versions or details it, while its hero and scenes preview the closest stock
  photo of its kind until the client's photos arrive, and the reviewer's findings about what a
  picture shows are fixed before delivery.
- neus-design and `neus-ui init` work in any web host that renders React, not only the ones
  init recognizes. The skill maps an unknown host to client-only, server, Server Components or
  islands rendering by how it renders. `init` writes client-only hosts' files in the folder of
  their client code (`paths.source`, `--source <dir>`; Laravel's `resources/js` is found on its
  own), writes the Astro layout only for Astro, and points an unknown host at the file that
  renders `<html>`. `neus-ui context` names the stock photo key's variable by the host's
  bundler (Rsbuild included) and, for a host it does not know, asks for the host's own prefix.
  A key under a prefix the host does not expose (`VITE_` in Next.js) is reported to be renamed
  instead of turning previews on, and `git check-ignore` decides whether context warns that the
  key's file is not ignored.
- `npx neus-ui inspire <url|file>...` captures design references into `.neus/inspiration/`:
  the pictures of a Dribbble, Pinterest, One Page Love or Contra entry, the live site an
  Awwwards entry links to, the whole of any other page or `.html` export at 1440 px (scrolled
  first so lazy content loads) with the faces, colors and button its browser computed, or a
  local image. Captures taller than three screens are cut into parts, and `--shuffle` numbers
  them in a random order. It prints each capture's
  dominant colors, writes `sheet.png`, a numbered contact sheet, and reports pages behind a bot
  check or a login as blocked.
- neus-design gathers inspiration before the brand and the brief whenever they are open. It
  finds two or three entries per gallery, plus two or three live sites of the best-known
  products or events of the field (never a direct competitor as the lead), with the agent's
  web search and keeps the final two
  or three (automatic), captures the images or URLs the user gives (manual), or follows a
  design the user asks to replicate as the spec, with no brand question (exact). Automatic
  queries come from three angles (what the subject is in its field, the same kind of page in
  any field, its tone in another field), and a round whose best candidate does not clear the
  lead's bar (finished, current work that shows enough of a page and fits the subject) is
  followed by another, up to three. A viability
  screen rejects concept art that cannot ship: no grid, an interface laid over a bespoke
  illustration, pictures nobody can source, a widget of every kind, an unclear device or
  generated-look tells. The lead reference is the visual target and the page reads as its
  sibling: its hero anatomy (container, picture treatment, overlapping elements, secondary
  row) with as many cards and pictures, its sizes measured at 1440 px, its ground, surfaces,
  type voice, card style, icons and decoration, carried into the sections it never showed.
  The other references only arrange the sections the lead does not show. Only the brand's
  hues (a new identity that never copies a reference's palette, with at least one direction
  from the subject's strongest color cue), the display face's
  family, the pictures and the copy differ. Every section is sketched in
  `design/inspiration/board.md` and built from neus primitives or a reshaped neus section,
  never left in its default look, and every render is compared with the lead side by side
  until nothing else differs. The skill reads each reference's page apart from its
  presentation (a shot's backdrop, a browser frame, a device mockup, a tilted collage of
  screens), chooses the lead by scoring every candidate rather than by its order, and keeps
  design judgment as the gate: no element covering another's
  text, the cards of a list on one grid with their parts lined up (a lead's staircase or zig-zag
  gives the cards its look, not its placement), components keeping their behavior, no element added only to
  match the lead's count. The skill's examples are generic and never match an evaluation
  brief, which a test checks. The
  questions describe what the page takes without naming
  references the user has not seen. `neus-reviewer` checks the render against the lead, and
  an exact build against its reference.
- `npx neus-ui shot` reports blocks laid over the top third of a picture, where a card would
  hide a face or a head, measured in the picture's painted area; text another block is painted
  over, measured after each scroll so pictures that load on the way do not move it; cards side
  by side whose titles start at different depths; cards of one list off its grid (a staircase,
  a zig-zag, a centered last row); and MediaPlaceholders that previewed nothing though the project previews from a stock photo
  service. With a service it waits for the previews, and it keeps the page's storage in
  `.neus/browser-state.json` so previews stay cached and identical between rounds.
- `npx neus-ui shot --compare <image>` writes `<route>-compare.png`: a reference on the left
  and the top of the widest shot on the right, cut to the reference's proportions. `--frame
  x,y,width,height` crops the reference to the page inside a gallery shot's presentation.
- The design questions ask for an icon set when the project has none: `@fluentui/react-icons`
  (recommended), `@phosphor-icons/react`, `lucide-react` or `@tabler/icons-react`. `npx neus-ui
  context` names the one the project depends on; every icon and the placeholder brand mark come
  from it.
- `MediaPlaceholder` `cutout`: previews a picture with a transparent background whole and
  without the frame, so a page can set a subject over a shape or let it break out of one.
- `Hero` `children`: content after the note in the text column, such as a row of figures or
  avatars beside a reviews link.
- `MediaPlaceholder` previews from Unsplash and Openverse besides Pixabay: `photoSource`
  (`"pixabay" | "unsplash" | "openverse"`) and `photoKey`, with `pixabayKey` still the same as
  `photoSource="pixabay"`. Openverse needs no key; only Pixabay previews `cutout` frames.
- `npx neus-ui init` sets the stock photo service for previews: a question (or `--photos
  <pixabay|unsplash|openverse|none>`), the key asked without echo or read from `NEUS_PHOTOS_KEY`,
  written under the host's browser variable in `.env.development.local` (that line only) and
  git-ignored. `neus.config.json` records the service in `photos`, never the key.
- `npx neus-ui clean` stops the dev server `neus-ui shot` started and deletes `.neus/` (reference
  captures, screenshots, comparisons, logs); neus-design runs it at delivery, once every check is
  done. `NEUS_KEEP_ARTIFACTS` keeps the files.

### Changed

- neus-design no longer asks for a Pixabay key in its questions: `npx neus-ui context` names the
  service init set and the props each placeholder takes, and says to run init when previews are
  off. The user's own photos stay the first source.
- `MediaPlaceholder` never previews one photo in two frames: each takes the best match no other
  frame shows, from the ten results the service returns, and a frame whose matches are all taken keeps its
  placeholder.
- `IconButton` `icon` and Sidebar item `icon` take an icon component from any set
  (`IconButtonIcon` is any component that accepts a class, a style and `aria-hidden`), not only
  lucide-react's. `neus-ui lint`'s emoji finding points to the project's icon set.
- `neus-ui context` names any icon package the project already has (react-icons, Heroicons,
  Material icons, Font Awesome, Iconify and more), so neus-design never installs a second set,
  and asks for one only when the code has no icon components of its own either.
- neus-design writes every question and option in the user's language, the ones it describes
  (leave the facts out, keep the system) included. In plan mode it writes
  nothing but the plan: the questions that need no captures, the spec's sections and the files
  to change, then captures and builds once the user approves. When it delivers, it stops
  the dev server `neus-ui shot` started (through `npx neus-ui clean`) and gives the dev command
  and the route instead.

- neus-design writes the page in the project's `language` and no longer asks about it. In
  the question about missing facts, leaving them out is now the recommended option. In None
  mode, quick mode still derives the system with its specimen. Lint runs again after the
  last edit, and Codex runs the audit after it builds. A product's page shows its own
  interface, composed from neus components, instead of a placeholder.
- neus-audit and neus-reviewer print findings as plain `file:line` lines, without Markdown
  links or bold, so terminals and scripts can read them.

### Fixed

- `Grid` and `Stack` rendered as lists reset their margin and padding without specificity, so a
  page class that moves the list (a negative margin to overlap a picture) takes effect.

## [2.15.0] - 2026-11-22

### Added

- `Separator`: a line between groups of content, across a column or down a row, with the
  `separator` role or `decorative`. New `separator` recipe family.
- `EmptyState`: says a region has no content yet, with optional media, a title (`h2` by default,
  `titleAs` for the outline), a description and actions. New `empty-state` recipe family.
- DataTable tokens `--data-table-empty-title-weight`, `--data-table-empty-gap` and
  `--data-table-empty-line-height` for values its empty view took from the browser defaults.
- `neus-ui lint` suggests Separator for a raw `<hr>` or `role="separator"`; the neus-design and
  neus-audit skills and the specimen know both components.

### Changed

- `DataTable` shows an EmptyState when it has no rows. Its classes, props, tokens and the status
  announcement stay the same, and it looks the same in every system.

## [2.14.0] - Unreleased

### Added

- `Chip`: a compact value that is a toggle (`selected`, `aria-pressed`, a check in place of its
  icon while selected), removable (`onRemove`, a remove button named after the label, English
  name replaceable through `labels`), or both, in two sizes. New `chip` recipe family.
- `List` and `ListItem`: a native `ul` or `ol` of rows with leading content, a title, a
  description, extra content and trailing content, plain or divided. New `list` recipe family.
- Select tokens for the tag values that were fixed in MultiSelect's stylesheet:
  `--select-tag-inner-gap`, `--select-tag-line-height`, `--select-tag-remove-size`,
  `--select-tag-remove-icon-size`, `--select-tag-remove-radius`,
  `--select-tag-remove-hover-background` and `--select-tag-focus-*`.
- `neus-ui lint` suggests Chip for a hand-made chip or tag class and List for rows built from a
  raw `ul`; the neus-design and neus-audit skills and the specimen know the three components.

### Changed

- A `Switch` or `Radio` without a visible label no longer keeps the gap meant for its label, so
  it ends on the edge of a list row, a toolbar or any container.
- `MultiSelect` draws its selected values as Chips. Its classes, tokens, props and accessible
  names stay the same, and the tags look the same in every system.

## [2.13.0] - Unreleased

### Added

- `Drawer`, with `DrawerHeader`, `DrawerContent` and `DrawerFooter`: a modal `<dialog>` panel
  that slides in from the start, end, top or bottom edge. Escape and a press that starts and
  ends on the backdrop request `onClose`, Tab wraps inside it, focus returns to the opener,
  the page behind does not scroll, and the content stays mounted while it is closed. New
  `drawer` recipe family in the six systems; in Carbon the footer's actions fill the row and an
  outlined action drops its outline there.
- `neus-ui lint` suggests Drawer for a raw `<dialog>` used as an edge panel; the neus-design and
  neus-audit skills and the specimen know it.

### Changed

- In Carbon, an outlined action in a Modal's full-bleed footer drops its outline, which doubled
  the modal's edges; new token `--modal-footer-outlined-border-width`, which the drawer's footer
  follows.
- `Sidebar` opens its phone menu in a Drawer. Its classes, tokens, props, focus handling and
  scroll locking stay the same; the dialog also carries Drawer's classes.

## [2.12.0] - Unreleased

### Added

- `Slider`: a value picked by dragging along a track, on native range inputs. With `range`,
  two thumbs pick both ends of a range and never cross. The value reads at the end of the label
  row and in `aria-valuetext`, formatted with `locale` and `formatOptions`; `showSteps` marks
  every step on the track. English thumb names you can replace through `labels`. New `slider`
  recipe family in the six systems: Material's expressive slider, Apple's capsule thumb and the
  shadcn/ui slider in Vercel.
- `Toggle`: a button that stays pressed (`aria-pressed`), with an optional icon or an icon
  alone, controlled or not, in three sizes.
- `ToggleGroup`: toggles that share one choice, as a radio group with arrow keys that press, or
  several at once; roving focus, horizontal or vertical. Its segments follow each system's
  contained tabs, Carbon's content switcher and Geist's switch. New `toggle` recipe family,
  shared with Toggle.
- `neus-ui lint` suggests Slider for `type="range"` and Toggle for a hand-made `aria-pressed`
  button; the neus-design and neus-audit skills and the specimen know the three components.
- Tokens `--button-outlined-border-color` (the outlined button's border, `currentColor` by
  default) and `--textarea-line-height` (the textarea's lines, the input's line height by
  default).

### Changed

- The Vercel design system keeps Geist's foundations (palette, Geist Sans and Mono, elevation)
  and now draws its components after shadcn/ui's Base UI components in their default base-nova
  style: buttons and fields 28, 32 and 36px tall with 10px corners, cards and dialogs with 14px
  corners, gray-100 fills for secondary, muted and hover states, the shadcn menu, popover,
  tooltip, dialog, alert, tabs, accordion, sidebar, calendar, table, toggle group and slider.
  Focus stays Geist's blue. Each family cites its shadcn source in the Vercel DESIGN.md.
- Pagination's previous and next buttons take the page size, so the row lines up in every
  system.

### Fixed

- Token values with an inline `#` (such as `0 0 #0000`) are quoted in the six DESIGN.md files;
  YAML read the rest as a comment. Carbon's featured pricing card and several slider shadows
  were affected, and a generator test now guards against it.

## [2.11.0] - Unreleased

### Added

- `FormField`: the label, help text, required mark and error of one control the library does
  not draw (a star rating, a third-party widget). Its `children` function
  receives the `id`, `aria-labelledby`, `aria-describedby`, `aria-invalid`, `aria-required`
  and `disabled` to spread on the control. New `form-field` recipe family, built on each system's input labels.
- `Fieldset`: a native fieldset with its legend, help text, required mark and error around
  several controls; `disabled` turns off every control inside. It shares the `form-field`
  recipe.
- `NumberInput`: a `spinbutton` field on Input for quantities and amounts. The arrow, Page,
  Home and End keys and two stepper buttons step it; it clamps to `min` and `max`, rounds to
  `precision`, shows the number with `Intl.NumberFormat` (`locale`, `formatOptions` for
  currency, percent or units) and submits it unformatted. English stepper names you can
  replace through `labels`. New `number-input` recipe family in the six systems.
- `neus-ui lint` suggests NumberInput for `type="number"`, FormField for a raw `<label>` and
  Fieldset for a raw `<fieldset>`; the neus-design and neus-audit skills and the specimen know
  the three components.

### Changed

- `RadioGroup` is built on Fieldset. Its classes, tokens, props and accessible names stay the
  same; its parts also carry Fieldset's classes. In Storybook it moves from Base to a new Form
  category, with Fieldset and FormField.
- The neus-design "Need → component" table merges related rows and leaves details to each
  guide, so `neus-ui context` reads about 570 tokens shorter.

## [2.10.0] - 2026-11-19

### Added

- `Accordion`: sections that open under their titles on native `details` and `summary`, so they
  work with the keyboard, before hydration and without JavaScript, and find-in-page opens the
  matching one. `type="single"` keeps one open through a shared `name`; `value`,
  `defaultValue` and `onChange` control it; disabled items keep their state; `titleAs` puts the
  titles in the page outline. New `accordion` recipe family in the six systems.
- `FAQ` in `neus-ui/sections`: questions as headings over their answers, built on Accordion, as
  a divided `list` or `cards`, with `single` for one open answer. The neus-design skill deals
  its variant with the rest of a page's composition.
- `PricingCard` and `PricingTable` in `neus-ui/sections`: a plan's name, price, period,
  description, features and action on a Card, with `featured` and `badge` for the recommended
  plan; the table lists them in a grid with their actions aligned. Pricing and FAQ tokens join
  the `sections` recipe.

## [2.9.0] - Unreleased

### Added

- `Tabs`: views of the same subject switched from a row of tabs, following the WAI-ARIA tabs
  pattern with automatic activation. Only the selected tab is in the Tab sequence; the arrow
  keys, Home and End move and select, skipping disabled tabs and following right-to-left text.
  Every panel is rendered and the hidden ones keep their state. `line` draws the tabs over a
  divider with an indicator, `contained` inside a shared container. New `tabs` recipe family in
  the six systems.
- `Breadcrumbs`: a labelled navigation trail ending at the current page with
  `aria-current="page"`, separators drawn by CSS and silent for screen readers, a router link
  through `linkComponent`, and `maxItems`, which collapses the middle items behind a button that
  shows them. New `breadcrumbs` recipe family, built on each system's links.
- `Pagination`: page buttons with the first, last and nearby pages and an ellipsis for each gap,
  or a `compact` previous and next around "page / total"; an optional page-size Select; English
  labels you can replace. New `pagination` recipe family.
- `labels` on Select, MultiSelect, Clock, TimeInput, DateInput, WeekCalendar and InteractiveMap,
  `texts` on Stepper (whose `labels` are the step names) and `label` on Dropdown, for the texts
  they render themselves, with the types `SelectLabels`, `MultiSelectLabels`, `ClockLabels`,
  `TimeInputLabels`, `DateInputLabels`, `WeekCalendarLabels`, `InteractiveMapLabels` and
  `StepperTexts`.
- `language` on WeekCalendar, WeekCalendarRow and DateInput, as Calendar has: day names, dates and
  DateInput's calendar in the project's language.

### Changed

- DataTable's pagination is a compact Pagination: a `nav` with the `.pagination` classes besides
  `.data-table__pagination`, where it was a `div`. It looks the same and keeps the live position
  text, its classes and its style props. New `paginationLabels` prop to name the landmark and
  the buttons in the project's language.
- Built-in texts are English, like the rest of the library; they were Spanish. Each has a prop
  to write it in the project's language:
  - Sidebar: "Main navigation", "Open menu", "Close menu", "Expand navigation" and "Collapse
    navigation" (`labels`), also inside AppTemplate.
  - DataTable: "Pagination", "Previous page" and "Next page" (`paginationLabels`).
  - Select and MultiSelect: "Search..." (`searchBarPlaceholder`), and "Select an option" or
    "Select options", "Options", "No results" and MultiSelect's "Remove <option>" (`labels`).
  - Menu and Dropdown without a visible name: "Menu" (Menu's `text`, Dropdown's `label`).
  - WeekCalendar: "Previous week" and "Next week" (`labels`).
  - Clock: "Hours" and "Minutes"; the DateInput and TimeInput panels: "<label>: calendar" and
    "<label>: clock" (`labels`, which TimeInput also passes to its Clock).
- DateInput shows its date in `language`, en-US by default, where it followed the browser's
  locale; the field and its calendar now agree, and the server and the browser render the same
  text. WeekCalendarRow dates its events' accessible names the same way.

### Fixed

- A Heading with a word wider than its container breaks the word instead of spilling out, as a
  Hero title did over its media with wider fallback fonts.
- FileUploader's image preview has an empty `alt`: the file name beside it names it, where
  screen readers heard "Preview".

## [2.8.0] - Unreleased

### Added

- `Tooltip`: a short description of a control, shown after the pointer rests on it for 150ms or
  at once on keyboard focus, centered above or below it and flipping to stay on screen. The
  trigger is a render function, as in Popover, and gets `aria-describedby`. It follows WCAG
  1.4.13: the pointer can move onto it, Escape closes it without moving focus, and touch does
  not show it. New `tooltip` recipe family in the six systems: the inverse label in Neus,
  Material's plain tooltip, Carbon's tooltip with its caret and its single-line and multi-line
  structures, Geist's tooltip material, Neobrutalism's framed card.
- `Combobox`: a text field with suggestions, following the WAI-ARIA combobox pattern with
  `aria-activedescendant`. It filters a local list or shows results you fetch
  (`filter={false}`, `inputValue`, `onInputChange`, `loading`), keeps an exact match or the last
  choice when the field is left, accepts new values with `allowCustomValue`, submits the value
  through `name`, and takes every Input field prop. It reuses the input, select and overlay
  recipes.
- `Input` forwards its ref to the native `<input>`.

### Changed

- WeekCalendarRow's event tooltip is a Tooltip bubble: a `span` with `role="tooltip"` and the
  `.tooltip` class besides `.week-calendar-row__hover-tooltip`, where it was a `div`. It keeps
  its overlay surface, the calendar's type, the pointer position, `tooltipClassName` and
  `tooltipStyle`.

## [2.7.0] - Unreleased

### Added

- `Progress`: a determinate or indeterminate bar with a visible label, the value as a percentage
  or in words (`valueText`, announced as `aria-valuetext`), three sizes and per-part classes and
  styles. The indeterminate segment slows down under reduced motion. New `progress` recipe family
  in the six systems: Material's 4px linear indicator, Carbon's 8px square bar (10px when large),
  Neobrutalism's framed yellow bar on a dark slate track.
- `Skeleton`: hidden text, block and circle placeholders, sized with `width` and `height`, that
  pulse or shimmer per system (Carbon and Vercel shimmer) and stand still under reduced motion.
  New `skeleton` recipe family.
- `Toast`, `ToastProvider` and `useToast`: brief notifications that close themselves after five
  seconds, pause while hovered or focused, queue beyond `max` and are announced through two live
  lists, polite and assertive, mounted while empty. A toast is an Alert with the new `toast`
  recipe family for its width, corners, shadow, stacking and entrance (Carbon 288px and square,
  Material's snackbar corners at the menus' level 2 elevation).

### Changed

- Stepper's linear variant renders a Progress bar. It looks the same and keeps its classes,
  tokens, props and the progressbar named "Progress"; the role moves from `.stepper__bar` to
  `.stepper__track`, which now holds the counter and the bar inside it.
- Neobrutalism's linear Stepper bar has a dark slate track in light mode, like Progress, so the
  yellow fill keeps 3:1 against it; dark mode keeps the page color.
- Material's Alerts tint the lowest surface container instead of the violet-tinted surface,
  with stronger warning and error tints and icons in the status color. Before, success turned
  gray and warning and error looked alike.

## [2.6.0] - Unreleased

### Added

- Text fields with a floating label (Input, Textarea, DateInput, TimeInput) draw their border
  with a hidden fieldset, `.field__outline`, so the raised label sits in a gap of the border
  with nothing painted behind it. New input tokens: `--input-label-focus-color`,
  `--input-focus-border-width`, `--input-notch-outline-width`, `--input-notch-border-image`, and
  for the filled variant `--input-filled-border-color`, `--input-filled-radius`,
  `--input-filled-padding`, `--input-filled-label-top`, `--input-filled-label-translate` and
  `--input-filled-label-background`. Their Neus defaults keep every system's current look.
- Textarea wraps its field and outline in `.textarea__control`.
- Select and MultiSelect take the shared field props `variant`, `labelPlacement` and `size`, as
  Input, Textarea and the picker fields do. With a floating label (Material by default), the
  label rests inside the empty field and rises into the outline's gap once a value is chosen
  or the list opens; the placeholder hides until then.
- New tokens, with defaults that keep every other system's look: `--input-error-value-color`,
  `--input-label-hover-color`, `--input-filled-hover-background`, `--textarea-filled-radius`,
  `--button-outlined-shadow-hover` and `--sidebar-item-active-weight`.
- A floating label slides between its two positions instead of jumping, and the outline's gap
  opens with it: new tokens `--input-label-duration` and `--input-label-easing` (Material:
  150ms with its standard easing); no motion under `prefers-reduced-motion: reduce`.

### Changed

- Material follows the M3 baseline scheme and its text field, dialog and picker tokens
  (Material Web v0.192):
  - primary `#6750a4` (dark `#d0bcff`) and error `#b3261e` (dark `#f2b8b5`), instead of
    `#6442d6` and the Neus error red;
  - outlined fields have no fill and 56px of height; the label rests in body large and
    on-surface-variant, rises into the gap of the outline, and turns primary on focus, with a 2px
    primary outline instead of an inset shadow; supporting and error text are body small, 16px in
    from the edge, and errors use the error color;
  - the filled variant has top corners only and its label rises inside the container;
  - Select and MultiSelect float their label like the other fields, at 56px, also with tags
    (new token `--select-tag-margin-block`);
  - labels use the regular weight of body large and body small instead of medium;
  - an invalid field keeps its value in on-surface instead of red; an outlined field's label
    turns on-surface on hover; a filled field takes the 8% hover layer, and a filled Textarea
    rounds only its top corners;
  - filled and tonal buttons rise to level 1 on hover; outlined buttons stay flat; elevated
    buttons rest at level 1, rise to level 2 on hover and return to level 1 when pressed;
  - the sidebar is the standard navigation drawer: surface color, no shadow, 56px items with
    24px icons and a bold current item; the application shell's header sits on the surface and
    its content on surface-container-low;
  - dialogs, the calendar and the clock sit on the high surface container, the clock dial on the
    highest, and the selected hour or minute on the primary container; outlined cards use
    outline-variant and MultiSelect chips the outline color.
- Apple, Carbon and Vercel have no elevated button of their own, so their elevated variant now
  casts a shadow sized for a control instead of the menu and popover elevation it borrowed:
  Apple a short soft shadow; Carbon a 1px shadow that rises to its 2px/6px drop shadow, at 30%
  black (80% in dark, as its Gray 100 theme); Vercel a hairline ring with a faint shadow, after
  Geist's small material. Each one deepens on hover and returns to rest when pressed.

### Fixed

- The control of Radio, Checkbox and Switch lines up with the first line of its label and centers
  on its lowercase letters, instead of sitting 1–1.5px above them in every system.
- In Storybook and the browser tests, every design system now uses its own fonts and foundations:
  `src/css/app.css` imported the Neus foundations a second time, after the systems' overrides. The
  published stylesheet was not affected.
- Elevated buttons keep their shadow on hover and press: the shared hover and press rules
  replaced it with `--button-shadow-hover` and `--button-shadow-active`, which are `none` in Neus,
  Apple, Carbon and Vercel. New token `--button-elevated-shadow-active` (Neus: the resting
  shadow; Neobrutalism: the pressed 2px offset).

## [2.5.0] - Unreleased

### Added

- `Popover`: content anchored to a button in a non-modal `role="dialog"` panel on the top
  layer. `trigger` renders a Button or IconButton with the props it receives; four placements
  that flip to the other side or edge when the panel does not fit, Escape, outside clicks and
  Tab out close it, focus moves inside on opening and returns to the trigger on Escape, and
  it can be controlled. Every design system styles it through the new `popover` recipe
  family, which follows each system's overlay tokens.
- `Button` and `IconButton` forward native attributes (`aria-*`, `data-*`, `form`…) and their
  ref to the rendered element.

### Changed

- Menu, Dropdown, Select, MultiSelect, DateInput and TimeInput render their floating panel
  through the shared `.popover-panel`, which Popover uses too. Their look, classes and part
  props are unchanged. Their panels now open above the trigger, or from the other edge, when
  there is no room, and follow the text direction: a Menu in right-to-left text opens from
  the trigger's left edge.

## [2.4.0] - Unreleased

### Added

- `Radio`: a native radio with a label, optional help text and controlled or uncontrolled
  state. It works on its own, and inside a `RadioGroup` takes the group's name, choice,
  required and invalid states.
- `RadioGroup`: one choice among a few visible options, a `<fieldset role="radiogroup">` with a
  legend around `Radio` components, with arrow-key navigation, vertical or horizontal layout,
  help text, required and error states, and controlled or uncontrolled value.
- Every design system styles both through the new `radio` recipe family, which follows each
  system's checkbox tokens.

### Changed

- `neus-ui context` lists components, templates and sections by name under their catalog
  category, without a purpose per name; the need → component table and `neus-ui docs <Name>`
  still give the purposes. The output stays under 3000 tokens for every system.

### Fixed

- `pnpm design:watch` no longer misses a DESIGN.md saved right after it starts. `fs.watchFile`
  read each file's first state on the libuv thread pool, so under load a save could land
  before that read, become the first state and never trigger a regeneration. The watcher now
  reads the first state synchronously and polls itself at the same interval. This also made
  the generator test "keeps the last valid output and recovers after an atomic editor save"
  fail intermittently in CI.

## [2.3.0] - Unreleased

### Added

- `Switch`: an on/off setting that applies at once, a native checkbox with `role="switch"`,
  a label, optional help text and controlled or uncontrolled state. Every design system styles
  it through the new `switch` recipe family.

## [2.2.0] - Unreleased

### Added

- `Textarea`: multi-line text with Input's label, description, error, variant, size and label
  placement. `rows` sets its resting height in lines; `autoResize` lets it grow with its text up
  to `maxRows`. It reuses the `input` recipes; the new `--textarea-radius` caps Neus' pill at
  16px so a box of several lines stays a rounded rectangle.

## [2.1.0] - Unreleased

### Added

- `Spinner`: an indeterminate loading indicator, a ring or three dots in three sizes. With a
  `label` it is a polite status announced in the project's language; without one it is
  decorative. Every design system styles it through the new `spinner` recipe family.

### Changed

- Button and IconButton draw their loading dots with Spinner. They look the same and keep
  `.button-loader`, `.icon-button-loader`, `loaderClassName`, `loaderStyle` and the
  `--button-loader-*` tokens; under reduced motion the dots now pulse at half speed.
- `react-spinners` is no longer a dependency.

## [2.0.0] - 2026-11-15

The CLI is now `npx neus-ui`; see "Removed" for the one-step migration. Components, props,
tokens and package entries are unchanged apart from the stricter types under "Changed".

### Added

- In a terminal, every `neus-ui` command opens with a short animated NEUS banner with `/ui`
  beside it, followed by the version. Pipes, agents and `--json` get the output alone, as
  before. The `init` prompts now open with "Set up this project".

### Changed

- Props types are now `readonly`, including the arrays and data a component receives
  (`options: readonly SelectOption[]`, `SidebarItem`, `CalendarEvent`), so TypeScript reports
  code that mutates them. Mutable arrays, `readonly` arrays and `as const` tuples are all
  accepted, and callbacks still receive mutable arrays.
- **Breaking (types only):** `FileType` is no longer an `enum`: it is an object of the same
  values plus a union type of the same name, so `FileType.PNG` and `FileType[]` keep working
  and plain strings such as `".png"` are now accepted. A member can no longer be used as a
  type: replace `FileType.PNG` in a type position with `typeof FileType.PNG` or `".png"`.

### Removed

- **Breaking:** the CLI's `neus` bin is now `neus-ui`, matching the package name, so
  `npx neus-ui <command>` also works where neus-ui is not installed yet. The commands and
  flags are unchanged. To migrate, replace `npx neus` with `npx neus-ui` in scripts and docs,
  then run `npx neus-ui init` once: it rewrites the skills, the subagents and the `AGENTS.md`
  block, whose instructions still call `npx neus`.

## [1.3.0] - 2026-11-11

### Added

- `--site-header-sticky-backdrop-filter`: the filter behind a `sticky` SiteHeader, now a token
  of each system instead of a fixed blur.

### Changed

- A `sticky` SiteHeader is opaque with no blur in Neus and Neobrutalism, whose specifications
  rule out glass and blur. Apple, Carbon, Material and Vercel keep the translucent, blurred
  bar.

## [1.2.1] - 2026-11-11

### Changed

- The managed `AGENTS.md` block and the `neus-reviewer` subagent ask for a fresh-eyes review
  after a new public page, product or multi-screen flow (neus-design's full mode), as the
  skill does, instead of after any new page. Without a spec, the reviewer judges against the
  request.
- The neus-design framework rules say that Astro pages render neus components from `.astro`
  files without a directive, as its page patterns already did. The dialog pattern and the
  Modal, ModalHeader, Card and CardHeader guides no longer put a raw `<h2>` in the header:
  ModalHeader takes the title text and CardHeader a `Heading`.

### Fixed

- `neus lint` accepts custom properties declared through `next/font`'s `variable` option,
  also when only some files are linted, so the font mapping the skill recommends for
  Next.js no longer reports P0 unknown tokens.
- `neus shot` uses the dev server when the dev script starts it in the background and exits,
  as Astro 7 does in agent sessions, instead of asking for `--url`.

## [1.2.0] - 2026-11-11

### Changed

- The neus-design skill says how other skills in the session fit: general design skills such
  as `frontend-design` add criteria only, while the system, brand, palette, type and
  composition stay neus-design's decisions; code-style skills such as neus-react decide how
  the code is written. Its page patterns show composition, not code conventions.
- Astro islands above the fold hydrate with `client:idle` instead of `client:load`, which is
  kept for islands that must respond the moment the page appears.
- In Next.js App Router, the one Client Component per interactive screen lives where the
  project's code conventions put it, no longer in `app/`.
- The neus-audit skill asks for sentence case in every language, English included, instead of
  Title Case for English projects.
- The managed block that `npx neus init` writes in `AGENTS.md` states that neus-ui decides how
  the interface looks and that other design guidance only adds criteria, never a palette, a
  font, a token or the brand.

## [1.1.0] - 2026-10-21

### Added

- MediaPlaceholder previews a matching Pixabay photo while a page is designed: `pixabayKey`
  (development only) and `query` props, the `.media-placeholder__image` and
  `.media-placeholder__credit` parts with their class and style props, and the
  `--media-placeholder-credit-background`, `--media-placeholder-credit-color` and
  `--media-placeholder-transition` tokens. The placeholder stays while the photo loads, when
  nothing matches and on errors; answers are cached for 24 hours without the key.
- `npx neus context` names a Pixabay key found in the project's `.env` files (never its value)
  and the development-only expression to pass as `pixabayKey`.

### Changed

- The neus-design skill and the MediaPlaceholder guide allow a stock photo as a design-time
  preview and never as the final picture; previewed placeholders stay marked `SAMPLE:`. The
  neus-audit skill flags a literal or unguarded `pixabayKey`.

## [1.0.1] - 2026-10-21

### Changed

- Releases publish to npm through trusted publishing with provenance; no library changes.

## [1.0.0] - 2026-10-20

First public release on npm.

### Components and sections

- 40 React 19 components, counting public subcomponents: actions and status, fields and
  selection, date and time, surfaces and dialogs, navigation, data and location,
  typography and layout (Heading, Text, Container, Stack, Grid, Section), feedback and
  content (Alert, Avatar, AvatarGroup, MediaPlaceholder).
- `neus-ui/sections`: SiteHeader, Hero, SectionHeader, FeatureList, FeatureItem,
  TestimonialList, Testimonial, CallToAction and SiteFooter for public pages, server
  rendered, with a native popover menu in SiteHeader.
- AppTemplate (sidebar and header as one band, `headerStart`, `menu`) and FormTemplate
  (responsive field grid; a single action lines up with the field above it).
- Per-part `className` and `style` props on every component, polymorphic `as` where it keeps
  semantics, native attributes on Input, `description` and `required` on every field.

### Design systems

- Six token-driven systems, each specified in a Google DESIGN.md: Neus UI, Apple, Carbon,
  Material, Neobrutalism and Vercel, in light and dark, with scope isolation so systems can
  nest.
- A fluid display, headline and lead scale; a warning color in the runtime palette.
- `neus-ui/theme`: server-safe palette data and `buildThemeCss` for server-rendered hosts.

### AI design kit

- `npx neus init`: arrow-key setup of the system (or None), color scheme, action colors,
  language and agents; writes theme files for Vite, Next.js, React Router, TanStack Start
  and Astro, and installs the `neus-design` and `neus-audit` skills and the
  `neus-reviewer` subagent for Claude Code and Codex.
- `npx neus context` and `npx neus docs`: the active system, catalog and rules, and one
  component's guide, read from the installed package.
- `npx neus lint`: contract checks (unknown tokens, raw colors, palette variables, inline
  colors on interactive components, private classes, deep imports, theme owners, app
  shells), raw elements a component replaces, and component coverage.
- `npx neus shot`: full-page screenshots at 1440 and 390 px with overflow, clipped content,
  uneven form rows, body text size, fonts, console errors and solid buttons per viewport.
- None mode: `npx neus design build` compiles a project's derived DESIGN.md into
  `neus.system.css` on its base system; `npx neus specimen` writes a preview page.
- The `neus-design` skill asks one round of questions with the host's selector (brand,
  composition, pictures, missing facts), applies a brand on top of the system, builds with
  the components and sections, and checks its work with lint and screenshots.

### Documentation

- Guides for every component, section and template; customization, tokens and ThemeProvider
  guides; contributor guides, including adding a component end to end.
- Five reference examples with the pages the design skill produced, on a built-in system
  with a brand and on a derived system.

[Unreleased]: https://github.com/KazmerMaximiliano/neus-ui/compare/v4.0.0...HEAD

[4.0.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v3.0.0...v4.0.0
[3.0.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.15.0...v3.0.0
[2.15.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.14.0...v2.15.0
[2.14.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.13.0...v2.14.0
[2.13.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.12.0...v2.13.0
[2.12.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.11.0...v2.12.0
[2.11.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.9.0...v2.10.0
[2.9.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.8.0...v2.9.0
[2.8.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.7.0...v2.8.0
[2.7.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.6.0...v2.7.0
[2.6.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.5.0...v2.6.0
[2.5.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.4.0...v2.5.0
[2.4.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.3.0...v2.4.0
[2.3.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.2.0...v2.3.0
[2.2.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v2.0.0...v2.1.0
[2.0.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v1.3.0...v2.0.0
[1.3.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/KazmerMaximiliano/neus-ui/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/KazmerMaximiliano/neus-ui/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/KazmerMaximiliano/neus-ui/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/KazmerMaximiliano/neus-ui/releases/tag/v1.0.0
