# Page patterns

Start from the closest skeleton and adapt it to the spec. These show the
composition and the required props; check every other prop in the
component's guide (`node_modules/neus-ui/docs/components/<Name>.md`). The interactive skeletons are client code: in
Next.js App Router they are `"use client"` files rendered by the page, and in
Astro they are rendered from an `.astro` page with one client directive (see
frameworks.md). Navigation uses `href` on Button and Sidebar routes; pass
the host router's link as `linkComponent` where one exists.

The skeletons fit in one file to stay short. Take their composition and props,
not their code shape: inline prop types, constant arrays such as `QUOTES` and
literal copy go where the project's code conventions put them (its AGENTS.md
or a code-style skill such as neus-react), and the copy in the project's
language.

Icons come from the project's icon set, the one `npx neus-ui context` names
(Sidebar items and IconButton take any set's components, other slots take
the rendered icon); the samples use lucide-react. Custom DataTable cells use
AG Grid types. Add the icon set or `ag-grid-community` to the project's own
dependencies before importing from them; strict package managers such as
pnpm do not expose neus-ui's dependencies to the project.

## 1. App shell with a data list

Use for back-office lists, admin tools and dashboards. AppTemplate owns the
shell: the sidebar's top block (the title) and the header form one band with a
rule below, the curve of the Neus panel joins it, and the content sits on its
own surface. Never rebuild it from a Sidebar and a hand-made header, and never
override the sidebar's color: in Neus it is a solid panel in the primary color
(the brand's primary when there is one), never the page white or black.

```tsx
import type { ICellRendererParams } from "ag-grid-community";
import { AppTemplate, Avatar, Badge, Button, DataTable, Heading, Stack, Text } from "neus-ui";
import type { Order, OrdersPageProps } from "./OrdersPage.types";

export const OrdersPage = ({ orders, pagination, currentPath }: OrdersPageProps) => {
  const routes = [
    { label: "Orders", href: "/orders", active: currentPath.startsWith("/orders") },
    { label: "Customers", href: "/customers", active: currentPath.startsWith("/customers") },
  ];

  return (
    <AppTemplate
      title="Kestrel Supply"
      routes={routes}
      headerStart={<Text variant="small" tone="muted">Northwind warehouse</Text>}
      menu={<Avatar name="Ana Paz" size="small" />}
    >
      <Stack direction="row" justify="between" align="center" gap={4} className="orders-heading">
        <Heading as="h1" size="lg">Orders</Heading>
        <Button label="New order" />
      </Stack>
      <DataTable
        data={orders}
        pagination={pagination}
        noDataTitle="No orders yet"
        noDataDescription="Orders appear here as soon as a customer checks out."
        columnDefs={[
          { field: "customer", headerName: "Customer" },
          { field: "total", headerName: "Total" },
          {
            field: "status",
            headerName: "Status",
            cellRenderer: ({ data }: ICellRendererParams<Order>) => (
              <Badge label={data?.status ?? ""} variant="dot" color={data?.status === "paid" ? "success" : "neutral"} />
            ),
          },
        ]}
        renderMobileCard={(order) => <span>{order.customer} · {order.total}</span>}
      />
    </AppTemplate>
  );
};
```

- The header holds context (`headerStart`: workspace, breadcrumb, search) and
  global actions (`menu`: account, notifications). The page title and the
  page's primary action open the content. A page below the list, such as an
  order's detail, puts `Breadcrumbs` in `headerStart` (`Orders`, then `#1042`
  as the current page).
- One solid primary action per page; row actions use Menu or text buttons.
  An icon-only action whose name is not enough (a limit, a consequence) gets a
  `Tooltip`; the IconButton keeps its `label`.
- Filters for the list go in a `Popover` opened by an outlined "Filters" Button
  beside the title; close it from an "Apply" button with a controlled `open`. When
  they are more than a few fields, open them in a `Drawer` from the end instead,
  with the actions in its `DrawerFooter`; on phones a `side="bottom"` drawer fits.
  Show the filters in force as removable `Chip`s above the list, and quick filters
  as selectable chips.
