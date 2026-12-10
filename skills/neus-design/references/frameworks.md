# Framework rules

Read `framework`, `rendering`, `paths.source` and `paths.styles` in
`neus.config.json`. `neus-ui init` detects them; the rules below depend on how
the host renders, not on its name. `<source>` below means `paths.source` (`src`
when absent) and `<styles>` means `paths.styles`. A host the table
does not name follows "Other hosts".

| `rendering` | Hosts | Theme owner | Library import |
| --- | --- | --- | --- |
| `spa` | Vite + React | One global ThemeProvider in `<source>/neus/NeusRoot.tsx` | `"neus-ui"` anywhere |
| `ssr` | Next.js Pages Router, React Router framework mode, Remix, TanStack Start | Attributes on `<html>` + `<styles>/neus.theme.css` | `"neus-ui"` anywhere |
| `rsc` | Next.js App Router | Attributes on `<html>` + `<styles>/neus.theme.css` | `"neus-ui"` anywhere; `"neus-ui/theme"` for data in server code |
| `islands` | Astro + React | `src/layouts/NeusLayout.astro` + `<styles>/neus.theme.css` | `.astro` files (static, no directive) and React islands; hooks only inside islands |

## Shared facts

- A dark band on a light page: `Section tone="inverse"` in every rendering
  mode. When the band's own fields and cards must be dark too, wrap it in
  `<ThemeProvider scope="local" colorScheme="dark" initialTheme={neusConfig.colors}>`
  with `neusConfig` imported from `neus.config.json` (the ThemeProvider guide
  in `node_modules/neus-ui/docs/design/theme-provider.md`).

- Component modules ship with `"use client"`. Their look comes from CSS:
  the nearest `data-design-system` / `data-color-scheme` attributes and the
  variables on that boundary. Only `useTheme()` and `useColors()` need a
  ThemeProvider, and they throw without one.
- Toasts: one `ToastProvider` inside the theme owner, around everything that
  calls `useToast()`, which throws without it. Its labels go in the
  project's language.
- The library CSS carries every built-in palette. `neus.theme.css` (written by
  `neus-ui init`) adds the project's own colors; it is empty when the project
  keeps the system's colors. Never write palette variables by hand.
- Stylesheet order: `neus-ui/dist/neus-ui.css`, `neus.system.css` (None mode
  only, compiled by `npx neus-ui design build`), `neus.theme.css`,
  `neus.overrides.css`, then feature styles.
- Fonts: the library loads none. Load the active system's faces once in the
  root document (the `<link>` that `neus-ui init` printed, `next/font`, or
  Fontsource) and, when the family name differs, point `--font-body`,
  `--font-display` and `--font-mono` at it in `neus.overrides.css`.
- Pass `title` to AppTemplate explicitly; its default is "NEUS UI".
- CSS follows the DOM, React context follows the tree. Portaled content
  inherits tokens from where it is mounted; native dialogs keep their DOM
  inheritance in the top layer.
- `DataTable` cells and icons use those packages' types and components: add
  `ag-grid-community` or the project's icon set to the project's own
  dependencies before importing from them (pnpm does not expose neus-ui's).

## spa

- The root is wrapped once in `NeusRoot`. When the app shows toasts, NeusRoot
  also wraps its children in the one ToastProvider, inside its ThemeProvider.
  Do not add another global provider. A nested ThemeProvider is always local; use one only for an
  isolated preview or a feature with its own token scope.
- Dark mode toggles call `useTheme().setColorScheme(...)` under the root.
- Sidebar and AppTemplate `routes` take `href` and render links; pass the
  router's link as `linkComponent` (React Router `Link` needs `to`, so wrap
  it: `({ href, ...props }) => <Link to={href} {...props} />`) and set
  `active` from the current location.

## ssr

- The root document sets `data-design-system` and `data-color-scheme` on
  `<html>` and imports the stylesheets in order. Next.js Pages Router:
  attributes on `<Html>` in `pages/_document.tsx`, stylesheets in
  `pages/_app.tsx`. React Router framework mode: the `Layout` export of
  `app/root.tsx`.
- Do not mount a global ThemeProvider: the stylesheet already themes the
  first paint. Need `useTheme()` somewhere? Wrap that subtree in
  `<ThemeProvider scope="local">`.
- ToastProvider is a client component: mount it once in the root layout
  (around `{children}` in App Router, which may render it from a Server
  Component) so every screen can call `useToast()`.
- Dark mode: an inline head script sets `data-color-scheme` before paint
  (read the saved choice from `localStorage`); a toggle flips the attribute
  and saves it. `neus.theme.css` covers both modes.

## rsc (Next.js App Router)

Everything in `ssr`, with the root layout `app/layout.tsx` owning `<html>`
and the stylesheet imports, plus:

- Server Components may render neus components directly: they are client
  components and hydrate on their own.
