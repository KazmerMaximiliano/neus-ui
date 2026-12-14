import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  AGENT_TARGETS, BLOCK_END, BLOCK_START, COLOR_KEYS, COLOR_PATTERN, CONFIG_FILE, DERIVED_SYSTEM_FILE,
  PHOTO_KEY_FILE, PHOTO_SOURCES, RETIRED_SKILLS, SCHEME_STORAGE_KEY, SKILLS, SYSTEM_CSS_FILE, SYSTEM_FONTS,
} from "./neus.consts.mjs";
import { gitIgnores, hostPrefix, photoPreview } from "./context.mjs";
import { PACKAGE_ROOT, detectProject, importPath, readJson, sourceDir, toPosix } from "./neus.utils.mjs";
import { intro, outro, select, text } from "./prompts.mjs";

const TEMPLATES = path.join(PACKAGE_ROOT, "cli/templates");
// Root documents whose existing theme attributes `neus-ui init` keeps in sync.
const ROOT_DOCUMENTS = ["app/layout.tsx", "src/app/layout.tsx", "pages/_document.tsx", "src/pages/_document.tsx", "app/root.tsx", "src/layouts/NeusLayout.astro"];

const HELP = `Usage: npx neus-ui init [options]

Sets up neus-ui in this project: design system, palette, theme files and the
neus-design / neus-ui-audit skills and neus-reviewer subagent for Claude Code and Codex.
Run it again to change the system or colors; it rewrites only managed files.

Options:
  -y, --yes                 Accept defaults (existing neus.config.json, then the flags) without prompting
  --system <id|none>        neus, apple, carbon, material, neobrutalism, vercel, or none to derive one with AI
  --base <id>               Base of a derived system; keeps derived mode
  --scheme <light|dark>     Initial color scheme
  --primary, --success, --error, --info, --warning <#rrggbb>   Action colors ("" restores the system's)
  --brand <text>            Records the brand direction chosen with the neus-design skill ("" clears it)
  --language <code>         Language of user-facing copy, for example es or en
  --agents <list>           claude, codex or claude,codex
  --styles <dir>            Folder for neus.theme.css and neus.overrides.css
  --source <dir>            Folder of the client code, for the neus/ folder of client-only hosts
  --photos <service>        Stock photos MediaPlaceholder previews while designing: pixabay, unsplash,
                            openverse (no key) or none. The key is asked without echo, or read from
                            NEUS_PHOTOS_KEY with --yes; it goes to ${PHOTO_KEY_FILE}, never to the config
  -h, --help                Show this help`;

const fill = (template, values) => template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => values[key] ?? "");

/** Replaces the managed block in AGENTS.md, or appends it. */
export const upsertBlock = (text, block) => {
  const start = text.indexOf(BLOCK_START);
  const end = text.indexOf(BLOCK_END);
  if (start !== -1 && end > start) return text.slice(0, start) + block + text.slice(end + BLOCK_END.length);
  return `${text.trimEnd()}${text.trim() ? "\n\n" : ""}${block}\n`;
};

/** Rewrites existing data-design-system / data-color-scheme values; never inserts attributes. */
export const syncAttributes = (text, designSystem, colorScheme) => text
  .replace(/data-design-system="[^"]*"/g, `data-design-system="${designSystem}"`)
  .replace(/data-color-scheme="[^"]*"/g, `data-color-scheme="${colorScheme}"`);

export const fontHref = (designSystem) =>
  SYSTEM_FONTS[designSystem] ? `https://fonts.googleapis.com/css2?${SYSTEM_FONTS[designSystem]}&display=swap` : null;

