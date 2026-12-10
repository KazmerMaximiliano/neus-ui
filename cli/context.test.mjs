import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contextFor, photoPreview } from "./context.mjs";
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

  it("names the photo service and the variable of its key without printing the key", () => {
    const text = contextFor(project({ photos: "pixabay" }, { ".env.development.local": "VITE_PIXABAY_KEY=abc123secret\n" }));
    expect(text).toContain("Photo preview: Pixabay, VITE_PIXABAY_KEY in .env.development.local. Give each MediaPlaceholder " +
      'photoSource="pixabay" photoKey={import.meta.env.DEV ? import.meta.env.VITE_PIXABAY_KEY : undefined} and a two- or ' +
      "three-word query in the page's language.");
    expect(text).not.toContain("abc123secret");
    expect(text).not.toContain("cut-outs");
    // A project set up before init asked for a service: the key names it.
    expect(contextFor(project({ framework: "next" }, { ".env": "export NEXT_PUBLIC_UNSPLASH_KEY=\"x\"" })))
      .toContain('photoSource="unsplash" photoKey={process.env.NODE_ENV === "development" ? process.env.NEXT_PUBLIC_UNSPLASH_KEY ' +
        ": undefined} and a two- or three-word query in the page's language. Only Pixabay previews cut-outs");
    expect(contextFor(project({}, { ".env": "VITE_PIXABAY_KEY=\n# PUBLIC_PIXABAY_KEY=x" }))).not.toContain("Photo preview");
    expect(contextFor(project({}))).not.toContain("Photo preview");
    expect(contextFor(project({ framework: "react" }, { ".env.development": "GATSBY_PIXABAY_KEY=x" })))
      .toContain("Photo preview: Pixabay, GATSBY_PIXABAY_KEY in .env.development. Give each MediaPlaceholder " +
        'photoSource="pixabay" and a photoKey that reads GATSBY_PIXABAY_KEY');
  });

  it("gates Openverse, which needs no key, by the development flag", () => {
    expect(contextFor(project({ photos: "openverse" })))
      .toContain('Photo preview: Openverse, no key. Give each MediaPlaceholder photoSource={import.meta.env.DEV ? "openverse" : ' +
        "undefined} and a two- or three-word query in English");
    expect(contextFor(project({ photos: "openverse", framework: "react" })))
      .toContain('photoSource="openverse" in development only');
  });

  it("prefers the host's own variable, names a key the host cannot read and a service without its key", () => {
    const both = project({ framework: "next", photos: "pixabay" }, { ".env": "VITE_PIXABAY_KEY=a", ".env.local": "NEXT_PUBLIC_PIXABAY_KEY=b" });
    expect(photoPreview(both)).toEqual({
      source: "pixabay", prefix: "NEXT_PUBLIC_", expected: "NEXT_PUBLIC_PIXABAY_KEY", file: ".env.local", name: "NEXT_PUBLIC_PIXABAY_KEY", works: true,
    });
    const astro = project({ framework: "astro" }, { ".env": "OTHER=1\nVITE_PIXABAY_KEY=abc123secret\n" });
    expect(photoPreview(astro).works).toBe(false);
    const text = contextFor(astro);
    expect(text).toContain("Photo preview: wrong variable. .env holds VITE_PIXABAY_KEY, but this host only exposes PUBLIC_PIXABAY_KEY to the browser: " +
      "rename the variable to PUBLIC_PIXABAY_KEY and keep its value");
    expect(text).not.toContain("abc123secret");
    expect(contextFor(project({ photos: "unsplash" }, { ".env": "VITE_PIXABAY_KEY=x" })))
      .toContain("Photo preview: Unsplash is set, but no env file holds VITE_UNSPLASH_KEY: the user runs npx neus-ui init again");
    // init recorded no service: a leftover key previews nothing.
    expect(contextFor(project({ photos: null }, { ".env": "VITE_PIXABAY_KEY=x" }))).not.toContain("Photo preview");
  });

  it("tells a public page without a service that init sets one, never to ask for a key", () => {
    expect(contextFor(project({}), "page"))
      .toContain("Photo preview: off. MediaPlaceholders stay labelled frames, and the user's own photos always come first. " +
        "Never ask for a stock photo service or key: npx neus-ui init sets one.");
    expect(contextFor(project({}), "app")).not.toContain("Photo preview");
  });

  it("asks git whether it ignores the key's file", () => {
    const repo = (files, config = { photos: "pixabay" }) => {
      const root = project(config, files);
      execFileSync("git", ["init", "-q"], { cwd: root });
      return root;
    };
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
