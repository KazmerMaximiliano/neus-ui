/* global document, getComputedStyle, Image, location, window */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import {
  INSPIRATION_BLOCKED, INSPIRATION_COLOR_COUNT, INSPIRATION_COLOR_MERGE, INSPIRATION_GALLERY_HOST, INSPIRATION_IDLE_MS,
  INSPIRATION_IMAGE_TYPES, INSPIRATION_MAX_PICTURES, INSPIRATION_MAX_SCREENS, INSPIRATION_MIN_IMAGE_PX,
  INSPIRATION_MIN_SHOWN_SHARE, INSPIRATION_PART_RATIO, INSPIRATION_SAMPLE_PX, INSPIRATION_SCROLL_WAIT_MS,
  INSPIRATION_TIMEOUT_MS, INSPIRATION_VIEWPORT,
} from "./neus.consts.mjs";
import { toPosix } from "./neus.utils.mjs";
import { dataUrl, findBrowser, loadPlaywright, NO_BROWSER, NO_PLAYWRIGHT, neusDir, routeSlug } from "./shot.mjs";

const HELP = `Usage: npx neus-ui inspire <url|file>... [options]

Captures design references into .neus/inspiration/ for the agent to read: the pictures of a
gallery entry (a Dribbble shot, a Pinterest pin, a One Page Love site), or the live site an
entry links to when its pictures show one screen (Awwwards); a whole-page 1440px screenshot of
any other page or local .html file, scrolled first so lazy content loads (with the faces and
colors it computes); or a local image. A capture taller than three screens is cut into
numbered parts (<n>-<name>.png, <n>-<name>-2.png...). Each capture gets its dominant colors,
and sheet.png shows the first part of each, numbered, on one contact sheet. Each run replaces
the previous captures; pages behind a bot check or a login are reported as blocked.

Options:
  --shuffle           Number the captures in a random order, so a search's ranking does not
                      become their order on the sheet
  --browser <path>    Chrome, Edge or Chromium executable to use
  --json              Print the report as JSON
  -h, --help          Show this help

Exit codes: 0 something captured, 1 nothing captured, 2 no browser or playwright-core.`;

