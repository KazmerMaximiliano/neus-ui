# Customization ladder

Pick the lowest level that expresses the change. Each level up costs more
maintenance and is easier to get wrong. Confirm every prop, part and token
name in the component's guide (`npx neus-ui docs <Name>`) before using it.

| Level | Use it for | Where it lives |
| --- | --- | --- |
| 0. Props and variants | Hierarchy and intent: primary vs secondary action, outlined card, small field | The component's props |
| 1. Global action palette | Brand primary, success, error, info and warning colors | `npx neus-ui init` (`--primary`, `--brand`), which rewrites `neus.config.json` and the generated theme file |
| 2. Reusable tokens | The brand's ground, ink and faces ([brand.md](brand.md)); radius, padding or typography for the whole app or a feature | `<styles>/neus.overrides.css` |
| 3. Part classes + CSS | Hover, focus, disabled, pseudo-elements, layout of one part | `*ClassName` props + a project stylesheet |
| 4. Part styles | One static property on one rendered part | `*Style` props |

## Level 0: props and variants

Exhaust these first. Examples: Button `variant` (`solid`, `secondary`,
`tonal`, `elevated`, `outlined`, `text`), `color` (`primary`, `success`,
`error`, `info`, `white`), `size` and `href` (a link with the button's
look; `linkComponent` takes the router's link); Card `variant` (`auto`, `filled`,
`outlined`, `elevated`) and `as` (`div`, `article`, `li`, `figure`,
`section`); Input, Textarea, Combobox, Select, MultiSelect and picker fields `variant`, `size`,
`labelPlacement` and `description` (help text wired to
`aria-describedby`), plus native attributes such as `autoComplete`,
`inputMode` and `spellCheck` on Input; Textarea `rows`, `maxRows` and
`autoResize`; Switch `description`; RadioGroup `orientation` and
`description`, Radio `description`; NumberInput `min`, `max`, `step`, `precision`,
`locale`, `formatOptions` and `hideStepper` with every Input field prop; Slider `range`,
`min`, `max`, `step`, `showValue`, `showSteps`, `formatOptions` and `labels`; Toggle `size`, `icon` and
`iconOnly`, ToggleGroup `type` (`single`, `multiple`), `orientation` and `size`; FormField and
Fieldset `description`, `error` and `required`, Fieldset `disabled`; Drawer `side`; Chip `size`, `icon` and `selected`; List `as` and `divided`; Separator `orientation` and `decorative`; EmptyState `titleAs`; Popover `placement` and `label`; Tooltip
`placement` and `delay`; Combobox `filter`, `allowCustomValue`, `loading`,
`emptyLabel` and `loadingLabel` with every Input field prop; Tabs `variant`
(`line`, `contained`) and `label`; Breadcrumbs `maxItems`, `linkComponent` and `labels`;
Accordion `type` (`single`, `multiple`) and `titleAs`; FAQ `variant` (`list`, `cards`),
`single` and `questionAs`; PricingCard `featured`, `badge` and `nameAs`, PricingTable `columns`;
Pagination `variant` (`pages`, `compact`), `siblingCount`, `pageSize` with
`pageSizeOptions`, and `labels`; DataTable `paginationLabels`; `labels` for the built-in
texts of Select, MultiSelect, Clock, TimeInput, DateInput, WeekCalendar and InteractiveMap,
Stepper `texts`, Dropdown `label`; `language` on Calendar, DateInput and WeekCalendar, and
native attributes and `ref` on Button, IconButton and Input; Sidebar and AppTemplate routes
`href` with `linkComponent`; Badge `variant` and `color`; Heading `as` and
`size`; Text `variant`, `tone`, `weight`, `measure`, `lines` and `numeric`;
Section `tone`, `spacing` and `container`; Container `size` and `gutter`;
Stack and Grid `gap`, `direction` and `columns`, per breakpoint with
`{ base, md, lg }`; the `neus-ui/sections` variants (Hero, FeatureList,
TestimonialList, CallToAction) and `labels` (SiteHeader); Spinner `variant` (`ring`, `dots`) and `size`;
Progress `size`, `showValue` and `valueText`; Skeleton `variant`, `lines`, `width` and
`height`; ToastProvider `placement`, `max` and `duration`, and each toast's `status`,
`duration` and `live`; MediaPlaceholder `ratio`,
`query`, `photoSource` and `photoKey` (a stock photo preview during design, only through
the props `npx neus-ui context` prints) and `cutout` (a subject with a transparent
background, previewed whole over a shape the page draws). One solid primary action per view; the rest use
`secondary`, `tonal`, `outlined` or `text`.

