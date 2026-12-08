import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dominantColors, entryPictures, inputKind, inspire, isBlocked, isGallery, partHeights, sheetHtml, shuffled } from "./inspire.mjs";
import { findBrowser } from "./shot.mjs";

const tempDir = () => mkdtempSync(path.join(tmpdir(), "neus-inspire-"));
// RGBA pixels: `count` copies of one color.
const pixels = (...runs) => runs.flatMap(([rgba, count]) => Array.from({ length: count }, () => rgba).flat());

describe("neus-ui inspire helpers", () => {
  it("shuffles a copy of the inputs", () => {
    const inputs = ["a", "b", "c", "d"];
    // random() = 0 swaps each position, from the last, with the first; just under 1 leaves each in place.
    expect(shuffled(inputs, () => 0)).toEqual(["b", "c", "d", "a"]);
    expect(shuffled(inputs, () => 0.999)).toEqual(inputs);
    expect(inputs).toEqual(["a", "b", "c", "d"]);
  });

  it("cuts a tall capture into equal parts no taller than three screens", () => {
    expect(partHeights(1440, 900)).toEqual([900]);
    expect(partHeights(1440, 2700)).toEqual([2700]);
    expect(partHeights(1440, 3000)).toEqual([1500, 1500]);
    expect(partHeights(1280, 5401)).toEqual([1801, 1801, 1799]);
  });

  it("tells URLs, images and .html files apart", () => {
    const dir = tempDir();
    for (const file of ["shot.PNG", "export.html", "notes.txt"]) writeFileSync(path.join(dir, file), "");
    expect(inputKind("https://dribbble.com/shots/1-a")).toBe("url");
    expect(inputKind(path.join(dir, "shot.PNG"))).toBe("image");
    expect(inputKind(path.join(dir, "export.html"))).toBe("page");
    expect(inputKind(path.join(dir, "notes.txt"))).toBeNull();
    expect(inputKind(path.join(dir, "missing.png"))).toBeNull();
  });

  it("recognizes the galleries on any of their subdomains", () => {
    expect(isGallery("https://dribbble.com/shots/25888172-Madcap")).toBe(true);
    expect(isGallery("https://ar.pinterest.com/pin/1/")).toBe(true);
    expect(isGallery("https://www.pinterest.co.uk/pin/1/")).toBe(true);
    expect(isGallery("https://www.awwwards.com/sites/ceremony-coffee-roasters")).toBe(true);
    expect(isGallery("https://onepagelove.com/3wcc")).toBe(true);
    expect(isGallery("https://contra.com/p/LqsgQ6c3-simba-vet-clinic-website-design")).toBe(true);
    expect(isGallery("https://linear.app")).toBe(false);
    expect(isGallery("https://notdribbble.com/shots/1")).toBe(false);
  });

  it("reports HTTP errors, bot checks and login walls as blocked", () => {
    const page = { status: 200, title: "Madcap", url: "https://dribbble.com/shots/1" };
    expect(isBlocked(page)).toBe(false);
    expect(isBlocked({ ...page, status: 403 })).toBe(true);
    expect(isBlocked({ ...page, title: "Just a moment..." })).toBe(true);
    expect(isBlocked({ ...page, url: "https://claude.ai/login?returnTo=/design/1" })).toBe(true);
    expect(isBlocked({ ...page, url: "https://example.com/blog/authors" })).toBe(false);
  });

  it("counts dominant colors with their share, merging near shades", () => {
    const colors = dominantColors(pixels(
      [[255, 255, 255, 255], 60], [[236, 236, 236, 255], 10], [[20, 20, 20, 255], 20], [[200, 60, 40, 255], 10],
      [[0, 0, 255, 0], 50],
    ));
    expect(colors).toEqual([
      { hex: "#ffffff", share: 70 }, { hex: "#141414", share: 20 }, { hex: "#c83c28", share: 10 },
    ]);
    expect(dominantColors(pixels([[255, 0, 0, 255], 1], [[0, 255, 0, 255], 1], [[0, 0, 255, 255], 1]), 2)).toHaveLength(2);
    expect(dominantColors([])).toEqual([]);
  });

  it("numbers the captures on the sheet and escapes their titles", () => {
    const dir = tempDir();
    const file = path.join(dir, "1-a.png");
    writeFileSync(file, "png");
    const html = sheetHtml([
      { n: 1, title: "Coffee <landing>", file, parts: [file, file], colors: [{ hex: "#c2410c", share: 12 }] },
      { n: 2, input: "https://www.behance.net/gallery/1/x", blocked: "HTTP 403" },
    ]);
    expect(html).toContain("<b>1</b><span>Coffee &#60;landing&#62; · 2 parts</span>");
    expect(html).toContain('style="background:#c2410c"');
    expect(html).toContain("data:image/png;base64,");
    expect(html).not.toContain("<b>2</b>");
  });
});

