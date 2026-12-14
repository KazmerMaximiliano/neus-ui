export const CONFIG_FILE = "neus.config.json";
export const DERIVED_SYSTEM_FILE = "design/system/DESIGN.md";
export const SKILLS = ["neus-design", "neus-ui-audit"];
// Names earlier versions installed a skill under; init removes those copies.
export const RETIRED_SKILLS = ["neus-audit"];
export const AGENT_TARGETS = ["claude", "codex"];
export const COLOR_KEYS = ["primaryColor", "successColor", "errorColor", "infoColor", "warningColor"];
export const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
export const BLOCK_START = "<!-- neus-ui:start";
export const BLOCK_END = "<!-- neus-ui:end -->";
export const SCHEME_STORAGE_KEY = "neus-color-scheme";
// Stock photo services MediaPlaceholder previews from while a page is designed; init records the choice.
export const PHOTO_SOURCES = {
  pixabay: { name: "Pixabay", key: true, hint: "free key, previews cut-outs too", limit: "100 searches a minute per key" },
  unsplash: { name: "Unsplash", key: true, hint: "free Access Key, 50 searches an hour", limit: "50 searches an hour until Unsplash approves the app" },
  openverse: { name: "Openverse", key: false, hint: "no key, openly licensed photos", limit: "a daily limit of anonymous searches per address" },
};
// Env files a dev server reads; a stock photo key in one turns on MediaPlaceholder photo previews.
export const ENV_FILES = [".env", ".env.local", ".env.development", ".env.development.local"];
export const PHOTO_KEY_PATTERN = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*_(PIXABAY|UNSPLASH)_KEY)\s*=\s*["']?[^\s"'#]/m;
// The prefix a host exposes to the browser, by framework or by the bundler in its dependencies.
export const ENV_PREFIXES = { next: "NEXT_PUBLIC_", astro: "PUBLIC_", "@rsbuild/core": "PUBLIC_", vite: "VITE_" };
export const PHOTO_KEY_FILE = ".env.development.local";
/** Icon sets the design skill offers, recommended first; the project's dependency records the choice. */
export const ICON_LIBRARIES = ["@fluentui/react-icons", "@phosphor-icons/react", "lucide-react", "@tabler/icons-react"];
/** Icon packages already in a project: a name with "icon" or "icons" as a word, plus the known sets that have none. */
export const ICON_PACKAGE_PATTERN = /(^|[-/@])icons?($|[-/])/;
export const ICON_PACKAGES = [
  "lucide-react", "@heroicons/react", "@iconify/react", "@fortawesome/react-fontawesome", "iconoir-react", "react-feather",
  "@remixicon/react", "@hugeicons/react", "@mdi/react", "@primer/octicons-react",
];
// How each prefix's variables reach the browser in development only, so production builds never carry them.
export const DEV_ENV = {
  VITE_: { dev: "import.meta.env.DEV", env: "import.meta.env" },
  PUBLIC_: { dev: "import.meta.env.DEV", env: "import.meta.env" },
  NEXT_PUBLIC_: { dev: 'process.env.NODE_ENV === "development"', env: "process.env" },
};

// Open-license faces of each system. Apple's SF Pro is proprietary: it uses the system font stack.
export const SYSTEM_FONTS = {
  neus: "family=Manrope:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500",
  apple: null,
  carbon: "family=IBM+Plex+Sans:wght@400;600&family=IBM+Plex+Mono",
  material: "family=Roboto:wght@400;500",
  neobrutalism: "family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500",
  vercel: "family=Geist:wght@400;500;600;700&family=Geist+Mono",
};

// Subcommands of the `neus-ui` bin; each module exports run(argv, root).
export const COMMANDS = {
  init: { module: "./init.mjs", summary: "Set up neus-ui, its theme files, skills and subagents" },
  shot: { module: "./shot.mjs", summary: "Screenshot routes of the app and report basic problems" },
  context: { module: "./context.mjs", summary: "Print the active system, catalog and rules to read before designing" },
  docs: { module: "./docs.mjs", summary: "Print the guide of one component or template" },
  lint: { module: "./lint.mjs", summary: "Check UI code against the neus contract and measure component coverage" },
  design: { module: "./design.mjs", summary: "Compile the derived system (None mode) into neus.system.css" },
  specimen: { module: "./specimen.mjs", summary: "Write a page that shows every token and component of the active system" },
  inspire: { module: "./inspire.mjs", summary: "Capture design references with their colors and faces into a contact sheet" },
  clean: { module: "./clean.mjs", summary: "Stop the dev server and delete the captures and screenshots in .neus/" },
};

// neus-ui design build: the compiled derived system and the root files that should import it.
export const SYSTEM_CSS_FILE = "neus.system.css";
// Folders that hold a host's client code, first match wins: most hosts, Laravel, Rails (vite_ruby, jsbundling).
export const SOURCE_DIRS = ["src", "resources/js", "app/frontend", "app/javascript"];
export const SYSTEM_CSS_ENTRIES = ["src/main.tsx", "src/main.jsx", "app/layout.tsx", "src/app/layout.tsx", "pages/_app.tsx",
  "src/pages/_app.tsx", "app/root.tsx", "src/routes/__root.tsx", "src/layouts/NeusLayout.astro"];

// neus-ui shot: working folder (self-ignored), viewports and problem thresholds.
export const NEUS_DIR = ".neus";
export const SHOT_WIDTHS = "1440,390";
export const SHOT_TIMEOUT_S = "60";
export const SHOT_VIEWPORT = { phoneMaxWidth: 480, phoneHeight: 844, height: 900 };
// formRowSlackPx: fields in one FormTemplate row may differ by less than a one-line hint.
// Pictures smaller than pictureMinPx are icons or avatars; a block over coverSharePct of a picture's top third
// (where faces and heads usually are) is reported.
// MediaPlaceholder previews search after hydration, often after the network went quiet: with a stock photo service, a
// shot waits until no frame has gained or loaded a photo for settleMs, at most timeoutMs.
export const SHOT_PREVIEW_WAIT = { settleMs: 1500, timeoutMs: 15_000 };
/** Column width of each side of the reference comparison sheet. */
export const SHOT_COMPARE_PX = 720;
// shot --sections: the page's top-level blocks, each cut into its own picture. Shorter blocks are skipped (a skip link, a divider).
export const SHOT_SECTION_SELECTOR = "header, footer, section, .section, [role=region], [role=banner], [role=contentinfo]";
export const SHOT_SECTION_MIN_PX = 40;
export const SHOT_LIMITS = { bodyFontPx: 16, solidCtasPerViewport: 1, formRowSlackPx: 20, alignSlackPx: 4, cardMinPx: 96, pictureMinPx: 160, coverSharePct: 5 };
// Dev servers print their URL; these ports are probed only when the log shows none.
export const FRAMEWORK_PORTS = { next: 3000, astro: 4321, "tanstack-start": 3000, "react-router": 5173, vite: 5173 };
export const PORT_FALLBACK_AFTER_MS = 10_000;
export const LOCKFILES = [["pnpm-lock.yaml", "pnpm"], ["yarn.lock", "yarn"], ["bun.lock", "bun"], ["bun.lockb", "bun"]];
// Installed browsers, in order of preference; playwright never downloads one.
export const BROWSER_PATHS = {
  darwin: ["Google Chrome", "Microsoft Edge", "Chromium", "Brave Browser"],
  win32: ["Google\\Chrome\\Application\\chrome.exe", "Microsoft\\Edge\\Application\\msedge.exe", "Chromium\\Application\\chrome.exe"],
  linux: ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/opt/google/chrome/chrome", "/usr/bin/microsoft-edge",
    "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium"],
};
// Generic families and OS faces that browsers do not expose by name; never reported as not loaded.
export const SYSTEM_FONT_FAMILIES = ["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif",
  "ui-serif", "ui-monospace", "ui-rounded", "-apple-system", "BlinkMacSystemFont", "emoji", "math", "fangsong",
  "SF Pro Display", "SF Pro Text", "Segoe UI"];

