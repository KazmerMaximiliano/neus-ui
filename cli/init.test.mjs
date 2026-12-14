import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as theme from "../src/theme";
import { nextSteps, syncAttributes, upsertBlock, writeProject } from "./init.mjs";
import { detectProject, sourceDir } from "./neus.utils.mjs";

const project = (pkg, dirs = []) => {
  const root = mkdtempSync(path.join(tmpdir(), "neus-init-"));
  writeFileSync(path.join(root, "package.json"), JSON.stringify(pkg));
  for (const dir of dirs) mkdirSync(path.join(root, dir), { recursive: true });
  return root;
};
const read = (root, file) => readFileSync(path.join(root, file), "utf8");
const config = (overrides) => ({
  framework: "next", rendering: "rsc", designSystem: "vercel", derivedSystem: null, colorScheme: "light", brand: null,
  colors: {}, language: "es", agents: ["claude", "codex"], paths: { styles: "src/styles" }, ...overrides,
});

describe("neus-ui init", () => {
  it("detects the framework and how it renders", () => {
    expect(detectProject(project({ dependencies: { next: "16" } }, ["app"]))).toEqual({ framework: "next", rendering: "rsc" });
    expect(detectProject(project({ dependencies: { next: "16" } }, ["pages"]))).toEqual({ framework: "next", rendering: "ssr" });
    expect(detectProject(project({ dependencies: { astro: "6" } }))).toEqual({ framework: "astro", rendering: "islands" });
    expect(detectProject(project({ devDependencies: { "@react-router/dev": "8" } }))).toEqual({ framework: "react-router", rendering: "ssr" });
    expect(detectProject(project({ devDependencies: { vite: "8" } }))).toEqual({ framework: "vite", rendering: "spa" });
    expect(detectProject(project({}))).toBeNull();
  });

  it("replaces only the managed AGENTS.md block", () => {
    const first = upsertBlock("# Team rules\n", "<!-- neus-ui:start -->\nA\n<!-- neus-ui:end -->");
    expect(first).toBe("# Team rules\n\n<!-- neus-ui:start -->\nA\n<!-- neus-ui:end -->\n");
    const second = upsertBlock(`${first}\n## Later\n`, "<!-- neus-ui:start -->\nB\n<!-- neus-ui:end -->");
    expect(second).toContain("B\n<!-- neus-ui:end -->\n\n## Later");
    expect(second).not.toContain("A\n");
  });

  it("syncs existing theme attributes without inserting new ones", () => {
    expect(syncAttributes('<html data-design-system="neus" data-color-scheme="dark">', "carbon", "light"))
      .toBe('<html data-design-system="carbon" data-color-scheme="light">');
    expect(syncAttributes("<html>", "carbon", "light")).toBe("<html>");
  });

  it("writes a Next.js App Router project and keeps the user's files on a second run", () => {
    const root = project({ dependencies: { next: "16" } }, ["app", "src"]);
    writeFileSync(path.join(root, "app/layout.tsx"), '<html data-design-system="neus" data-color-scheme="light">');
    writeFileSync(path.join(root, "AGENTS.md"), "# Team rules\n");
    writeProject(root, config({ colors: { primaryColor: "#0f766e" } }), theme);

    expect(read(root, "src/styles/neus.theme.css")).toContain("--color-primary: #0f766e;");
    expect(read(root, "src/styles/neus.overrides.css")).toContain('\n[data-design-system="vercel"] {\n}');
    expect(read(root, "app/layout.tsx")).toContain('data-design-system="vercel"');
    expect(read(root, "AGENTS.md")).toMatch(/^# Team rules\n\n<!-- neus-ui:start/);
    expect(read(root, "CLAUDE.md")).toBe("@AGENTS.md\n");
    for (const file of [".claude/skills/neus-design/SKILL.md", ".agents/skills/neus-ui-audit/SKILL.md",
      ".claude/agents/neus-reviewer.md", ".codex/agents/neus-reviewer.toml",
      ".agents/skills/neus-design/scripts/deal-directions.mjs"]) {
      expect(existsSync(path.join(root, file)), file).toBe(true);
    }

    writeFileSync(path.join(root, "src/styles/neus.overrides.css"), "/* mine */");
    writeProject(root, config({ designSystem: "carbon" }), theme);
    expect(read(root, "src/styles/neus.overrides.css")).toBe("/* mine */");
    expect(read(root, "src/styles/neus.theme.css")).not.toContain("--color-primary");
    expect(read(root, "AGENTS.md").match(/neus-ui:start/g)).toHaveLength(1);
    expect(read(root, "CLAUDE.md")).toBe("@AGENTS.md\n");
  });

  it("removes the audit skill an earlier version installed, and keeps the project's own skill of that name", () => {
    const root = project({ devDependencies: { vite: "8" } }, [".claude/skills/neus-audit/references", ".agents/skills/neus-audit"]);
    writeFileSync(path.join(root, ".claude/skills/neus-audit/SKILL.md"),
      '---\nname: neus-audit\nmetadata:\n  managed-by: "neus init (rewritten on every run)"\n---\n');
    writeFileSync(path.join(root, ".agents/skills/neus-audit/SKILL.md"), "---\nname: neus-audit\n---\n");
    const report = writeProject(root, config({ framework: "vite", rendering: "spa" }), theme);
    expect(existsSync(path.join(root, ".claude/skills/neus-audit"))).toBe(false);
    expect(existsSync(path.join(root, ".claude/skills/neus-ui-audit/SKILL.md"))).toBe(true);
    expect(existsSync(path.join(root, ".agents/skills/neus-audit/SKILL.md"))).toBe(true);
    expect(report.filter((line) => line.startsWith("removed"))).toEqual(["removed  .claude/skills/neus-audit"]);
  });

  it("writes the SPA root and the Astro layout", () => {
    const spa = project({ devDependencies: { vite: "8" } }, ["src"]);
    writeProject(spa, config({ framework: "vite", rendering: "spa", agents: ["codex"] }), theme);
    expect(read(spa, "src/neus/neus.theme.ts")).toContain('"designSystem": "vercel"');
    expect(existsSync(path.join(spa, "src/neus/NeusRoot.tsx"))).toBe(true);
    expect(existsSync(path.join(spa, ".claude"))).toBe(false);
    expect(existsSync(path.join(spa, "CLAUDE.md"))).toBe(false);

    const astro = project({ dependencies: { astro: "6" } }, ["src"]);
    writeProject(astro, config({ framework: "astro", rendering: "islands", designSystem: "carbon" }), theme);
    const layout = read(astro, "src/layouts/NeusLayout.astro");
    expect(layout).toContain('import "../styles/neus.theme.css";');
    expect(layout).toContain('data-design-system="carbon"');
    expect(layout).toContain("family=IBM+Plex+Sans");
    expect(layout).not.toContain("{{");
  });

  it("writes in the host's source folder and points an unknown host at its own root document", () => {
    const laravel = project({ devDependencies: { vite: "8" } }, ["resources/js"]);
    expect(sourceDir(laravel)).toBe("resources/js");
    const spa = config({ framework: "vite", rendering: "spa", paths: { source: "resources/js", styles: "resources/css" } });
    writeProject(laravel, spa, theme);
    expect(existsSync(path.join(laravel, "resources/js/neus/NeusRoot.tsx"))).toBe(true);
    expect(nextSteps(laravel, spa)).toContain('import "neus-ui/dist/neus-ui.css", then "../css/neus.overrides.css"');

    const host = project({}, ["src"]);
    const islands = config({ framework: "react", rendering: "islands" });
    writeProject(host, islands, theme);
    expect(existsSync(path.join(host, "src/layouts/NeusLayout.astro"))).toBe(false);
    expect(existsSync(path.join(host, "src/styles/neus.theme.css"))).toBe(true);
    const steps = nextSteps(host, islands);
    expect(steps).toContain("The file or template that renders <html>");
    expect(steps).toContain('then "./src/styles/neus.theme.css"');
  });
});

describe("neus-ui init flags", () => {
  const init = (root, ...args) => spawnSync(process.execPath, [path.resolve("cli/neus-ui.mjs"), "init", "--yes", ...args],
    { cwd: root, encoding: "utf8" });

  it("prepares the compiled system stylesheet in None mode and prints its import", () => {
    const root = project({ devDependencies: { vite: "8" } }, ["src"]);
    const result = init(root, "--system", "none", "--agents", "codex");
    expect(result.status).toBe(0);
    expect(read(root, "src/styles/neus.system.css")).toContain("npx neus-ui design build");
    expect(result.stdout).toContain('"./styles/neus.system.css", then "./styles/neus.overrides.css"');
    writeFileSync(path.join(root, "src/styles/neus.system.css"), "/* built */");
    init(root);
    expect(read(root, "src/styles/neus.system.css")).toBe("/* built */");
  });

  it("records and clears the brand direction, keeping it across runs", () => {
    const root = project({ devDependencies: { vite: "8" } }, ["src"]);
    expect(init(root, "--agents", "codex").status).toBe(0);
    expect(JSON.parse(read(root, "neus.config.json")).brand).toBeNull();
    init(root, "--primary", "#1f5130", "--warning", "#B45309", "--brand", "Forest and cream: green actions, cream ground, serif display");
    expect(JSON.parse(read(root, "neus.config.json"))).toMatchObject({
      brand: "Forest and cream: green actions, cream ground, serif display", colors: { primaryColor: "#1f5130", warningColor: "#b45309" },
    });
    expect(read(root, "src/neus/neus.theme.ts")).toContain('"warningColor": "#b45309"');
    init(root);
    expect(JSON.parse(read(root, "neus.config.json")).brand).toMatch(/^Forest and cream/);
    init(root, "--brand", "");
    expect(JSON.parse(read(root, "neus.config.json")).brand).toBeNull();
  });

  it("records the host's source folder, keeping src for a config written before it", () => {
    const root = project({ devDependencies: { vite: "8" } }, ["resources/js"]);
    expect(init(root, "--agents", "codex").status).toBe(0);
    expect(JSON.parse(read(root, "neus.config.json")).paths).toEqual({ source: "resources/js", styles: "resources/js/styles" });
    expect(existsSync(path.join(root, "resources/js/neus/NeusRoot.tsx"))).toBe(true);

    const older = project({ devDependencies: { vite: "8" } }, ["resources/js"]);
    writeFileSync(path.join(older, "neus.config.json"), JSON.stringify({ paths: { styles: "styles" } }));
    init(older, "--agents", "codex");
    expect(JSON.parse(read(older, "neus.config.json")).paths).toEqual({ source: "src", styles: "styles" });
  });

  it("records the photo service and writes its key from NEUS_PHOTOS_KEY to the env file, never to the config or the output", () => {
    const root = project({ devDependencies: { vite: "8" } }, ["src"]);
    execFileSync("git", ["init", "-q"], { cwd: root });
    writeFileSync(path.join(root, ".env.development.local"), "OTHER=1");
    const withKey = (...args) => spawnSync(process.execPath, [path.resolve("cli/neus-ui.mjs"), "init", "--yes", "--agents", "codex", ...args],
      { cwd: root, encoding: "utf8", env: { ...process.env, NEUS_PHOTOS_KEY: "secret-1" } });

    const first = withKey("--photos", "unsplash");
    expect(first.status).toBe(0);
    expect(first.stdout).toContain("Photo previews: Unsplash · VITE_UNSPLASH_KEY in .env.development.local (added to .gitignore)");
    expect(first.stdout).not.toContain("secret-1");
    expect(read(root, ".env.development.local")).toBe("OTHER=1\nVITE_UNSPLASH_KEY=secret-1\n");
    expect(read(root, ".gitignore")).toBe(".env.development.local\n");
    expect(read(root, "neus.config.json")).not.toContain("secret");
    expect(JSON.parse(read(root, "neus.config.json")).photos).toBe("unsplash");

    // A rerun replaces the key's line only; one without a key keeps the service and the key.
    const again = spawnSync(process.execPath, [path.resolve("cli/neus-ui.mjs"), "init", "--yes", "--photos", "unsplash"],
      { cwd: root, encoding: "utf8", env: { ...process.env, NEUS_PHOTOS_KEY: "secret-2" } });
    expect(again.stdout).toContain("(git ignores it)");
    expect(read(root, ".env.development.local")).toBe("OTHER=1\nVITE_UNSPLASH_KEY=secret-2\n");
    expect(init(root).status).toBe(0);
    expect(JSON.parse(read(root, "neus.config.json")).photos).toBe("unsplash");
    expect(read(root, ".env.development.local")).toContain("VITE_UNSPLASH_KEY=secret-2");

    expect(init(root, "--photos", "openverse").stdout).not.toContain("Photo previews");
    expect(JSON.parse(read(root, "neus.config.json")).photos).toBe("openverse");
    expect(init(root, "--photos", "none").status).toBe(0);
    expect(JSON.parse(read(root, "neus.config.json")).photos).toBeNull();
  });

  it("refuses a keyed service without NEUS_PHOTOS_KEY and an unknown one", () => {
    const root = project({ devDependencies: { vite: "8" } }, ["src"]);
    const env = { ...process.env };
    delete env.NEUS_PHOTOS_KEY;
    const run = (...args) => spawnSync(process.execPath, [path.resolve("cli/neus-ui.mjs"), "init", "--yes", "--agents", "codex", ...args],
      { cwd: root, encoding: "utf8", env });
    expect(run("--photos", "pixabay").stderr).toContain("--photos pixabay needs its key in NEUS_PHOTOS_KEY");
    expect(run("--photos", "pexels").stderr).toContain("--photos must be pixabay, unsplash, openverse or none.");
  });
});

describe("neus bin", () => {
  const neus = (...args) => spawnSync(process.execPath, [path.resolve("cli/neus-ui.mjs"), ...args], { encoding: "utf8" });

  it("finds the command after leading flags", () => {
    expect(neus("--system", "carbon", "init", "--help")).toMatchObject({ status: 0, stdout: expect.stringContaining("npx neus-ui init") });
    expect(neus("-y", "init", "--help").status).toBe(0);
  });

  it("prints the package version", () => {
    expect(neus("--version")).toMatchObject({ status: 0, stdout: `${JSON.parse(read(process.cwd(), "package.json")).version}\n` });
    expect(neus("-v").status).toBe(0);
  });

  it("prints the command list, failing only for unknown commands", () => {
    expect(neus()).toMatchObject({ status: 0, stdout: expect.stringContaining("shot") });
    expect(neus("--help").status).toBe(0);
    expect(neus("nope").status).toBe(1);
  });
});

describe("deal-directions", () => {
  const deal = (...args) => JSON.parse(execFileSync(process.execPath,
    [path.resolve("skills/neus-design/scripts/deal-directions.mjs"), ...args], { encoding: "utf8" }));

  it("deals distinct, reproducible directions", () => {
    const { directions } = deal("--seed", "7", "--options", "3");
    expect(new Set(directions.map((direction) => direction.palette.name)).size).toBe(3);
    expect(new Set(directions.map((direction) => direction.type.name)).size).toBe(3);
    expect(deal("--seed", "7").directions).toEqual(directions);
    expect(deal("--seed", "7", "--surface", "marketing").directions[0].signature).not.toBe(directions[0].signature);
  });

  it("deals only the composition when the system is locked", () => {
    const keep = ["--keep", "palette,type,shape,density,elevation"];
    const { directions } = deal("--seed", "7", "--surface", "marketing", ...keep);
    expect(Object.keys(directions[0])).toEqual(["signature", "hero", "features", "testimonials", "faq", "cta"]);
    expect(new Set(directions.map((direction) => direction.hero.name))).toEqual(new Set(["split", "centered", "media-first"]));
    expect(deal("--seed", "7", "--surface", "marketing").directions.map(({ hero }) => hero)).toEqual(directions.map(({ hero }) => hero));
    expect(deal("--seed", "7", ...keep).directions[0]).not.toHaveProperty("hero");
    expect(() => execFileSync(process.execPath, [path.resolve("skills/neus-design/scripts/deal-directions.mjs"), "--keep", "hero"],
      { stdio: "pipe" })).toThrow(/Unknown axis: hero/);
  });
});
