/* global document, window, location, getComputedStyle, Image, NodeFilter */
import { spawn, spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { parseArgs, stripVTControlCharacters } from "node:util";
import {
  BROWSER_PATHS, FRAMEWORK_PORTS, INSPIRATION_IMAGE_TYPES, LOCKFILES, NEUS_DIR, PHOTO_SOURCES, PORT_FALLBACK_AFTER_MS, SHOT_COMPARE_PX,
  SHOT_LIMITS, SHOT_PREVIEW_WAIT, SHOT_SECTION_MIN_PX, SHOT_SECTION_SELECTOR, SHOT_TIMEOUT_S, SHOT_VIEWPORT, SHOT_WIDTHS,
  SYSTEM_FONT_FAMILIES,
} from "./neus.consts.mjs";
import { photoPreview } from "./context.mjs";
import { detectProject, readJson, toPosix } from "./neus.utils.mjs";

const HELP = `Usage: npx neus-ui shot [routes...] [options]

Screenshots each route (default /) full page at every width into ${NEUS_DIR}/shots/ and
reports horizontal overflow, content cut off by overflow: hidden, console errors, the body text size, fonts
that did not load, solid buttons per viewport, blocks laid over the top third of a picture or over text, cards
off their grid or with titles out of line, and MediaPlaceholders that previewed no photo though the project has a stock photo service. Without --url it starts the
project's dev script and leaves it running for the next round. --sections also cuts every top-level block of the page
(header, each section, footer) into its own picture, so each one can be read at full size.

Options:
  --url <base>        Base URL of a server that is already running
  --compare <image>   Also write <route>-compare.png: the image on the left, the first route at the
                      widest width on the right, cropped to the image's proportions
  --frame <x,y,w,h>   With --compare: only this box of the image, in its pixels (the page inside a
                      presentation: a shot's backdrop, a browser frame or a device left out)
  --section <n>       With --compare: the page's nth top-level block (its number in sections/), whole,
                      on the right instead of the top of the page, in <route>-compare-<n>-<name>.png;
                      sections/ stays as the last --sections round left it
  --sections          Also write sections/<route>-<width>-<n>-<name>.png: one picture per top-level block
  --widths <list>     Viewport widths in px (default ${SHOT_WIDTHS})
  --browser <path>    Chrome, Edge or Chromium executable to use
  --timeout <s>       Seconds to wait for the dev server (default ${SHOT_TIMEOUT_S})
  --json              Print the report as JSON
  --stop              Stop the dev server started by neus-ui shot
  -h, --help          Show this help

Exit codes: 0 screenshots taken (problems are reported, not failures),
1 the server or a page failed, 2 no browser or playwright-core.`;

export const NO_PLAYWRIGHT = "neus-ui shot and inspire need playwright-core, an optional dependency of neus-ui that is not installed.\n" +
  "Install it with `npm i -D playwright-core`; it downloads no browser.";
export const NO_BROWSER = "No Chrome, Edge or Chromium found. Install one or pass --browser <path>; neus-ui never downloads browsers.";

/** File-name slug of a route: "/" is "index", "/a/b?x" is "a-b". */
export const routeSlug = (route) =>
  route.replace(/[?#].*$/, "").replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "index";

/** First local URL a dev server printed (Vite, Next.js, Astro), or null. */
export const parseDevUrl = (log) => {
  const match = stripVTControlCharacters(log).match(/https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0):\d+/);
  return match ? match[0].replace("0.0.0.0", "localhost") : null;
};

export const packageManager = (root) => LOCKFILES.find(([file]) => existsSync(path.join(root, file)))?.[1] ?? "npm";

/** Executable paths of installed browsers on this platform, most preferred first. */
export const browserCandidates = (platform = process.platform, env = process.env, home = homedir()) => {
  if (platform === "darwin") return BROWSER_PATHS.darwin.flatMap((app) =>
    ["/Applications", path.join(home, "Applications")].map((dir) => `${dir}/${app}.app/Contents/MacOS/${app}`));
  if (platform === "win32") return [env.LOCALAPPDATA, env.PROGRAMFILES, env["PROGRAMFILES(X86)"]].filter(Boolean)
    .flatMap((dir) => BROWSER_PATHS.win32.map((exe) => path.win32.join(dir, exe)));
  return BROWSER_PATHS.linux;
};

/** The --browser path, an installed browser, or a browser playwright already downloaded for this machine. */
export const findBrowser = (explicit, chromium) => {
  if (explicit) return existsSync(explicit) ? explicit : null;
  const installed = browserCandidates().find((file) => existsSync(file));
  if (installed) return installed;
  try {
    const downloaded = chromium?.executablePath();
    return downloaded && existsSync(downloaded) ? downloaded : null;
  } catch {
    return null;
  }
};

export const loadPlaywright = async (root) => {
  try {
    return await import("playwright-core");
  } catch {
    // Installed without optional dependencies: use the project's own copy, if any.
  }
  const require = createRequire(path.join(root, "package.json"));
  for (const name of ["playwright-core", "playwright"]) {
    try {
      return await import(pathToFileURL(require.resolve(name)).href);
    } catch {
      // Try the next name.
    }
  }
  return null;
};

export const dataUrl = (file) =>
  `data:${INSPIRATION_IMAGE_TYPES[path.extname(file).toLowerCase()] ?? "image/png"};base64,${readFileSync(file).toString("base64")}`;

/**
 * A reference beside a build picture at the same width: the top of the page cropped to the reference's
 * proportions, or a whole section.
 */
export const compareHtml = (reference, build, whole = false) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; padding: 16px; background: #71717a; display: grid; grid-template-columns: repeat(2, ${SHOT_COMPARE_PX}px); gap: 16px; }
  img { display: block; width: 100%; } div { position: relative; overflow: hidden; } div img { position: absolute; inset: 0 auto auto 0; }
</style></head><body><img src="${reference}">${whole ? `<img src="${build}">` : `<div><img src="${build}"></div>`}</body></html>`;

/** In the page: the box [x, y, width, height] of a picture, as a PNG data URL. */
const cropPicture = async ({ source, frame: [x, y, width, height] }) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  canvas.getContext("2d").drawImage(image, x, y, width, height, 0, 0, width, height);
  return canvas.toDataURL("image/png");
};

/** "x,y,width,height" in pixels, or an error that says what --frame takes. */
export const parseFrame = (value) => {
  const frame = value.split(",").map(Number);
  if (frame.length !== 4 || !frame.every(Number.isFinite) || frame[0] < 0 || frame[1] < 0 || frame[2] < 1 || frame[3] < 1) {
    throw new Error("--frame takes the page's box in the image's pixels: x,y,width,height (such as 64,56,896,656).");
  }
  return frame;
};

export const neusDir = (root) => {
  const dir = path.join(root, NEUS_DIR);
  mkdirSync(dir, { recursive: true });
  // Self-ignored, so screenshots and logs never reach a commit.
  writeFileSync(path.join(dir, ".gitignore"), "*\n");
  return dir;
};

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
};

const responds = async (url, ms = 5000) => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(ms) })).status < 500;
  } catch {
    return false;
  }
};

const killTree = (pid) => {
  try {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"]);
    else process.kill(-pid);
  } catch {
    // Already stopped.
  }
};

const logTail = (file) => readFileSync(file, "utf8").trimEnd().split("\n").slice(-20).join("\n");

/** Base URL to capture: --url, the server a previous run left running, or a newly started dev script. */
const devServer = async (root, url, timeoutMs) => {
  if (url) return { url, managed: false };
  const dir = neusDir(root);
  const stateFile = path.join(dir, "dev.json");
  const state = readJson(stateFile);
  if (state && (state.background || alive(state.pid)) && await responds(state.url)) {
    return { url: state.url, managed: !state.background, background: Boolean(state.background) };
  }
  if (!readJson(path.join(root, "package.json"))?.scripts?.dev) throw new Error("No dev script in package.json; start the server and pass --url.");

  const logFile = path.join(dir, "dev.log");
  const log = openSync(logFile, "w");
  const child = spawn(packageManager(root), ["run", "dev"], {
    cwd: root, detached: true, stdio: ["ignore", log, log], shell: process.platform === "win32",
    env: { ...process.env, BROWSER: "none", NO_COLOR: "1" },
  });
  closeSync(log);
  child.unref();
  const fallback = `http://localhost:${FRAMEWORK_PORTS[detectProject(root)?.framework] ?? FRAMEWORK_PORTS.vite}`;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (child.exitCode !== null || child.signalCode !== null) {
      // Some dev scripts start the server in the background and exit (Astro 7 in agent sessions).
      const background = child.exitCode === 0 ? parseDevUrl(readFileSync(logFile, "utf8")) : null;
      if (background && await responds(background)) {
        writeFileSync(stateFile, `${JSON.stringify({ url: background, background: true })}\n`);
        return { url: background, managed: false, background: true };
      }
      throw new Error(`The dev script exited:\n${logTail(logFile)}\nStart the server yourself and pass --url.`);
    }
    // The default port is probed late: before the log shows a URL it may belong to another project.
    const candidate = parseDevUrl(readFileSync(logFile, "utf8")) ?? (Date.now() - started > PORT_FALLBACK_AFTER_MS ? fallback : null);
    if (candidate && await responds(candidate)) {
      await sleep(500); // A script that hands the server to the background exits right after it answers.
      const background = child.exitCode === 0;
      writeFileSync(stateFile, `${JSON.stringify(background ? { url: candidate, background } : { pid: child.pid, url: candidate })}\n`);
      return { url: candidate, managed: !background, background };
    }
    await sleep(250);
  }
  killTree(child.pid);
  throw new Error(`The dev server did not answer within ${timeoutMs / 1000} s:\n${logTail(logFile)}\nPass --url to use a running server.`);
};