// neus-ui inspire: design references captured into .neus/inspiration/ for the agent to read and choose from.
// Galleries show a design as a picture on the page; any other page (a live site, an export) is screenshot and its styles read.
export const INSPIRATION_GALLERY_HOST = /(^|\.)(dribbble\.com|pinterest\.[a-z.]+|awwwards\.com|onepagelove\.com|behance\.net|contra\.com)$/i;
export const INSPIRATION_VIEWPORT = { width: 1440, height: 900 };
// Smallest side of a gallery's picture: anything smaller is an avatar, a logo or an icon.
export const INSPIRATION_MIN_IMAGE_PX = 300;
// A gallery entry's own pictures are shown wide; thumbnails of other work are narrower than this share of the viewport.
export const INSPIRATION_MIN_SHOWN_SHARE = 0.4;
export const INSPIRATION_MAX_PICTURES = 4;
// Whole pages are captured to this many screens; a capture taller than one part (width × ratio, three
// screens at 1440 px) is cut into equal parts an image reader can still read.
export const INSPIRATION_MAX_SCREENS = 12;
export const INSPIRATION_PART_RATIO = 1.875;
// Pause per screen while scrolling a page down, so lazy pictures and reveal animations load.
export const INSPIRATION_SCROLL_WAIT_MS = 150;
export const INSPIRATION_TIMEOUT_MS = 30_000;
// Galleries keep connections open; the capture waits this long for the network to settle, then goes on.
export const INSPIRATION_IDLE_MS = 5_000;
// Colors are counted on a copy whose longer side has this many pixels; buckets nearer than the distance merge.
export const INSPIRATION_SAMPLE_PX = 128;
export const INSPIRATION_COLOR_COUNT = 6;
export const INSPIRATION_COLOR_MERGE = 40;
export const INSPIRATION_IMAGE_TYPES = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
};
// Bot challenges and login walls: reported as blocked instead of captured.
export const INSPIRATION_BLOCKED = {
  title: /attention required|just a moment|access denied|are you a robot|captcha/i,
  path: /\/(log-?in|sign-?in|auth|sso)(\/|$)/i,
};

