import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  CONFIG_FILE,
  DEV_ENV,
  ENV_FILES,
  ENV_PREFIXES,
  ICON_LIBRARIES,
  ICON_PACKAGE_PATTERN,
  ICON_PACKAGES,
  PHOTO_KEY_PATTERN,
  PHOTO_SOURCES,
} from "./neus.consts.mjs";
import { PACKAGE_ROOT, markdownSection, readJson } from "./neus.utils.mjs";

const HELP = `Usage: npx neus-ui context [--for app|page]

Prints what to know before designing in this project, in one short read: the active
system's identity and rules, the key tokens, the component catalog, which component
answers which need, and the next commands. --for page adds the system's guidance for
public pages (layout, hero, features, testimonials). The stock photo service npx neus-ui init
set for MediaPlaceholder previews is named with the variable that holds its key (never the
key), and so is the icon set the project depends on.

Options:
  --for <surface>   app (default) or page
  -h, --help        Show this help`;

const read = (file) => readFileSync(path.join(PACKAGE_ROOT, file), "utf8");
// Citations and format notes help maintainers, not the agent reading the context.
const withoutSources = (section) => section?.split("\n")
  .filter((line) => !/^(Format|Design references|Reference)\b/.test(line)).join("\n").trim();
// Names only, one line per catalog heading: the need table and `neus-ui docs <Name>` carry the purposes.
const catalog = (file, title) => read(file).split(/^## /m).flatMap((block, index) => {
  const names = [...block.matchAll(/^\| \[(\w+)\]\(/gm)].map(([, name]) => name);
  return names.length ? [`- ${index ? block.slice(0, block.indexOf("\n")) : title}: ${names.join(", ")}`] : [];
});
/** The prefix this host exposes to the browser, by framework, then by the bundler in its dependencies; undefined when unknown. */
export const hostPrefix = (root) => {
  const { dependencies, devDependencies } = readJson(path.join(root, "package.json")) ?? {};
  return [readJson(path.join(root, CONFIG_FILE))?.framework, ...Object.keys({ ...dependencies, ...devDependencies })]
    .map((name) => ENV_PREFIXES[name]).find(Boolean);
};

// true or false from `git check-ignore` (a tracked file is not ignored); null outside a repository or without git.
export const gitIgnores = (root, file) => {
  const { status } = spawnSync("git", ["check-ignore", "-q", file], { cwd: root });
  return status === 0 ? true : status === 1 ? false : null;
};

/**
 * The project's photo preview, its key read only to name it: the service init recorded (or, for a project set up
 * before init asked, the one a key names), the env file and variable of its key (the host's own variable first), the
 * variable the host exposes (undefined for a host neus-ui does not know), and whether the page can preview.
 */
export const photoPreview = (root) => {
  const config = readJson(path.join(root, CONFIG_FILE)) ?? {};
  const prefix = hostPrefix(root);
  const keys = ENV_FILES.flatMap((file) => {
    const envFile = path.join(root, file);
    return existsSync(envFile) ? [...readFileSync(envFile, "utf8").matchAll(new RegExp(PHOTO_KEY_PATTERN.source, "gm"))]
      .map(([, name, source]) => ({ file, name, source: source.toLowerCase() })) : [];
  });
  const source = config.photos !== undefined ? config.photos : keys[0]?.source ?? null;
  if (!PHOTO_SOURCES[source]?.key) return { source, prefix, works: Boolean(source) };
  const expected = prefix && `${prefix}${source.toUpperCase()}_KEY`;
  const own = keys.filter((key) => key.source === source);
  const { file, name } = own.find((key) => key.name === expected) ?? own[0] ?? {};
  return { source, prefix, expected, file, name, works: Boolean(name) && (!expected || name === expected) };
};

// The context's line about stock photo previews, or null when nothing needs saying.
const previewLine = (root, preview, surface) => {
  const { source, prefix, expected, file, name, works } = preview;
  const service = PHOTO_SOURCES[source];
  const dev = DEV_ENV[prefix];
  const cutouts = source === "pixabay" ? "" : " Only Pixabay previews cut-outs: a cutout frame stays a labelled placeholder.";
  if (source === "openverse") {
    return `Photo preview: Openverse, no key. Give each MediaPlaceholder photoSource=` +
      (dev ? `{${dev.dev} ? "openverse" : undefined}` : `"openverse" in development only`) +
      ` and a two- or three-word query in English (Openverse searches English titles and tags).${cutouts}`;
  }
  if (works) {
    return `Photo preview: ${service.name}, ${name} in ${file}. Give each MediaPlaceholder photoSource="${source}"` +
      (dev ? ` photoKey={${dev.dev} ? ${dev.env}.${name} : undefined}`
        : ` and a photoKey that reads ${name} as this host exposes it to the browser, in development only,`) +
      ` and a two- or three-word query in the page's language.${cutouts}${unignored(root, file)}`;
  }
  if (name) {
    return `Photo preview: wrong variable. ${file} holds ${name}, but this host only exposes ${expected} to the browser:` +
      ` rename the variable to ${expected} and keep its value, never printing it, then run the context again and restart` +
      ` a dev server already running (npx neus-ui shot --stop).${unignored(root, file)}`;
  }
  if (source) {
    return `Photo preview: ${service.name} is set, but no env file holds ${expected ?? `a <PREFIX>_${source.toUpperCase()}_KEY`}:` +
      " the user runs npx neus-ui init again to give the key. Until then the frames stay labelled placeholders; never ask for the key.";
  }
  return surface === "page" ? "Photo preview: off. MediaPlaceholders stay labelled frames, and the user's own photos always come" +
    " first. Never ask for a stock photo service or key: npx neus-ui init sets one." : null;
};