const resolveOptions = async (argv, root, theme) => {
  const { values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      yes: { type: "boolean", short: "y" },
      system: { type: "string" },
      base: { type: "string" },
      scheme: { type: "string" },
      primary: { type: "string" },
      success: { type: "string" },
      error: { type: "string" },
      info: { type: "string" },
      warning: { type: "string" },
      brand: { type: "string" },
      language: { type: "string" },
      agents: { type: "string" },
      styles: { type: "string" },
      source: { type: "string" },
      photos: { type: "string" },
    },
  });
  const ids = theme.DESIGN_SYSTEMS.map((system) => system.id);
  const previous = readJson(path.join(root, CONFIG_FILE)) ?? {};
  const detected = detectProject(root) ?? { framework: previous.framework, rendering: previous.rendering };
  const locale = Intl.DateTimeFormat().resolvedOptions().locale.split("-")[0];
  const config = {
    framework: detected.framework ?? "react",
    rendering: detected.rendering ?? "spa",
    designSystem: previous.designSystem ?? "neus",
    derivedSystem: previous.derivedSystem ?? null,
    colorScheme: previous.colorScheme ?? "light",
    colors: { ...previous.colors },
    // null until the brand is decided with the user; "system" keeps the system's own identity.
    brand: previous.brand ?? null,
    language: previous.language ?? locale ?? "en",
    agents: previous.agents ?? [...AGENT_TARGETS],
    // The stock photo service MediaPlaceholder previews from; its key lives in an env file, never here.
    photos: previous.photos ?? null,
    // A config written before `source` existed kept its files in src.
    paths: { source: previous.paths ? previous.paths.source ?? "src" : sourceDir(root) },
  };
  config.paths.styles = previous.paths?.styles ??
    (existsSync(path.join(root, config.paths.source)) ? `${config.paths.source}/styles` : "styles");

  const fail = (message) => { throw new Error(message); };
  if (values.system === "none") config.derivedSystem = DERIVED_SYSTEM_FILE;
  else if (values.system) {
    if (!ids.includes(values.system)) fail(`Unknown system "${values.system}". Use one of: ${ids.join(", ")}, none.`);
    config.designSystem = values.system;
    config.derivedSystem = null;
  }
  if (values.base) {
    if (!ids.includes(values.base)) fail(`Unknown base "${values.base}". Use one of: ${ids.join(", ")}.`);
    config.designSystem = values.base;
    config.derivedSystem ??= DERIVED_SYSTEM_FILE;
  }
  if (values.scheme) {
    if (!["light", "dark"].includes(values.scheme)) fail("--scheme must be light or dark.");
    config.colorScheme = values.scheme;
  }
  for (const key of COLOR_KEYS) {
    const flag = key.replace("Color", "");
    if (values[flag] === undefined) continue;
    if (values[flag] === "") delete config.colors[key];
    else if (COLOR_PATTERN.test(values[flag])) config.colors[key] = values[flag].toLowerCase();
    else fail(`--${flag} must be a six-digit hex color such as #0f766e.`);
  }
  if (values.brand !== undefined) config.brand = values.brand.trim() || null;
  if (values.language) config.language = values.language;
  if (values.agents) {
    config.agents = values.agents.split(",").map((agent) => agent.trim()).filter(Boolean);
    const unknown = config.agents.filter((agent) => !AGENT_TARGETS.includes(agent));
    if (unknown.length || !config.agents.length) fail("--agents must be claude, codex or claude,codex.");
  }
  if (values.photos !== undefined) {
    if (values.photos !== "none" && !PHOTO_SOURCES[values.photos]) fail(`--photos must be ${Object.keys(PHOTO_SOURCES).join(", ")} or none.`);
    config.photos = values.photos === "none" ? null : values.photos;
  }
  if (values.styles) config.paths.styles = toPosix(values.styles);
  if (values.source) config.paths.source = toPosix(values.source);

  if (!values.yes && process.stdin.isTTY) {
    intro("Set up this project");
    if (!detectProject(root)) {
      config.rendering = await select({
        message: "How does this project render?",
        initial: config.rendering,
        options: [
          { value: "spa", label: "Client-only React", hint: "Vite, Rsbuild, webpack, Inertia on Laravel or Rails" },
          { value: "ssr", label: "Server rendering", hint: "Next.js Pages Router, React Router, Remix, TanStack Start, Gatsby" },
          { value: "rsc", label: "React Server Components", hint: "Next.js App Router, Waku" },
          { value: "islands", label: "Islands", hint: "Astro, or React mounted in server templates" },
        ],
      });
    }
    const system = await select({
      message: "Design system",
      initial: config.derivedSystem ? "none" : config.designSystem,
      options: [
        ...theme.DESIGN_SYSTEMS.map((item) => ({ value: item.id, label: item.name, hint: item.description })),
        { value: "none", label: "None", hint: "derive a system for this project with the neus-design skill" },
      ],
    });
    if (system === "none") config.derivedSystem = DERIVED_SYSTEM_FILE;
    else Object.assign(config, { designSystem: system, derivedSystem: null });
    config.colorScheme = await select({
      message: "Color scheme",
      initial: config.colorScheme,
      options: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }],
    });
    const keep = await select({
      message: "Action colors",
      initial: "system",
      options: [
        { value: "system", label: "Keep the system's colors", hint: "or the current ones; the neus-design skill can choose a brand later" },
        { value: "custom", label: "Choose them now", hint: "primary, success, error, info and warning" },
      ],
    });
    if (keep === "custom") {
      for (const key of COLOR_KEYS) {
        const current = config.colors[key] ?? "";
        const color = await text({
          message: `${key.replace("Color", "")[0].toUpperCase()}${key.replace("Color", "").slice(1)} color`,
          initial: current,
          placeholder: current || "#rrggbb, empty keeps the system's",
          validate: (value) => !value || value === "-" || COLOR_PATTERN.test(value) ? undefined : "Use six-digit hex, for example #0f766e, or - to reset.",
        });
        if (color && color !== "-") config.colors[key] = color.toLowerCase();
        else delete config.colors[key];
      }
    }
    config.language = await text({ message: "Language of user-facing copy", initial: config.language, placeholder: config.language });
    config.agents = (await select({
      message: "Coding agents",
      initial: config.agents.join(","),
      options: [
        { value: "claude,codex", label: "Claude Code and Codex" },
        { value: "claude", label: "Claude Code" },
        { value: "codex", label: "Codex" },
      ],
    })).split(",");
    const photos = await select({
      message: "Photo previews while designing",
      initial: config.photos ?? "none",
      options: [
        { value: "none", label: "None", hint: "labelled placeholders until your own photos arrive" },
        ...Object.entries(PHOTO_SOURCES).map(([value, { name, hint }]) => ({ value, label: name, hint })),
      ],
    });
    config.photos = photos === "none" ? null : photos;
  }
  // The key: NEUS_PHOTOS_KEY, else asked without echo; a rerun without one keeps the key the project has.
  let photoKey = process.env.NEUS_PHOTOS_KEY?.trim() || undefined;
  const existing = photoPreview(root);
  const needsKey = PHOTO_SOURCES[config.photos]?.key && !photoKey && !(existing.source === config.photos && existing.name);
  if (needsKey && !values.yes && process.stdin.isTTY) {
    photoKey = await text({
      message: `${PHOTO_SOURCES[config.photos].name} API key`,
      mask: true,
      validate: (value) => value ? undefined : "Paste the key, or press Ctrl-C and run init again without --photos.",
    });
  } else if (needsKey && values.photos) {
    // Only when this run names the service: a rerun that changes something else leaves the context to report the missing key.
    fail(`--photos ${config.photos} needs its key in NEUS_PHOTOS_KEY (never as a flag, so it stays out of the shell history).`);
  }
  if (!values.yes && process.stdin.isTTY) outro("Writing the project files");
  return { config, photoKey };
};

