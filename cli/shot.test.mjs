import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { browserCandidates, findBrowser, packageManager, parseDevUrl, parseFrame, problems, routeSlug, sectionFile, shoot } from "./shot.mjs";

const tempDir = () => mkdtempSync(path.join(tmpdir(), "neus-shot-"));

describe("neus-ui shot helpers", () => {
  it("reads the page's box in a reference picture", () => {
    expect(parseFrame("64,56,896,656")).toEqual([64, 56, 896, 656]);
    expect(parseFrame("0, 0, 1440, 900")).toEqual([0, 0, 1440, 900]);
    for (const wrong of ["64,56,896", "a,b,c,d", "-1,0,10,10", "0,0,0,10"]) expect(() => parseFrame(wrong)).toThrow("--frame takes");
  });

  it("names screenshots after the route", () => {
    expect(routeSlug("/")).toBe("index");
    expect(routeSlug("/pricing/")).toBe("pricing");
    expect(routeSlug("/a/b?tab=1#top")).toBe("a-b");
    expect(routeSlug("/neus-specimen.html")).toBe("neus-specimen-html");
  });

  it("names a section's picture after the route, the width, its place and its name", () => {
    expect(sectionFile("/", 1440, 0, "Book your first visit")).toBe("index-1440-01-book-your-first-visit.png");
    expect(sectionFile("/pricing", 390, 11, "Plans & prices")).toBe("pricing-390-12-plans-prices.png");
  });

  it("reads the local URL from Vite, Next.js and Astro logs", () => {
    expect(parseDevUrl("\u001b[32m  ➜\u001b[39m  Local:   \u001b[36mhttp://localhost:\u001b[1m5174\u001b[22m/\u001b[39m")).toBe("http://localhost:5174");
    expect(parseDevUrl("   ▲ Next.js 16\n   - Local:        http://localhost:3000\n   - Network:      http://192.168.0.4:3000")).toBe("http://localhost:3000");
    expect(parseDevUrl(" astro  v6  ready in 300 ms\n┃ Local    http://127.0.0.1:4321/")).toBe("http://127.0.0.1:4321");
    expect(parseDevUrl("> vite\n")).toBeNull();
  });

  it("picks the package manager from the lockfile", () => {
    const root = tempDir();
    expect(packageManager(root)).toBe("npm");
    writeFileSync(path.join(root, "pnpm-lock.yaml"), "");
    expect(packageManager(root)).toBe("pnpm");
  });

  it("lists installed browsers per platform", () => {
    expect(browserCandidates("darwin", {}, "/Users/ana")).toEqual(expect.arrayContaining([
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Users/ana/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ]));
    expect(browserCandidates("win32", { LOCALAPPDATA: "C:\\Users\\ana\\AppData\\Local" }))
      .toContain("C:\\Users\\ana\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe");
    expect(browserCandidates("linux")).toContain("/usr/bin/chromium");
    expect(findBrowser("/no/such/browser")).toBeNull();
  });

  it("turns measurements into problems", () => {
    const page = {
      route: "/", width: 390, consoleErrors: [], bodyFontPx: 16, missingFonts: [], overflow: null, clipped: [], solidCtas: { maxPerViewport: 1 },
    };
    expect(problems([page])).toEqual([]);
    expect(problems([{ ...page, overflow: { scrollWidth: 600, offenders: ["div.wide"] }, clipped: ["div.field inside div.card (50px)"],
      consoleErrors: ["boom"], bodyFontPx: 14, missingFonts: ["Manrope"], solidCtas: { maxPerViewport: 3 } }])).toEqual([
      "/ at 390px: horizontal scroll (600px wide) from div.wide",
      "/ at 390px: content cut off: div.field inside div.card (50px)",
      "/ at 390px: 1 console error(s), first: boom",
      "/ at 390px: body text at 14px (minimum 16px)",
      "/ at 390px: fonts not loaded: Manrope",
      "/ at 390px: 3 solid buttons in one viewport",
    ]);
  });
});

const playwright = await import("playwright-core").catch(() => null);
const executablePath = playwright && findBrowser(undefined, playwright.chromium);