/** "url", "image" or "page" (a local .html file); null when the input is none of them. */
export const inputKind = (input) => {
  if (/^https?:\/\//i.test(input)) return "url";
  if (!existsSync(input)) return null;
  const extension = path.extname(input).toLowerCase();
  if (Object.hasOwn(INSPIRATION_IMAGE_TYPES, extension)) return "image";
  return [".html", ".htm"].includes(extension) ? "page" : null;
};

export const isGallery = (url) => INSPIRATION_GALLERY_HOST.test(new URL(url).hostname);

/** A bot challenge, a login wall or an HTTP error instead of the page asked for. */
export const isBlocked = ({ status, title, url }) =>
  status >= 400 || INSPIRATION_BLOCKED.title.test(title) || INSPIRATION_BLOCKED.path.test(new URL(url).pathname);

/** A copy of the list in random order (Fisher–Yates). */
export const shuffled = (list, random = Math.random) => {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
};

const hex = (rgb) => `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

/** The most common colors of RGBA pixels with their share of the opaque area, largest first. */
export const dominantColors = (pixels, count = INSPIRATION_COLOR_COUNT) => {
  // ponytail: 4-bit buckets merged by distance, not k-means; enough to name a ground, an ink and an accent.
  const buckets = new Map();
  let total = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] < 128) continue;
    const [red, green, blue] = [pixels[index], pixels[index + 1], pixels[index + 2]];
    const key = ((red >> 4) << 8) | ((green >> 4) << 4) | (blue >> 4);
    const bucket = buckets.get(key) ?? { size: 0, sum: [0, 0, 0] };
    bucket.size += 1;
    bucket.sum = [bucket.sum[0] + red, bucket.sum[1] + green, bucket.sum[2] + blue];
    buckets.set(key, bucket);
    total += 1;
  }
  const colors = [];
  for (const { size, sum } of [...buckets.values()].sort((a, b) => b.size - a.size)) {
    const rgb = sum.map((value) => value / size);
    const near = colors.find((color) => Math.hypot(...color.rgb.map((value, channel) => value - rgb[channel])) < INSPIRATION_COLOR_MERGE);
    if (near) near.size += size;
    else colors.push({ rgb, size });
  }
  return colors.sort((a, b) => b.size - a.size).slice(0, count)
    .map(({ rgb, size }) => ({ hex: hex(rgb), share: Math.round((size / total) * 100) }));
};

/**
 * In the page: the entry's own pictures in page order (shown wide, not thumbnails of other work),
 * else its og:image; and the live site a "Visit" link points to, if any.
 */
export const entryPictures = ({ minPx, minShownShare, max }) => {
  const sources = [...document.images]
    .filter((image) => image.complete && Math.min(image.naturalWidth, image.naturalHeight) >= minPx &&
      image.getBoundingClientRect().width >= window.innerWidth * minShownShare)
    .map((image) => image.currentSrc || image.src);
  const og = document.querySelector('meta[property="og:image"]')?.content;
  const visit = [...document.querySelectorAll("a[href^='http']")]
    .find((link) => /\bvisit\b/i.test(link.textContent) && new URL(link.href).hostname !== location.hostname);
  return { pictures: [...new Set(sources)].slice(0, max).concat(sources.length || !og ? [] : [og]), site: visit?.href ?? null };
};

/** In the page: scrolls down a screen at a time so lazy pictures and reveal animations load, then back up. */
export const scrollThrough = async ({ screens, waitMs }) => {
  for (let screen = 1; screen < screens && screen * window.innerHeight < document.documentElement.scrollHeight; screen++) {
    window.scrollTo({ top: screen * window.innerHeight, behavior: "instant" });
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  window.scrollTo({ top: 0, behavior: "instant" });
  return document.documentElement.scrollHeight;
};

/** In the page: the computed ground, ink, faces and first button, as the browser resolved them. */
export const readStyles = () => {
  const read = (selector, properties) => {
    const element = document.querySelector(selector);
    if (!element) return null;
    const style = getComputedStyle(element);
    return Object.fromEntries(properties.map((property) => [property, style.getPropertyValue(property)]));
  };
  // Fully or almost transparent (alpha under 0.1), so the color seen is whatever lies behind.
  const transparent = (color) => !color || color === "transparent" || /^rgba\(.*,\s*0(\.0\d*)?\)$/.test(color);
  // The first filled button is the call to action; menu toggles and icon buttons are transparent.
  const button = [...document.querySelectorAll("button, [role=button], a[class*=button i], a[class*=btn i]")]
    .find((element) => !transparent(getComputedStyle(element).backgroundColor));
  const body = read("body", ["background-color", "color", "font-family"]);
  const ground = transparent(body["background-color"]) ? read("html", ["background-color"])["background-color"] : body["background-color"];
  return {
    body: { ...body, "background-color": ground },
    heading: read("h1, h2", ["font-family", "font-weight", "font-size", "letter-spacing", "text-transform", "color"]),
    button: button && Object.fromEntries(["background-color", "color", "border-radius", "font-family", "text-transform"]
      .map((property) => [property, getComputedStyle(button).getPropertyValue(property)])),
  };
};

const extensionFor = (type, url) =>
  Object.entries(INSPIRATION_IMAGE_TYPES).find(([, mime]) => type?.startsWith(mime))?.[0]
    ?? (Object.hasOwn(INSPIRATION_IMAGE_TYPES, path.extname(new URL(url).pathname)) ? path.extname(new URL(url).pathname) : ".jpg");

const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

/** The numbered contact sheet: the first part of every capture with its colors, in three columns. */
export const sheetHtml = (captures) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; padding: 16px; background: #f4f4f5; color: #18181b; font: 400 13px/1.3 system-ui, sans-serif; }
  main { display: grid; grid-template-columns: repeat(3, 440px); align-items: start; gap: 16px; }
  figure { margin: 0; overflow: hidden; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px #0003; }
  img { display: block; width: 440px; height: auto; max-height: 560px; object-fit: cover; object-position: top; background: #e4e4e7; }
  figcaption { display: flex; gap: 6px; align-items: center; padding: 8px; }
  b { font-size: 22px; } span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  i { width: 16px; height: 16px; border-radius: 3px; outline: 1px solid #0002; }
</style></head><body><main>${captures.filter(({ file }) => file).map(({ n, title, file, parts = [], colors = [] }) =>
  `<figure><img src="${dataUrl(file)}"><figcaption><b>${n}</b><span>${escapeHtml(title)}${
    parts.length > 1 ? ` · ${parts.length} parts` : ""}</span>${
    colors.map(({ hex: color }) => `<i style="background:${color}"></i>`).join("")}</figcaption></figure>`).join("")}</main></body></html>`;

/** A whole page, scrolled first so lazy content loads, with the styles the browser computed. */
const capturePage = async (page) => {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const { width, height } = INSPIRATION_VIEWPORT;
  const pageHeight = await page.evaluate(scrollThrough, { screens: INSPIRATION_MAX_SCREENS, waitMs: INSPIRATION_SCROLL_WAIT_MS });
  await page.waitForLoadState("networkidle", { timeout: INSPIRATION_IDLE_MS }).catch(() => {});
  const styles = await page.evaluate(readStyles);
  const shot = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width, height: Math.min(pageHeight, height * INSPIRATION_MAX_SCREENS) } });
  return { pictures: [{ body: shot, extension: ".png" }], styles };
};