- A settings page or a detail panel lists its rows in a `List` with `divided` inside
  a Card: an icon `leading`, the setting's name as `title`, its effect as
  `description` and the control (a Switch, a Badge, a Button) `trailing`. A price
  or size span inside it is a `Slider` with `range`. Switching the list between views
  (list, grid, map) is a `ToggleGroup` beside the title.
- A list or a search with nothing to show is an `EmptyState` in the list's place:
  what is missing as the title, why or what will appear as the description, and the
  one action that fills it (DataTable shows its own when it has no rows).
- Pagination is controlled: wire `onPaginationChange` to the data source. A
  list that is not a table (cards, search results) pages with `Pagination`
  below it, wired the same way.
- Provide `renderMobileCard` for tables people use on phones.
- While a list or a dashboard card loads, draw its shape with `Skeleton`
  (lines, a `rect` for a chart, a `circle` for an avatar) inside the region,
  which gets `aria-busy`. A long import or upload shows a `Progress` bar with
  a count in `valueText`.

## 2. Form page

Use for create/edit screens and settings forms.

```tsx
import { Checkbox, DateInput, FormTemplate, Input, NumberInput, Radio, RadioGroup, Select, Textarea } from "neus-ui";

export const NewClientForm = ({ onSubmit }: { onSubmit: (data: FormData) => void }) => (
  <form onSubmit={(event) => { event.preventDefault(); onSubmit(new FormData(event.currentTarget)); }}>
    <FormTemplate submitLabel="Create client" columns={2} mobileColumns={1} gap={24}>
      <Input name="name" label="Legal name" required />
      <Input name="email" label="Billing email" type="email" autoComplete="email" spellCheck={false}
        description="Invoices are sent here." required />
      <Select
        name="plan"
        label="Plan"
        options={[{ value: "basic", label: "Basic" }, { value: "pro", label: "Pro" }]}
        searchBarPlaceholder="Search plans"
      />
      <DateInput name="start" label="Start date" />
      <NumberInput name="seats" label="Seats" defaultValue={5} min={1} max={500} />
      <RadioGroup name="billing" label="Billing" defaultValue="monthly" orientation="horizontal">
        <Radio value="monthly" label="Monthly" />
        <Radio value="yearly" label="Yearly" />
      </RadioGroup>
      <Textarea name="notes" label="Notes" className="form-template__full" rows={2} autoResize maxRows={6} />
      <Checkbox name="invoice" label="Send monthly invoice" />
    </FormTemplate>
  </form>
);
```

- The application owns validation and submission; pass messages through each
  field's `error` prop.
- Confirm a save that keeps the person on the page with a toast
  (`useToast().show({ status: "success", title })`); an error that blocks the
  form stays an `Alert` at the top of the form or a field `error`.
- Labels are always visible. Put required markers on real requirements only.
- Two to five options that should stay visible are a `RadioGroup` (`horizontal` for short
  labels); longer lists are a `Select`. When people type to find the value (a
  country, a customer, results from a server) or may enter a new one (a tag),
  use a `Combobox`.
- Numbers people count or pay (seats, quantity, budget) are a `NumberInput`, with
  `formatOptions` for currency or percent; codes that only look like numbers (a phone,
  a postal code) stay an `Input`. A value where the place in a range matters more
  than the exact number (a volume, a comfort level) is a `Slider`.
- Group related fields under one caption with `Fieldset` (an address, notification
  channels); wrap a control neus does not draw in `FormField` so it gets the same
  label, help text and error.

## 3. Multi-step flow

Combine Stepper with one FormTemplate per step. Keep step state in the
parent, show `Stepper currentStep totalSteps labels showLabels`, and keep
the primary action label specific ("Continue to billing", not "Next").

## 4. Detail or confirmation dialog