## Level 1: global action palette

Only four colors are configurable at runtime: primary, success, error and
info, as six-digit hex. Change them with:

```sh
npx neus-ui init --yes --primary "#0F766E" --error "#B42318"
```

Never write `--color-primary`, `--color-*-light`, `--color-*-dark`,
`--color-text-on-*` or `--color-focus` by hand. ThemeProvider, the library
CSS and the generated `neus.theme.css` own them, and a hand-written rule either loses to
the provider's inline values or drifts from the derived variants.

## Level 2: reusable tokens

Write overrides in `<styles>/neus.overrides.css` (`paths.styles` in
`neus.config.json`), which loads after the library stylesheet. Target the boundary that should own the change:

```css
/* Whole app, active system only; also reaches local providers of the same system. */
[data-design-system="carbon"] {
  --button-radius: 4px;
  --input-padding: 12px 16px;
}

/* One feature, wrapped in <ThemeProvider scope="local" className="billing-scope">. */
[data-design-system].billing-scope {
  --card-content-padding: var(--space-6);
}
```

- Use only tokens listed in the component guide's token section or the shared
  foundations (`--space-*`, `--fs-*`, `--radius-*`, `--font-*`,
  `--color-surface*`, `--color-text-*`, `--color-border*`, `--elevation-*`).
- Keep `var()`, `calc()` and `color-mix()` references; do not paste computed
  values.
- Nested ThemeProviders reset recipe tokens. An override on an ancestor does
  not cross a nested boundary; target that boundary too.
- Overriding a token keeps hover, focus and disabled rules working. An inline
  background does not. Prefer the token.

## Level 3: part classes and CSS

Every documented part has a `*ClassName` prop (Input: `labelClassName`,
`inputClassName`, `errorClassName`…; Button: `labelClassName`,
`loaderClassName`). Classes are appended to the built-in ones. Use them with a
project stylesheet for states and pseudo-elements:

```css
.checkout-field .checkout-field-input:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 3px;
}
```

Only style parts that appear in the guide's anatomy table. Internal parts
(PickerField, MenuItems, SelectListbox), AG Grid cells and Google Maps
content are not neus contracts; use their own APIs.

## Level 4: part styles

`*Style` props apply inline to one part (`buttonStyle` is Button's root,
`wrapperStyle` is Input's root, `inputStyle` is the native field). Use them
for a single static property such as width or text alignment. They cannot
express `:hover`, `:focus-visible` or `::before`, and on interactive
components a background or color set here overrides every state.

## Your own markup

Headings, text, bands, page width, rows and columns are components: Heading,
Text, Section, Container, Stack and Grid. Markup you still write yourself (a
`blockquote`, a `nav` landmark, a decorative shape) uses the same tokens:
spacing from `--space-*`, type from `--font-*` and the `--type-*` roles,
surfaces and text from the semantic `--color-*` roles. The global helpers
`.neus-eyebrow`, `.neus-mono` and `.neus-gradient-text` exist; use the
gradient at most once per page and only if the system's DESIGN.md allows
promotional treatments.

## Never

- Edit `node_modules`, copy a component's source into the project, or fork a
  component to change its look.
- Write raw hex, rgb or hsl values outside `neus.overrides.css` (and only
  there when a token needs a literal).
- Use `!important`, or select a component through its internal DOM structure.
- Invent token names or a new design system id. If a change cannot be
  expressed with the ladder, say so and propose the closest option.
- Put padding, background or borders on a ThemeProvider `className`: its
  wrapper uses `display: contents` and has no box. Use a real child element.