/** One input as pictures in memory (a page's screenshot, a gallery entry's pictures, a file), or why there are none. */
const capture = async (context, input, n) => {
  const kind = inputKind(input);
  if (kind === "image") {
    return { n, input, title: path.basename(input), pictures: [{ body: readFileSync(input), extension: path.extname(input).toLowerCase() }] };
  }
  const url = kind === "url" ? input : pathToFileURL(path.resolve(input)).href;
  const page = await context.newPage();
  try {
    const response = await page.goto(url, { waitUntil: "load", timeout: INSPIRATION_TIMEOUT_MS });
    await page.waitForLoadState("networkidle", { timeout: INSPIRATION_IDLE_MS }).catch(() => {});
    const gallery = kind === "url" && isGallery(url);
    if (gallery) {
      // A bot check answers first and reloads into the entry; its og:image marks the real page.
      await page.waitForSelector('meta[property="og:image"]', { state: "attached", timeout: INSPIRATION_TIMEOUT_MS }).catch(() => {});
      await page.waitForLoadState("load");
    }
    const title = (await page.title()) || input;
    const status = response?.status() ?? 200;
    if (kind === "url" && isBlocked({ status, title, url: page.url() })) return { n, input, title, blocked: status >= 400 ? `HTTP ${status}` : title };
    const type = response?.headers()["content-type"];
    if (type?.startsWith("image/")) return { n, input, title: path.basename(new URL(url).pathname), pictures: [{ body: await response.body(), extension: extensionFor(type, url) }] };
    if (!gallery) return { n, input, title, ...await capturePage(page) };

    await page.evaluate(scrollThrough, { screens: INSPIRATION_MAX_SCREENS, waitMs: INSPIRATION_SCROLL_WAIT_MS });
    const entry = await page.evaluate(entryPictures, { minPx: INSPIRATION_MIN_IMAGE_PX, minShownShare: INSPIRATION_MIN_SHOWN_SHARE, max: INSPIRATION_MAX_PICTURES });
    const pictures = [];
    for (const source of entry.pictures) {
      const picture = await context.request.get(source, { headers: { referer: url }, timeout: INSPIRATION_TIMEOUT_MS });
      if (picture.ok()) pictures.push({ body: await picture.body(), extension: extensionFor(picture.headers()["content-type"], source) });
    }
    // An entry that shows one screen of a live site (Awwwards) is captured from the site itself.
    if (entry.site && (await tallestShare(context, pictures)) < 1) {
      const site = await page.goto(entry.site, { waitUntil: "load", timeout: INSPIRATION_TIMEOUT_MS }).catch(() => null);
      await page.waitForLoadState("networkidle", { timeout: INSPIRATION_IDLE_MS }).catch(() => {});
      if (site?.ok() && !isBlocked({ status: site.status(), title: await page.title(), url: page.url() })) {
        return { n, input, title, site: entry.site, ...await capturePage(page) };
      }
    }
    return pictures.length ? { n, input, title, pictures } : { n, input, title, error: "no picture found on the page" };
  } finally {
    await page.close();
  }
};