```tsx
<Modal isOpen={open} onClose={close}>
  <ModalHeader>Cancel order #1042?</ModalHeader>
  <ModalContent>The customer is refunded and stock returns to inventory.</ModalContent>
  <ModalFooter>
    <Button label="Keep order" variant="text" onClick={close} />
    <Button label="Cancel order" color="error" onClick={confirm} />
  </ModalFooter>
</Modal>
```

- Destructive actions use `color="error"` and a confirmation step.
- One primary button in the footer; the dismiss action is `text` or `outlined`.

## 5. Settings or overview with cards

Group related settings in `Card` sections (`CardHeader`, `CardContent`,
`CardFooter`). Use `variant="outlined"` for dense pages and `elevated` only
for content that floats above the page. Lay cards out with `Grid` (for example
`<Grid minItemWidth="20rem">`) and page titles with `Heading` and `Text`.
A setting that applies at once is a `Switch` with its `description`, one per
row inside `CardContent`, in a `Stack` so each track reaches the card's edge;
choices saved with a button stay fields and checkboxes in a form. When the
settings have several unrelated groups (general, members, billing), put each
group in a `Tabs` panel under the page title instead of one long page.

## 6. Scheduling

`WeekCalendar` for the week view, `DateInput` / `TimeInput` for editing a
slot inside a Modal, `Badge` for status. Read the WeekCalendar guide for its
event and category shapes before modelling data.

## 7. Content page in Astro

Render Heading, Text, Section, Container, Stack and Grid statically from the
`.astro` page (no client directive): they have no handlers. Add interactive
neus components as islands only where users interact. For promotional
sections, follow pattern 8 and the system DESIGN.md's do's and don'ts.

## 8. Landing page

Use for product, launch and signup pages. Build the sections the brief
lists, each with the variant the dealt composition names (taste.md), and
apply the substance rules. The page sections from `neus-ui/sections` carry
the structure, scale and rhythm of the active system; Heading, Text,
Section, Grid and Card cover what they do not (steps, people, places).

```tsx
// Every <…> is the brief's own content; the icons come from the project's set (npx neus-ui context).
import { FirstIcon, SecondIcon } from "<the project's icon set>";
import { Avatar, Button, Card, CardContent, FormTemplate, Input, Section } from "neus-ui";
import {
  CallToAction, FeatureItem, FeatureList, Hero, SectionHeader, SiteFooter, SiteHeader, Testimonial, TestimonialList,
} from "neus-ui/sections";

// SAMPLE: realistic quotes; replace with real ones before launch.
const QUOTES = [
  { quote: "<what a user would say, in their words>", name: "<full name>", role: "<their role>" },
  { quote: "<another user, another reason>", name: "<full name>", role: "<their role>" },
];

export const LandingPage = ({ onSignup }: { onSignup: (data: FormData) => void }) => (
  <>
    <SiteHeader brand="<Brand>" skipLinkTarget="#main" variant="sticky"
      links={[{ label: "<Section>", href: "#features" }, { label: "<Section>", href: "#voices" }]}
      actions={<Button label="<The action>" href="#signup" variant="outlined" size="small" />} />
    <main id="main">
      <Hero variant="split" title="<The promise, in one line>"
        lead="<Who it is for and what they get, in one or two sentences.>"
        actions={<Button label="<The action>" href="#signup" size="large" />}
        note="<What happens after the click.>"
        media={<Card>{/* The real interface or a live demo: the hero's anchor. */}</Card>} />
      <Section id="features" tone="subtle" aria-labelledby="features-title">
        <SectionHeader titleId="features-title" title="<What sets it apart>" />
        <FeatureList variant="cards">
          <FeatureItem icon={<FirstIcon />} title="<A feature>">{/* what it does for the user */}</FeatureItem>
          <FeatureItem icon={<SecondIcon />} title="<Another feature>">{/* what it does for the user */}</FeatureItem>
        </FeatureList>
      </Section>
      <Section id="voices" aria-labelledby="voices-title">
        <SectionHeader titleId="voices-title" title="<Who uses it>" />
        <TestimonialList variant="card">
          {QUOTES.map(({ quote, name, role }) => (
            <Testimonial key={name} quote={quote} name={name} role={role} avatar={<Avatar name={name} alt="" />} />
          ))}
        </TestimonialList>
      </Section>
      <CallToAction id="signup" variant="split" tone="brand" title="<The action, as a title>"
        text="<What you ask for and why.>"
        aside={
          <Card>
            <CardContent>
              <form onSubmit={(event) => { event.preventDefault(); onSignup(new FormData(event.currentTarget)); }}>
                <FormTemplate submitLabel="<The action>" columns={1} tabletColumns={1} mobileColumns={1}>
                  <Input name="name" label="Name" autoComplete="name" required />
                  <Input name="email" label="Email" type="email" autoComplete="email" spellCheck={false}
                    placeholder="you@example.com" required />
                </FormTemplate>
              </form>
            </CardContent>
          </Card>
        } />
    </main>
    <SiteFooter brand="<Brand>" legal="© <year> <Brand>" />
  </>
);
```