export const stopServer = (root) => {
  const stateFile = path.join(root, NEUS_DIR, "dev.json");
  const state = readJson(stateFile);
  if (!state) return "No dev server started by neus-ui shot is running.";
  rmSync(stateFile, { force: true });
  if (state.background) {
    return `The dev server at ${state.url} was started in the background by the dev script; ` +
      "stop it with the framework's own command (Astro: npx astro dev stop).";
  }
  killTree(state.pid);
  return `Stopped the dev server at ${state.url}.`;
};

/** Runs inside the page, so it must stay self-contained. */
export const measure = ({ systemFonts, formRowSlackPx, alignSlackPx, cardMinPx, pictureMinPx, coverSharePct }) => {
  const ignored = new Set(systemFonts);
  const visible = (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
  const firstFamily = (style) => style.fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, "");
  const root = document.documentElement;
  const width = root.clientWidth;
  const overflows = (element) => element.getBoundingClientRect().right > width + 1;
  const label = (element) => element.tagName.toLowerCase() + (element.classList[0] ? `.${element.classList[0]}` : "");

  // Innermost elements past the right edge: the cause, not the wrappers around it.
  const offenders = root.scrollWidth > width
    ? [...document.body.querySelectorAll("*")]
      .filter((element) => overflows(element) && visible(element) && ![...element.children].some(overflows))
      .slice(0, 5)
      .map(label)
    : [];

  // Content an overflow: hidden/clip box cuts off without scrolling the page. Ellipsis is deliberate,
  // and positioned descendants are skipped with their subtree: they are decoration or visually hidden labels.
  // ponytail: an overflow: hidden carousel reports its track; carousels that scroll are not affected.
  const clipped = [];
  const inFlow = { acceptNode: (element) => ["absolute", "fixed"].includes(getComputedStyle(element).position) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT };
  for (const box of document.querySelectorAll("body, body *")) {
    const style = getComputedStyle(box);
    if (clipped.length === 5 || !["hidden", "clip"].includes(style.overflowX) || style.textOverflow === "ellipsis" ||
      box.clientWidth <= 1 || box.scrollWidth <= box.clientWidth + 1 || !visible(box)) continue;
    const edge = box.getBoundingClientRect().right;
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_ELEMENT, inFlow);
    for (let element = walker.nextNode(); element; element = walker.nextNode()) {
      const past = Math.round(element.getBoundingClientRect().right - edge);
      if (past > 1 && visible(element)) {
        clipped.push(`${label(element)} inside ${label(box)} (${past}px)`);
        break;
      }
    }
  }
  // Fields of one FormTemplate row whose heights differ: a hint or a two-line label on only some of them.
  const unevenForms = [];
  for (const form of document.querySelectorAll(".form-template")) {
    const rows = {};
    for (const cell of form.children) {
      if (cell.classList.contains("form-template__submit") || !visible(cell)) continue;
      const box = cell.getBoundingClientRect();
      (rows[Math.round(box.top)] ??= []).push({ height: box.height, name: cell.querySelector("label")?.textContent.replace(/\*\s*$/, "").trim() || label(cell) });
    }
    for (const cells of Object.values(rows)) {
      const [low, high] = [cells.reduce((a, b) => a.height <= b.height ? a : b), cells.reduce((a, b) => a.height >= b.height ? a : b)];
      if (high.height - low.height > formRowSlackPx) unevenForms.push({ taller: high.name, shorter: low.name, px: Math.round(high.height - low.height) });
    }
  }
  // Cards side by side whose titles start at different depths: a shorter text pushed down (space-between,
  // margin-top: auto). Each title is measured from its own card's top, so a card off the grid is reported once, below.
  const misalignedTitles = [];
  for (const list of document.body.querySelectorAll("*")) {
    if (misalignedTitles.length === 5 || list.children.length < 2) continue;
    const rows = {};
    for (const item of list.children) {
      const title = item.querySelector("h2, h3, h4, h5, h6");
      if (!title || !visible(item) || !visible(title)) continue;
      const box = item.getBoundingClientRect();
      (rows[`${Math.round(box.top)} ${label(item)} ${Math.round(box.width)}`] ??= []).push({
        title: title.textContent.trim().replace(/\s+/g, " ").slice(0, 40), depth: title.getBoundingClientRect().top - box.top,
      });
    }
    for (const cards of Object.values(rows)) {
      const [high, low] = [cards.reduce((a, b) => a.depth <= b.depth ? a : b), cards.reduce((a, b) => a.depth >= b.depth ? a : b)];
      if (low.depth - high.depth > alignSlackPx) misalignedTitles.push({ lower: low.title, higher: high.title, px: Math.round(low.depth - high.depth) });
    }
  }
  // Cards of one list off its grid: a staircase, a zig-zag or a centered last row. Cards overlapping the first of a row
  // share it; every card should start on a column line of the fullest row. Decoration (aria-hidden, no text) is free.
  const offGridCards = [];
  for (const list of document.body.querySelectorAll("*")) {
    if (offGridCards.length === 5 || list.children.length < 3 || list.closest("[aria-hidden=true]")) continue;
    const cards = [...list.children].filter((item) => visible(item) && item.textContent.trim())
      .map((item) => ({ item, box: item.getBoundingClientRect() }))
      .filter(({ box }) => box.width >= cardMinPx && box.height >= cardMinPx);
    if (cards.length < 3 || new Set(cards.map(({ item }) => label(item))).size > 1) continue;
    const rows = [];
    for (const card of cards.toSorted((a, b) => a.box.top - b.box.top)) {
      const row = rows.at(-1);
      if (row && card.box.top < row[0].box.bottom - alignSlackPx) row.push(card);
      else rows.push([card]);
    }
    const fullest = rows.reduce((a, b) => b.length > a.length ? b : a);
    if (rows.length < 2 || fullest.length < 2) continue;
    const off = cards.map(({ item, box }) => ({ item, px: Math.min(...fullest.map((column) => Math.abs(column.box.left - box.left))) }))
      .find(({ px }) => px > alignSlackPx);
    if (off) {
      const name = off.item.querySelector("h2, h3, h4, h5, h6, blockquote, p")?.textContent ?? off.item.textContent;
      offGridCards.push({ card: name.trim().replace(/\s+/g, " ").slice(0, 40) || label(off.item), px: Math.round(off.px) });
    }
  }
  // Blocks painted over the top third of a picture's painted area (object-fit: contain leaves margins), where faces
  // and heads usually are. Hit-tested on a grid with the picture scrolled into view; pinned headers are skipped.
  // ponytail: the top third stands in for "the subject's face"; the report asks the agent to look at the shot.
  const coveredPictures = [];
  const pinned = (element) => {
    for (let node = element; node; node = node.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(node).position)) return true;
    return false;
  };
  const offset = (value, free) => value.endsWith("%") ? free * parseFloat(value) / 100 : parseFloat(value) || 0;
  const scrolled = window.scrollY;
  for (const picture of document.querySelectorAll("img")) {
    const { width: shownWidth, height: shownHeight } = picture.getBoundingClientRect();
    if (!picture.complete || !picture.naturalWidth || shownWidth < pictureMinPx || shownHeight < pictureMinPx ||
      !visible(picture) || getComputedStyle(picture).opacity === "0") continue;
    picture.scrollIntoView({ block: "center", behavior: "instant" });
    const style = getComputedStyle(picture);
    let { left: x, top: y, width: w, height: h } = picture.getBoundingClientRect();
    if (style.objectFit === "contain") {
      const scale = Math.min(w / picture.naturalWidth, h / picture.naturalHeight);
      const [paintedWidth, paintedHeight] = [picture.naturalWidth * scale, picture.naturalHeight * scale];
      const [positionX, positionY = positionX] = style.objectPosition.split(" ");
      x += offset(positionX, w - paintedWidth);
      y += offset(positionY, h - paintedHeight);
      [w, h] = [paintedWidth, paintedHeight];
    }
    const frame = picture.closest("[role=img]") ?? picture;
    const hits = new Map();
    let points = 0;
    for (let row = 0; row < 4; row++) {
      for (let column = 0; column < 10; column++) {
        const [pointX, pointY] = [x + w * (column + 0.5) / 10, y + h / 3 * (row + 0.5) / 4];
        if (pointY < 0 || pointY > window.innerHeight) continue;
        points++;
        const hit = document.elementFromPoint(pointX, pointY);
        if (!hit || frame.contains(hit) || hit.contains(picture) || pinned(hit)) continue;
        // The block that covers it: the outermost ancestor of the hit that is not also an ancestor of the picture.
        let block = hit;
        while (block.parentElement && !block.parentElement.contains(picture)) block = block.parentElement;
        hits.set(block, (hits.get(block) ?? 0) + 1);
      }
    }
    for (const [block, count] of hits) {
      const share = Math.round(count / points * 100);
      if (share < coverSharePct) continue;
      coveredPictures.push({
        picture: frame.getAttribute("aria-label") || picture.alt || picture.src.split("/").pop().split("?")[0],
        cover: block.innerText.trim().replace(/\s+/g, " ").slice(0, 40) || label(block),
        share,
      });
    }
  }
  // Text another block is painted over: a card under the picture it should hang over, a cut-out or a card over a
  // card's lines. Each line is hit-tested at three points, in the middle half of a screen so pinned headers stay clear;
  // lines are measured after each scroll, since pictures that load on the way move what lies below them.
  // ponytail: blocks with pointer-events: none are invisible to the hit test; they are decoration more often than not.
  // A transparent picture's empty corners count as painted; an svg's do not (the hit lands on the svg itself).
  const coveredText = [];
  const paints = (element) => {
    const style = getComputedStyle(element);
    return ["IMG", "VIDEO", "CANVAS"].includes(element.tagName) || style.backgroundImage !== "none" ||
      !/^(transparent|rgba\(.*,\s*0\))$/.test(style.backgroundColor);
  };
  // The innermost painted element between the hit and the outermost block over the text, or null.
  const cover = (parent, x, y) => {
    const hit = document.elementFromPoint(x, y);
    if (!hit || parent.contains(hit) || hit.contains(parent) || pinned(hit)) return null;
    let painted = paints(hit) || Boolean(hit.ownerSVGElement) ? hit : null;
    for (let block = hit; block.parentElement && !block.parentElement.contains(parent);) {
      block = block.parentElement;
      painted ??= paints(block) ? block : null;
    }
    return painted;
  };
  const texts = [];
  const reported = new Set();
  const lines = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = lines.nextNode(); node; node = lines.nextNode()) {
    const parent = node.parentElement;
    if (node.textContent.trim().length >= 3 && parent && visible(parent) && !parent.closest(".media-placeholder")) texts.push(node);
  }
  const half = window.innerHeight / 2;
  for (let top = 0; top < root.scrollHeight && coveredText.length < 5; top += half) {
    window.scrollTo({ top, behavior: "instant" });
    const last = top + window.innerHeight >= root.scrollHeight;
    const [from, to] = [top ? half / 2 : 0, last ? window.innerHeight : half * 1.5];
    for (const node of texts) {
      if (coveredText.length === 5) break;
      if (reported.has(node)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const block = [...range.getClientRects()]
        .filter((box) => box.width >= 4 && box.height >= 4 && box.top + box.height / 2 >= from && box.top + box.height / 2 < to)
        .flatMap((box) => [0.25, 0.5, 0.75].map((share) => [box.left + box.width * share, box.top + box.height / 2]))
        .filter(([x]) => x >= 0 && x <= width)
        .reduce((found, [x, y]) => found ?? cover(node.parentElement, x, y), null);
      if (!block) continue;
      reported.add(node);
      coveredText.push({
        text: node.textContent.trim().replace(/\s+/g, " ").slice(0, 40),
        cover: block.closest("[role=img]")?.getAttribute("aria-label") || block.innerText?.trim().replace(/\s+/g, " ").slice(0, 40) || label(block),
      });
    }
    if (last) break;
  }
  const previews = { frames: document.querySelectorAll(".media-placeholder").length, loaded: document.querySelectorAll(".media-placeholder[data-loaded]").length };
  window.scrollTo({ top: scrolled, behavior: "instant" });
  // Chrome paints frames from other origins only while they are on screen, so full-page shots show them blank.
  const blankFrames = [...document.querySelectorAll("iframe[src]")]
    .filter((frame) => visible(frame) && new URL(frame.src, location.href).origin !== location.origin).length;

  let minFontPx = null;
  const runningText = {};
  const families = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim();
    const parent = node.parentElement;
    if (!text || !parent || !visible(parent)) continue;
    const style = getComputedStyle(parent);
    const size = parseFloat(style.fontSize);
    minFontPx = Math.min(minFontPx ?? size, size);
    // ponytail: running text = visible text nodes of 40+ characters; short paragraphs split by inline tags slip through.
    if (text.length >= 40) runningText[size] = (runningText[size] ?? 0) + text.length;
    families.add(firstFamily(style));
  }

  // A face that did not load measures exactly like each fallback it is stacked on.
  const context = document.createElement("canvas").getContext("2d");
  const probe = (font) => {
    context.font = `72px ${font}`;
    return context.measureText("mmmmmmmmmmlli1WQ@#").width;
  };
  const missing = [...families].filter((family) => !ignored.has(family) &&
    ["monospace", "serif"].every((fallback) => probe(`"${family}", ${fallback}`) === probe(fallback)));
  for (const face of document.fonts) if (face.status === "error") missing.push(face.family.replace(/^["']|["']$/g, ""));

  const perViewport = {};
  for (const button of document.querySelectorAll(".button--solid")) {
    if (!visible(button)) continue;
    const index = Math.floor((button.getBoundingClientRect().top + window.scrollY) / window.innerHeight);
    perViewport[index] = (perViewport[index] ?? 0) + 1;
  }

  const scope = document.querySelector("[data-design-system]") ?? root;
  return {
    overflow: root.scrollWidth > width ? { scrollWidth: root.scrollWidth, offenders } : null,
    clipped,
    unevenForms,
    misalignedTitles,
    offGridCards,
    coveredPictures,
    coveredText,
    previews,
    blankFrames,
    minFontPx,
    // The size that carries most of the running text: help text and footnotes may be smaller, the body may not.
    bodyFontPx: Number(Object.entries(runningText).sort(([, a], [, b]) => b - a)[0]?.[0] ?? NaN) || null,
    missingFonts: [...new Set(missing)],
    solidCtas: { aboveFold: perViewport[0] ?? 0, maxPerViewport: Math.max(0, ...Object.values(perViewport)) },
    theme: {
      designSystem: scope.getAttribute("data-design-system"),
      colorScheme: scope.getAttribute("data-color-scheme"),
      primary: getComputedStyle(scope).getPropertyValue("--color-primary").trim() || null,
      font: firstFamily(getComputedStyle(document.body)),
    },
  };
};

/** Waits until no MediaPlaceholder has gained or finished loading a preview for a while. */
const settlePreviews = async (page) => {
  const state = () => page.evaluate(() => [...document.querySelectorAll(".media-placeholder img")].map((image) => Number(image.complete)).join(""));
  const started = Date.now();
  let [last, quietSince] = [await state(), Date.now()];
  while (Date.now() - started < SHOT_PREVIEW_WAIT.timeoutMs && Date.now() - quietSince < SHOT_PREVIEW_WAIT.settleMs) {
    await sleep(250);
    const now = await state();
    // A photo still loading keeps the wait going too.
    if (now !== last || now.includes("0")) [last, quietSince] = [now, Date.now()];
  }
};

/** Screenshots and measures every route at every width. */
/**
 * The page's top-level blocks (header, each section, footer) in document order: the outermost match of the selector,
 * named by its label or first heading. Runs in the page.
 */
export const pageSections = ({ selector, minPx }) => {
  const blocks = [...document.querySelectorAll(selector)].filter((block) => !block.parentElement?.closest(selector));
  return blocks.map((block) => {
    const box = block.getBoundingClientRect();
    const labelledBy = block.getAttribute("aria-labelledby");
    const heading = block.querySelector("h1, h2, h3");
    const name = block.getAttribute("aria-label") || (labelledBy && document.getElementById(labelledBy)?.textContent) ||
      heading?.textContent || block.id || block.tagName.toLowerCase();
    return { name: name.replace(/\s+/g, " ").trim().slice(0, 60), top: Math.round(box.top + window.scrollY), height: Math.round(box.height) };
  }).filter(({ height }) => height >= minPx);
};

/** File name of a section's picture: "<route>-<width>-01-<name>.png". */
export const sectionFile = (route, width, index, name) =>
  `${routeSlug(route)}-${width}-${String(index + 1).padStart(2, "0")}-${routeSlug(name).slice(0, 40)}.png`;

export const shoot = async ({ chromium, executablePath, url, routes, widths, outDir, compare, frame, section, storage, previews, sections = false }) => {
  mkdirSync(outDir, { recursive: true });
  const sectionDir = path.join(outDir, "sections");
  // A round replaces the last one's sections, which may have other names.
  if (sections) {
    rmSync(sectionDir, { recursive: true, force: true });
    mkdirSync(sectionDir, { recursive: true });
  }
  const browser = await chromium.launch({ executablePath, headless: true });
  // One stored profile across runs keeps the page's localStorage: MediaPlaceholder's stock photo answers stay cached
  // for 24 hours, so every round shows the same photos and the searches stay under the service's limit.
  const context = await browser.newContext({ deviceScaleFactor: 1, ...(storage && existsSync(storage) && { storageState: storage }) });
  const pages = [];
  // --section: the block of the first route at the widest width that goes beside the reference.
  let beside = null;
  let besideCount = 0;
  try {
    for (const route of routes) {
      for (const width of widths) {
        const height = width <= SHOT_VIEWPORT.phoneMaxWidth ? SHOT_VIEWPORT.phoneHeight : SHOT_VIEWPORT.height;
        const page = await context.newPage();
        await page.setViewportSize({ width, height });
        const consoleErrors = [];
        page.on("console", (message) => {
          if (message.type() === "error") consoleErrors.push(message.text());
        });
        page.on("pageerror", (error) => consoleErrors.push(error.message));
        const response = await page.goto(new URL(route, url).href, { waitUntil: "networkidle" });
        if (response && response.status() >= 400) throw new Error(`${route} answered HTTP ${response.status()}.`);
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        if (previews) await settlePreviews(page);
        const metrics = await page.evaluate(measure, { systemFonts: SYSTEM_FONT_FAMILIES, ...SHOT_LIMITS });
        const file = path.join(outDir, `${routeSlug(route)}-${width}.png`);
        await page.screenshot({ path: file, fullPage: true });
        const widest = Boolean(section) && route === routes[0] && width === Math.max(...widths);
        const blocks = sections || widest ? await page.evaluate(pageSections, { selector: SHOT_SECTION_SELECTOR, minPx: SHOT_SECTION_MIN_PX }) : [];
        if (widest) besideCount = blocks.length;
        for (const [index, block] of blocks.entries()) {
          const chosen = widest && index === section - 1;
          if (!sections && !chosen) continue;
          if (sections) block.file = path.join(sectionDir, sectionFile(route, width, index, block.name));
          const picture = await page.screenshot({ path: block.file, fullPage: true, clip: { x: 0, y: block.top, width, height: block.height } });
          if (chosen) beside = { name: block.name, picture };
        }
        await page.close();
        pages.push({ route, width, file, consoleErrors, ...metrics, ...(sections && { sections: blocks }) });
      }
    }
    if (compare) {
      const wide = pages.find(({ width }) => width === Math.max(...widths));
      if (section && !beside) throw new Error(`--section ${section}: ${wide.route} has ${besideCount} top-level blocks at ${wide.width}px.`);
      const sheet = await context.newPage();
      await sheet.setViewportSize({ width: SHOT_COMPARE_PX * 2 + 48, height: 200 });
      const reference = frame ? await sheet.evaluate(cropPicture, { source: dataUrl(compare), frame }) : dataUrl(compare);
      const build = beside ? `data:image/png;base64,${beside.picture.toString("base64")}` : dataUrl(wide.file);
      await sheet.setContent(compareHtml(reference, build, Boolean(beside)), { waitUntil: "load" });
      wide.compare = path.join(outDir, beside ? sectionFile(wide.route, "compare", section - 1, beside.name) : `${routeSlug(wide.route)}-compare.png`);
      await sheet.screenshot({ path: wide.compare, fullPage: true });
    }
    if (storage) await context.storageState({ path: storage });
  } finally {
    await browser.close();
  }
  return pages;
};

/** Human-readable problems found in the measured pages. */
export const problems = (pages, { photos } = {}) => pages.flatMap(({
  route, width, overflow, clipped, unevenForms = [], misalignedTitles = [], offGridCards = [], coveredPictures = [], coveredText = [], previews, consoleErrors, bodyFontPx, missingFonts,
  solidCtas,
}) => {
  const at = `${route} at ${width}px`;
  return [
    overflow && `${at}: horizontal scroll (${overflow.scrollWidth}px wide) from ${overflow.offenders.join(", ") || "the page"}`,
    clipped.length && `${at}: content cut off: ${clipped.join(", ")}`,
    ...unevenForms.map(({ taller, shorter, px }) => `${at}: uneven form row: "${taller}" is ${px}px taller than "${shorter}"; ` +
      "give both fields a hint or neither, keep hints to one line, or put the long one on its own row (form-template__full)"),
    ...misalignedTitles.map(({ lower, higher, px }) => `${at}: cards side by side start their titles at different depths: "${lower}" ` +
      `sits ${px}px lower than "${higher}"; line up the icon, the title and the text across the row (no space-between or ` +
      "margin-top: auto above a title)"),
    ...offGridCards.map(({ card, px }) => `${at}: cards of one list leave its grid: "${card}" starts ${px}px off the columns ` +
      "of its fullest row; put every card on the same column lines, each row from the first column (no staircase, zig-zag, " +
      "half-card offset or centered last row)"),
    ...coveredPictures.map(({ picture, cover, share }) => `${at}: "${cover}" covers ${share}% of the top third of the picture ` +
      `"${picture}"; open the shot and move it if it hides a face, a head or the product`),
    ...coveredText.map(({ text, cover }) => `${at}: "${cover}" is painted over the text "${text}"; keep every text whole: ` +
      "move the block, or raise the card that should lie on top (position: relative and a z-index)"),
    photos && previews?.frames && !previews.loaded && `${at}: none of the ${previews.frames} MediaPlaceholders previewed a photo, ` +
      `though the project previews from ${PHOTO_SOURCES[photos.source].name}${photos.file ? ` (key in ${photos.file})` : ""}: ` +
      "restart a dev server started before the key (npx neus-ui shot --stop), and check the frames carry the props " +
      `npx neus-ui context names; a 429 in the console means more than ${PHOTO_SOURCES[photos.source].limit}`,
    consoleErrors.length && `${at}: ${consoleErrors.length} console error(s), first: ${consoleErrors[0]}`,
    bodyFontPx !== null && bodyFontPx < SHOT_LIMITS.bodyFontPx &&
      `${at}: body text at ${bodyFontPx}px (minimum ${SHOT_LIMITS.bodyFontPx}px)`,
    missingFonts.length && `${at}: fonts not loaded: ${missingFonts.join(", ")}`,
    solidCtas.maxPerViewport > SHOT_LIMITS.solidCtasPerViewport && `${at}: ${solidCtas.maxPerViewport} solid buttons in one viewport`,
  ].filter(Boolean);
});

const BACKGROUND_NOTE = "The dev script runs the server in the background, so it keeps running after neus-ui shot; " +
  "stop it with the framework's own command (Astro: npx astro dev stop).";

const formatReport = ({ url, pages, problems: found }, { managed, background }) => {
  const { theme } = pages[0];
  return [
    `Screenshots of ${url}:`,
    ...pages.map(({ file }) => `  ${file}`),
    ...pages.filter(({ compare }) => compare).map(({ compare }) => `  ${compare} (reference left, build right)`),
    ...pages.filter(({ sections }) => sections?.length).flatMap(({ route, width, sections }) => [
      `Sections of ${route} at ${width}px:`, ...sections.map(({ name, file }) => `  ${file} (${name})`),
    ]),
    `Theme: ${[theme.designSystem ?? "no data-design-system", theme.colorScheme, theme.primary && `--color-primary ${theme.primary}`, theme.font]
      .filter(Boolean).join(" · ")}`,
    found.length ? "Problems:" : "No problems found.",
    ...found.map((problem) => `  - ${problem}`),
    ...(pages.some(({ blankFrames }) => blankFrames)
      ? ["Note: iframes from other origins (maps, video) show blank in full-page shots; Chrome paints them only on screen."]
      : []),
    ...(managed ? ["The dev server keeps running for the next round; stop it with npx neus-ui shot --stop."] : []),
    ...(background ? [BACKGROUND_NOTE] : []),
  ].join("\n");
};

export const run = async (argv, root = process.cwd()) => {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      url: { type: "string" },
      compare: { type: "string" },
      frame: { type: "string" },
      section: { type: "string" },
      widths: { type: "string", default: SHOT_WIDTHS },
      browser: { type: "string" },
      timeout: { type: "string", default: SHOT_TIMEOUT_S },
      json: { type: "boolean" },
      sections: { type: "boolean" },
      stop: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  if (values.stop) {
    process.stdout.write(`${stopServer(root)}\n`);
    return 0;
  }
  const widths = values.widths.split(",").map(Number);
  if (widths.some((width) => !Number.isInteger(width) || width < 200)) throw new Error("--widths takes pixel widths such as 1440,390.");
  const timeout = Number(values.timeout);
  if (!(timeout > 0)) throw new Error("--timeout takes a number of seconds.");
  if (values.compare && !existsSync(values.compare)) throw new Error(`--compare: ${values.compare} does not exist.`);
  if (values.frame && !values.compare) throw new Error("--frame crops the --compare image; pass both.");
  const frame = values.frame && parseFrame(values.frame);
  const section = values.section && Number(values.section);
  if (values.section && !(Number.isInteger(section) && section >= 1)) throw new Error("--section takes a block's number, such as 3.");
  if (section && !values.compare) throw new Error("--section picks the block to put beside the --compare image; pass both.");

  const playwright = await loadPlaywright(root);
  const chromium = playwright?.chromium ?? playwright?.default?.chromium;
  if (!chromium) {
    process.stderr.write(`${NO_PLAYWRIGHT}\n`);
    return 2;
  }
  const executablePath = findBrowser(values.browser, chromium);
  if (!executablePath) {
    process.stderr.write(`${NO_BROWSER}\n`);
    return 2;
  }
  const server = await devServer(root, values.url, timeout * 1000);
  const preview = photoPreview(root);
  const pages = await shoot({
    chromium, executablePath, url: server.url, routes: positionals.length ? positionals : ["/"], widths,
    outDir: path.join(neusDir(root), "shots"), compare: values.compare, frame, section, storage: path.join(neusDir(root), "browser-state.json"),
    previews: preview.works, sections: values.sections,
  });
  const report = {
    url: server.url,
    browser: executablePath,
    pages: pages.map((page) => ({
      ...page, file: toPosix(path.relative(root, page.file)), ...(page.compare && { compare: toPosix(path.relative(root, page.compare)) }),
      ...(page.sections && { sections: page.sections.map((section) => ({ ...section, file: toPosix(path.relative(root, section.file)) })) }),
    })),
    problems: problems(pages, { photos: preview.works ? preview : undefined }),
  };
  process.stdout.write(`${values.json ? JSON.stringify(report, null, 2) : formatReport(report, server)}\n`);
  return 0;
};
