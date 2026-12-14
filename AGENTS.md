# NEUS UI

## METADATA

NAME: Neus UI
TYPE: React UI Component Library
PRIMARY_LANGUAGE: TypeScript
TARGET_FRAMEWORK: React 19+
REPOSITORY: <https://github.com/KazmerMaximiliano/neus-ui>
DEFAULT_BRANCH: main
PACKAGE_MANAGER: pnpm

## PROJECT PURPOSE

Neus UI is a production-ready React component library that provides:

- 70 reusable UI components and public sections
- Dynamic theming system with CSS variables
- TypeScript support with full type safety
- React hooks for theme and color management
- Pre-built templates for common layouts

## CRITICAL FACTS FOR AGENTS

### Immutable Project Rules

1. **Code Style MUST be enforced**: All code must follow the Code Style Guidelines section
2. **File Structure MUST match pattern**: Each component follows ComponentName/ directory structure
3. **Export Strategy MUST be named exports**: All components use `export const` pattern
4. **Props MUST be in separate .types.ts**: Type definitions separated from implementation
5. **Tests MUST stay inside the component directory**: one test file lives beside the implementation; multiple test files MUST all live in its `tests/` subdirectory
6. **Styles MUST use CSS files**: Separate .styles.css files with CSS variables
7. **No default exports**: Only use named exports throughout the project
8. **Component constants MUST use a dedicated file**: Static data and configuration belong in `ComponentName.consts.ts`, using named UPPER_SNAKE_CASE exports
9. **Subcomponents MUST live in `components/`**: Every internal or public part belongs in `ComponentName/components/`, following the Stepper pattern
10. **Modules MUST be imported through their folder**: every folder module has an `index.ts`, and other modules import the folder (`../Button`), never a file inside it. Files inside a folder import each other directly, never through their own `index.ts` or an ancestor's
11. **Types MUST be strict**: `type` for every definition (`interface` only for module augmentation), no `enum`, `import type` for type-only imports, `readonly` props

### Restricted Operations

DO NOT perform these operations:

- Create default exports for components
- Mix styles with component implementation
- Put type definitions in component files
- Use inline styles instead of CSS variables
- Create components without corresponding tests
- Use CommonJS require() instead of ES6 imports
- Ignore ESLint configuration
- Import a file inside another module's folder (`../Button/Button`, `../Input/Input.types`)
- Use `enum`, a convenience `interface` or `export *` in a barrel

### Allowed Operations

PERMITTED operations:

- Create new components following the file structure
- Modify existing components if they follow conventions
- Write tests for new and modified components
- Update documentation
- Refactor code while maintaining structure
- Update CSS variables
- Modify utility functions

## PROJECT STRUCTURE

```
neus-ui/
├── src/
│   ├── components/              [DIRECTORY] UI components and public sections
│   ├── sections/                [DIRECTORY] Public page sections (`neus-ui/sections` entry)
│   ├── templates/               [DIRECTORY] Pre-built layouts
│   ├── hooks/                   [DIRECTORY] Custom React hooks
│   ├── providers/               [DIRECTORY] Context providers
│   ├── css/                     [DIRECTORY] Global styles and variables
│   ├── utils/                   [DIRECTORY] Utility functions
│   ├── services/                [DIRECTORY] Auxiliary services
│   ├── tests/                   [DIRECTORY] Cross-library suites (server rendering)
│   ├── index.ts                 [FILE] Library entry point (`neus-ui`)
│   ├── sections.ts              [FILE] Sections entry (`neus-ui/sections`)
│   └── theme.ts                 [FILE] Server-safe entry (`neus-ui/theme`), no React or CSS
├── cli/                         [DIRECTORY] `neus-ui` CLI (init, inspire, shot, clean, context, docs, lint, design, specimen) and the project templates it writes
├── skills/                      [DIRECTORY] neus-design and neus-ui-audit Agent Skills installed by `neus-ui init`
├── agents/                      [DIRECTORY] neus-reviewer subagent for Claude Code (.md) and Codex (.toml)
├── .storybook/                  [DIRECTORY] Storybook configuration
├── package.json                 [FILE] Dependencies and scripts
├── vite.config.ts               [FILE] Build and test configuration
├── vitest.setup.ts              [FILE] Test environment setup
├── eslint.config.js             [FILE] Code linting rules
├── tsconfig.json                [FILE] TypeScript configuration
└── README.md                    [FILE] User-facing documentation
```

## COMPONENT FILE STRUCTURE

Every component MUST follow this pattern:

```
ComponentName/
├── index.ts                     [REQUIRED] Named re-exports other modules may import
├── ComponentName.tsx            [REQUIRED] Component implementation
├── ComponentName.types.ts       [REQUIRED] Type definitions
├── ComponentName.styles.css     [REQUIRED] Component styles
├── ComponentName.test.tsx       [REQUIRED if there is only one test file]
├── ComponentName.consts.ts      [REQUIRED when declaring static constants]
├── ComponentName.utils.ts       [OPTIONAL] Utility functions
├── ComponentName.stories.tsx    [REQUIRED] Storybook documentation
└── components/                 [WHEN NEEDED] Internal and public subcomponents
```

Keep at most one test file at the component root. If the component needs two or
more test files (behavior, utilities, types or stories), move **all** of them into
`ComponentName/tests/`; never mix root-level tests with grouped tests:

```text
ComponentName/
├── index.ts
├── ComponentName.tsx
├── ComponentName.types.ts
├── ComponentName.styles.css
├── ComponentName.stories.tsx
├── ComponentName.consts.ts      [WHEN NEEDED]
├── ComponentName.utils.ts       [OPTIONAL]
└── tests/
    ├── ComponentName.test.tsx
    ├── ComponentName.utils.test.ts
    └── ComponentName.types.test.tsx
```

Retain descriptive filenames. Public subcomponents apply the same rule within
their own directories. Shared browser suites in `src/design-systems/tests/` and tests of
standalone utilities are separate from this component layout rule.

### Subcomponent structure

