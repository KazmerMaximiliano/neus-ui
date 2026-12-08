import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contextFor, pixabayKey } from "./context.mjs";
import { docsFor, guideNames } from "./docs.mjs";
import { markdownSection } from "./neus.utils.mjs";

const SYSTEMS = ["neus", "apple", "carbon", "material", "neobrutalism", "vercel"];
// ponytail: tokens estimated as characters / 4; swap in a tokenizer if the budget gets tight.
const tokens = (text) => Math.ceil(text.length / 4);

const project = (config, files = {}) => {
  const root = mkdtempSync(path.join(tmpdir(), "neus-context-"));
  writeFileSync(path.join(root, "neus.config.json"), JSON.stringify({
    framework: "vite", rendering: "spa", designSystem: "neus", derivedSystem: null, colorScheme: "light",
    colors: {}, language: "es", agents: ["claude"], paths: { styles: "src/styles" }, ...config,
  }));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  return root;
};

describe("markdownSection", () => {
  it("stops at the next heading of the same level, ignoring headings in code fences", () => {
    const text = "# T\n## A\none\n```md\n## not a heading\n```\n### Sub\ntwo\n## B\nthree";
    expect(markdownSection(text, "## A")).toBe("## A\none\n```md\n## not a heading\n```\n### Sub\ntwo");
    expect(markdownSection(text, "### Sub")).toBe("### Sub\ntwo");
    expect(markdownSection(text, "## C")).toBeNull();
  });
});