/**
 * Writes a stock photo key to the env file the dev server loads, under the variable the host exposes to the
 * browser: replaces that variable's line or appends it, never another line, and git-ignores the file. Never prints the key.
 */
export const writePhotoKey = (root, source, key) => {
  const prefix = hostPrefix(root);
  const service = PHOTO_SOURCES[source].name;
  if (!prefix) {
    return `Photo previews: ${service}. This host's browser prefix is unknown: add <PREFIX>_${source.toUpperCase()}_KEY=<key> to ` +
      "an env file it loads in development (the neus-design skill's frameworks.md, \"Other hosts\") and check .gitignore covers it.";
  }
  const name = `${prefix}${source.toUpperCase()}_KEY`;
  const file = path.join(root, PHOTO_KEY_FILE);
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  const line = new RegExp(`^[ \\t]*(?:export[ \\t]+)?${name}[ \\t]*=.*$`, "m");
  writeFileSync(file, line.test(current) ? current.replace(line, () => `${name}=${key}`)
    : `${current}${current && !current.endsWith("\n") ? "\n" : ""}${name}=${key}\n`);
  let ignored = gitIgnores(root, PHOTO_KEY_FILE);
  if (ignored === false) {
    const gitignore = path.join(root, ".gitignore");
    const rules = existsSync(gitignore) ? readFileSync(gitignore, "utf8") : "";
    writeFileSync(gitignore, `${rules}${rules && !rules.endsWith("\n") ? "\n" : ""}${PHOTO_KEY_FILE}\n`);
    ignored = "added";
  }
  return `Photo previews: ${service} · ${name} in ${PHOTO_KEY_FILE} (` +
    (ignored === true ? "git ignores it)" : ignored === "added" ? "added to .gitignore)" : "check that .gitignore covers it)");
};