All rendering parts owned by a component live in its `components/` directory,
including parts previously declared inside the main implementation. A small
internal part can be a direct file, as in Stepper; a part with its own types, styles,
utilities, tests or stories uses a named directory with its own `index.ts` inside
`components/`, and the parent imports that directory (`./components/CardHeader`):

```text
ComponentName/
├── index.ts
├── ComponentName.tsx
├── ComponentName.types.ts
├── ComponentName.styles.css
├── ComponentName.test.tsx
└── components/
    ├── InternalPart.tsx
    └── PublicSection/
        ├── index.ts
        ├── PublicSection.tsx
        ├── PublicSection.types.ts
        ├── PublicSection.styles.css
        ├── PublicSection.test.tsx
        └── PublicSection.stories.tsx
```

Public sections follow the full component conventions, including the `tests/`
rule when multiple test files are needed. Small internal parts may reuse their
parent's separate types, styles and behavioral tests; do not create empty files
or public stories for internal implementation details. Dedicated internal types
still belong in `.types.ts`, never inside the implementation.

Shared internal parts keep one owning family: PickerField belongs to DateInput,
MenuItems to Menu, and SelectListbox to Select. Sibling families import them from
their owner rather than duplicating them: through the part's directory
(`../DateInput/components/PickerField`) or, for a single-file part, the file itself
(`../Menu/components/MenuItems`). Contexts, hooks, constants and utilities are not
rendering subcomponents and keep their dedicated files. Templates follow the same
rule if they introduce owned subcomponents.

Expose public sections through the owning family's `index.ts`; moving source
files must not change imports from `neus-ui` or expose internal parts. For example,
WeekCalendarRow lives under WeekCalendar but remains a named package export.

### Barrels and module folders

- A family `index.ts` re-exports by name (`export { … }`, `export type { … }`, never
  `export *`) what other modules use: the component, its public types, and the internals
  a sibling family needs, such as `FieldDescriptionProps` or `getButtonClasses`.
- The aggregating barrels `src/components/index.ts`, `src/sections/index.ts` and
  `src/templates/index.ts` list the public names explicitly, so a family barrel can export
  internals without publishing them. A new public name goes in both barrels.
- Hooks, utilities and services stay one flat file (`hooks/useColors.ts`) until they gain a
  sidecar (types, constants or a test); then they become a folder with an `index.ts`
  (`hooks/useResponsive/`). Importers write the same path either way.
- The only deep imports keep React out of server and Node code: `src/theme.ts` imports
  `ThemeProvider.utils` by file so the server-safe entry never loads React or CSS,
  `src/utils/resolvePalette.ts` (shared with the Node generator) imports
  `ThemeProvider.types` by file, and `src/design.ts` is the CLI's entry to the generator core.

## COMPONENT INVENTORY

### Implemented Components and Public Subcomponents (70 total)