describe("neus-ui context", () => {
  it.each(SYSTEMS.flatMap((system) => [[system, "app"], [system, "page"]]))("stays under 3000 tokens for %s (%s)", (system, surface) => {
    const text = contextFor(project({ designSystem: system }), surface);
    expect(tokens(text)).toBeLessThan(3000);
    expect(text).toContain(`System: ${system} (locked)`);
    expect(text).toContain("## Do's and Don'ts");
    expect(text).toContain("- Typography, layout and media: Heading, Text, ");
    expect(text).toContain("- Templates: AppTemplate, FormTemplate");
    expect(text).toContain("- Sections (`neus-ui/sections`): SiteHeader, Hero, ");
    expect(text).not.toContain("- Heading: ");
    expect(text).toContain("| Features or services |");
    expect(text).toContain("`--space-1`");
    expect(text).not.toMatch(/^Format:/m);
  });

  it("tells whether the brand is still to be decided", () => {
    expect(contextFor(project({}))).toContain("Brand: not decided.");
    expect(contextFor(project({ brand: "Forest and cream: #1f5130, cream ground, Fraunces" }))).toContain("Brand: Forest and cream");
  });

  it("names a Pixabay key for photo previews without printing its value", () => {
    const text = contextFor(project({}, { ".env.development.local": "VITE_PIXABAY_KEY=abc123secret\n" }));
    expect(text).toContain("Photo preview: VITE_PIXABAY_KEY in .env.development.local.");
    expect(text).toContain("pixabayKey={import.meta.env.DEV ? import.meta.env.VITE_PIXABAY_KEY : undefined}");
    expect(text).not.toContain("abc123secret");
    expect(contextFor(project({ framework: "next" }, { ".env": "export NEXT_PUBLIC_PIXABAY_KEY=\"x\"" })))
      .toContain('process.env.NODE_ENV === "development" ? process.env.NEXT_PUBLIC_PIXABAY_KEY');
    expect(contextFor(project({}, { ".env": "VITE_PIXABAY_KEY=\n# PUBLIC_PIXABAY_KEY=x" }))).not.toContain("Photo preview");
    expect(contextFor(project({}))).not.toContain("Photo preview");
    expect(contextFor(project({ framework: "react" }, { ".env.development": "GATSBY_PIXABAY_KEY=x" })))
      .toContain("Photo preview: GATSBY_PIXABAY_KEY in .env.development. Give each MediaPlaceholder a pixabayKey that reads GATSBY_PIXABAY_KEY");
  });

  it("prefers the host's own variable and names a key the host cannot read", () => {
    const both = project({ framework: "next" }, { ".env": "VITE_PIXABAY_KEY=a", ".env.local": "NEXT_PUBLIC_PIXABAY_KEY=b" });
    expect(pixabayKey(both)).toEqual({ expected: "NEXT_PUBLIC_PIXABAY_KEY", file: ".env.local", name: "NEXT_PUBLIC_PIXABAY_KEY", works: true });
    const astro = project({ framework: "astro" }, { ".env": "OTHER=1\nVITE_PIXABAY_KEY=abc123secret\n" });
    expect(pixabayKey(astro).works).toBe(false);
    const text = contextFor(astro);
    expect(text).toContain("Photo preview: wrong variable. .env holds VITE_PIXABAY_KEY, but this host only exposes PUBLIC_PIXABAY_KEY to the browser: " +
      "rename the variable to PUBLIC_PIXABAY_KEY and keep its value");
    expect(text).not.toContain("abc123secret");
  });

  it("tells a public page without a key where the framework's Pixabay variable goes", () => {
    expect(contextFor(project({}), "page"))
      .toContain("Photo preview: off. A Pixabay key previews photos and cut-outs in every MediaPlaceholder: offer it in the pictures " +
        "question, then add VITE_PIXABAY_KEY=<key> to .env.development.local (create the file or append the line; never replace its " +
        "other lines) and check that .gitignore covers it.");
    expect(contextFor(project({ framework: "astro" }), "page")).toContain("add PUBLIC_PIXABAY_KEY=<key>");
    expect(contextFor(project({ framework: "next" }), "page")).toContain("add NEXT_PUBLIC_PIXABAY_KEY=<key>");
    const rsbuild = { "package.json": JSON.stringify({ devDependencies: { "@rsbuild/core": "1" } }) };
    expect(contextFor(project({ framework: "react" }, rsbuild), "page")).toContain("add PUBLIC_PIXABAY_KEY=<key>");
    expect(contextFor(project({ framework: "react" }), "page"))
      .toContain("add <PREFIX>_PIXABAY_KEY=<key>, with the prefix this host exposes to the browser");
  });

  it("asks git whether it ignores the key's file", () => {
    const repo = (files) => {
      const root = project({}, files);
      execFileSync("git", ["init", "-q"], { cwd: root });
      return root;
    };
    expect(contextFor(repo({ ".gitignore": "*.local\n" }), "page")).toContain("never replace its other lines); git already ignores it.");
    expect(contextFor(repo({}), "page"))
      .toContain("never replace its other lines) and add .env.development.local to .gitignore: git does not ignore it now.");
    expect(contextFor(repo({ ".env": "VITE_PIXABAY_KEY=x" })))
      .toContain("Git does not ignore .env, or already tracks it: add it to .gitignore, and tell the user when git tracks it.");
    expect(contextFor(repo({ ".gitignore": ".env\n", ".env": "VITE_PIXABAY_KEY=x" }))).not.toContain("Git does not ignore");
  });

  it("names the icon set the project depends on, or asks for one", () => {
    const deps = (dependencies) => ({ "package.json": JSON.stringify({ dependencies }) });
    expect(contextFor(project({}, { "package.json": JSON.stringify({ devDependencies: { "lucide-react": "^1.0.0" } }) })))
      .toContain("Icons: lucide-react. Every icon and the brand mark come from it; never install another set, never emoji.");
    expect(contextFor(project({}, deps({ "react-icons": "5", "@heroicons/react": "2", "@mui/icons-material": "7", "@iconify/react": "6" }))))
      .toContain("Icons: react-icons, @heroicons/react, @mui/icons-material, @iconify/react. Every icon and the brand mark come from " +
        "them, from the one the code imports most;");
    expect(contextFor(project({}, deps({ react: "^19.0.0", "@svgr/core": "8", "iconv-lite": "1" }))))
      .toContain("Icons: no icon package. When the code has icon components of its own, use them; otherwise ask for a set in the " +
        "questions (@fluentui/react-icons, @phosphor-icons/react, lucide-react, @tabler/icons-react) and install it.");
    expect(contextFor(project({}))).toContain("Icons: no icon package.");
  });

  it("adds the layout guidance for public pages only", () => {
    const root = project({});
    expect(contextFor(root, "page")).toContain("## Layout");
    expect(contextFor(root, "app")).not.toContain("## Layout");
  });

  it("reads a derived system from the project, and flags one that does not exist yet", () => {
    const derived = "---\nversion: alpha\n---\n\n# Mine\n\n## Overview\n\nWarm and editorial.\n\n## Do's and Don'ts\n\n- Do use serif headlines.\n";
    const text = contextFor(project({ derivedSystem: "design/system/DESIGN.md" }, { "design/system/DESIGN.md": derived }));
    expect(text).toContain("System: design/system/DESIGN.md (derived from neus)");
    expect(text).toContain("Warm and editorial.");
    expect(contextFor(project({ derivedSystem: "design/system/DESIGN.md" }))).toContain("None mode: design/system/DESIGN.md does not exist yet");
  });

  it("asks for neus-ui init without a config", () => {
    expect(() => contextFor(mkdtempSync(path.join(tmpdir(), "neus-context-")))).toThrow("Run npx neus-ui init first.");
  });
});

describe("neus-ui docs", () => {
  it("lists every component and template guide", () => {
    expect(guideNames()).toEqual(expect.arrayContaining(["Button", "Heading", "Section", "AppTemplate", "FormTemplate"]));
    expect(guideNames()).not.toContain("README");
  });

  it("prints usage, behavior, props and anatomy without the token tables", () => {
    const text = docsFor("button");
    expect(text.startsWith("# Button")).toBe(true);
    for (const heading of ["## Usage", "## Behavior and accessibility", "## Props", "## Anatomy and per-part customization"]) {
      expect(text).toContain(heading);
    }
    expect(text).not.toContain("## CSS token reference");
    expect(docsFor("Button", true)).toContain("## CSS token reference");
  });

  it("returns null for an unknown name", () => {
    expect(docsFor("Carousel")).toBeNull();
  });
});