const playwright = await import("playwright-core").catch(() => null);
const executablePath = playwright && findBrowser(undefined, playwright.chromium);

// Runs where a browser is installed; skipped elsewhere, like neus-ui inspire itself exits with 2.
describe.skipIf(!executablePath)("neus-ui inspire in a browser", () => {
  const site = `<!doctype html><html><head><title>Roastery</title><style>
  body { margin: 0; background: #fbf7ef; color: #2a241c; font-family: Georgia, serif; }
  h1 { font: 700 64px/1 Georgia, serif; letter-spacing: -0.02em; text-transform: uppercase; }
  .menu { background: transparent; } .cta { background: #c2410c; color: #ffffff; border-radius: 999px; }
  footer { margin-top: 2800px; }
</style></head><body><h1>Roast to order</h1><button class="menu">Menu</button><button class="cta">Order</button>
<footer>Since 1998</footer></body></html>`;
  let server;
  let url;
  let swatch;

  beforeAll(async () => {
    // A solid swatch screenshot by the same browser stands in for a downloaded picture.
    const browser = await playwright.chromium.launch({ executablePath, headless: true });
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
    await page.setContent('<body style="margin:0;background:#c2410c"></body>');
    swatch = await page.screenshot();
    await browser.close();
    server = createServer((request, response) => {
      if (request.url === "/swatch.png") return response.writeHead(200, { "content-type": "image/png" }).end(swatch);
      if (request.url === "/private") return response.writeHead(403, { "content-type": "text/html" }).end("<title>Forbidden</title>");
      if (request.url === "/gallery") {
        // The entry's picture shown wide, a thumbnail of other work and a link to the live site.
        return response.writeHead(200, { "content-type": "text/html" }).end('<body style="margin:0">' +
          '<img src="/swatch.png?thumb" width="200" height="150"><img src="/swatch.png" width="800" height="600">' +
          `<a href="http://localhost:${server.address().port}/">Visit site</a><a href="${url}/other">Visit later</a></body>`);
      }
      return response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(site);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${server.address().port}`;
  }, 60_000);
  afterAll(() => server?.close());

  it("captures pages, pictures and files with their colors and writes the sheet", async () => {
    const outDir = tempDir();
    const file = path.join(tempDir(), "Brand board.png");
    writeFileSync(file, swatch);
    const [page, picture, blocked, local] = await inspire({
      chromium: playwright.chromium, executablePath, outDir, inputs: [`${url}/`, `${url}/swatch.png`, `${url}/private`, file],
    });

    // The whole page in two parts of 1440 × 1500 or less, scrolled first.
    expect(page).toMatchObject({
      n: 1, title: "Roastery", file: path.join(outDir, "1-127-0-0-1.png"),
      parts: [path.join(outDir, "1-127-0-0-1.png"), path.join(outDir, "1-127-0-0-1-2.png")],
    });
    expect(page.styles.body).toMatchObject({ "background-color": "rgb(251, 247, 239)", color: "rgb(42, 36, 28)" });
    expect(page.styles.heading).toMatchObject({ "font-weight": "700", "font-size": "64px", "text-transform": "uppercase" });
    expect(page.styles.button).toMatchObject({ "background-color": "rgb(194, 65, 12)", "border-radius": "999px" });
    expect(page.colors[0]).toEqual({ hex: "#fbf7ef", share: expect.any(Number) });
    expect(picture).toMatchObject({ title: "swatch.png", file: path.join(outDir, "2-127-0-0-1.png") });
    expect(picture.parts).toBeUndefined();
    expect(picture.colors).toEqual([{ hex: "#c2410c", share: 100 }]);
    expect(blocked).toEqual({ n: 3, input: `${url}/private`, title: "Forbidden", blocked: "HTTP 403" });
    expect(local).toMatchObject({ title: "Brand board.png", file: path.join(outDir, "4-brand-board.png") });
    expect(existsSync(path.join(outDir, "sheet.png"))).toBe(true);
  // Launching Chrome next to the whole unit suite on a CI runner can pass 30 s.
  }, 120_000);

  it("picks a gallery entry's own pictures and the live site it links to", async () => {
    const browser = await playwright.chromium.launch({ executablePath, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`${url}/gallery`, { waitUntil: "load" });
      const pick = (minPx) => page.evaluate(entryPictures, { minPx, minShownShare: 0.4, max: 4 });
      expect(await pick(300)).toEqual({ pictures: [`${url}/swatch.png`], site: `http://localhost:${server.address().port}/` });
      expect((await pick(1000)).pictures).toEqual([]);
    } finally {
      await browser.close();
    }
  }, 120_000);
});