| NAME             | FILE_PATH                                               | STATUS | FEATURES                                                                                                                |
| ---------------- | ------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------- |
| Alert            | src/components/Alert/                                   | STABLE | Info/success/warning/error, live roles, actions, labelled dismiss                                                       |
| Avatar           | src/components/Avatar/                                  | STABLE | Picture or initials, pre-hydration failure fallback, sizes and shapes                                                   |
| AvatarGroup      | src/components/Avatar/components/AvatarGroup/           | STABLE | Overlap, size for its avatars, +N count                                                                                 |
| List             | src/components/List/                                    | STABLE | Native ul/ol of rows, plain or divided with inset rules                                                                 |
| ListItem         | src/components/List/components/ListItem/                | STABLE | Leading, title, description, extra content and trailing parts                                                           |
| Badge            | src/components/Badge/                                   | STABLE | Solid/dot variants, 5 semantic colors                                                                                   |
| Chip             | src/components/Chip/                                    | STABLE | Compact value: toggle (aria-pressed, check when selected), removable with a named button, or both; MultiSelect tags     |
| Button           | src/components/Button/                                  | STABLE | Multiple variants, sizes (small/medium/large), loading state, href links, native attributes and ref                     |
| Calendar         | src/components/Calendar/                                | STABLE | Date picker                                                                                                             |
| Card             | src/components/Card/                                    | STABLE | Composable themed surface, semantic `as`, className and style                                                           |
| CardHeader       | src/components/Card/components/CardHeader/              | STABLE | Free-form header content and actions                                                                                    |
| CardMedia        | src/components/Card/components/CardMedia/               | STABLE | Polymorphic media with native/custom props and refs                                                                     |
| CardContent      | src/components/Card/components/CardContent/             | STABLE | Content spacing with arbitrary children                                                                                 |
| CardFooter       | src/components/Card/components/CardFooter/              | STABLE | Wrapping footer content and actions                                                                                     |
| Checkbox         | src/components/Checkbox/                                | STABLE | Indeterminate state                                                                                                     |
| Clock            | src/components/Clock/                                   | STABLE | Time picker                                                                                                             |
| DataTable        | src/components/DataTable/                               | STABLE | Sorting, pagination, filtering; an EmptyState when there are no rows                                                    |
| DateInput        | src/components/DateInput/                               | STABLE | Calendar picker field                                                                                                   |
| Dropdown         | src/components/Dropdown/                                | STABLE | Dropdown menu                                                                                                           |
| FileUploader     | src/components/FileUploader/                            | STABLE | Drag and drop                                                                                                           |
| IconButton       | src/components/IconButton/                              | STABLE | Icon containers, native attributes and ref                                                                              |
| Input            | src/components/Input/                                   | STABLE | Seven native types, native attributes and ref, description, accessible errors, per-part styles, six token recipes       |
| InteractiveMap   | src/components/InteractiveMap/                          | STABLE | Google Maps integration                                                                                                 |
| Link             | src/components/Link/                                    | STABLE | Styled links                                                                                                            |
| Menu             | src/components/Menu/                                    | STABLE | Actions menu                                                                                                            |
| Modal            | src/components/Modal/                                   | STABLE | Dialog boxes                                                                                                            |
| ModalHeader      | src/components/Modal/components/ModalHeader/            | STABLE | Dialog title and header composition                                                                                     |
| ModalContent     | src/components/Modal/components/ModalContent/           | STABLE | Dialog body composition                                                                                                 |
| ModalFooter      | src/components/Modal/components/ModalFooter/            | STABLE | Dialog action composition                                                                                               |
| Drawer           | src/components/Drawer/                                  | STABLE | Modal dialog against an edge: start/end/top/bottom, slides, wraps Tab, backdrop press, keeps content mounted            |
| DrawerHeader     | src/components/Drawer/components/DrawerHeader/          | STABLE | Title row that names the drawer                                                                                         |
| DrawerContent    | src/components/Drawer/components/DrawerContent/         | STABLE | Body that scrolls between header and footer                                                                             |
| DrawerFooter     | src/components/Drawer/components/DrawerFooter/          | STABLE | Wrapping row of actions                                                                                                 |
| MultiSelect      | src/components/MultiSelect/                             | STABLE | Multiple selection; selected values as removable Chips                                                                  |
| Select           | src/components/Select/                                  | STABLE | Single selection                                                                                                        |
| Sidebar          | src/components/Sidebar/                                 | STABLE | Six token recipes, transparent curves, tablet rail and a Drawer on phones, href items with linkComponent               |
| TimeInput        | src/components/TimeInput/                               | STABLE | Clock picker field                                                                                                      |
| WeekCalendar     | src/components/WeekCalendar/                            | STABLE | Weekly view, event categories, navigation                                                                               |
| WeekCalendarRow  | src/components/WeekCalendar/components/WeekCalendarRow/ | STABLE | Event row with hover tooltip, click handler                                                                             |
| Stepper          | src/components/Stepper/                                 | STABLE | Dots/linear/simple variants, labels, step click                                                                         |
| Heading          | src/components/Heading/                                 | STABLE | h1–h6 level independent of display/xl/lg/md/sm/xs size, fluid display scale                                             |
| Text             | src/components/Text/                                    | STABLE | Lead/body/small/caption/overline, tones, measure, line clamp, tabular figures                                           |
| Container        | src/components/Container/                               | STABLE | Max-width sizes, responsive gutter, landmark element                                                                    |
| Stack            | src/components/Stack/                                   | STABLE | Responsive direction and space-scale gap, list semantics                                                                |
| Grid             | src/components/Grid/                                    | STABLE | Responsive columns or auto-fit minimum width                                                                            |
| Section          | src/components/Section/                                 | STABLE | Default/subtle/accent/brand/inverse bands, vertical rhythm, inner Container                                             |
| Separator        | src/components/Separator/                               | STABLE | Horizontal or vertical line with the separator role, or decorative; recipe color, thickness and spacing                 |
| MediaPlaceholder | src/components/MediaPlaceholder/                        | STABLE | Sized stand-in for a missing picture, labelled with what it will show; optional stock photo preview (Pixabay, Unsplash, Openverse) with credit |
| Popover          | src/components/Popover/                                 | STABLE | Non-modal dialog anchored to a Button trigger, four placements that flip, controlled or not                             |
| Radio            | src/components/Radio/                                   | STABLE | Native radio with label and help text, controlled or uncontrolled; alone or inside RadioGroup                           |
| RadioGroup       | src/components/RadioGroup/                              | STABLE | Fieldset with the radiogroup role around Radio: legend, shared name, arrow keys, orientation, errors                    |
| Spinner          | src/components/Spinner/                                 | STABLE | Ring or dots, polite status when labelled, slows under reduced motion; Button and IconButton loaders                    |
| Switch           | src/components/Switch/                                  | STABLE | Native checkbox with the switch role, label first, help text, controlled or uncontrolled                                |
| Textarea         | src/components/Textarea/                                | STABLE | Multi-line Input field: rows and maxRows in lines, optional auto-resize, description and accessible errors              |
| Progress         | src/components/Progress/                                | STABLE | Determinate or indeterminate bar with label and value text; Stepper's linear track                                     |
| Skeleton         | src/components/Skeleton/                                | STABLE | Hidden text, block and circle placeholders with pulse or shimmer that stops under reduced motion                        |
| EmptyState       | src/components/EmptyState/                              | STABLE | Media, title as h2-h4 or p, description and actions for an empty region; DataTable's empty view                         |
| Toast            | src/components/Toast/                                   | STABLE | Alert that closes itself, pausing on hover and focus; queued and announced by ToastProvider and useToast                |
| Tooltip          | src/components/Tooltip/                                 | STABLE | Description on hover and keyboard focus, centered and flipping, hoverable and dismissable; WeekCalendarRow's bubble     |
| Combobox         | src/components/Combobox/                                | STABLE | Input with suggestions and aria-activedescendant: local filter or fetched results, custom values, loading              |
| Tabs             | src/components/Tabs/                                    | STABLE | Line or contained tabs with linked panels, roving focus and automatic activation, controlled or not                     |
| Breadcrumbs      | src/components/Breadcrumbs/                             | STABLE | Navigation trail ending at aria-current, CSS separators, collapsing middle items, linkComponent                         |
| Pagination       | src/components/Pagination/                              | STABLE | Page buttons with ellipses or compact previous/next, page-size Select; DataTable's controls                             |
| Accordion        | src/components/Accordion/                               | STABLE | Native details/summary, single or multiple open, controlled or not, find-in-page, works without JavaScript              |
| FormField        | src/components/FormField/                               | STABLE | Label, help text, required mark and error handed to a control it does not draw through a render function                |
| Fieldset         | src/components/Fieldset/                                | STABLE | Native fieldset with legend, help text and error; disables every control; RadioGroup's base                             |
| NumberInput      | src/components/NumberInput/                             | STABLE | Spinbutton on Input: arrow/page/home/end and stepper buttons, clamping, precision, Intl formatting, plain submit value  |
| Slider           | src/components/Slider/                                  | STABLE | Native range inputs: one value or a range with two thumbs that do not cross, Intl value text                            |
| Toggle           | src/components/Toggle/                                  | STABLE | Button with aria-pressed, icon or icon only, controlled or not; ToggleGroup's radios                                    |
| ToggleGroup      | src/components/ToggleGroup/                             | STABLE | Single (radiogroup) or multiple toggles, roving focus, arrows, orientation, Tabs' segments                              |