// Runs where a browser is installed; skipped elsewhere, like neus-ui shot itself exits with 2.
describe.skipIf(!executablePath)("neus-ui shot in a browser", () => {
  const page = `<!doctype html>
<html data-design-system="neus" data-color-scheme="light" style="--color-primary: #283593">
<head><style>
  body { margin: 0; font: 16px/1.5 sans-serif; }
  .wide { width: 600px; } .small { font-size: 12px; } .ghost { font-family: NoSuchFont, serif; }
  .card { overflow: hidden; width: 200px; position: relative; } .field { width: 250px; } .card i { position: absolute; left: 150px; width: 300px; }
  .cut { overflow: hidden; width: 100px; white-space: nowrap; text-overflow: ellipsis; }
  .form-template { display: grid; grid-template-columns: 1fr 1fr; align-items: start; width: 360px; }
  .form-template > div { height: 60px; } .form-template > .tall { height: 100px; } .form-template > .near { height: 70px; }
  .figure { position: relative; width: 200px; } .figure img { display: block; }
  .figure b { position: absolute; left: 0; width: 100px; height: 70px; background: white; } .figure .low { top: auto; bottom: 0; }
  .figure .high { top: 0; }
  .stacked { position: relative; font-size: 12px; } .stacked img { position: absolute; top: 0; left: 0; background: white; }
  .row { display: flex; margin: 0; padding: 0; list-style: none; } .row li { width: 150px; } .row i { display: block; height: 30px; }
  .steps { display: grid; grid-template-columns: repeat(3, 110px); gap: 10px; margin: 0; padding: 0; list-style: none; }
  .steps > * { height: 100px; } .steps > :nth-child(2) { grid-area: 2 / 2; } .steps > :nth-child(3) { grid-area: 2 / 3; }
</style></head>
<body>
  <div class="wide">A block wider than a phone</div>
  <div class="card"><div class="field">Field wider than its card</div><i>decoration</i></div>
  <div class="card"><i>Only decoration overflows this card</i></div>
  <p class="cut">Deliberately truncated with an ellipsis</p>
  <iframe src="http://localhost:9/"></iframe>
  <div class="form-template">
    <div><label>Name</label></div><div class="tall"><label>Phone<span aria-hidden="true">*</span></label></div>
    <div><label>Email</label></div><div class="near"><label>Topic</label></div>
    <div class="form-template__submit tall">Send</div>
  </div>
  <p class="small">This paragraph is set far too small for running text on a phone.</p>
  <p class="small">A second small paragraph, so small text carries most of the page.</p>
  <p>A single comfortable paragraph at the default size of the page.</p>
  <button class="button--solid">Start</button><button class="button--solid">Buy</button>
  <p class="ghost">Declared in a font face that exists nowhere at all.</p>
  <div class="figure">
    <img alt="Person at a desk" width="200" height="210" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='210'/>">
    <b class="high">Open until 20:00</b><b class="low">Second fact</b>
  </div>
  <div class="stacked">
    <p>The first line here, which the picture covers</p><p>A line nothing covers</p>
    <img alt="" width="120" height="20" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='20'/>">
  </div>
  <ul class="row"><li><h3>First</h3></li><li><i></i><h3>Second</h3></li></ul>
  <ul class="steps"><li><h3>One</h3></li><li><h3>Two</h3></li><li><h3>Three</h3></li></ul>
  <div class="steps" aria-hidden="true"><span>Arc</span><span>of</span><span>tiles</span></div>
  <div class="steps"><b></b><b></b><b></b></div>
  <svg class="steps"><rect width="9" height="9"/><rect width="9" height="9"/><rect width="9" height="9"/></svg>
  <div class="media-placeholder" role="img" aria-label="People"></div>
  <script>console.error("boom")</script>
</body></html>`;
  let server;
  let url;

  beforeAll(async () => {
    server = createServer((request, response) => response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(page));
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(() => server.close());

  // A 1×1 PNG: the comparison crops the build to its square proportions.
  const reference = (dir) => {
    const file = path.join(dir, "reference.png");
    writeFileSync(file, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
    return file;
  };

  it("cuts the page's top-level blocks into pictures of their own and puts one beside a reference", async () => {
    const outDir = tempDir();
    const blocks = `<!doctype html><html><head><style>body, h1, h2 { margin: 0; }</style></head><body>
      <header style="height:60px">Logo</header>
      <section aria-labelledby="t" style="height:300px"><h1 id="t">The hero</h1><section style="height:100px"><h2>Nested</h2></section></section>
      <div class="section" style="height:200px"><h2>Services</h2></div>
      <hr style="height:2px;margin:0">
      <footer style="height:80px">Legal</footer>
    </body></html>`;
    const blockServer = createServer((request, response) => response.writeHead(200, { "content-type": "text/html" }).end(blocks));
    await new Promise((resolve) => blockServer.listen(0, "127.0.0.1", resolve));
    try {
      const [result] = await shoot({ chromium: playwright.chromium, executablePath, url: `http://127.0.0.1:${blockServer.address().port}`,
        routes: ["/"], widths: [1024], outDir, sections: true });
      expect(result.sections.map(({ name, top, height }) => [name, top, height])).toEqual([
        ["header", 0, 60], ["The hero", 60, 300], ["Services", 360, 200], ["footer", 564, 80],
      ]);
      expect(result.sections.every(({ file }) => existsSync(file))).toBe(true);
      expect(path.basename(result.sections[1].file)).toBe("index-1024-02-the-hero.png");
      // One block beside a reference leaves the round's section pictures in place.
      const [beside] = await shoot({ chromium: playwright.chromium, executablePath, url: `http://127.0.0.1:${blockServer.address().port}`,
        routes: ["/"], widths: [1024], outDir, compare: reference(outDir), section: 2 });
      expect(path.basename(beside.compare)).toBe("index-compare-02-the-hero.png");
      expect(existsSync(beside.compare)).toBe(true);
      expect(beside.sections).toBeUndefined();
      expect(result.sections.every(({ file }) => existsSync(file))).toBe(true);
    } finally {
      blockServer.close();
    }
  }, 120_000);

  it("captures the page and reports its problems", async () => {
    const outDir = tempDir();
    const storage = path.join(outDir, "browser-state.json");
    const [result] = await shoot({ chromium: playwright.chromium, executablePath, url, routes: ["/"], widths: [390], outDir, compare: reference(outDir), frame: [0, 0, 1, 1], storage });
    expect(existsSync(storage)).toBe(true);
    expect(result.file).toBe(path.join(outDir, "index-390.png"));
    expect(result.compare).toBe(path.join(outDir, "index-compare.png"));
    expect(existsSync(result.compare)).toBe(true);
    expect(result.overflow.offenders).toContain("div.wide");
    expect(result.clipped).toEqual(["div.field inside div.card (50px)"]);
    expect(result.blankFrames).toBe(1);
    expect(result.unevenForms).toEqual([{ taller: "Phone", shorter: "Name", px: 40 }]);
    expect(result.consoleErrors).toEqual(["boom"]);
    expect(result.bodyFontPx).toBe(12);
    expect(result.missingFonts).toEqual(["NoSuchFont"]);
    expect(result.solidCtas).toEqual({ aboveFold: 2, maxPerViewport: 2 });
    // The block on the picture's lower edge leaves the top third clear.
    expect(result.coveredPictures).toEqual([{ picture: "Person at a desk", cover: "Open until 20:00", share: 50 }]);
    // The "Open until 20:00" block lies on the picture, not on its own text; the image covers the first line only.
    expect(result.coveredText).toEqual([{ text: "The first line here, which the picture c", cover: "img" }]);
    // The second card's title is pushed 30px down its card; the first card's is at the top.
    expect(result.misalignedTitles).toEqual([{ lower: "Second", higher: "First", px: 30 }]);
    // A staircase: the first card alone on the first row, the other two from the second column of the next one.
    // The same staircase hidden from assistive technology, or without text, is decoration and is not reported.
    expect(result.offGridCards).toEqual([{ card: "One", px: 120 }]);
    expect(result.previews).toEqual({ frames: 1, loaded: 0 });
    expect(result.theme).toEqual({ designSystem: "neus", colorScheme: "light", primary: "#283593", font: "sans-serif" });
    expect(problems([result])).toHaveLength(11);
    expect(problems([result], { photos: { source: "pixabay", file: ".env.development.local" } })).toContain("/ at 390px: none of the " +
      "1 MediaPlaceholders previewed a photo, though the project previews from Pixabay (key in .env.development.local): restart a " +
      "dev server started before the key (npx neus-ui shot --stop), and check the frames carry the props npx neus-ui context " +
      "names; a 429 in the console means more than 100 searches a minute per key");
    expect(problems([result], { photos: { source: "openverse" } })).toContain("/ at 390px: none of the 1 MediaPlaceholders " +
      "previewed a photo, though the project previews from Openverse: restart a dev server started before the key (npx neus-ui " +
      "shot --stop), and check the frames carry the props npx neus-ui context names; a 429 in the console means more than a " +
      "daily limit of anonymous searches per address");
    expect(problems([result])).toContain('/ at 390px: "Open until 20:00" covers 50% of the top third of the picture "Person at a desk"; ' +
      "open the shot and move it if it hides a face, a head or the product");
    expect(problems([result])).toContain(
      '/ at 390px: uneven form row: "Phone" is 40px taller than "Name"; give both fields a hint or neither, keep hints to one line, or put the long one on its own row (form-template__full)',
    );
  // About 2 s alone; launching Chrome next to the whole unit suite on a CI runner can pass 30 s.
  // Above Playwright's own 30 s navigation timeout, so a real hang reports where it stopped.
  }, 120_000);
});