- Every section the brief lists exists; the dealt composition picks each
  variant (Hero `split`, `centered`, `media-first`; FeatureList `grid`,
  `list`, `cards`; TestimonialList `plain`, `card`, `featured`; FAQ `list`,
  `cards`; CallToAction `band`, `split`). With an inspiration board, each
  section is then built with the board's page kit and reshaped from its
  Structure row (taste.md, "Adapt the sections"; pattern 9 for the hero).
- One `h1` (the Hero's); section titles are SectionHeader `h2`s, item titles
  `h3`s. Alternate `default` and `subtle` Section tones; one or two bands of
  strong color (`tone="brand"` or `"inverse"`).
- Plans are a `PricingTable` of `PricingCard`s, the recommended one
  `featured` with a `badge`, every action a `fullWidth` Button (solid on the
  featured plan, outlined on the rest). Questions are a `FAQ` under its
  SectionHeader, with `questionAs` one level below the section title.
- Lists of other things (steps, people, places) are `Grid as="ul"` of
  `Card as="li"` with the default `variant="auto"`. Never a Card inside a Card.
- One solid action per viewport: the header action is `outlined`. On a
  `brand` band primary buttons adapt by themselves.
- A page about people or a place shows them: real pictures, or a
  `MediaPlaceholder` per shot marked `SAMPLE:` (previewing a stock photo when
  the context prints a photo preview line).
- Testimonials the brief asks for are marked `SAMPLE:` and listed in the
  delivery; prices, trials and metrics appear only when the brief gives them.
- Run `npx neus-ui lint` and the visual loop (`npx neus-ui shot /`) after the first
  render.

## 9. Hero rebuilt from a reference

Use when the inspiration board gives the hero an anatomy and a look
(inspiration.md). This one: a subject cut out over an arch it breaks out of,
two cards with icon tiles on the picture's edges and a row of figures under
the actions. Hero keeps the `h1`, the landmark and the text column; `media`
holds the figure and `children` the secondary row. Replace the parts, the
count of each and the sizes with the lead's own (its Look line and hero
inventory).

```tsx
<Hero
  className="home-hero"
  title="<The promise, in one line>"
  lead="<Who it is for and what they get.>"
  actions={<Button label="<The action>" href="#action" size="large" />}
  note="<What happens after the click.>"
  media={
    <div className="home-figure">
      <span className="home-figure__arch" aria-hidden="true" />
      {/* SAMPLE: replace with the client's own cut-out photo. With a preview line, add the props it names. */}
      <MediaPlaceholder cutout label="<the subject, exactly as shot>" query="<who or what, doing what>" ratio="4 / 5"
        className="home-figure__subject" />
      {/* Each card: an icon from the project's set in a round tile, a title and a line. */}
      <Card variant="elevated" className="home-figure__card home-figure__card--side">{/* a fact */}</Card>
      <Card variant="elevated" className="home-figure__card home-figure__card--bottom">{/* an action */}</Card>
    </div>
  }
>
  {/* Figures only from the brief. */}
  <Grid as="ul" columns={3} gap={6} className="home-hero__figures">{/* <li>: number and label */}</Grid>
</Hero>
```