### Implemented Sections (12 total, `neus-ui/sections`)

Sections follow the component file structure inside `src/sections/`; owned items live in
their family's `components/` (FeatureItem in FeatureList, Testimonial in TestimonialList),
and the list variant reaches its items through a `.context.ts` file.

| NAME            | FILE_PATH                                            | STATUS | FEATURES                                                    |
| --------------- | ---------------------------------------------------- | ------ | ----------------------------------------------------------- |
| SiteHeader      | src/sections/SiteHeader/                             | STABLE | Native popover phone menu, skip link, sticky, linkComponent |
| Hero            | src/sections/Hero/                                   | STABLE | Split/centered/media-first, display title, note, media      |
| SectionHeader   | src/sections/SectionHeader/                          | STABLE | Eyebrow, title, description, side actions                   |
| FeatureList     | src/sections/FeatureList/                            | STABLE | Grid/list/cards variants through context                    |
| FeatureItem     | src/sections/FeatureList/components/FeatureItem/     | STABLE | Icon tile, title, text, action                              |
| TestimonialList | src/sections/TestimonialList/                        | STABLE | Plain/card/featured variants through context                |
| Testimonial     | src/sections/TestimonialList/components/Testimonial/ | STABLE | Figure, localized quotes, avatar                            |
| CallToAction    | src/sections/CallToAction/                           | STABLE | Band/split, tone, aside form                                |
| FAQ             | src/sections/FAQ/                                    | STABLE | Accordion of questions as headings, list or cards, single   |
| PricingTable    | src/sections/PricingTable/                           | STABLE | Grid list of PricingCards whose actions line up             |
| PricingCard     | src/sections/PricingCard/                            | STABLE | Plan name, price, period, features, action, featured, badge |
| SiteFooter      | src/sections/SiteFooter/                             | STABLE | Columns as labelled navigation, legal line, linkComponent   |

### Implemented Templates (2 total)

| NAME         | FILE_PATH                   | STATUS | PURPOSE                                                                                                     |
| ------------ | --------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| AppTemplate  | src/templates/AppTemplate/  | STABLE | Application shell: sidebar top block and header in one band, headerStart and menu, distinct content surface |
| FormTemplate | src/templates/FormTemplate/ | STABLE | Responsive field/action layout; consumer owns form validation and submission                                |

## COMMAND REFERENCE

### Development Commands

| COMMAND                | PURPOSE                                                          | BLOCKING |
| ---------------------- | ---------------------------------------------------------------- | -------- |
| `pnpm install`         | Install all dependencies                                         | YES      |
| `pnpm dev`             | Start Vite dev server                                            | NO       |
| `pnpm storybook`       | Start Storybook on port 6006                                     | NO       |
| `pnpm preview`         | Preview production build                                         | NO       |
| `pnpm design:generate` | Generate palettes and CSS from DESIGN.md                         | YES      |
| `pnpm design:check`    | Validate documents and check generated artifacts without writing | YES      |
| `pnpm design:watch`    | Regenerate when a DESIGN.md changes                              | NO       |

### Build Commands

| COMMAND                | OUTPUT                          | TIME   |
| ---------------------- | ------------------------------- | ------ |
| `pnpm build`           | dist/ folder with compiled code | 5-10s  |
| `pnpm build:types`     | TypeScript declaration files    | 3-5s   |
| `pnpm build-storybook` | Static Storybook site           | 15-30s |

### Testing Commands

| COMMAND              | SCOPE           | MODE                  | OUTPUT                      |
| -------------------- | --------------- | --------------------- | --------------------------- |
| `pnpm test`          | All tests       | Single run            | Pass/fail                   |
| `pnpm test:unit`     | Unit tests only | Single run            | Pass/fail                   |
| `pnpm test:storybook` | Every story in Chromium | Single run   | Pass/fail                   |
| `pnpm test:watch`    | All tests       | Watch mode            | Pass/fail + rerun on change |
| `pnpm test:coverage` | All tests       | Single run + coverage | coverage/ directory         |

### Quality Commands

| COMMAND      | PURPOSE          | SHOULD_PASS |
| ------------ | ---------------- | ----------- |
| `pnpm lint`  | Check code style | YES         |
| `pnpm test`  | Run all tests    | YES         |
| `pnpm build` | Build library    | YES         |

## CODE STYLE REQUIREMENTS

### TypeScript Conventions

#### Type Definitions MUST follow pattern

```typescript
// FILE: ComponentName.types.ts
import type { MouseEvent } from "react";

type ComponentType = "type1" | "type2";
export type ComponentColor = "primary" | "success" | "error";

export type ComponentProps = {
  readonly label: string;
  readonly type?: ComponentType;
  readonly color?: ComponentColor;
  readonly disabled?: boolean;
  readonly items?: readonly string[];
  readonly onClick?: (e?: MouseEvent<HTMLElement>) => void;
  readonly onSelect?: (selected: string[]) => void;
};
```