- Props from a Server Component to a neus component must be serializable:
  no functions. Anything with `onClick`, `onChange`, `routes` handlers,
  `cellRenderer`, `renderMobileCard`, a Popover or Tooltip `trigger`, a Combobox, Tabs or
  Pagination lives in a Client Component. Build
  one Client Component per interactive screen (for example an `OrdersScreen`
  with `"use client"`, rendered by `app/orders/page.tsx`) and keep data
  loading in the page. Where that file lives and what it is called follow the
  project's code conventions (its AGENTS.md or a code-style skill such as
  neus-react); this rule fixes only the boundary.
- Server code that needs data (`DESIGN_SYSTEMS`, `resolveTheme`) imports it
  from `"neus-ui/theme"`.
- Navigation: `href` on Button and on Sidebar/AppTemplate routes, with
  `linkComponent={Link}` from `next/link`; `active` from `usePathname()`.
  Routes with only `href` are serializable, but `linkComponent` is a
  function: keep the shell in a Client Component. Breadcrumbs with only
  `href` items render from a Server Component; with `linkComponent` it moves
  into the Client Component too.
- Prefer `next/font` in the root layout for the system's faces; expose each
  one as a CSS variable and map `--font-*` to it in `neus.overrides.css`.

## islands (Astro + React)

Everything in `ssr`, plus:

- `NeusLayout.astro` owns the theme attributes, the fonts and the
  stylesheet imports. Pages use this layout.
- Do not render a global ThemeProvider inside islands: each island is its
  own React root and would write to `<html>`. Islands share no React context
  either, so a ToastProvider lives inside the island that shows toasts.
- `.astro` for static structure, content and data loading; React islands
  only for interactive regions. App screens (shell, tables, forms, dialogs)
  are one React component per page, rendered with one client directive.
- Props from `.astro` to a hydrated island must be serializable. Build
  `routes` inside the island; pass `currentPath={Astro.url.pathname}`;
  navigate with plain `href` links (no `linkComponent` needed).
- A React component without a client directive renders to static HTML with
  no JavaScript, which suits Badge, Card or Link with no handlers, the
  layout components and every section from `neus-ui/sections`: the
  SiteHeader phone menu uses the native Popover API and needs no
  hydration. Breadcrumbs with `href` items renders statically too; its
  collapsed trail needs hydration only for the expand button. Accordion and
  FAQ open and close as static HTML (native `details`), one at a time with
  `single`; hydrate them only for `onChange` or a controlled `value`. Hydrate only
  the parts with handlers, such as a form, Tabs, Pagination or a Popover,
  Tooltip or Combobox, whose panels open with JavaScript.
- Directives: `client:idle` above the fold, `client:visible` below,
  `client:load` only for an island that must respond the moment the page
  appears, and `client:only="react"` for a component that fails in server
  rendering.
- Verify with `npx astro check`.

## Other hosts

Any web host that renders React to the DOM works: Gatsby, Waku, Laravel or
Rails with Inertia or Vite, a CMS theme, webpack, Parcel or Rsbuild. Choose
the mode by how the host renders, not by its name:

| The host… | Mode |
| --- | --- |
| renders every page in the browser from one client root | `spa` |
| renders React to HTML on the server or at build time, then hydrates it | `ssr` |
| runs React Server Components | `rsc` |
| renders the page with another technology and mounts React in parts of it | `islands` |

- `neus-ui init` guesses `rendering` from the dependencies and asks when it
  knows none of them; for a host it does not know, it prints the wiring
  against "the file or template that renders `<html>`". When the recorded mode does not match how the host
  renders (a Vite project whose pages come from server templates), tell the
  user and follow the mode that matches.
- Map each file the mode names to the host's own: the file that renders
  `<html>` (a layout component, a server template, a build-time hook), the
  client entry that mounts React, and the first stylesheet import. The
  mode's rules apply to those files; in `islands`, `.astro` files and client
  directives become the host's templates and the calls that mount React.
- Keep the files `neus-ui init` wrote where it wrote them (`<source>/neus/`,
  `<styles>`), since it rewrites them there, and import them from the host's
  entry. When `<source>` is not the folder of the client code, run
  `npx neus-ui init --yes --source <dir>` instead of moving them.
- Links: pass the host's link component as `linkComponent`, wrapped as in
  `spa` when it takes `to` instead of `href`; plain `href` links when every
  navigation loads a new page.
- Browser environment variables carry the host's prefix. `npx neus-ui init`
  writes a stock photo key under it and `npx neus-ui context` names the
  variable when it knows the host; otherwise use the host's prefix in an env
  file the host loads in development, and read it in development only.
- Verify with the host's type check and build. When its `dev` script does
  not serve the pages (an app server runs beside Vite), start that server
  and run `npx neus-ui shot --url <origin>`.
- React Native, Expo's native targets included, renders no DOM: neus-ui
  does not apply there.