// The context's warning when git would commit the file that holds the key.
const unignored = (root, file) => gitIgnores(root, file) === false
  ? ` Git does not ignore ${file}, or already tracks it: add it to .gitignore, and tell the user when git tracks it.` : "";

/** The context text for a project root; throws when the project has no neus.config.json. */
export const contextFor = (root, surface = "app") => {
  const config = readJson(path.join(root, CONFIG_FILE));
  if (!config) throw new Error(`No ${CONFIG_FILE} in ${root}. Run npx neus-ui init first.`);
  const derived = config.derivedSystem && existsSync(path.join(root, config.derivedSystem));
  const design = derived
    ? readFileSync(path.join(root, config.derivedSystem), "utf8")
    : read(`src/design-systems/${config.designSystem}/DESIGN.md`);
  const system = derived ? `${config.derivedSystem} (derived from ${config.designSystem})` : `${config.designSystem} (locked)`;
  const sections = ["## Overview", "## Typography", ...(surface === "page"
    ? ["## Layout", "### Hero", "### Feature list", "### Testimonial", "### FAQ", "### Pricing"] : []), "## Do's and Don'ts"];
  const need = markdownSection(read("skills/neus-design/SKILL.md"), "### Need → component");
  const { dependencies, devDependencies } = readJson(path.join(root, "package.json")) ?? {};
  const icons = Object.keys({ ...dependencies, ...devDependencies })
    .filter((name) => ICON_PACKAGES.includes(name) || ICON_PACKAGE_PATTERN.test(name));

  return [
    `# neus-ui context (${surface})`,
    "",
    `System: ${system} · ${config.framework}, ${config.rendering} · ${config.colorScheme} · language ${config.language}` +
      ` · styles in ${config.paths?.styles ?? "?"}`,
    config.derivedSystem && !derived
      ? `\nNone mode: ${config.derivedSystem} does not exist yet. Derive the system before any screen.` : null,
    config.derivedSystem ? null : config.brand
      ? `Brand: ${config.brand}${config.brand === "system" ? " (the system's own identity)" : ""}`
      : "Brand: not decided. Ask for it before the first page (neus-design skill, references/brand.md).",
    previewLine(root, photoPreview(root), surface),
    icons.length ? `Icons: ${icons.join(", ")}. Every icon and the brand mark come from ${icons.length > 1
      ? "them, from the one the code imports most" : "it"}; never install another set, never emoji.`
      : "Icons: no icon package. When the code has icon components of its own, use them; otherwise ask for a set in the" +
        ` questions (${ICON_LIBRARIES.join(", ")}) and install it.`,
    "",
    ...sections.map((heading) => withoutSources(markdownSection(design, heading))).filter(Boolean).flatMap((text) => [text, ""]),
    markdownSection(read("docs/design/tokens.md"), "## Key tokens"),
    "",
    "## Components",
    "",
    ...catalog("docs/components/README.md"),
    ...catalog("docs/templates/README.md", "Templates"),
    ...catalog("docs/sections/README.md", "Sections (`neus-ui/sections`)"),
    "",
    need?.replace("### Need → component", "## Need → component"),
    "",
    "## Next",
    "",
    "- npx neus-ui docs <Name>: usage, behavior, props and parts of one component (--full adds its tokens)",
    "- npx neus-ui inspire <url|file>...: design references with their colors and faces on one contact sheet",
    "- npx neus-ui shot <route>: screenshots at 1440 and 390 px with the problems measured" +
      " (--compare <image> puts a reference beside the 1440 px shot)",
  ].filter((line) => line !== null && line !== undefined).join("\n");
};

export const run = async (argv, root = process.cwd()) => {
  const { values } = parseArgs({
    args: argv,
    options: { for: { type: "string", default: "app" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  if (!["app", "page"].includes(values.for)) throw new Error("--for takes app or page.");
  process.stdout.write(`${contextFor(root, values.for)}\n`);
  return 0;
};