Every prop is `readonly`, and arrays the component receives are `readonly T[]`, which
accepts mutable arrays, `readonly` arrays and `as const` tuples alike. Sort or filter a copy
(`[...items].sort()`), never the received array. Arrays the component creates and passes to
a callback stay `T[]` (`onSelect` above), so consumers can pass a state setter such as
`setSelected`. Data types that only enter through props (`SelectOption`, `MenuItem`) are
`readonly` too; callback payloads and hook or utility results stay mutable. When a
third-party API types an array as mutable (AG Grid's `rowData`), pass a memoized copy
(`useMemo(() => [...data], [data])`), never a cast.

Use `type` for every definition; `interface` only for module augmentation. Never `enum`:
model variants with string unions. A public name that is both a value and a type, such as
`FileType` (`FileType.PNG`, `FileType[]`), keeps the `as const` object in `.consts.ts`
(`FILE_ACCEPT_PATTERNS`) and the union in `.types.ts`; TypeScript only merges a value and a
type declared in one module, so the family `index.ts` declares the public pair.

#### Component Implementation MUST follow pattern

```typescript
// FILE: ComponentName.tsx
import { useColors } from "../../hooks/useColors";
import type { ComponentProps } from "./ComponentName.types";
import { utilFunction } from "./ComponentName.utils";
import "./ComponentName.styles.css";

export const ComponentName = ({
  label,
  type = "default",
  color = "primary",
  disabled = false,
  onClick,
}: ComponentProps) => {
  const colors = useColors();

  return (
    <element className="component-name">
      {label}
    </element>
  );
};
```

### Import Order MUST be

Keep imports contiguous: do not insert blank lines between import declarations,
including between the categories below. Multiline import declarations are allowed.

1. React, then external dependencies
2. Internal components and hooks, through their folder's `index.ts`, from the farthest
   relative path to the nearest (`../../hooks/…`, then `../Button`, then `./components/…`)
3. Type definitions, always as `import type`
4. Local constants from ComponentName.consts.ts
5. Utility functions
6. CSS files, with the component's own `.styles.css` last

CORRECT ORDER EXAMPLE:

```typescript
import { useState } from "react";
import { Plus } from "lucide-react";
import { useColors } from "../../hooks/useColors";
import { Button } from "../Button";
import type { InputProps } from "./Input.types";
import { INPUT_TYPES } from "./Input.consts";
import { validateInput } from "./Input.utils";
import "./Input.styles.css";
```

`pnpm lint` enforces this order in `.ts` and `.tsx` files (`simple-import-sort` in
`eslint.config.js`), and `eslint --fix` applies it. Within a step, imports are alphabetical
and `import type` from packages comes before local types; constants and utilities count as
local when they belong to the module or its owning family (`../Stepper.consts`). The
workspace `.vscode/settings.json` turns off VS Code's "Organize Imports" on save, which
sorts by path alone, and runs the ESLint fix instead.

### Naming Rules

| ITEM_TYPE         | PATTERN                 | EXAMPLES                     |
| ----------------- | ----------------------- | ---------------------------- |
| Component files   | PascalCase              | Button.tsx, Modal.tsx        |
| Constant modules  | ComponentName.consts.ts | Calendar.consts.ts           |
| Component exports | PascalCase              | Button, Modal                |
| Functions         | camelCase               | handleClick, getData         |
| Variables         | camelCase               | isLoading, errorMessage      |
| Constants         | UPPER_SNAKE_CASE        | MAX_WIDTH, DEFAULT_COLOR     |
| CSS classes       | kebab-case              | button-primary, modal-header |
| Type names        | PascalCase              | ButtonProps, ComponentColor  |

Static module data (arrays, defaults, key maps, selectors and stable configuration
objects) MUST be declared in `ComponentName.consts.ts`, not inside `.tsx` or
`.utils.ts` files. Use `.consts.ts` consistently, not `.constants.ts`. Import these
values into the implementation or utilities. Types remain in `.types.ts`; helper
functions remain in `.utils.ts`. This rule does not move components, hooks,
contexts, refs, derived render values or mutable runtime registries into a
constants module. Consumer-facing language must be configurable or generated from
locale data rather than fixed to the developer's language.

### Code Formatting Rules

| RULE            | VALUE             | ENFORCEABLE        |
| --------------- | ----------------- | ------------------ |
| Indentation     | 2 spaces          | YES (ESLint)       |
| Line length     | 80-100 characters | NO (informational) |
| Semicolons      | Always required   | YES (ESLint)       |
| Quotes          | Double quotes     | YES (ESLint)       |
| Trailing commas | Multi-line only   | YES (ESLint)       |

### CSS Rules

MUST use CSS variables from theme system. Every visual value is a
`--<component>-*` token (its value comes from the recipes generated from each
DESIGN.md) or a shared role token; never a literal such as `8px 16px`. States
use BEM modifiers, native pseudo-classes or ARIA attributes, never a generic
class such as `.disabled`:

```css
.component-name {
  padding: var(--component-name-padding);
  border: 1px solid var(--component-name-border-color);
  background-color: var(--component-name-background);
  color: var(--component-name-color);
}

.component-name:hover:not(:disabled, [aria-disabled="true"]) {
  background-color: var(--component-name-background-hover);
}

.component-name:is(:disabled, [aria-disabled="true"]) {
  opacity: var(--component-name-disabled-opacity);
  cursor: not-allowed;
}
```

Responsive layout props write prefixed custom properties inline, never CSS properties:
Stack, Grid and FormTemplate set values such as `--stack-gap-md: var(--space-8)` that their
stylesheet reads inside 768px and 1024px media queries. They are CSS variables, so the
inline-style restriction does not apply; keep the layout in CSS so it works in server
rendering and islands.

## TESTING REQUIREMENTS

### Test File Pattern

TEST_FILE MUST:

- Live beside the component when it has a single test file; when it has multiple files, all MUST be in its `tests/` subdirectory
- Use `.test.tsx` for component/JSX tests or `.test.ts` for tests without JSX
- Import `describe`, `it`, `expect` and `vi` from vitest explicitly
- Import the module's own files (`./ComponentName`, `./ComponentName.types`), never a
  package entry (`src/index.ts`, `src/sections.ts`) or an ancestor's `index.ts`
- Interact through `const user = userEvent.setup()`; keep `fireEvent` only for events
  user-event cannot produce (load, error, media events, drag and drop, a native `<dialog>`'s
  `cancel`/`close`, inputs it cannot drive such as `type="color"`)
- Name tests by behavior in the present tense ("renders…", "calls…")
- Cover rendering, interactions, and edge cases

Documented part classes and the forwarding of `className`/`*ClassName` and `style`/`*Style`
are public API in this library, so tests may assert them; behavior is still asserted through
roles, labels and ARIA state. A test that checks a story's own wiring composes it with
`composeStories` from `@storybook/react-vite`. A helper shared by several test files is a
plain module named after what it does (`src/design-systems/tests/colorContrast.ts`), never
`*.test-utils.ts`.

### Test Structure Template

```typescript
// FILE: ComponentName.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ComponentName } from "./ComponentName";

describe("ComponentName", () => {
  describe("rendering", () => {
    it("renders the label", () => {
      render(<ComponentName label="Test" />);

      expect(screen.getByText("Test")).toBeInTheDocument();
    });
  });

  describe("interactions", () => {
    it("calls onClick after a user click", async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      render(<ComponentName label="Test" onClick={handleClick} />);

      await user.click(screen.getByRole("button"));

      expect(handleClick).toHaveBeenCalledOnce();
    });
  });

  describe("edge cases", () => {
    it("disables the button", () => {
      render(<ComponentName label="Test" disabled />);

      expect(screen.getByRole("button")).toBeDisabled();
    });
  });
});
```

### Test Coverage Targets

| SCOPE         | TARGET      | REQUIREMENT                                                                             |
| ------------- | ----------- | --------------------------------------------------------------------------------------- |
| Rendering     | 100%        | Must test all output paths                                                              |
| Interactions  | 100%        | Must test all event handlers                                                            |
| Props         | Each prop   | Test every prop that changes output or behavior; not the Cartesian product of all props |
| Edge cases    | Required    | disabled, loading, error states                                                         |
| Line coverage | 70% minimum | For each component                                                                      |

### Test Commands

| INTENT                | COMMAND                              | WATCH_MODE |
| --------------------- | ------------------------------------ | ---------- |
| Quick validation      | `pnpm test:unit`                     | NO         |
| Development iteration | `pnpm test:watch`                    | YES        |
| Coverage check        | `pnpm test:coverage`                 | NO         |
| Single file           | `pnpm test -- path/to/file.test.tsx` | NO         |
| Specific test         | `pnpm test -- --grep="pattern"`      | NO         |
| Verbose output        | `pnpm test -- --reporter=verbose`    | NO         |

## THEMING SYSTEM

### CSS Variables Available

Theme colors with automatic variants:

| VARIABLE_NAME          | GENERATES         | NOTES                                       |
| ---------------------- | ----------------- | ------------------------------------------- |
| `--color-primary`      | main, light, dark | Brand primary                               |
| `--color-success`      | main, light, dark | Success state                               |
| `--color-error`        | main, light, dark | Error state                                 |
| `--color-info`         | main, light, dark | Info state                                  |
| `--color-warning`      | main, light, dark | Warning state                               |
| `--color-white`        | base only         | White                                       |
| `--color-black`        | base only         | Black                                       |
| `--color-gray-*`       | base only         | 900, 700, 600, 500, 400, 300, 200, 150, 100 |
| `--color-white-*`      | opacity variants  | 100, 200, 300                               |
| `--color-black-*`      | opacity variants  | 100, 200                                    |
| `--color-border-light` | base only         | Light border                                |
| `--color-shadow`       | base only         | Shadow                                      |

### Color Variant Rules

| VARIANT | RULE           |
| ------- | -------------- |
| main    | Original color |
| light   | 10% opacity    |
| dark    | 15% darker     |

## AGENT TASK CHECKLIST

When agents need to implement new components, follow
[Adding a component](./docs/contributing/adding-a-component.md) and this checklist. A component
is done only when all six design systems style it through tokens and the AI design kit
(skills, lint, specimen) knows it.

### Pre-implementation

- [ ] Read component requirements
- [ ] Read the relevant `src/design-systems/<id>/DESIGN.md` before adapting a component
- [ ] Check existing similar components for patterns
- [ ] Plan component props interface
- [ ] Identify required CSS variables: every visual value is a `--<component>-*` token or a shared role

### Implementation

- [ ] Create ComponentName/ directory
- [ ] Create ComponentName/index.ts with named re-exports
- [ ] Create ComponentName.types.ts with the props type
- [ ] Create ComponentName.tsx with export const
- [ ] Create ComponentName.styles.css using CSS variables
- [ ] Create ComponentName.consts.ts for static data/configuration
- [ ] Create ComponentName.utils.ts if needed
- [ ] Put owned subcomponents in ComponentName/components/; expose public sections through the family index
- [ ] Create ComponentName.test.tsx with 100% coverage; if adding multiple test files, place all of them in ComponentName/tests/
- [ ] Create ComponentName.stories.tsx for Storybook, with a design-system control
- [ ] Add the recipe family to `RECIPE_NAMES` and the component to `ADAPTED_COMPONENTS`
- [ ] Declare the family in all six `src/design-systems/<id>/DESIGN.md` files: the complete baseline in Neus, `{}` or sourced overrides elsewhere; describe it in each document's prose
- [ ] Run `pnpm design:generate` and keep the generated files with their sources
- [ ] List any runtime custom property in `src/tests/css-tokens.test.ts`
- [ ] Add a browser suite in `src/design-systems/tests/` for six systems in light and dark
- [ ] Run `pnpm lint` - must pass
- [ ] Run `pnpm test:unit`, `pnpm test:design-systems` and `pnpm test:storybook` - must pass

### Post-implementation

- [ ] List its public names in `src/components/index.ts` (or the sections/templates barrel); no `export *`
- [ ] Verify `pnpm build` succeeds
- [ ] Verify `pnpm test:coverage` shows 70%+ coverage
- [ ] Verify component works in Storybook
- [ ] Create docs/components/ComponentName.md with props and usage example
- [ ] Update docs/components/README.md index table with the new component
- [ ] Update AGENTS.md COMPONENT INVENTORY and the component counts in README.md, docs/README.md, docs/getting-started/introduction.md and docs/components/README.md
- [ ] Remove its row from BACKLOG.md
- [ ] Add a row to the "Need → component" table in `skills/neus-design/SKILL.md`
- [ ] Update `skills/neus-design/references/customization.md` (Level 0), `patterns.md` where it changes a pattern, and the "Already handled" list in `skills/neus-ui-audit/references/neus-rules.md`
- [ ] Teach `neus-ui lint` the raw element it replaces (`RAW_TO_COMPONENT` or a line check in `cli/lint.mjs`) and add it to `cli/templates/NeusSpecimen.tsx`
- [ ] Validate both skills with `uvx --from skills-ref agentskills validate skills/<name>`

## ERROR HANDLING FOR AGENTS

### Common Errors and Solutions

ERROR: ESLint violations
SOLUTION: Run `pnpm lint` and fix all reported issues
PREVENTIVE: Use provided templates, follow naming conventions

ERROR: Import paths incorrect
SOLUTION: Use relative paths from current file
PATTERN: `../ComponentName` (the folder's `index.ts`), never a file inside another module's folder

ERROR: Type definitions missing
SOLUTION: Create or update ComponentName.types.ts
CHECK: All props must be typed, no implicit any

ERROR: Tests failing
SOLUTION: Update test to match implementation
CHECK: Use semantic queries (getByRole, getByLabelText)

ERROR: Component not rendering
SOLUTION: Verify className follows CSS pattern
CHECK: CSS classes use kebab-case, CSS variables exist

ERROR: Build fails
SOLUTION: Run `pnpm lint` and `pnpm test` first
CHECK: All files have correct exports, no circular imports

## DEPENDENCY INFORMATION

### Runtime Dependencies (Production)

React and ReactDOM are peer dependencies. The build keeps one file per source module,
leaves every dependency external, adds `"use client"` to modules that import React, and
loads no fonts. Never add build, Storybook or test tooling to `dependencies`.
`playwright-core` is an `optionalDependencies` entry used only by `neus-ui shot` at runtime; it
downloads no browser. `yaml` is a runtime dependency because `neus-ui design build` parses the
project's derived DESIGN.md with the generator core (`src/design-systems/tooling/design-systems.core.ts`,
built as the internal `dist/design.js`).

```
React 19+ (peer)
ReactDOM 19+ (peer)
ag-grid-community (DataTable; register only the modules DataTable uses)
ag-grid-react (DataTable)
react-day-picker (Calendar)
lucide-react (Icon components)
@react-google-maps/api (InteractiveMap)
```

### Development Dependencies (Build/Test)

```
TypeScript 6+
Vite 8+
Vitest 4+
React Testing Library
@testing-library/jest-dom
@testing-library/user-event
Playwright (Browser testing)
ESLint
Storybook
```

## CRITICAL CONSTRAINTS

### MUST NOT VIOLATE

1. Component file structure pattern
2. Type definition separation
3. Named exports only
4. CSS variable usage
5. Test coverage requirements
6. ESLint rules
7. Import organization

### MUST ALWAYS

1. Create .types.ts file for components
2. Create .styles.css file for components
3. Create tests for components: one file at the component root, or all files in tests/ when there are multiple
4. Write JSDoc only when it adds what the name and types do not say (a non-obvious why, a constraint consumers must know); no mandatory JSDoc
5. Use TypeScript strict mode
6. Test all interactive features
7. Update documentation
8. Import other modules through their folder's `index.ts`

### SHOULD TYPICALLY

1. Create .utils.ts if complex logic needed
2. Create .stories.tsx for Storybook
3. Add CSS transitions for user feedback
4. Handle disabled/loading/error states
5. Provide meaningful error messages
6. Support keyboard navigation

## STORYBOOK STORIES STYLE GUIDE

### Philosophy

Each component MUST export a single Story that exposes all props as editable controls via `argTypes`. Do NOT create multiple stories for different states (e.g., `Disabled`, `Loading`, `Outlined`). Instead, let the user explore all states interactively through Storybook controls.

### Story Rules

| RULE                          | DESCRIPTION                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------- |
| Single story per component    | Export only ONE named Story matching the component name                           |
| All props as args             | Every prop must appear in `args` with a sensible default value                    |
| All props in argTypes         | Every prop must have a `control` type and `description` in `argTypes`             |
| Use `action` for callbacks    | Event handler props use `action: "eventName"` instead of a value in `args`        |
| Use `autodocs` tag            | Always include `tags: ["autodocs"]` for automatic documentation                   |
| Centered layout               | Use `parameters: { layout: "centered" }` unless the component requires full width |
| Named export = component name | The Story export name must match the component name (e.g., `export const Button`) |
| Default export = meta         | The meta object is always the default export                                      |
| Framework types               | `Meta` and `StoryObj` come from `@storybook/react-vite`; type the story inline (`StoryObj<ButtonStoryArgs>`), no `Story` alias |
| Parts under their parent      | A public part's story is titled under its family (`Base/Card/CardHeader`)         |
| No inline styles              | Preview frames are classes in `ComponentName.stories.css` (block `component-name-story`) |
| Controlled state              | Keep controls in sync with `useArgs`; React state only with a comment explaining why |

### Control Types Reference

| PROP TYPE          | CONTROL     | EXAMPLE                                        |
| ------------------ | ----------- | ---------------------------------------------- |
| `string`           | `"text"`    | `control: "text"`                              |
| `boolean`          | `"boolean"` | `control: "boolean"`                           |
| `union of strings` | `"select"`  | `control: "select", options: [...]`            |
| `number`           | `"number"`  | `control: "number"`                            |
| `callback / event` | `action`    | `action: "clicked"` (in argTypes, not in args) |

## DOCUMENTATION SOURCES

For agents needing additional information:

| Question                                              | Source                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Start here                                            | [Documentation index](./docs/README.md)                                                              |
| Installation and onboarding                           | [Getting started](./docs/getting-started/README.md)                                                  |
| Components and public sections                        | [Component catalog](./docs/components/README.md); individual docs/components/ComponentName.md guides |
| Public page sections (`neus-ui/sections`)             | [Sections](./docs/sections/README.md)                                                                |
| The design skill beside Claude Design on two briefs   | [Examples](./docs/examples/README.md)                                                                |
| Evaluating the AI design kit (not shipped)            | [Design evaluation](./eval/README.md)                                                                |
| Application and form layouts                          | [Templates](./docs/templates/README.md)                                                              |
| Provider, scopes and runtime colors                   | [ThemeProvider](./docs/design/theme-provider.md)                                                     |
| Per-part classes/styles and CSS cascade               | [Customization](./docs/design/customization.md)                                                      |
| Shared CSS variables                                  | [Token reference](./docs/design/tokens.md)                                                           |
| Six visual specifications                             | [Design systems](./docs/design/systems.md)                                                           |
| Component conventions and commands                    | [Development](./docs/contributing/development.md)                                                    |
| Validation and coverage                               | [Testing](./docs/contributing/testing.md)                                                            |
| DESIGN.md schema and generation                       | [Authoring design systems](./docs/contributing/design-system-authoring.md)                           |
| Versioning, changelog and npm releases                | [Releasing](./docs/contributing/releasing.md)                                                        |
| Exact props and style destinations                    | ComponentName.types.ts, ComponentName.tsx and ComponentName.styles.css in the owning family          |

Project guides live in `docs/` as Markdown; the root `README.md` provides the
overview, `AGENTS.md` defines repository instructions, and visual specifications
live in `src/design-systems/<id>/DESIGN.md`. The six design specifications are the
editable source for tokens, action palettes and all
component recipes. Follow Google's DESIGN.md alpha format: standard YAML token
groups, the validated `x-neus` extension, and the eight ordered prose sections.
Describe visual identity and usage; keep implementation reports and pending-work
lists out of these documents. Read the relevant specification before adapting a
recipe. Edit its YAML and run `pnpm design:generate`; never hand-edit files under
`src/design-systems/<id>/generated/`. Commit generated artifacts with their source.
A change to how a component looks starts in these documents, never as literal values in
component CSS. A general design skill such as `frontend-design` adds criteria to that
decision; it never supplies the values.
Run `pnpm design:check` to validate without writing. Neus owns shared foundations
and complete per-scope resets; sibling systems override those defaults. Preserve
CSS variable names, runtime var() dependencies, scope isolation and public APIs.
The generator and its tests live in `src/design-systems/tooling/`; browser suites and
fixtures live in `src/design-systems/tests/`. See the architecture guide for the
extension schema, generation commands and official-linter warning policy.
Keep external source links and consultation dates in each specification,
distinguishing local decisions from official guidance. Use relative links with
explicit `.md` extensions and keep `docs/README.md` up to date when adding guides.
Documentation can be read directly in the repository or a Markdown editor;
it does not require a development server or build step. Storybook provides the
interactive component catalog separately.

## AI DESIGN KIT MAINTENANCE

- `skills/`, `agents/` and `cli/templates/` are copied into consumer projects by
  `npx neus-ui init`; they are product code. Keep them in English and in sync with public
  props, docs and DESIGN.md files: when a prop, part, token or component changes, update
  `skills/neus-design/references/patterns.md`, `customization.md` and the audit's
  `references/neus-rules.md` (Library section) in the same change.
- A new component is part of the kit too: a "Need → component" row in `SKILL.md`, its
  raw-element hint in `neus-ui lint`, a place in the specimen template and its guarantees in the
  audit's "Already handled" list. `neus-ui context`, `neus-ui docs` and the lint class and token
  checks pick it up from the catalog, the guide and the CSS. See
  [Adding a component](./docs/contributing/adding-a-component.md).
- Skills follow the Agent Skills specification: `name` equals the directory, only
  `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools` in
  frontmatter, references one level deep. Validate with
  `uvx --from skills-ref agentskills validate skills/<name>`.
- Skills must not depend on commands the `neus-ui` CLI does not provide; they read files from
  `node_modules/neus-ui/` and run their own `scripts/`.
- Keep the kit's skills on visual ground. neus-design decides the system,
  brand, components, palette, type, spacing, theme and composition. General design skills
  such as `frontend-design` add criteria only: they never author a brand direction, feed a
  derived system or override what the active system defines.
  How consumer code is written (files, names, types, tests, where copy lives) belongs to
  the project's AGENTS.md or a code-style skill such as neus-react: the skills' code
  samples show composition, not code conventions.
- Server rendering is covered by `src/tests/stories.ssr.test.tsx`: every story must render
  with `renderToString` in Node.

## DOCUMENTATION AND CUSTOMIZATION MAINTENANCE

- Start at [docs/README.md](./docs/README.md). Consumer guides live in
  getting-started/ and design/; API references live in components/ and templates/;
  maintainer workflows live in contributing/. Every folder has a README index.
- Record user-visible changes under `## [Unreleased]` in [CHANGELOG.md](./CHANGELOG.md).
  The [versioning policy](./docs/contributing/releasing.md#versioning-policy) defines what
  is breaking; material copied from other projects needs an entry in THIRD_PARTY_NOTICES.md.
- Keep documentation in English. Add/update the relevant catalog and all relative
  links when moving files. Do not leave obsolete flat documentation paths.
- Every public component/section and template needs a guide with usage, complete
  props/defaults/callbacks, behavior/accessibility, anatomy, class/style destinations,
  states, complete applicable token inventories and practical customization examples.
- Keep public types, implementation, single story, tests and documentation in sync.
  Preserve existing style destinations. Add root className where missing; parts use
  individual partStyle/partClassName props. Append consumer classes and merge consumer
  styles after internal defaults. Removing a hook must restore default styling.
- Repeated parts share their hook; absent parts stay absent. Keep internal part
  forwarding in PickerField, MenuItems and SelectListbox. Public Card/Modal sections
  own their hooks. Integrated public children and third-party internals use their
  existing APIs or documented CSS; do not add new deep forwarding APIs.
- Use [customization](./docs/design/customization.md) for CSS cascade/scope guidance,
  [ThemeProvider](./docs/design/theme-provider.md) for runtime behavior and
  [authoring](./docs/contributing/design-system-authoring.md) for DESIGN.md generation.
- Storybook templates reuse the shared local design selector, initialize it to
  global, and inherit the toolbar color scheme. Preview args are not component props.

## CURRENT PUBLIC API CONTRACTS

All public families and both templates have six scoped recipes. Button supports
solid/secondary/tonal/elevated/outlined/text; Card supports
auto/filled/outlined/elevated. Input, NumberInput, Textarea, Combobox, Select, MultiSelect and picker fields share variant, size and
label-placement controls. Calendar is discriminated
by mode and uses numberOfMonths. DataTable requires typed columnDefs and accepts
renderMobileCard. DataTable actions are composed by consumers with buttons or menus,
as demonstrated in Storybook. See the [component reference](./docs/components/README.md)
for the current APIs and usage examples.