/** In the page: a picture's height over its width. */
const pictureShape = async (source) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image.naturalHeight / image.naturalWidth;
};

const tallestShare = async (context, pictures) => {
  if (!pictures.length) return 0;
  const page = await context.newPage();
  try {
    const shapes = [];
    for (const { body, extension } of pictures) shapes.push(await page.evaluate(pictureShape, bufferUrl(body, extension)).catch(() => 0));
    return Math.max(...shapes);
  } finally {
    await page.close();
  }
};

const bufferUrl = (body, extension) => `data:${INSPIRATION_IMAGE_TYPES[extension] ?? "image/png"};base64,${body.toString("base64")}`;

/** In the page: RGBA pixels of a picture scaled so its longer side has `size` pixels. */
const samplePixels = async ({ source, size }) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return [...context.getImageData(0, 0, canvas.width, canvas.height).data];
};

/** Part heights for a picture: one part, or equal parts no taller than width × ratio. */
export const partHeights = (width, height, ratio = INSPIRATION_PART_RATIO) => {
  const count = Math.ceil(height / (width * ratio));
  if (count <= 1) return [height];
  const part = Math.ceil(height / count);
  return Array.from({ length: count }, (_, index) => Math.min(part, height - index * part));
};

/** In the page: a picture cut into horizontal parts of the given heights, as data URLs. */
const cutPicture = async ({ source, heights, type }) => {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  let top = 0;
  return heights.map((height) => {
    canvas.width = image.naturalWidth;
    canvas.height = height;
    context.drawImage(image, 0, top, image.naturalWidth, height, 0, 0, image.naturalWidth, height);
    top += height;
    return canvas.toDataURL(type, 0.9);
  });
};

/** Writes a capture's pictures as <n>-<name>[-k].<ext>, cutting tall ones into parts and others to PNG or JPEG. */
const writeParts = async (sheet, { pictures }, base) => {
  const files = [];
  for (const { body, extension } of pictures) {
    const source = bufferUrl(body, extension);
    const [width, height] = await sheet.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, source).catch(() => [0, 0]);
    const heights = width ? partHeights(width, height) : [height];
    const jpeg = [".jpg", ".jpeg"].includes(extension);
    // WebP, AVIF and GIF pictures become PNG, a format every image reader opens.
    const parts = heights.length > 1 || !(jpeg || extension === ".png")
      ? (await sheet.evaluate(cutPicture, { source, heights, type: jpeg ? "image/jpeg" : "image/png" }))
        .map((url) => ({ body: Buffer.from(url.split(",")[1], "base64"), extension: jpeg ? ".jpg" : ".png" }))
      : [{ body, extension }];
    for (const part of parts) {
      const file = `${base}${files.length ? `-${files.length + 1}` : ""}${part.extension}`;
      writeFileSync(file, part.body);
      files.push(file);
    }
  }
  return files;
};

