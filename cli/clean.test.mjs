import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { run } from "./clean.mjs";

const project = (files = {}) => {
  const root = mkdtempSync(path.join(tmpdir(), "neus-clean-"));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  return root;
};
const output = () => vi.spyOn(process.stdout, "write").mockImplementation(() => true);

describe("neus-ui clean", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("deletes .neus/ and says how much it freed", () => {
    const root = project({ ".neus/shots/index-1440.png": "x".repeat(2048), ".neus/inspiration/sheet.png": "y", ".neus/.gitignore": "*\n" });
    const write = output();
    expect(run([], root)).toBe(0);
    expect(existsSync(path.join(root, ".neus"))).toBe(false);
    expect(write.mock.calls.join("")).toContain("No dev server started by neus-ui shot is running.\nRemoved .neus/ (0.0 MB).");
  });

  it("stops the server but keeps the files when NEUS_KEEP_ARTIFACTS is set", () => {
    vi.stubEnv("NEUS_KEEP_ARTIFACTS", "1");
    const root = project({ ".neus/shots/index-1440.png": "x", ".neus/dev.json": JSON.stringify({ url: "http://localhost:4321", background: true }) });
    const write = output();
    run([], root);
    expect(existsSync(path.join(root, ".neus/shots/index-1440.png"))).toBe(true);
    expect(existsSync(path.join(root, ".neus/dev.json"))).toBe(false);
    expect(write.mock.calls.join("")).toContain("Kept .neus/ (NEUS_KEEP_ARTIFACTS is set).");
  });

  it("reports a project with nothing to clean", () => {
    const write = output();
    run([], project());
    expect(write.mock.calls.join("")).toBe("Nothing to clean: there is no .neus/.\n");
  });
});