```css
/* The board's page kit, on this page only: cards with a large radius and a wide soft shadow
   in every section, not only the hero. The system's recipes stay as they are on every other page. */
.home {
  --card-radius: calc(var(--radius-default) * 3);
  --card-elevated-shadow: 0 var(--space-6) var(--space-12) color-mix(in srgb, var(--color-primary) 16%, transparent);
}

/* One grid: the arch fills the lower rows, the subject starts above it. */
.home-figure {
  display: grid;
  grid-template-columns: var(--space-8) 1fr var(--space-8);
  grid-template-rows: var(--space-16) 1fr 1fr var(--space-8);
}

.home-figure__arch {
  grid-area: 2 / 1 / 5 / 4;
  border-radius: var(--radius-pill) var(--radius-pill) var(--radius-default) var(--radius-default);
  background: var(--color-primary);
}

.home-figure__subject {
  grid-area: 1 / 2 / 5 / 3;
  z-index: 1;
}

/* The cards stay in the lower half, on the sides and half outside the arch:
   the subject's head and face, in its top third, stay clear. They are painted
   above the picture and never touch each other. */
.home-figure__card {
  z-index: 2;
  max-inline-size: 45%;
}

.home-figure__card--side {
  grid-area: 3 / 2 / 4 / 4;
  align-self: center;
  justify-self: end;
  margin-inline-end: calc(var(--space-8) * -1);
}

.home-figure__card--bottom {
  grid-area: 4 / 1 / 5 / 3;
  align-self: end;
  justify-self: start;
  margin-block-end: calc(var(--space-6) * -1);
}

/* Phones: the cards follow the picture instead of covering it. */
@media (max-width: 639px) {
  .home-figure {
    grid-template-columns: 1fr;
    grid-template-rows: var(--space-12) auto auto auto;
  }

  .home-figure__arch {
    grid-area: 2 / 1 / 3 / 2;
  }

  .home-figure__subject {
    grid-area: 1 / 1 / 3 / 2;
  }

  .home-figure__card--side,
  .home-figure__card--bottom {
    grid-area: auto / 1;
    justify-self: stretch;
    max-inline-size: none;
    margin: var(--space-4) 0 0;
  }
}
```

- Other containers, only when the lead's page itself shows them inside its
  edges (inspiration.md, "Design or presentation"): a rounded hero panel on
  a tinted ground is `.home-hero .hero__layout` with a surface, a radius and
  padding on tokens over a `--color-surface-secondary` page; a panel over a
  full-bleed photo puts the photo behind `.home-hero` and keeps the text on
  a surface. A gallery shot's rounded page on a backdrop is the whole page:
  full-width sections, no panel.
- The palette is the brand's (brand.md), never the reference's; the color
  roles, the ground's treatment and the sizes are the lead's.
- Compare with the lead after every render (`npx neus-ui shot / --compare
  .neus/inspiration/<lead capture> --frame <its page box>`): up to the same number of cards, chips
  and pictures, at the same sizes and places, each on a free edge of its
  own (inspiration.md, "Judgment over likeness").
- Check the shots: the figure must not overflow or hide the text, and no
  card may hide the subject's face or head (`neus-ui shot` reports blocks
  over a picture's top third).
- The same vocabulary reaches the other sections: portraits as cut-outs on
  rounded color panels with the name on a card over the panel's edge, a
  form on a panel with a cut-out beside it. Compose them
  from `Section`, `Grid`, `Card` and `MediaPlaceholder cutout` with the
  same grid technique.