/** Captures every input, counts its colors and writes its parts and the contact sheet into outDir. */
export const inspire = async ({ chromium, executablePath, inputs, outDir }) => {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath, headless: true });
  const captures = [];
  try {
    const context = await browser.newContext({ viewport: INSPIRATION_VIEWPORT, deviceScaleFactor: 1 });
    const sheet = await context.newPage();
    for (const [index, input] of inputs.entries()) {
      const item = await capture(context, input, index + 1).catch((error) =>
        // Chrome refuses some error answers (an empty 403) before the page exists.
        (/ERR_HTTP_RESPONSE_CODE_FAILURE/.test(error.message)
          ? { n: index + 1, input, blocked: "HTTP error" }
          : { n: index + 1, input, error: error.message.split("\n")[0] }));
      const { pictures, ...result } = item;
      if (pictures?.length) {
        const kind = inputKind(input);
        const name = routeSlug(kind === "url" ? new URL(input).hostname.replace(/^www\./, "") : path.parse(input).name);
        // Data URLs, so the canvas stays readable whatever the picture's origin.
        result.colors = dominantColors(await sheet.evaluate(samplePixels, {
          source: bufferUrl(pictures[0].body, pictures[0].extension), size: INSPIRATION_SAMPLE_PX,
        }).catch(() => []));
        const files = await writeParts(sheet, item, path.join(outDir, `${result.n}-${name}`));
        result.file = files[0];
        if (files.length > 1) result.parts = files;
      }
      captures.push(result);
    }
    if (captures.some(({ file }) => file)) {
      await sheet.setContent(sheetHtml(captures), { waitUntil: "load" });
      await sheet.screenshot({ path: path.join(outDir, "sheet.png"), fullPage: true });
    }
  } finally {
    await browser.close();
  }
  return captures;
};

const face = (family) => family.split(",")[0].replaceAll('"', "");

const describeStyles = ({ body, heading, button }) => [
  heading && `heading ${face(heading["font-family"])} ${heading["font-weight"]} ${heading["font-size"]}` +
    `${heading["letter-spacing"] === "normal" ? "" : ` tracking ${heading["letter-spacing"]}`}` +
    `${heading["text-transform"] === "none" ? "" : ` ${heading["text-transform"]}`} in ${heading.color}`,
  `body ${face(body["font-family"])} in ${body.color} on ${body["background-color"]}`,
  button && `button ${button["background-color"]} with ${button.color}, radius ${button["border-radius"]}`,
].filter(Boolean).join("; ");

const formatReport = ({ sheet, captures }) => [
  sheet ? `Contact sheet: ${sheet}` : "Nothing captured.",
  ...captures.flatMap(({ n, input, site, title, file, parts, colors, styles, blocked, error }) => blocked || error
    ? [`${n}. ${input}: ${blocked ? `blocked (${blocked})` : error}`]
    : [
      `${n}. ${title}`,
      `   ${input}${site ? ` → live site ${site}` : ""}`,
      `   ${file} · ${colors.map(({ hex: color, share }) => `${color} ${share}%`).join(" · ")}`,
      ...(parts ? [`   Parts, top to bottom: ${parts.join(", ")}`] : []),
      ...(styles ? [`   Computed: ${describeStyles(styles)}`] : []),
    ]),
].join("\n");

export const run = async (argv, root = process.cwd()) => {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      browser: { type: "string" }, shuffle: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  if (!positionals.length) throw new Error("Pass one or more URLs, images or .html files (npx neus-ui inspire --help).");
  const unknown = positionals.filter((input) => !inputKind(input));
  if (unknown.length) throw new Error(`Not a URL, an image or an .html file: ${unknown.join(", ")}.`);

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
  const outDir = path.join(neusDir(root), "inspiration");
  rmSync(outDir, { recursive: true, force: true });
  const captures = await inspire({ chromium, executablePath, inputs: values.shuffle ? shuffled(positionals) : positionals, outDir });
  const relative = (file) => toPosix(path.relative(root, file));
  const captured = captures.some(({ file }) => file);
  const report = {
    sheet: captured ? relative(path.join(outDir, "sheet.png")) : null,
    captures: captures.map((item) => (item.file
      ? { ...item, file: relative(item.file), ...(item.parts && { parts: item.parts.map(relative) }) }
      : item)),
  };
  if (captured) writeFileSync(path.join(outDir, "index.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${values.json ? JSON.stringify(report, null, 2) : formatReport(report)}\n`);
  return captured ? 0 : 1;
};