// neus-ui lint: what it reads by default and which raw elements a neus component replaces.
export const LINT_PATHS = ["src", "app", "pages", "components"];
export const LINT_IGNORED_DIRS = ["node_modules", "dist", "build", ".next", ".astro", ".neus", "generated", "coverage"];
export const LINT_EXTENSIONS = [".tsx", ".jsx", ".ts", ".js", ".mjs", ".css", ".astro"];
export const JSX_EXTENSIONS = [".tsx", ".jsx"];
// Generated by the neus CLI (palette, compiled derived system, specimen): never linted.
export const THEME_FILES = ["neus.theme.css", "neus.theme.ts", "neus.system.css", "NeusSpecimen.tsx", "specimen.tsx", "neus-specimen.astro"];
export const OVERRIDES_FILE = "neus.overrides.css";
export const LIBRARY_STYLESHEET = "neus-ui/dist/neus-ui.css";
export const RAW_TO_COMPONENT = {
  button: "Button or IconButton", input: "Input, NumberInput, Slider, Checkbox, Switch or RadioGroup", select: "Select", textarea: "Textarea",
  dialog: "Modal, or Drawer for an edge panel or bottom sheet", a: "Link, or Button with href", p: "Text", section: "Section", ul: "List for rows with leading/trailing content; Grid or Stack as=\"ul\" for layout",
  ol: "List as=\"ol\" for rows; Stack as=\"ol\" for layout",
  h1: "Heading", h2: "Heading", h3: "Heading", h4: "Heading", h5: "Heading", h6: "Heading",
  header: "SiteHeader (neus-ui/sections)", footer: "SiteFooter (neus-ui/sections)", progress: "Progress",
  datalist: "Combobox", hr: "Separator", details: "Accordion (FAQ from neus-ui/sections on public pages)",
  label: "the label prop of the field, or FormField around a control neus-ui does not draw",
  fieldset: "Fieldset (RadioGroup for radios)",
};
export const INTERACTIVE_ELEMENTS = ["Button", "IconButton", "Input", "Combobox", "Select", "MultiSelect", "Checkbox", "DateInput",
  "TimeInput", "Textarea", "Switch", "Radio", "Link", "Menu", "Dropdown", "Tabs", "Pagination", "Accordion", "NumberInput", "Slider", "Toggle",
  "button", "input", "select", "textarea",
  "a"];
export const FILLER_PATTERN =
  /lorem ipsum|\bacme\b|john doe|jane doe|feature (one|two|1|2)\b|elevate your|seamless|unlock the power|welcome back/i;
