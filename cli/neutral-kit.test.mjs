import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..");
const BRIEFS = path.join(ROOT, "eval", "briefs");

/** Every file under a folder, as paths relative to the repository. */
const filesIn = (folder) => readdirSync(path.join(ROOT, folder), { recursive: true })
  .map((file) => path.join(folder, file))
  .filter((file) => statSync(path.join(ROOT, file)).isFile());

// What an agent reads while it designs: the kit `neus-ui init` copies, the shipped guides, the CLI's
// output and the JSDoc the type declarations carry. Tests and docs/examples never reach it.
const READ_BY_AGENTS = [
  ...filesIn("skills"),
  ...filesIn("agents"),
  ...filesIn("docs").filter((file) => !file.startsWith(path.join("docs", "examples"))),
  ...filesIn("cli").filter((file) => !file.endsWith(".test.mjs")),
  ...filesIn("src").filter((file) => file.endsWith(".types.ts") || file.endsWith("DESIGN.md")),
].filter((file) => /\.(md|mjs|ts|tsx|json|toml|css)$/.test(file));

// `leaks:` in a brief's front matter: words of that brief only; `*` ends a stem.
const leaks = readdirSync(BRIEFS).flatMap((brief) => {
  const list = readFileSync(path.join(BRIEFS, brief), "utf8").match(/^leaks:\s*(.+)$/m)?.[1] ?? "";
  return list.split(",").map((word) => word.trim()).filter(Boolean).map((word) => ({
    brief,
    word,
    pattern: new RegExp(`(?<![\\p{L}\\d])${word.replace(/\*$/, "").replace(/[.?+^$()[\]{}|\\]/g, "\\$&")}${word.endsWith("*") ? "" : "(?![\\p{L}\\d])"}`, "iu"),
  }));
});

describe("the kit an agent reads", () => {
  it("lists leak words for every eval brief", () => {
    expect(new Set(leaks.map(({ brief }) => brief)).size).toBe(readdirSync(BRIEFS).length);
  });

  // An example that matches an eval brief tells the model what that brief's page should look like.
  it("never mentions an eval brief", () => {
    const hits = READ_BY_AGENTS.flatMap((file) => readFileSync(path.join(ROOT, file), "utf8").split("\n").flatMap((line, at) =>
      leaks.filter(({ pattern }) => pattern.test(line)).map(({ brief, word }) => `${file}:${at + 1} "${word}" (${brief})`)));
    expect(hits).toEqual([]);
  });
});