const write = (root, file, content, report, { keep = false } = {}) => {
  const target = path.join(root, file);
  const exists = existsSync(target);
  if (exists && keep) return report.push(`kept     ${file}`);
  if (exists && readFileSync(target, "utf8") === content) return report.push(`same     ${file}`);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
  report.push(`${exists ? "updated" : "created"}  ${file}`);
};

const copyManaged = (root, from, to, report) => {
  const target = path.join(root, to);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(path.dirname(target), { recursive: true });
  // Copies, not symlinks: symlinks need extra permissions on Windows.
  cpSync(path.join(PACKAGE_ROOT, from), target, { recursive: true });
  report.push(`managed  ${to}`);
};

/** Deletes a skill init installed under an old name; one without init's mark belongs to the project. */
const removeRetired = (root, dir, report) => {
  const skill = path.join(root, dir, "SKILL.md");
  if (!existsSync(skill) || !/^\s+managed-by: "neus(-ui)? init/m.test(readFileSync(skill, "utf8"))) return;
  rmSync(path.join(root, dir), { recursive: true, force: true });
  report.push(`removed  ${dir}`);
};

/** Writes the configuration, theme files, skills, subagents and agent instructions. */
export const writeProject = (root, config, theme) => {
  const report = [];
  const styles = config.paths.styles;
  const source = config.paths.source ?? "src";
  const header = "Generated by `npx neus-ui init` from neus.config.json. Do not edit: run `npx neus-ui init` again.";
  const hasColors = Object.keys(config.colors).length > 0;
  write(root, CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`, report);

  if (config.rendering === "spa") {
    const neusTheme = { designSystem: config.designSystem, colorScheme: config.colorScheme, colors: config.colors };
    write(root, `${source}/neus/neus.theme.ts`, `// ${header}\nimport type { ColorScheme, DesignSystemId, ThemeConfig } from "neus-ui";\n\n` +
      `export const NEUS_THEME: { designSystem: DesignSystemId; colorScheme: ColorScheme; colors: ThemeConfig } = ${JSON.stringify(neusTheme, null, 2)};\n`, report);
    write(root, `${source}/neus/NeusRoot.tsx`, readFileSync(path.join(TEMPLATES, "NeusRoot.tsx"), "utf8"), report, { keep: true });
  } else {
    write(root, `${styles}/neus.theme.css`, `/* ${header} */\n` + (hasColors
      ? theme.buildThemeCss(config.designSystem, config.colors)
      : `/* The ${config.designSystem} palette ships in neus-ui.css; this file holds custom colors only. */\n`), report);
  }
  write(root, `${styles}/neus.overrides.css`, `/* Project-wide neus token overrides. Loaded after neus-ui.css and neus.theme.css.\n` +
    `   Use the token names in node_modules/neus-ui/docs; never write palette variables here. */\n` +
    // No :root, so the overrides also reach local ThemeProvider boundaries such as a dark band.
    `[data-design-system="${config.designSystem}"] {\n}\n\n[data-design-system="${config.designSystem}"][data-color-scheme="dark"] {\n}\n`, report, { keep: true });

  // None mode: an empty system stylesheet, so the root can import it before the first build.
  if (config.derivedSystem) {
    write(root, `${styles}/${SYSTEM_CSS_FILE}`, `/* Compiled by npx neus-ui design build from ${config.derivedSystem}; empty until the first build. */\n`,
      report, { keep: true });
  }

  if (config.framework === "astro") {
    const fonts = fontHref(config.designSystem);
    const styleDir = importPath(path.join(root, "src/layouts"), path.join(root, styles));
    write(root, "src/layouts/NeusLayout.astro", fill(readFileSync(path.join(TEMPLATES, "NeusLayout.astro"), "utf8"), {
      LANG: config.language,
      SYSTEM: config.designSystem,
      SCHEME: config.colorScheme,
      STYLES: styleDir,
      SYSTEM_CSS: config.derivedSystem ? `import "${styleDir}/${SYSTEM_CSS_FILE}";\n` : "",
      STORAGE_KEY: SCHEME_STORAGE_KEY,
      FONTS: fonts ? `<link rel="stylesheet" href="${fonts}" />` : "",
    }), report, { keep: true });
  }
  for (const file of ROOT_DOCUMENTS) {
    const target = path.join(root, file);
    if (!existsSync(target)) continue;
    const text = readFileSync(target, "utf8");
    const synced = syncAttributes(text, config.designSystem, config.colorScheme);
    if (synced !== text) write(root, file, synced, report);
  }

  for (const agent of config.agents) {
    const skillsDir = agent === "claude" ? ".claude/skills" : ".agents/skills";
    for (const skill of SKILLS) copyManaged(root, `skills/${skill}`, `${skillsDir}/${skill}`, report);
    for (const skill of RETIRED_SKILLS) removeRetired(root, `${skillsDir}/${skill}`, report);
    if (agent === "claude") copyManaged(root, "agents/neus-reviewer.md", ".claude/agents/neus-reviewer.md", report);
    else copyManaged(root, "agents/neus-reviewer.toml", ".codex/agents/neus-reviewer.toml", report);
  }

  const system = config.derivedSystem
    ? `a derived design system (\`${config.derivedSystem}\`, base \`${config.designSystem}\`)`
    : `the \`${config.designSystem}\` design system`;
  const block = fill(readFileSync(path.join(TEMPLATES, "agents-md-block.md"), "utf8"), { SYSTEM: system, STYLES: styles }).trimEnd();
  const agentsFile = path.join(root, "AGENTS.md");
  write(root, "AGENTS.md", upsertBlock(existsSync(agentsFile) ? readFileSync(agentsFile, "utf8") : "", block), report);
  if (config.agents.includes("claude")) {
    const claudeFile = path.join(root, "CLAUDE.md");
    const claude = existsSync(claudeFile) ? readFileSync(claudeFile, "utf8") : "";
    if (!/^@AGENTS\.md\s*$/m.test(claude)) write(root, "CLAUDE.md", `${claude.trimEnd()}${claude.trim() ? "\n\n" : ""}@AGENTS.md\n`, report);
  }
  return report;
};

/** Root document of each server-rendered host, relative to the project root; null for a host init does not know. */
const rootDocument = (root, config) => {
  const src = (file) => existsSync(path.join(root, "src", path.dirname(file))) ? `src/${file}` : file;
  if (config.framework === "next") return config.rendering === "rsc" ? src("app/layout.tsx") : src("pages/_document.tsx");
  if (config.framework === "tanstack-start") return "src/routes/__root.tsx";
  return ["react-router", "remix"].includes(config.framework) ? "app/root.tsx" : null;
};

/** Wiring the project still needs, with paths already resolved. */
export const nextSteps = (root, config) => {
  const styles = config.paths.styles;
  const source = config.paths.source ?? "src";
  const fonts = fontHref(config.designSystem);
  const fontLine = fonts ? `  Fonts: <link rel="stylesheet" href="${fonts}" />` : "  Fonts: the system font stack; nothing to load";
  let steps;
  const system = config.derivedSystem ? [SYSTEM_CSS_FILE] : [];
  if (config.rendering === "spa") {
    const css = [...system, "neus.overrides.css"].map((file) => `"${importPath(path.join(root, source), path.join(root, styles, file))}"`);
    steps = [
      `  Entry file (${source}/main.tsx, or the file that calls createRoot): import "neus-ui/dist/neus-ui.css", then ${css.join(", then ")}`,
      `  Render <NeusRoot><App /></NeusRoot> from ${source}/neus/NeusRoot.tsx`,
      `${fontLine} in the HTML document (index.html in Vite)`,
    ];
  } else if (config.framework === "astro") {
    steps = ["  Use src/layouts/NeusLayout.astro as the layout of every page."];
  } else {
    const document = rootDocument(root, config);
    // Unknown hosts get paths from the project root and the skill's mapping (frameworks.md, "Other hosts").
    const from = document ? path.join(root, path.dirname(document)) : root;
    const css = [...system, "neus.theme.css", "neus.overrides.css"].map((file) => `"${importPath(from, path.join(root, styles, file))}"`);
    steps = [
      document ? `  ${document}${document.endsWith("_document.tsx") ? " (stylesheets in pages/_app.tsx)" : ""}:`
        : "  The file or template that renders <html> (see the neus-design skill's frameworks.md, \"Other hosts\"):",
      `    <html lang="${config.language}" data-design-system="${config.designSystem}" data-color-scheme="${config.colorScheme}">`,
      `    import "neus-ui/dist/neus-ui.css", then ${css.join(", then ")}`,
      `  ${fontLine.trim()} in <head>`,
    ];
  }
  const invoke = config.agents.map((agent) => agent === "claude" ? "/neus-design in Claude Code" : "$neus-design in the Codex CLI").join(" or ");
  return ["", "Next steps:", ...steps, "", `Then design with ${invoke}${config.derivedSystem
    ? " (it starts by deriving your system and compiles it with npx neus-ui design build)" : ""}.`,
    "The skill can finish this wiring for you."].join("\n");
};

export const run = async (argv, root = process.cwd()) => {
  if (argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  if (!existsSync(path.join(root, "package.json"))) throw new Error("Run `npx neus-ui init` in the project root (no package.json here).");
  const theme = await import(new URL("../dist/theme.js", import.meta.url).href);
  let options;
  try {
    options = await resolveOptions(argv, root, theme);
  } catch (error) {
    if (error.cancelled) return 130;
    throw error;
  }
  const { config, photoKey } = options;
  const report = writeProject(root, config, theme);
  if (config.photos && photoKey) report.push(writePhotoKey(root, config.photos, photoKey));
  process.stdout.write(`${report.join("\n")}\n${nextSteps(root, config)}\n`);
  return 0;
};
