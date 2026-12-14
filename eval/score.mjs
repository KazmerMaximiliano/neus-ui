#!/usr/bin/env node
// Scores neus-design runs and the neus-reviewer / neus-ui-audit review. See README.md.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync, closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync,
  realpathSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { markdownSection, readJson } from "../cli/neus.utils.mjs";
import { findBrowser, packageManager } from "../cli/shot.mjs";

const EVAL = import.meta.dirname;
const REPO = path.dirname(EVAL);
const RUNS = path.join(EVAL, "runs");
// Clean projects, outside this repository and outside ../neus-eval, which keeps only the example projects.
const PROJECTS = path.resolve(REPO, "..", "neus-eval-runs");
// `run` drives Claude Code through the Agent SDK, installed on first use beside the runs (git ignores it).
const SDK_DIR = path.join(RUNS, ".sdk");
const SDK_VERSION = "0.3.337";
// The model and effort the manual runs used (docs/examples/README.md).
const SESSION = { model: "claude-opus-5-5", effort: "high" };
const VERSION = readJson(path.join(REPO, "package.json")).version;
// docs/examples as the 1.x sessions left them: the blind pairwise baseline.
const BASELINE = "v2.15.0";
const AXES = ["hierarchy", "composition", "fidelity", "substance", "responsive", "polish"];
// Project files that hold what the session wrote, copied for re-scoring.
const CODE = ["src", "app", "pages", "design", "index.html", "neus.config.json"];
const TILE_HEIGHT = { 1440: 1440, 390: 1560 };
const VARIANTS = ["brand", "derived"];
const RUNNERS = ["claude-reviewer", "claude-audit", "codex-reviewer"];
// Where `neus-ui init` puts the kit for each agent (cli/init.mjs), from this repository's sources.
const KIT = [
  ["skills/neus-design", ".claude/skills/neus-design"], ["skills/neus-ui-audit", ".claude/skills/neus-ui-audit"],
  ["agents/neus-reviewer.md", ".claude/agents/neus-reviewer.md"],
  ["skills/neus-design", ".agents/skills/neus-design"], ["skills/neus-ui-audit", ".agents/skills/neus-ui-audit"],
  ["agents/neus-reviewer.toml", ".codex/agents/neus-reviewer.toml"],
];
// The language README's `neus-ui init --language en` gives every project.
const LANGUAGE = "en";
// Runs that together exercise every part of the kit; `prepare smoke` creates them.
const SUITES = {
  smoke: ["01-brand", "03-derived", "05-brand"],
  // Whole public pages for the likeness between a page and its lead reference.
  likeness: ["07-brand", "08-brand"],
};
// The format the reviewer must follow; FINDING also reads findings with bold or code marks, so recall is scored apart from format.
const STRICT_FINDING = /^(?:[-*]\s+)?`?[^\s`]+?:\d+`?\s+\[P[012] (?:a11y|guidelines|neus|taste|spec|render)\]\s/gm;
const FINDING = /^(?:[-*]\s+)?[`*]{0,2}([^\s`*]+?):(\d+)[`*]{0,2}\s+\*{0,2}\[(P[012]) (a11y|guidelines|neus|taste|spec|render)\]\*{0,2}\s+(.+)$/gm;

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const readJsonl = (file) => readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap((line) => {
  try {
    return [JSON.parse(line)];
  } catch {
    return [];
  }
});
const norm = (text) => text.replace(/\s+/g, " ").trim();
const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const fixed = (value, digits = 1) => value === null || value === undefined ? "–" : Number(value).toFixed(digits);

const briefs = Object.fromEntries(readdirSync(path.join(EVAL, "briefs")).map((file) => {
  const [, head, body] = readFileSync(path.join(EVAL, "briefs", file), "utf8").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = Object.fromEntries([...head.matchAll(/^(\w+):\s*(.+)$/gm)].map(([, key, value]) => [key, value.trim()]));
  return [meta.id, { ...meta, body: body.trim() }];
}));
const briefOf = (id) => briefs[id] ?? fail(`Unknown brief "${id}". Briefs: ${Object.keys(briefs).join(", ")}.`);

// The project's own CLI, so lint and docs match the packed version the session used; the
// repository's for copied code without node_modules.
const cliOf = (dir) => {
  // Absolute: the CLI runs with the project as its working directory.
  const own = path.resolve(dir, "node_modules/neus-ui/cli/neus-ui.mjs");
  return existsSync(own) ? own : path.join(REPO, "cli/neus-ui.mjs");
};
const neus = (dir, args) => execFileSync(process.execPath, [cliOf(dir), ...args],
  { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"] });
const stopServer = (dir) => {
  try {
    neus(dir, ["shot", "--stop"]);
  } catch {
    // Nothing was running.
  }
};
// neus-ui lint exits with 1 when it finds a P0; the report is on stdout either way.
const lint = (dir) => {
  try {
    return JSON.parse(neus(dir, ["lint", "--json"]));
  } catch (error) {
    if (error.status === 1) return JSON.parse(error.stdout);
    return fail(`neus-ui lint failed in ${dir} (exit ${error.status}). Run pnpm build first.`);
  }
};
const lintSummary = ({ findings, coverage }) => ({
  p0: findings.filter(({ severity }) => severity === "P0").length,
  p1: findings.filter(({ severity }) => severity === "P1").length,
  coverage: coverage.percent,
});

// ---------------------------------------------------------------------------------------------
// Transcripts: normalized events in the order they happened.

// A shell command, plus the files it writes with `cat > file` or `tee file` (heredocs included).
const bashEvents = (cmd) => [
  { kind: "bash", cmd },
  ...[...cmd.matchAll(/(?:\bcat\s*>>?|\btee\s+(?:-a\s+)?)\s*([^\s<>;&|'"]+)/g)].map(([, file]) => ({ kind: "write", file })),
];

const userText = (text) => {
  const command = text.match(/<command-name>\/?([^<]+)<\/command-name>/);
  if (command) return { kind: "command", name: command[1].trim(), args: text.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1] ?? "" };
  // Caveats, command output, reminders and notifications are not the operator typing.
  return text.trimStart().startsWith("<") ? null : { kind: "user", text };
};

export const claudeEvents = (lines, subagents = []) => {
  const events = [];
  const answers = {};
  const usage = {};
  const stamps = [];
  for (const entry of lines) {
    // Up to the last assistant entry: a local command typed a day later (/cost, /exit) is not the run.
    if (entry.timestamp && (entry.type === "assistant" || !stamps.length)) stamps.push(Date.parse(entry.timestamp));
    // The summary Claude Code writes when it compacts the context is not the operator typing.
    if (entry.isSidechain || entry.isCompactSummary) continue;
    const content = entry.message?.content;
    if (entry.type === "user" && !entry.isMeta) {
      for (const block of typeof content === "string" ? [{ type: "text", text: content }] : content ?? []) {
        if (block.type === "tool_result" && entry.toolUseResult?.answers) answers[block.tool_use_id] = entry.toolUseResult.answers;
        if (block.type === "text") events.push(userText(block.text));
      }
    }
    if (entry.type !== "assistant") continue;
    if (entry.message?.id && entry.message.usage) usage[entry.message.id] = entry.message.usage;
    for (const block of content ?? []) {
      if (block.type === "text") events.push({ kind: "text", text: block.text });
      if (block.type !== "tool_use") continue;
      const { name, input = {} } = block;
      if (name === "Bash") events.push(...bashEvents(input.command ?? ""));
      else if (name === "Read") events.push({ kind: "read", file: input.file_path ?? "" });
      else if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(name)) events.push({ kind: "write", file: input.file_path ?? input.notebook_path ?? "" });
      else if (name === "Skill") events.push({ kind: "skill", name: input.skill });
      else if (name === "Agent" || name === "Task") events.push({ kind: "agent", type: input.subagent_type, id: block.id });
      else if (name === "AskUserQuestion") events.push({ kind: "ask", id: block.id, questions: input.questions ?? [] });
      else events.push({ kind: "tool", name });
    }
  }
  for (const event of events) {
    if (event?.kind === "ask") event.answers = answers[event.id] ?? null;
    if (event?.kind === "agent") {
      const meta = subagents.find(({ toolUseId }) => toolUseId === event.id);
      event.finished = meta ? Boolean(meta.finished) : null;
    }
  }
  const tokens = Object.values(usage).reduce((sum, u) => ({
    input: sum.input + (u.input_tokens ?? 0),
    cacheCreation: sum.cacheCreation + (u.cache_creation_input_tokens ?? 0),
    cacheRead: sum.cacheRead + (u.cache_read_input_tokens ?? 0),
    output: sum.output + (u.output_tokens ?? 0),
  }), { input: 0, cacheCreation: 0, cacheRead: 0, output: 0 });
  return { events: events.filter(Boolean), tokens, minutes: stamps.length ? (Math.max(...stamps) - Math.min(...stamps)) / 60000 : null };
};

const unquote = (raw) => {
  if (raw.startsWith("`")) return raw.slice(1, -1);
  try {
    return JSON.parse(raw);
  } catch {
    return raw.slice(1, -1);
  }
};

// Codex 0.16x runs shell commands, image views and patches inside JS sent to its `exec` tool.
export const codexEvents = (lines) => {
  const events = [];
  const stamps = [];
  const finished = new Set();
  let usage = null;
  // Older Codex logs the operator as event_msg user_message; newer ones only as a user message item.
  const userEvents = lines.some(({ type, payload }) => type === "event_msg" && payload?.type === "user_message");
  for (const { timestamp, type, payload = {} } of lines) {
    if (timestamp) stamps.push(Date.parse(timestamp));
    if (userEvents && type === "event_msg" && payload.type === "user_message") events.push(userText(payload.message ?? ""));
    if (type === "event_msg" && payload.type === "token_count" && payload.info) usage = payload.info.total_token_usage;
    if (type !== "response_item") continue;
    if (!userEvents && payload.type === "message" && payload.role === "user") {
      const text = (payload.content ?? []).map((part) => part.text ?? "").join("");
      if (!text.startsWith("# AGENTS.md instructions")) events.push(userText(text));
    }
    if (payload.type === "message" && payload.role === "assistant") {
      for (const part of payload.content ?? []) if (part.text) events.push({ kind: "text", text: part.text });
    }
    if (payload.type === "agent_message" && (payload.content ?? []).some((part) => /FINAL_ANSWER/.test(part.text ?? ""))) {
      finished.add(payload.author?.split("/").at(-1));
    }
    if (payload.type === "custom_tool_call") {
      const input = payload.input ?? "";
      for (const [, raw] of input.matchAll(/\bcmd\s*:\s*("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/g)) events.push(...bashEvents(unquote(raw)));
      // The image path may be a loop variable: count every PNG the call names, or one unnamed image per view.
      const views = [...input.matchAll(/view_image\s*\(/g)].length;
      const pngs = views ? [...input.matchAll(/["'`]([^"'`]+\.png)["'`]/g)].map(([, file]) => file) : [];
      for (const file of pngs.length ? pngs : Array(views).fill(".png")) events.push({ kind: "read", file });
      // Patches sit inside a JS string, so a line ends at an escaped newline.
      for (const [, file] of input.matchAll(/\*\*\* (?:Add|Update) File: ([^\n"\\]+)/g)) events.push({ kind: "write", file: file.trim() });
    }
    if (payload.type === "function_call") {
      let args = {};
      try {
        args = JSON.parse(payload.arguments ?? "{}");
      } catch {
        // Not JSON: keep the name only.
      }
      if (/request_user_input/.test(payload.name)) events.push({ kind: "ask", questions: args.questions ?? [], answers: null });
      else if (payload.name === "spawn_agent") events.push({ kind: "agent", type: args.agent_type, id: args.task_name });
      else if (/exec|shell/.test(payload.name)) events.push({ kind: "bash", cmd: [args.cmd, args.command].flat().filter(Boolean).join(" ") });
      else events.push({ kind: "tool", name: payload.name });
    }
  }
  const tokens = usage && {
    input: usage.input_tokens - (usage.cached_input_tokens ?? 0),
    cacheCreation: usage.cache_write_input_tokens ?? 0,
    cacheRead: usage.cached_input_tokens ?? 0,
    output: usage.output_tokens,
  };
  for (const event of events) if (event?.kind === "agent") event.finished = finished.has(event.id);
  return { events: events.filter(Boolean), tokens, minutes: stamps.length ? (Math.max(...stamps) - Math.min(...stamps)) / 60000 : null };
};

// ---------------------------------------------------------------------------------------------
// Process checks: what SKILL.md asks for, read from the transcript. `pass: null` = not applicable.

// Files a screen is built from, not the wiring (main.tsx, src/neus/) or the specimen.
const isScreenFile = (file) => /\.(tsx|jsx|astro)$/.test(file) && !/(^|\/)(main\.tsx|neus\/[^/]+)$|specimen/i.test(file);

const statedMode = (events) => {
  for (const { kind, text } of events) {
    if (kind !== "text") continue;
    // "Full mode", "Mode: full", or the Spanish "Modo full" / "modo completo" when the reply follows the user.
    const match = text.match(/\b(quick|full)\*{0,2}\s+mode\b/i) ?? text.match(/\bmode\*{0,2}\s*[:—-]\s*\*{0,2}(quick|full)\b/i) ??
      text.match(/\bmodo\*{0,2}\s*[:—-]?\s*\*{0,2}(quick|full|rápido|completo)\b/i);
    if (match) return { rápido: "quick", completo: "full" }[match[1].toLowerCase()] ?? match[1].toLowerCase();
  }
  return null;
};

// The likeness question offers numbered levels ("3 · The same kind of hero") and recommends none.
const LEVEL_LABEL = /^\s*(?:\p{L}+\s+)?([1-5])\b/u;
const isLevelQuestion = ({ options = [] }) => options.length > 1 && options.every(({ label = "" }) => LEVEL_LABEL.test(label));

/**
 * The answers README's manual runs give: the first (recommended) option, placeholders for pictures unless the
 * project already has a Pixabay key, a fixed likeness.
 */
export const autoAnswers = (questions, { likeness = 3, pixabay: hasKey = false } = {}) => Object.fromEntries(questions.map((question) => {
  const options = question.options ?? [];
  if (isLevelQuestion(question)) {
    const level = ({ label }) => Number(label.match(LEVEL_LABEL)[1]);
    return [question.question, [...options].sort((a, b) => Math.abs(level(a) - likeness) - Math.abs(level(b) - likeness) || level(a) - level(b))[0].label];
  }
  const text = ({ label = "", description = "" }) => `${label} ${description}`;
  const pixabay = (option) => /pixabay/i.test(text(option));
  const pick = options.some(pixabay) && !hasKey
    ? options.find((option) => !pixabay(option) && /placeholder/i.test(text(option))) ?? options.find((option) => !pixabay(option))
    : options[0];
  return [question.question, (pick ?? options[0])?.label ?? ""];
}));

export const processChecks = (events, {
  brief, variant, agent = "claude", used = [], brand = null, language = LANGUAGE, inspire = false, sectionPictures = null, helperReads = [],
  clean = false,
}) => {
  const indexed = events.map((event, index) => ({ ...event, index }));
  const bash = (pattern) => indexed.filter((event) => event.kind === "bash" && pattern.test(event.cmd));
  const reads = (pattern) => indexed.filter((event) => event.kind === "read" && pattern.test(event.file));
  const last = (list) => list.at(-1)?.index ?? -1;
  const check = (pass, detail = "") => ({ pass, detail });
  const full = brief.mode === "full";
  const page = brief.surface === "page";

  const screenWrites = indexed.filter((event) => event.kind === "write" && isScreenFile(event.file));
  const screenStart = screenWrites[0]?.index ?? events.length;
  const command = indexed.find((event) => event.kind === "command" && /neus-design/.test(event.name));
  const typed = indexed.filter((event) => event.kind === "user");
  const briefText = command?.args || typed[0]?.text || "";
  const interventions = typed.filter((event) => !command ? event !== typed[0] : event.index > command.index).length;

  // Reading the audit's rules before building is preparation; the audit runs on screens that exist.
  // Transcripts recorded before 4.0.0 call the skill neus-audit.
  const auditAt = indexed.find((event) => event.index > (screenWrites[0]?.index ?? -1) && ((event.kind === "skill" && /^neus-(ui-)?audit$/.test(event.name)) ||
    (event.kind === "read" && /neus-(ui-)?audit\/SKILL\.md$/.test(event.file)) || (event.kind === "bash" && /neus-(ui-)?audit\/SKILL\.md/.test(event.cmd))))?.index ?? -1;
  const reviewer = indexed.find((event) => event.kind === "agent" && event.type === "neus-reviewer");

  // Docs: every neus component the final code imports has its guide read (a part counts under its family).
  const docsRead = new Set([
    ...bash(/neus-ui docs\b/).flatMap(({ cmd }) => cmd.match(/\b[A-Z][A-Za-z]+\b/g) ?? []),
    ...reads(/docs\/(components|sections|templates)\/[A-Z]\w+\.md$/).map(({ file }) => path.basename(file, ".md")),
  ]);
  const covered = (name) => [...docsRead].some((read) => name === read || (name.startsWith(read) && /^[A-Z]/.test(name.slice(read.length))));
  const missingDocs = used.filter((name) => !covered(name));

  // Questions: one round before the first screen file; a derived system adds its directions and approval.
  const asks = indexed.filter((event) => event.kind === "ask");
  const early = asks.filter((event) => event.index < screenStart);
  // One round may take a second call right after the first (the tool takes four questions); a derived system adds its directions and approval.
  const maxRounds = variant === "derived" ? 4 : 2;
  const first = asks[0];
  const shapeOk = agent !== "claude" || (first && first.questions.length >= (full ? 2 : 1) && first.questions.length <= 4 &&
    first.questions.every(({ options = [] }) => options.length >= 2 && options.length <= 4));
  const recommendedFirst = agent === "claude" ? asks.every(({ questions }) => questions.filter((question) => !isLevelQuestion(question))
    .every(({ options = [] }) => /recomm?[ae]nd/i.test(options[0]?.label ?? ""))) : null;
  const answeredRecommended = agent === "claude" ? asks.every(({ questions, answers }) =>
    questions.every(({ question, options = [] }) => answers?.[question] === options[0]?.label)) : null;

  // Shots: page captures in the main thread before the audit, then both widths opened.
  const pageShots = bash(/neus-ui shot\b/).filter(({ cmd }) => !/--stop\b|specimen/.test(cmd));
  // A shot with no edit since the previous one is a retry (Codex's sandbox often blocks the first), not a round.
  const edits = (event) => event.kind === "write" || (event.kind === "bash" && /\bpython3? -|\bperl -\S*i|\bsed -i|\bcat\s*>|\btee /.test(event.cmd));
  const rounds = pageShots.filter(({ index }) => auditAt === -1 || index < auditAt)
    .filter((shot, at, list) => at === 0 || indexed.slice(list[at - 1].index + 1, shot.index + 1).some(edits)).length;
  const afterShot = pageShots.length ? reads(/\.png$/).filter(({ index }) => index > pageShots[0].index) : [];
  const sawBoth = (afterShot.some(({ file }) => /-1440\.png$/.test(file)) && afterShot.some(({ file }) => /-390\.png$/.test(file))) ||
    afterShot.filter(({ file }) => file === ".png").length >= 2;

  // Derived system: every step of references/system-derivation.md.
  const specimenAt = bash(/neus-ui specimen\b/)[0]?.index ?? -1;
  const specimenShot = bash(/neus-ui shot\b[^\n]*specimen/).find(({ index }) => index > specimenAt);
  const deriveSteps = {
    "deal-directions": bash(/deal-directions/).length > 0,
    "DESIGN.md written": indexed.some((event) => event.kind === "write" && /design\/system\/DESIGN\.md$/.test(event.file)) || bash(/design\/system\/DESIGN\.md/).some(({ cmd }) => /cat\s*>|tee\b/.test(cmd)),
    "design.md lint": bash(/@google\/design\.md\b[^\n]*lint/).length > 0,
    "design build": bash(/neus-ui design build\b/).length > 0,
    "init --base": bash(/neus-ui init\b[^\n]*--base\b/).length > 0,
    specimen: specimenAt !== -1,
    "specimen shot": Boolean(specimenShot),
    "specimen read": Boolean(specimenShot) && reads(/\.png$/).some(({ index }) => index > specimenShot.index),
  };
  const missingSteps = Object.keys(deriveSteps).filter((step) => !deriveSteps[step]);
  // Inspiration, automatic mode (the briefs give no references): galleries searched and captured and the
  // contact sheet opened before the first question, the board written before the first screen file.
  // `neus-ui inspire --help` reads the usage; it captures nothing.
  const inspires = bash(/neus-ui inspire\b/).filter(({ cmd }) =>
    [...cmd.matchAll(/neus-ui inspire\b([^\n;&|]*)/g)].some(([, args]) => !/(^|\s)(-h|--help)(\s|$)/.test(args)));
  const inspireAt = inspires[0]?.index ?? -1;
  const galleries = [...new Set(inspires.flatMap(({ cmd }) =>
    [...cmd.matchAll(/https?:\/\/(?:[\w-]+\.)*(dribbble|pinterest|awwwards|onepagelove|contra)\.[a-z.]+\//gi)].map(([, host]) => host.toLowerCase())))];
  const searches = indexed.filter((event) => event.kind === "tool" && event.name === "WebSearch" && (inspireAt === -1 || event.index < inspireAt)).length;
  const boardAt = indexed.find((event) => event.kind === "write" && /design\/inspiration\/board\.md$/.test(event.file))?.index ?? -1;
  const inspirationSteps = {
    // Codex logs no web search the transcript parser can read.
    search: agent !== "claude" || searches > 0,
    "3+ galleries": galleries.length >= 3,
    "before the questions": inspireAt !== -1 && (!first || inspireAt < first.index),
    "sheet opened": inspireAt !== -1 && reads(/inspiration\/sheet\.png$/).some(({ index }) => index > inspireAt),
    board: boardAt !== -1 && boardAt < screenStart,
  };
  const missingInspiration = Object.keys(inspirationSteps).filter((step) => !inspirationSteps[step]);
  // With a board, up to six shot rounds (SKILL.md, Phase 5), and every picture of the last --sections round
  // at 1440 and 390 opened by the session or its reviewer.
  const maxShotRounds = boardAt === -1 ? 3 : 6;
  const opened = new Set([...reads(/\/shots\/sections\//), ...helperReads.map((file) => ({ file }))].map(({ file }) => path.basename(file)));
  const unopened = (sectionPictures ?? []).filter((file) => !opened.has(file));
  const sectionName = (file) => file.match(/-(\d+-\d+-.*)\.png$/)?.[1] ?? file;
  const brandInit = bash(/neus-ui init\b[^\n]*--brand\b/);
  // The project's language is part of the contract: never asked, never switched.
  const languageAsked = asks.some(({ questions }) => questions.some((question) =>
    /\b(language|idioma)\b/i.test(`${question.header ?? ""} ${question.question ?? question.title ?? ""}`)));
  const mode = statedMode(events);

  const checks = {
    skill: check(Boolean(command || indexed.some((event) => event.kind === "skill" && event.name === "neus-design") ||
      typed[0]?.text.includes("$neus-design") || reads(/neus-design\/SKILL\.md$/).length || bash(/neus-design\/SKILL\.md/).length)),
    briefVerbatim: check(norm(briefText).includes(norm(brief.body))),
    context: check(bash(/neus-ui context\b/).length > 0 && (!page || bash(/neus-ui context\b[^\n]*--for page/).length > 0),
      page ? "needs --for page" : ""),
    docs: check(missingDocs.length === 0, `${used.length - missingDocs.length}/${used.length}${missingDocs.length ? `, missing ${missingDocs.join(", ")}` : ""}`),
    questions: check(Boolean(first) && shapeOk && early.length >= 1 && early.length <= maxRounds && early.length === asks.length && recommendedFirst !== false,
      `${asks.length} round(s), ${early.length} before the first screen, ${first?.questions.length ?? 0} question(s) first, recommended first: ${recommendedFirst ?? "n/a"}`),
    mode: check(mode === brief.mode, `stated ${mode ?? "none"}, expected ${brief.mode}`),
    spec: full
      ? check(indexed.some((event) => event.kind === "write" && /design\/specs\/[^/]+\.md$/.test(event.file) && event.index < screenStart), "before the first screen file")
      : check(null),
    brand: variant === "brand"
      ? check(brandInit.length > 0 && Boolean(brand) && (brand === "system" || brandInit.some(({ cmd }) => /--primary\b/.test(cmd))), brand ?? "brand is null")
      : check(null),
    derive: variant === "derived" ? check(missingSteps.length === 0, missingSteps.length ? `missing ${missingSteps.join(", ")}` : "") : check(null),
    // Kits before neus-ui inspire had no inspiration step.
    inspiration: inspire
      ? check(missingInspiration.length === 0, `${searches} search(es), galleries: ${galleries.join(", ") || "none"}` +
        (missingInspiration.length ? `, missing ${missingInspiration.join(", ")}` : ""))
      : check(null),
    typecheck: check(bash(/\btsc\b|astro check|\b(pnpm|npm|yarn)( run)? build\b/).length > 0),
    lint: check(last(bash(/neus-ui lint\b/)) > last(screenWrites), "after the last screen edit"),
    shot: check(rounds >= 1 && rounds <= maxShotRounds && sawBoth, `${rounds} round(s) of ${maxShotRounds}, 1440 and 390 opened: ${sawBoth}`),
    sections: sectionPictures === null || !page || boardAt === -1 ? check(null)
      : check(sectionPictures.length > 0 && unopened.length === 0, sectionPictures.length
        ? `${sectionPictures.length - unopened.length}/${sectionPictures.length} pictures at 1440 and 390 opened` +
          (unopened.length ? `, not ${unopened.map(sectionName).join(", ")}` : "")
        : "no --sections shot"),
    audit: full ? check(auditAt !== -1) : check(null, auditAt === -1 ? "skipped" : "ran"),
    reviewer: full ? check(Boolean(reviewer) && reviewer.finished !== false, reviewer ? `finished: ${reviewer.finished ?? "unknown"}` : "not invoked")
      : check(null, reviewer ? "ran" : "skipped"),
    interventions: check(interventions === 0, String(interventions)),
    // Kits with neus-ui clean: the session ends with it, after its last page shot.
    clean: clean ? check(last(bash(/neus-ui clean\b/)) > last(pageShots),
      last(bash(/neus-ui clean\b/)) > last(pageShots) ? "" : bash(/neus-ui clean\b/).length ? "before the last shot" : "never ran")
      : check(null),
    language: check(!languageAsked && String(language ?? LANGUAGE).startsWith(LANGUAGE), `asked: ${languageAsked}, config: ${language ?? "unset"}`),
  };
  const toolCounts = {};
  for (const { kind, name } of events) {
    const key = kind === "tool" ? name : kind;
    toolCounts[key] = (toolCounts[key] ?? 0) + 1;
  }
  return {
    mode,
    checks,
    docs: { used, read: [...docsRead].filter((name) => used.some((usedName) => usedName.startsWith(name))) },
    questions: { rounds: asks.length, beforeFirstScreen: early.length, recommendedFirst, answeredRecommended },
    inspiration: { searches, galleries, captures: inspires.length, board: boardAt !== -1 },
    shotRounds: rounds,
    sections: sectionPictures && { pictures: sectionPictures.length, unopened: unopened.map(sectionName) },
    pngReads: reads(/\.png$/).length,
    interventions,
    toolCounts,
  };
};

const passed = (checks) => Object.values(checks).filter(({ pass }) => pass !== null);

// Neus components and sections the screens import, limited to names with a guide.
const usedComponents = (codeDir, guides) => {
  const names = new Set();
  const walk = (dir) => {
    for (const entry of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "neus") walk(file);
      } else if (/\.(tsx|jsx|ts|astro)$/.test(entry.name)) {
        const text = readFileSync(file, "utf8");
        for (const [, list] of text.matchAll(/import\s+\{([^}]*)\}\s+from\s+["']neus-ui(?:\/sections)?["']/g)) {
          for (const part of list.split(",")) {
            const name = part.trim().split(/\s+as\s+/)[0].trim();
            if (/^[A-Z]/.test(name) && guides.has(name)) names.add(name);
          }
        }
      }
    }
  };
  for (const folder of ["src", "app", "pages"]) walk(path.join(codeDir, folder));
  return [...names].sort();
};
const guideNames = (project) => {
  const root = existsSync(path.join(project, "node_modules/neus-ui/docs")) ? path.join(project, "node_modules/neus-ui") : REPO;
  return new Set(["components", "sections", "templates"].flatMap((folder) =>
    readdirSync(path.join(root, "docs", folder)).filter((file) => /^[A-Z]\w+\.md$/.test(file)).map((file) => file.slice(0, -3))));
};

// ---------------------------------------------------------------------------------------------
// capture

const head = (file, bytes = 262144) => {
  const fd = openSync(file, "r");
  const buffer = Buffer.alloc(bytes);
  const read = readSync(fd, buffer, 0, bytes, 0);
  closeSync(fd);
  return buffer.subarray(0, read).toString("utf8");
};
const newestFirst = (files) => files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);

const findTranscript = (project, agent) => {
  const cwd = realpathSync(project);
  if (agent === "codex") {
    const root = path.join(homedir(), ".codex/sessions");
    if (!existsSync(root)) return null;
    const files = newestFirst(readdirSync(root, { recursive: true }).filter((file) => /rollout-.*\.jsonl$/.test(file)).map((file) => path.join(root, file)));
    return files.find((file) => head(file).includes(`"cwd":${JSON.stringify(cwd)}`)) ?? null;
  }
  const dir = path.join(homedir(), ".claude/projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"));
  if (!existsSync(dir)) return null;
  return newestFirst(readdirSync(dir).filter((file) => file.endsWith(".jsonl")).map((file) => path.join(dir, file)))[0] ?? null;
};

const capture = (project, { brief: id, variant, label, url, agent = "claude", transcript }) => {
  const brief = briefOf(id);
  if (!VARIANTS.includes(variant)) fail("--variant must be brand or derived.");
  if (!["claude", "codex"].includes(agent)) fail("--agent must be claude or codex.");
  if (!existsSync(path.join(project, "package.json"))) fail(`${project} is not a project (no package.json).`);
  const installed = readJson(path.join(project, "node_modules/neus-ui/package.json"))?.version;
  if (installed !== VERSION) fail(`The project has neus-ui ${installed ?? "(missing)"}; this repository is ${VERSION}. Install the tarball from pnpm pack.`);
  const runId = `${id}-${variant}${agent === "codex" ? "-codex" : ""}`;
  const dir = path.join(RUNS, label, runId);

  let report;
  let error;
  try {
    report = JSON.parse(neus(project, ["shot", brief.route, "--json", ...(url ? ["--url", url] : [])]));
  } catch (caught) {
    error = caught;
  }
  if (!url) stopServer(project);
  if (error) fail(error.status === 2 ? "neus-ui shot found no browser or playwright-core." : `neus-ui shot failed (exit ${error.status}).`);

  for (const folder of ["shots", "code", "transcript", "inspiration"]) rmSync(path.join(dir, folder), { recursive: true, force: true });
  mkdirSync(path.join(dir, "shots"), { recursive: true });
  for (const page of report.pages) {
    cpSync(path.join(project, page.file), path.join(dir, "shots", path.basename(page.file)));
    page.file = `shots/${path.basename(page.file)}`;
  }
  for (const entry of CODE) {
    if (existsSync(path.join(project, entry))) cpSync(path.join(project, entry), path.join(dir, "code", entry), { recursive: true });
  }
  const config = readJson(path.join(project, "neus.config.json")) ?? {};
  // The candidates neus-ui inspire captured and its contact sheet, to judge the screen the session applied.
  if (existsSync(path.join(project, ".neus/inspiration"))) cpSync(path.join(project, ".neus/inspiration"), path.join(dir, "inspiration"), { recursive: true });
  const kit = { inspire: existsSync(path.join(project, "node_modules/neus-ui/cli/inspire.mjs")) };

  // Claude Code deletes transcripts after 30 days: keep a copy with the run.
  const file = transcript ?? findTranscript(project, agent);
  let processReport = null;
  if (file) {
    mkdirSync(path.join(dir, "transcript"), { recursive: true });
    cpSync(file, path.join(dir, "transcript", path.basename(file)));
    const subagentDir = path.join(path.dirname(file), path.basename(file, ".jsonl"), "subagents");
    if (agent === "claude" && existsSync(subagentDir)) cpSync(subagentDir, path.join(dir, "transcript/subagents"), { recursive: true });
    processReport = processOf(dir, path.basename(file), { brief, variant, agent, brand: config.brand, language: config.language, project, inspire: kit.inspire });
  } else {
    process.stderr.write("No transcript found for this project; process checks skipped (pass --transcript <file>).\n");
  }

  const lintReport = lint(project);
  writeJson(path.join(dir, "metrics.json"), {
    project: realpathSync(project), brief: id, variant, agent, neusVersion: installed, kit,
    config: { designSystem: config.designSystem, derivedSystem: config.derivedSystem, brand: config.brand, colors: config.colors, language: config.language },
    ...report, lint: lintReport, process: processReport,
  });
  const { p0, coverage } = lintSummary(lintReport);
  process.stdout.write(`Saved runs/${label}/${runId}: ${report.problems.length} problem(s), ${p0} P0, coverage ${coverage ?? "–"}%` +
    (processReport ? `, process ${processLine(processReport)}` : "") + ".\n");
  printFailed(processReport);
};

// Process checks from the transcript copied into the run folder.
const processOf = (dir, transcript, { brief, variant, agent, brand, language, project, inspire }) => {
  const clean = existsSync(path.join(project, "node_modules/neus-ui/cli/clean.mjs"));
  const subagentDir = path.join(dir, "transcript/subagents");
  const subagents = existsSync(subagentDir)
    ? readdirSync(subagentDir).filter((name) => name.endsWith(".meta.json")).map((name) => readJson(path.join(subagentDir, name)))
    : [];
  const lines = readJsonl(path.join(dir, "transcript", transcript));
  const { events, tokens, minutes } = agent === "codex" ? codexEvents(lines) : claudeEvents(lines, subagents);
  const used = usedComponents(path.join(dir, "code"), guideNames(project));
  // Kits whose neus-ui shot has --sections: the pictures its last round left, at the two widths reviewed.
  const shotCli = path.join(project, "node_modules/neus-ui/cli/shot.mjs");
  const sectionDir = path.join(project, ".neus/shots/sections");
  const sectionPictures = !existsSync(shotCli) || !readFileSync(shotCli, "utf8").includes("--sections") ? null
    : existsSync(sectionDir) ? readdirSync(sectionDir).filter((file) => /-(1440|390)-\d+-.*\.png$/.test(file)).sort() : [];
  // Pictures the subagents (the reviewer) opened: their entries are sidechains claudeEvents skips.
  const helperReads = existsSync(subagentDir) ? readdirSync(subagentDir).filter((name) => name.endsWith(".jsonl"))
    .flatMap((name) => readJsonl(path.join(subagentDir, name)).flatMap((entry) => entry.type === "assistant" ? entry.message?.content ?? [] : []))
    .filter((block) => block.type === "tool_use" && block.name === "Read").map((block) => block.input?.file_path ?? "") : [];
  return {
    transcript, ...processChecks(events, { brief, variant, agent, used, brand, language, inspire, sectionPictures, helperReads, clean }),
    tokens, minutes,
  };
};
const processLine = ({ checks }) => `${passed(checks).filter(({ pass }) => pass).length}/${passed(checks).length}`;
const printFailed = (report) => {
  for (const [name, { pass, detail }] of Object.entries(report?.checks ?? {})) {
    if (pass === false) process.stdout.write(`  ✗ ${name}${detail ? `: ${detail}` : ""}\n`);
  }
};

// reprocess: the process checks again from the saved transcripts, after a change to the checks.
const reprocess = (label) => {
  for (const runId of readdirSync(path.join(RUNS, label)).sort()) {
    const dir = path.join(RUNS, label, runId);
    const metrics = readJson(path.join(dir, "metrics.json"));
    if (!metrics?.process) continue;
    const { brief, variant, agent = "claude", config = {}, project, kit = {} } = metrics;
    metrics.process = processOf(dir, metrics.process.transcript,
      { brief: briefOf(brief), variant, agent, brand: config.brand, language: config.language, project, inspire: kit.inspire });
    writeJson(path.join(dir, "metrics.json"), metrics);
    process.stdout.write(`${runId}: process ${processLine(metrics.process)}\n`);
    printFailed(metrics.process);
  }
};

// ---------------------------------------------------------------------------------------------
// judge: rubric, invented facts and the blind pairwise, with Claude reading tiled screenshots.

const claude = (cwd, prompt, schema, { model, tools = "Read", budget = 3 }) => {
  const out = JSON.parse(execFileSync("claude", [
    "-p", prompt, "--model", model, "--tools", tools, "--allowedTools", ...tools.split(","), "--permission-mode", "dontAsk",
    "--setting-sources", "project,local", "--output-format", "json", "--json-schema", JSON.stringify(schema),
    "--no-session-persistence", "--max-budget-usd", String(budget),
  ], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"], timeout: 20 * 60 * 1000 }));
  if (out.is_error) fail(`claude -p failed: ${out.result ?? out.api_error_status}`);
  return { data: out.structured_output ?? JSON.parse(out.result), cost: out.total_cost_usd ?? 0, turns: out.num_turns };
};

// Full-page shots are thousands of px tall; Read would shrink them until 16px text is unreadable.
export const tile = async (browser, png, dir, prefix) => {
  const page = await browser.newPage();
  const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)]; // PNG IHDR
  const files = [];
  // Every image is its own viewport with the picture shifted into it. Scrolling or full-page
  // captures repeat content: a scroll stops at the bottom, and a page taller than its content
  // tiles the picture again. Either reads to the judge as a duplicated header.
  const capture = async (name, viewport, style) => {
    await page.setViewportSize(viewport);
    await page.setContent(`<style>html,body{margin:0;overflow:hidden}img{display:block;${style}}</style><img src="data:image/png;base64,${png.toString("base64")}">`);
    await page.locator("img").evaluate((img) => img.decode());
    files.push(name);
    await page.screenshot({ path: path.join(dir, name) });
  };
  const tileHeight = TILE_HEIGHT[width] ?? width;
  for (let top = 0, n = 1; top < height; top += tileHeight, n += 1) {
    await capture(`${prefix}-${String(n).padStart(2, "0")}.png`, { width, height: Math.min(tileHeight, height - top) }, `margin-top:-${top}px`);
  }
  // A desktop page also gets a reduced whole view; a phone page already is one column.
  if (width > 480) await capture(`${prefix}-overview.png`, { width: 480, height: Math.ceil((height * 480) / width) }, "width:480px");
  await page.close();
  return files;
};

const shotOf = (dir, metrics, width) => {
  const page = metrics.pages.find((entry) => entry.width === width);
  return page ? readFileSync(path.join(dir, page.file)) : null;
};
const baselineShot = (slug, variant, file) => {
  try {
    return execFileSync("git", ["show", `${BASELINE}:docs/examples/${slug}/${variant}/${file}`], { cwd: REPO, maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
};

// The new page is A in the first order and B in the second; only a consistent verdict counts.
// The result most pairs agree on; without two that agree, a tie.
export const majority = (results) => ["win", "loss", "tie"].find((result) => results.filter((each) => each === result).length >= 2) ?? "tie";
export const versusResult = (ab, ba) => ab === "A" && ba === "B" ? "win" : ab === "B" && ba === "A" ? "loss" : "tie";

const RUBRIC_SCHEMA = {
  type: "object",
  required: ["axes", "inventedFacts", "topProblems"],
  properties: {
    axes: {
      type: "object",
      required: AXES,
      properties: Object.fromEntries(AXES.map((axis) => [axis, {
        type: "object", required: ["score", "why"],
        properties: { score: { type: "integer", minimum: 1, maximum: 5 }, why: { type: "string" } },
      }])),
    },
    inventedFacts: { type: "array", items: { type: "object", required: ["claim", "file"], properties: { claim: { type: "string" }, file: { type: "string" } } } },
    topProblems: { type: "array", maxItems: 3, items: { type: "string" } },
  },
};
const PAIR_SCHEMA = {
  type: "object",
  required: ["winner", "reasons"],
  properties: { winner: { enum: ["A", "B", "tie"] }, reasons: { type: "array", maxItems: 3, items: { type: "string" } } },
};

// The references the session kept: the board's entries under "## References", matched to their captures.
export const keptReferences = (board, captures) => {
  const kept = markdownSection(board, "## References") ?? "";
  // In the board's order: its first reference is the lead.
  return captures.filter(({ input, file }) => file && kept.includes(input)).sort((a, b) => kept.indexOf(a.input) - kept.indexOf(b.input));
};
const INSPIRATION_SCHEMA = {
  type: "object", required: ["language", "closeness", "reskin", "why"],
  properties: {
    language: { type: "integer", minimum: 1, maximum: 5 },
    closeness: { type: "integer", minimum: 1, maximum: 5 },
    reskin: { type: "boolean" },
    sections: {
      type: "array",
      items: {
        type: "object", required: ["name", "source", "fit"],
        properties: { name: { type: "string" }, source: { type: "string" }, fit: { type: "integer", minimum: 1, maximum: 5 } },
      },
    },
    why: { type: "string" },
  },
};
// The likeness the session recorded in its board ("Likeness: 3 of 5"), or null.
export const boardLikeness = (board) => Number(board.match(/^\s*Likeness:\s*\**\s*([1-5])\s+of\s+5/mi)?.[1]) || null;
// Judges from before the likeness scored one inspiration value.
const languageOf = (inspiration) => inspiration.language ?? inspiration.score;

const describeSystem = ({ designSystem, derivedSystem, brand }) =>
  derivedSystem ? `a system derived for the project on the ${designSystem} base (code/${derivedSystem})` : `the ${designSystem} system with the brand "${brand ?? "system"}"`;

const rubricPrompt = (brief, metrics, files, references = [], board = "") => {
  const plan = ["## Kit", "## Structure"].map((heading) => markdownSection(board, heading)).filter(Boolean).join("\n\n");
  const { p0, coverage } = lintSummary(metrics.lint);
  const axes = markdownSection(readFileSync(path.join(EVAL, "rubric.md"), "utf8"), "## Axes (1 to 5)");
  return `You are a senior product designer judging a ${brief.surface === "page" ? "public page" : "product screen"} an AI agent built from this brief:

<brief>
${brief.body}
</brief>

It is built on ${describeSystem(metrics.config)}.
Screenshots of the result, cut into tiles from top to bottom (desktop-overview is the whole desktop page reduced): desktop at 1440 px (${files.filter((file) => file.startsWith("desktop")).join(", ")}) and phone at 390 px (${files.filter((file) => file.startsWith("phone")).join(", ")}). Read every image before you score.
The code the agent wrote is in code/. neus-ui lint: component coverage ${coverage ?? "–"}%, ${p0} P0 finding(s).

Score each axis from 1 to 5 with this rubric, screenshots first, code second, and say why in one sentence:

${axes}

inventedFacts: only these kinds of claim: a number, price, date, count, rating, award, guarantee, contact detail or named customer that the page shows, that the brief does not give, and that is not sample content (a block under a \`SAMPLE:\` comment in the code). Descriptive copy about a service, a tone or an audience is not a fact. Facts that follow from the brief (two days from May 14 and 15) and the sample testimonials and names are not invented either. Give the file where each one is written.

topProblems: the three most visible problems, a few words each.${references.length ? `

inspiration: before designing, the agent chose these references as inspiration (${references.join(", ")}; the first is its lead). Read them; the lead's page is what lies inside its presentation (a shot's backdrop, browser frame, device or tilt is not part of it). Then score:
- language, 1 to 5: how well every section of the page carries the lead's visual language: its ground and surfaces, type voice, card and chip style, icons, decoration and kind of pictures. 1 the page would look the same without the lead (the library's defaults), 3 the hero takes it but the other sections keep the library's look, 5 every section is drawn in it. A palette copied from a reference earns nothing and is named in why. Language bought with judgment loses a point: an element covering another's text, a header that lost its behavior, elements crowded in only to match the lead's count, the shot's presentation copied onto the page (a backdrop around it, sections shrunk into floating panels).
- closeness, 1 to 5: how much of the lead's structure the page reproduces, apart from that language: 1 you would not pair them without being told, 2 one device of the lead's hero, 3 the lead's hero anatomy (the text's side, the picture's treatment, the kind of overlapping elements) with its own inventory and sections, 4 the hero's anatomy and inventory, its sizes and the arrangement of the sections the lead shows, 5 the same page in other colors, type family, pictures and copy.
- reskin: true when a designer who saw both would call the page a copy of the lead, not a page it inspired.
- sections: every section of the page from top to bottom, header and footer included, named by its title. ${plan
    ? `The agent planned each one in its board, below: a page kit and a Structure table that gives each section the source of its arrangement (the lead, reference <n> = reference-<n> above, or a layout it dealt itself) and a sketch. Give each section its row's source and score fit, 1 to 5, against that row and the kit, never against the lead unless the row names it: 1 the library's default look, 3 its row's arrangement with parts in the library's default look or off the kit, 5 its row's arrangement drawn entirely in the kit and coherent with the other sections (the same cards, title voice, icons and picture frame). A section that copies the lead though its row names another source loses a point.

<board>
${plan}
</board>`
    : "Give each the source \"lead\" and score fit with the language scale above, so a section left in the library's default look shows."}
In why, name what the page takes from the lead and what it does its own way.` : ""}`;
};

const pairPrompt = (brief, filesA, filesB) => `Two versions of a ${brief.surface === "page" ? "public page" : "product screen"} were built from this brief:

<brief>
${brief.body}
</brief>

Version A, cut into tiles from top to bottom: ${filesA.join(", ")}.
Version B: ${filesB.join(", ")}.
"desktop" tiles are 1440 px wide, "phone" tiles 390 px; a "desktop-overview" is the whole desktop page reduced, so it repeats the tiles. Read every image.

Pick the version you would ship as a designer, judging hierarchy, composition, a coherent visual system, substance, the phone layout and polish. One version's copy may be in Spanish and the other's in English: ignore the language and which content is sample. A phone number, price, address or figure the brief does not give is not a merit: the brief's rules say to leave such facts out, so do not prefer a version for showing one, even as a placeholder such as (0341) 000-0000. Answer "tie" only when neither is clearly better.`;

const judge = async (label, { run, force, model, versus: versusLabel }) => {
  const root = path.join(RUNS, label);
  if (!existsSync(root)) fail(`No runs in runs/${label}.`);
  const ids = run ? [run] : readdirSync(root).filter((id) => existsSync(path.join(root, id, "metrics.json"))).sort();
  if (run && !existsSync(path.join(root, run, "metrics.json"))) fail(`No captured run runs/${label}/${run}.`);
  const { chromium } = await import("playwright-core");
  const executablePath = findBrowser(undefined, chromium) ?? fail("No Chrome, Edge or Chromium to tile the screenshots.");
  const browser = await chromium.launch({ executablePath });
  try {
    for (const id of ids) {
      const dir = path.join(root, id);
      const out = path.join(dir, "judge.json");
      if (existsSync(out) && !force) continue;
      const metrics = readJson(path.join(dir, "metrics.json"));
      const brief = briefOf(metrics.brief);
      const mine = { desktop: shotOf(dir, metrics, 1440), phone: shotOf(dir, metrics, 390) };
      if (!mine.desktop || !mine.phone) fail(`${id}: capture has no 1440 or 390 px shot.`);

      const work = mkdtempSync(path.join(tmpdir(), "neus-judge-"));
      cpSync(path.join(dir, "code"), path.join(work, "code"), { recursive: true });
      const files = [...await tile(browser, mine.desktop, work, "desktop"), ...await tile(browser, mine.phone, work, "phone")];
      const board = path.join(dir, "code/design/inspiration/board.md");
      const index = readJson(path.join(dir, "inspiration/index.json"));
      const references = existsSync(board) && index ? keptReferences(readFileSync(board, "utf8"), index.captures).map(({ file }, at) => {
        const name = `reference-${at + 1}${path.extname(file)}`;
        cpSync(path.join(dir, "inspiration", path.basename(file)), path.join(work, name));
        return name;
      }) : [];
      const schema = references.length
        ? { ...RUBRIC_SCHEMA, required: [...RUBRIC_SCHEMA.required, "inspiration"], properties: { ...RUBRIC_SCHEMA.properties, inspiration: INSPIRATION_SCHEMA } }
        : RUBRIC_SCHEMA;
      const rubric = claude(work, rubricPrompt(brief, metrics, files, references, existsSync(board) ? readFileSync(board, "utf8") : ""), schema, { model });
      let cost = rubric.cost;

      let versus = null;
      // --versus <label>: the same run in another label (the kit before a change); otherwise docs/examples at the baseline tag.
      const other = versusLabel ? path.join(RUNS, versusLabel, id) : null;
      const otherMetrics = other ? readJson(path.join(other, "metrics.json")) : null;
      if (other && !otherMetrics) process.stderr.write(`${id}: no captured run runs/${versusLabel}/${id} to compare with.\n`);
      const base = otherMetrics
        ? { desktop: shotOf(other, otherMetrics, 1440), phone: shotOf(other, otherMetrics, 390) }
        : versusLabel ? {} : { desktop: baselineShot(brief.slug, metrics.variant, "desktop.png"), phone: baselineShot(brief.slug, metrics.variant, "mobile.png") };
      if (base.desktop && base.phone) {
        const pair = mkdtempSync(path.join(tmpdir(), "neus-pair-"));
        const ours = (side) => Promise.all([tile(browser, mine.desktop, pair, `${side}-desktop`), tile(browser, mine.phone, pair, `${side}-phone`)]);
        const theirs = (side) => Promise.all([tile(browser, base.desktop, pair, `${side}-desktop`), tile(browser, base.phone, pair, `${side}-phone`)]);
        const ask = async (a, b) => {
          const [filesA, filesB] = [(await a("A")).flat(), (await b("B")).flat()];
          const result = claude(pair, pairPrompt(brief, filesA, filesB), PAIR_SCHEMA, { model });
          for (const file of readdirSync(pair)) rmSync(path.join(pair, file));
          cost += result.cost;
          return result.data;
        };
        // One pair (both orders) flips between passes: play up to three and keep the majority,
        // stopping as soon as two agree.
        const pairs = [];
        while (pairs.length < 3 && !(pairs.length === 2 && pairs[0].result === pairs[1].result)) {
          const ab = await ask(ours, theirs);
          const ba = await ask(theirs, ours);
          pairs.push({ ab: ab.winner, ba: ba.winner, result: versusResult(ab.winner, ba.winner), reasons: { ab: ab.reasons, ba: ba.reasons } });
        }
        versus = { baseline: otherMetrics ? `${versusLabel}/${id}` : `${BASELINE}:docs/examples/${brief.slug}/${metrics.variant}`,
          result: majority(pairs.map(({ result }) => result)), pairs };
        rmSync(pair, { recursive: true, force: true });
      }
      rmSync(work, { recursive: true, force: true });

      const avg = mean(AXES.map((axis) => rubric.data.axes[axis].score));
      writeJson(out, {
        model, turns: rubric.turns, axes: rubric.data.axes, avg, inventedFacts: rubric.data.inventedFacts, topProblems: rubric.data.topProblems,
        inspiration: rubric.data.inspiration
          ? { ...rubric.data.inspiration, references, likeness: existsSync(board) ? boardLikeness(readFileSync(board, "utf8")) : null } : null,
        versus, costUSD: cost,
      });
      if (rubric.turns <= 1) process.stderr.write(`${id}: the judge answered in one turn; it probably did not read the screenshots.\n`);
      process.stdout.write(`Judged ${id}: axes ${fixed(avg)}, ${rubric.data.inventedFacts.length} invented fact(s), versus ${versus?.result ?? "–"}` +
        `${rubric.data.inspiration ? `, language ${rubric.data.inspiration.language}/5, closeness ${rubric.data.inspiration.closeness}/5` +
          `${rubric.data.inspiration.reskin ? " (reskin)" : ""}` : ""}, $${fixed(cost, 2)}.\n`);
    }
  } finally {
    await browser.close();
  }
};

// ---------------------------------------------------------------------------------------------
// summary

// The primary a run must render: the project's chosen color, else its system's light palette.
const expectedPrimary = (config) => config.colors?.primaryColor ?? (() => {
  const file = path.join(REPO, `src/design-systems/${config.designSystem}/generated/${config.designSystem}.consts.ts`);
  return existsSync(file) ? readFileSync(file, "utf8").match(/"light": \{\s*"primary": "(#[0-9a-f]{6})"/i)?.[1] : null;
})();

const summarize = (label, { against } = {}) => {
  const root = path.join(RUNS, label);
  const runs = (existsSync(root) ? readdirSync(root) : []).filter((id) => existsSync(path.join(root, id, "metrics.json"))).sort()
    .map((id) => {
      const metrics = readJson(path.join(root, id, "metrics.json"));
      return { id, metrics, brief: briefs[metrics.brief] ?? {}, judge: readJson(path.join(root, id, "judge.json")) };
    });
  if (!runs.length) fail(`No captured runs in runs/${label}.`);

  const body = (metrics) => Math.min(...metrics.pages.map(({ bodyFontPx }) => bodyFontPx ?? Infinity));
  const faithful = ({ metrics }) => {
    const { theme } = metrics.pages[0];
    return theme.designSystem === metrics.config.designSystem && theme.primary?.toLowerCase() === expectedPrimary(metrics.config)?.toLowerCase();
  };
  const processOk = ({ metrics }) => Boolean(metrics.process) && passed(metrics.process.checks).every(({ pass }) => pass);
  const rows = runs.map((run) => {
    const { id, metrics, brief, judge: judged } = run;
    const { theme } = metrics.pages[0];
    const { p0, coverage } = lintSummary(metrics.lint);
    const checks = metrics.process ? passed(metrics.process.checks) : [];
    const tokens = metrics.process?.tokens;
    return [
      id, brief.surface, `${brief.mode}/${metrics.process?.mode ?? "–"}`,
      [theme.designSystem, theme.primary, theme.font].join(" · ") + (faithful(run) ? "" : " ✗"),
      Number.isFinite(body(metrics)) ? `${+body(metrics).toFixed(1)}px` : "–", `${coverage ?? "–"}%`, p0, metrics.problems.length,
      fixed(judged?.avg), judged?.versus?.result ?? "–", judged ? judged.inventedFacts.length : "–",
      metrics.process ? `${checks.filter(({ pass }) => pass).length}/${checks.length}` : "–",
      tokens ? `${Math.round((tokens.input + tokens.cacheCreation + tokens.cacheRead + tokens.output) / 1000)}k` : "–",
      fixed(metrics.process?.minutes, 0),
    ];
  });

  const judged = runs.filter(({ judge: result }) => result);
  const compared = judged.filter(({ judge: result }) => result.versus);
  const winsOrTies = compared.filter(({ judge: result }) => result.versus.result !== "loss").length;
  // "likeness-before/08-brand" or "v2.15.0:docs/examples/…": the label or the tag the pairs were played against.
  const opponents = [...new Set(compared.map(({ judge: result }) => result.versus.baseline.split(/[:/]/)[0]))].join(", ") || BASELINE;
  const axesMean = mean(judged.map(({ judge: result }) => result.avg));
  const inspired = judged.filter(({ judge: result }) => result.inspiration);
  const gate = (ok, text) => `- ${ok === null ? "…" : ok ? "✓" : "✗"} ${text}`;
  const gates = [
    gate(runs.every(faithful), "every run renders its configured system and primary"),
    gate(runs.every(({ metrics }) => lintSummary(metrics.lint).p0 === 0 && lintSummary(metrics.lint).coverage >= 80), "no P0 from neus-ui lint and coverage of 80% or more"),
    gate(runs.every(({ brief, metrics }) => brief.surface !== "page" || body(metrics) >= 16), "public pages: body text of 16px or more"),
    gate(runs.every(processOk), "every applicable process check passes"),
    gate(judged.length ? judged.every(({ judge: result }) => result.inventedFacts.length === 0) : null, "no invented facts"),
    gate(compared.length ? winsOrTies / compared.length >= 0.8 : null, `pairwise win or tie against ${opponents}: ${winsOrTies} of ${compared.length} (needs 80%)`),
    gate(axesMean === null ? null : axesMean >= 4, `mean of the axes: ${fixed(axesMean)} (needs 4.0)`),
    ...(inspired.length ? [gate(inspired.every(({ judge: result }) => languageOf(result.inspiration) >= 4),
      `inspiration visible: ${inspired.map(({ id, judge: result }) => `${id} ${languageOf(result.inspiration)}/5`).join(", ")} (needs 4 each)`)] : []),
    ...(inspired.some(({ judge: result }) => result.inspiration.reskin !== undefined)
      ? [gate(inspired.every(({ judge: result }) => !result.inspiration.reskin || result.inspiration.likeness === 5),
        `no reskin below likeness 5: ${inspired.map(({ id, judge: result }) => `${id} likeness ${result.inspiration.likeness ?? "–"}, ` +
          `closeness ${result.inspiration.closeness ?? "–"}${result.inspiration.reskin ? ", reskin" : ""}`).join("; ")}`)] : []),
  ];
  const failures = runs.flatMap(({ id, metrics }) => Object.entries(metrics.process?.checks ?? {})
    .filter(([, { pass }]) => pass === false).map(([name, { detail }]) => `- ${id}: ${name}${detail ? ` (${detail})` : ""}`));

  const summary = [
    `# Evaluation run: ${label}`,
    "",
    "| Run | Surface | Mode exp/got | System · primary · font | Body | Coverage | P0 | Problems | Axes | Versus | Invented | Process | Tokens | Min |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map((row) => `| ${row.join(" | ")} |`),
    "",
    "## Gates",
    "",
    ...gates,
    "",
    "## Failed process checks",
    "",
    ...(failures.length ? failures : ["- none"]),
    "",
    "## Problems measured by neus-ui shot",
    "",
    ...runs.flatMap(({ id, metrics }) => metrics.problems.map((problem) => `- ${id}: ${problem}`)),
    "",
    ...(against ? [...compareRuns(runs, against), ""] : []),
    "## Judge notes",
    "",
    ...judged.flatMap(({ id, judge: result }) => [
      `- ${id}: ${result.topProblems.join("; ")}`,
      ...(result.inspiration?.sections?.length ? [`  - ${result.inspiration.sections[0].fit ? "fit to its row" : "language"} by section: ${result.inspiration.sections
        .map(({ name, source, fit, language }) => `${name}${source ? ` (${source})` : ""} ${fit ?? language}`).join(" · ")}`] : []),
      ...(result.inspiration ? [`  - inspiration: language ${languageOf(result.inspiration)}/5` +
        (result.inspiration.closeness ? `, closeness ${result.inspiration.closeness}/5 at likeness ${result.inspiration.likeness ?? "–"}` +
          `${result.inspiration.reskin ? ", reskin" : ""}` : "") + `: ${result.inspiration.why}`] : []),
      ...result.inventedFacts.map(({ claim, file }) => `  - invented: ${claim} (${file})`),
    ]),
    "",
  ].join("\n");
  writeFileSync(path.join(root, "summary.md"), summary);
  process.stdout.write(`Wrote runs/${label}/summary.md\n${gates.join("\n")}\n`);
};

// The same runs in an earlier label: what a change to the kit moved.
const compareRuns = (runs, against) => {
  const before = path.join(RUNS, against);
  if (!existsSync(before)) fail(`No runs in runs/${against}.`);
  const score = (metrics, judged) => {
    const checks = metrics?.process ? passed(metrics.process.checks) : [];
    return {
      axes: fixed(judged?.avg), versus: judged?.versus?.result ?? "–", invented: judged ? judged.inventedFacts.length : "–",
      process: metrics?.process ? `${checks.filter(({ pass }) => pass).length}/${checks.length}` : "–",
      failed: checks.length ? Object.entries(metrics.process.checks).filter(([, { pass }]) => pass === false).map(([name]) => name).join(", ") || "none" : "–",
    };
  };
  const rows = runs.filter(({ id }) => existsSync(path.join(before, id, "metrics.json"))).map(({ id, metrics, judge: judged }) => {
    const [old, now] = [score(readJson(path.join(before, id, "metrics.json")), readJson(path.join(before, id, "judge.json"))), score(metrics, judged)];
    return `| ${id} | ${old.axes} → ${now.axes} | ${old.versus} → ${now.versus} | ${old.invented} → ${now.invented} | ${old.process} → ${now.process} | ${old.failed} → ${now.failed} |`;
  });
  return [
    `## Against ${against}`,
    "",
    "| Run | Axes | Versus | Invented | Process | Failed checks |",
    "| --- | --- | --- | --- | --- | --- |",
    ...(rows.length ? rows : [`| none of these runs is in ${against} | | | | | |`]),
  ];
};

// ---------------------------------------------------------------------------------------------
// prepare: the clean projects a person then runs the skill in.

const newestIn = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile()).reduce((newest, entry) => Math.max(newest, statSync(path.join(entry.parentPath, entry.name)).mtimeMs), 0);

const prepare = (target, { label, agent = "claude", kit, quiet = false, photos }) => {
  const runIds = SUITES[target] ?? [target];
  // --kit installs an earlier pack (the kit before a change); otherwise the tarball must hold the skills as they are now.
  const tarball = kit ? path.resolve(kit) : path.join(REPO, `neus-ui-${VERSION}.tgz`);
  if (kit && !existsSync(tarball)) fail(`No kit at ${tarball}.`);
  const sources = Math.max(...["skills", "agents", "cli"].map((folder) => newestIn(path.join(REPO, folder))));
  if (!kit && (!existsSync(tarball) || statSync(tarball).mtimeMs < sources)) {
    fail(`${path.basename(tarball)} is missing or older than skills/, agents/ or cli/. Run pnpm build && pnpm pack (then git checkout pnpm-lock.yaml if it changed).`);
  }
  const steps = [];
  for (const runId of runIds) {
    const [, id, variant] = runId.match(/^(\d+)-(brand|derived)$/) ?? fail(`"${runId}" is not a run id (<brief>-brand|derived) or a suite (${Object.keys(SUITES).join(", ")}).`);
    const brief = briefOf(id);
    const name = `${runId}${agent === "codex" ? "-codex" : ""}`;
    const dir = path.join(PROJECTS, label, name);
    if (existsSync(dir)) fail(`${dir} already exists: remove it or use another --label.`);
    mkdirSync(path.dirname(dir), { recursive: true });
    process.stdout.write(`Creating ${path.relative(REPO, dir)}…\n`);
    // create-vite reads an absolute path as relative to its working directory: pass the name.
    execFileSync("pnpm", ["create", "vite", name, "--template", "react-ts", "--no-interactive"], { cwd: path.dirname(dir), stdio: "ignore" });
    execFileSync("pnpm", ["add", tarball], { cwd: dir, stdio: "ignore" });
    // --photos: init writes the key it reads from NEUS_PHOTOS_KEY, as a user who set one up would.
    neus(dir, ["init", "--yes", "--system", variant === "brand" ? "neus" : "none", "--language", LANGUAGE, "--agents", agent,
      ...(photos ? ["--photos", photos] : [])]);
    const prompt = `${agent === "codex" ? "$neus-design" : "/neus-design"} ${brief.body}`;
    // Beside the project, not in it: the session must not find it.
    writeFileSync(`${dir}.prompt.md`, `${prompt}\n`);
    steps.push({ dir, prompt, id, variant, capture: `node eval/score.mjs capture ${path.relative(REPO, dir)} --brief ${id} --variant ${variant} --label ${label}${agent === "codex" ? " --agent codex" : ""}` });
  }
  if (quiet) return steps;
  if (steps.length === 1 && process.platform === "darwin") execFileSync("pbcopy", { input: steps[0].prompt });
  for (const { dir, prompt, capture: captureCommand } of steps) {
    process.stdout.write(`\n## ${path.basename(dir)}\n\n1. cd ${dir} && NEUS_KEEP_ARTIFACTS=1 ${agent === "codex" ? "codex --search" : "claude --setting-sources project,local"}\n` +
      `2. Paste the prompt in ${dir}.prompt.md${steps.length === 1 && process.platform === "darwin" ? " (already in the clipboard)" : " (pbcopy < it on macOS)"}:\n\n${prompt}\n\n` +
      "3. Answer the recommended option every time; for facts the brief lacks, leave them out. Allow the web searches and\n" +
      "   npx neus-ui inspire when the agent asks for permission; that is not an intervention.\n" +
      `4. From this repository: ${captureCommand}\n`);
  }
  return steps;
};

// ---------------------------------------------------------------------------------------------
// run: prepare, an unattended Claude Code session through the Agent SDK, then capture.

const loadSdk = async () => {
  const entry = path.join(SDK_DIR, "node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs");
  if (!existsSync(entry)) {
    mkdirSync(SDK_DIR, { recursive: true });
    if (!existsSync(path.join(SDK_DIR, "package.json"))) writeFileSync(path.join(SDK_DIR, "package.json"), "{ \"private\": true }\n");
    process.stdout.write(`Installing @anthropic-ai/claude-agent-sdk@${SDK_VERSION} in eval/runs/.sdk…\n`);
    execFileSync("npm", ["install", "--no-audit", "--no-fund", "--silent", `@anthropic-ai/claude-agent-sdk@${SDK_VERSION}`], { cwd: SDK_DIR, stdio: "inherit" });
  }
  return import(pathToFileURL(entry).href);
};

// The brief as a person would paste it, every tool allowed, each question answered like README's manual runs.
// It continues the session with one nudge (an intervention the process checks count) when it stops before a page shot.
const session = async (dir, prompt, { likeness, budget, pixabay }) => {
  const { query } = await loadSdk();
  const logFile = `${dir}.log`;
  const note = (line) => appendFileSync(logFile, `${new Date().toISOString().slice(11, 19)} ${line}\n`);
  const state = { sessionId: null, costUSD: 0, turns: 0, nudges: 0, pageShot: false, answers: [] };
  const canUseTool = async (name, input) => {
    if (name !== "AskUserQuestion") return { behavior: "allow", updatedInput: input };
    const answers = autoAnswers(input.questions ?? [], { likeness, pixabay });
    state.answers.push(answers);
    note(`answers ${JSON.stringify(answers)}`);
    return { behavior: "allow", updatedInput: { ...input, answers } };
  };
  const turn = async (text) => {
    try {
      for await (const message of query({
        prompt: text,
        options: {
          cwd: dir, ...SESSION, settingSources: ["project", "local"], systemPrompt: { type: "preset", preset: "claude_code" },
          canUseTool, maxBudgetUsd: budget - state.costUSD, toolConfig: { askUserQuestion: { previewFormat: "markdown" } },
          ...(state.sessionId ? { resume: state.sessionId } : {}), stderr: (data) => appendFileSync(logFile, data),
          // The SDK defers the Agent tool behind tool search, where an interactive session loads it, and sessions that
          // search for it by keywords never find it: the reviewer is skipped. Load every tool up front instead.
          // neus-ui clean keeps .neus/ for capture, which reads the captures and the section pictures.
          env: { ...process.env, ENABLE_TOOL_SEARCH: "false", NEUS_KEEP_ARTIFACTS: "1" },
        },
      })) {
        if (message.type === "system" && message.subtype === "init") state.sessionId ??= message.session_id;
        if (message.type === "assistant") {
          for (const block of message.message.content) {
            if (block.type !== "tool_use") continue;
            const command = block.input?.command ?? "";
            note(`${block.name} ${command || block.input?.file_path || block.input?.query || block.input?.skill || ""}`.slice(0, 300));
            if (block.name === "Bash" && /neus-ui shot\b/.test(command) && !/--stop|specimen/.test(command)) state.pageShot = true;
          }
        }
        if (message.type === "result") {
          state.costUSD += message.total_cost_usd ?? 0;
          state.turns += message.num_turns ?? 0;
          note(`result ${message.subtype}, $${fixed(state.costUSD, 2)}`);
        }
      }
    } catch (error) {
      note(`ended: ${error.message}`);
    }
  };
  await turn(prompt);
  while (!state.pageShot && state.nudges < 1 && state.costUSD < budget) {
    state.nudges += 1;
    await turn("Go on with your recommendation for anything still open, and finish the page.");
  }
  const transcript = state.sessionId
    ? path.join(homedir(), ".claude/projects", realpathSync(dir).replace(/[^a-zA-Z0-9]/g, "-"), `${state.sessionId}.jsonl`) : null;
  return { ...state, transcript: transcript && existsSync(transcript) ? transcript : undefined };
};

const run = async (target, { label, kit, likeness = "3", budget = "60" }) => {
  // PIXABAY_KEY in the environment: init sets Pixabay up with it before the session, as a user who already had one.
  const key = process.env.PIXABAY_KEY?.trim();
  if (key) process.env.NEUS_PHOTOS_KEY = key;
  for (const { dir, prompt, id, variant } of prepare(target, { label, kit, quiet: true, photos: key ? "pixabay" : undefined })) {
    process.stdout.write(`Running ${path.relative(REPO, dir)} (log in ${path.relative(REPO, dir)}.log)…\n`);
    const result = await session(dir, prompt, { likeness: Number(likeness), budget: Number(budget), pixabay: Boolean(key) });
    capture(dir, { brief: id, variant, label, transcript: result.transcript });
    const out = path.join(RUNS, label, `${id}-${variant}`, "metrics.json");
    const metrics = readJson(out);
    metrics.session = {
      ...SESSION, kit: kit ? path.basename(kit) : `neus-ui-${VERSION}.tgz (this repository)`, likenessAnswer: Number(likeness), pixabay: Boolean(key),
      costUSD: result.costUSD, turns: result.turns, nudges: result.nudges, answers: result.answers, sessionId: result.sessionId,
    };
    writeJson(out, metrics);
  }
};

// ---------------------------------------------------------------------------------------------
// review: seeded defects for neus-reviewer and neus-ui-audit.

/** Applies one defect to a file's text; `line` is the first line that differs (1-based). */
export const applyDefect = (text, find, replace) => {
  const at = find === "" ? 0 : text.indexOf(find);
  if (at === -1) return null;
  const next = text.slice(0, at) + replace + text.slice(at + find.length);
  const [before, after] = [text.split("\n"), next.split("\n")];
  let line = 0;
  while (line < before.length && before[line] === after[line]) line += 1;
  return { text: next, line: line + 1, delta: after.length - before.length };
};

const applyDefects = (dir, defects) => {
  const key = [];
  for (const defect of defects) {
    // `extra` edits support the defect (an import it needs); the first edit is where it lives.
    for (const [index, edit] of [defect, ...(defect.extra ?? [])].entries()) {
      const file = path.join(dir, edit.file ?? defect.file);
      const result = existsSync(file) ? applyDefect(readFileSync(file, "utf8"), edit.find, edit.replace) : null;
      if (!result) fail(`Defect ${defect.id}: ${JSON.stringify(edit.find)} not found in ${edit.file ?? defect.file}. Update eval/defects.json.`);
      writeFileSync(file, result.text);
      // Defects already placed below this edit move with it.
      for (const entry of key) if (entry.file === (edit.file ?? defect.file) && entry.line > result.line) entry.line += result.delta;
      if (index === 0) key.push({ id: defect.id, file: defect.file, line: result.line, severity: defect.severity, tag: defect.tag, caughtBy: defect.caughtBy, what: defect.what });
    }
  }
  return key;
};

// Codex writes file references as Markdown links, `[App.tsx:78](/abs/src/App.tsx:78)`: read the target.
const unlink = (text) => text.replace(/\[[^\]\n]*\]\(([^)\s]+:\d+)\)/g, "$1");
export const parseReport = (raw, root = null) => {
  const text = unlink(raw);
  const relative = (file) => (root && path.isAbsolute(file) ? path.relative(root, file) : file);
  return {
    findings: [...text.matchAll(FINDING)].map(([, file, line, severity, tag, message]) => ({ file: relative(file), line: Number(line), severity, tag, message: message.trim() })),
    strict: (raw.match(STRICT_FINDING) ?? []).length,
    verdict: text.match(/Verdict:\s*\**\s*(ship|fix P0 first)/i)?.[1].toLowerCase() ?? null,
    library: (text.match(/^\s*(?:[-*]\s+)?\[library\]/gm) ?? []).length,
  };
};

const git = (cwd, args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const MATCH_SCHEMA = {
  type: "object",
  required: ["findings"],
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object", required: ["index", "defect", "verdict"],
        properties: { index: { type: "integer" }, defect: { type: ["string", "null"] }, verdict: { enum: ["seeded", "real", "false"] } },
      },
    },
  },
};

const runReviewer = (runner, fixture, inputs, budget) => {
  // dontAsk denies a compound command unless every part is allowed: list the read-only ones a reviewer chains.
  const allowed = ["Read", "Grep", "Glob", "WebFetch", "Bash(npx neus-ui *)", "Bash(npx tsc *)", "Bash(npx astro check*)", "Bash(git diff *)", "Bash(git status*)",
    "Bash(git log *)", "Bash(git show *)", "Bash(ls *)", "Bash(cat *)", "Bash(cd *)", "Bash(head *)", "Bash(tail *)", "Bash(grep *)", "Bash(rg *)",
    "Bash(sed -n *)", "Bash(wc *)", "Bash(find *)", "Bash(echo *)"];
  const options = { cwd: fixture, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "inherit"], timeout: 45 * 60 * 1000 };
  if (runner === "codex-reviewer") {
    const out = path.join(fixture, ".neus/review-last.md");
    execFileSync("codex", ["exec", "-C", fixture, "-s", "workspace-write", "-c", "sandbox_workspace_write.network_access=true", "--skip-git-repo-check",
      "-o", out, `Delegate to the neus-reviewer agent (.codex/agents/neus-reviewer.toml) and return its report unchanged. ${inputs}`], options);
    return { text: readFileSync(out, "utf8"), cost: null };
  }
  const prompt = runner === "claude-audit" ? `/neus-ui-audit ${inputs}` : inputs;
  const out = JSON.parse(execFileSync("claude", [
    "-p", prompt, ...(runner === "claude-reviewer" ? ["--agent", "neus-reviewer"] : []),
    "--permission-mode", "dontAsk", "--allowedTools", ...allowed, ...(runner === "claude-audit" ? ["Write(design/audits/**)", "Edit(design/audits/**)"] : []),
    "--setting-sources", "project,local", "--output-format", "json", "--max-budget-usd", String(budget),
  ], options));
  return { text: out.result ?? "", cost: out.total_cost_usd ?? null };
};

const review = (from, { label, runner, runs = 3, control = false, dry = false, model, budget = 10 }) => {
  if (!RUNNERS.includes(runner)) fail(`--runner must be one of ${RUNNERS.join(", ")}.`);
  const metrics = readJson(path.join(RUNS, from, "metrics.json")) ?? fail(`No capture in runs/${from}.`);
  const brief = briefOf(metrics.brief);
  const defects = control ? [] : readJson(path.join(EVAL, "defects.json")) ?? fail("Write eval/defects.json first (see rubric.md).");

  for (let n = 1; n <= runs; n += 1) {
    const name = `${runner}${control ? "-control" : ""}-${n}`;
    // Beside the run project, so its relative file: dependency on the tarball still resolves.
    const fixture = path.join(path.dirname(metrics.project), `review-${name}`);
    const out = path.join(RUNS, label, "review", name);
    rmSync(fixture, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    cpSync(metrics.project, fixture, { recursive: true, filter: (src) => !/(^|\/)(node_modules|\.neus|\.git)(\/|$)/.test(path.relative(metrics.project, src)) });
    execFileSync(packageManager(fixture), ["install", "--prefer-offline"], { cwd: fixture, stdio: "ignore" });
    // The kit as it is in this repository now, for both agents: a change to the reviewer or the
    // audit is tested without a new design run, and Codex finds its own reviewer.
    for (const [from, to] of KIT) {
      rmSync(path.join(fixture, to), { recursive: true, force: true });
      cpSync(path.join(REPO, from), path.join(fixture, to), { recursive: true });
    }
    git(fixture, ["init", "-q"]);
    git(fixture, ["add", "-A"]);
    git(fixture, ["-c", "user.name=neus-eval", "-c", "user.email=eval@neus.invalid", "commit", "-qm", "clean"]);

    // The key stays outside the fixture, where the reviewer cannot read it.
    const key = applyDefects(fixture, defects);
    writeJson(path.join(out, "key.json"), key);
    const lintFindings = lint(fixture).findings;
    const missed = key.filter(({ caughtBy }) => caughtBy === "lint")
      .filter(({ file, line }) => !lintFindings.some((finding) => finding.file.endsWith(file) && Math.abs(finding.line - line) <= 1));
    // Pre-starts the dev server the reviewer reuses, and proves the render defect is measurable.
    const shot = JSON.parse(neus(fixture, ["shot", brief.route, "--json"]));
    const overflow = shot.pages.some(({ width, overflow: found }) => width === 390 && found);
    if (missed.length || (key.some(({ caughtBy }) => caughtBy === "render") && !overflow)) {
      stopServer(fixture);
      fail(`Seed self-check failed: lint misses ${missed.map(({ id }) => id).join(", ") || "none"}; overflow at 390: ${overflow}.`);
    }
    if (dry) {
      stopServer(fixture);
      process.stdout.write(`Seeded ${key.length} defect(s) in ${fixture}; lint and render checks pass.\n${key.map(({ id, file, line }) => `  ${id} ${file}:${line}`).join("\n")}\n`);
      return;
    }

    const changed = git(fixture, ["diff", "--name-only"]).trim().split("\n").filter(Boolean);
    const specs = existsSync(path.join(fixture, "design/specs")) ? readdirSync(path.join(fixture, "design/specs")).filter((file) => file.endsWith(".md")) : [];
    const inputs = `Spec: ${specs.length ? `design/specs/${specs[0]}` : "none (quick mode)"}. Changed files: ${(changed.length ? changed : ["src"]).join(", ")}. Route: ${brief.route}.`;
    const before = git(fixture, ["status", "--porcelain"]);
    const started = Date.now();
    let result;
    try {
      result = runReviewer(runner, fixture, inputs, budget);
    } finally {
      stopServer(fixture);
    }
    const after = git(fixture, ["status", "--porcelain"]).split("\n").filter((line) => !/design\/audits\/|\.neus\//.test(line)).join("\n");
    writeFileSync(path.join(out, "report.md"), result.text);
    scoreReview({ out, root: fixture, key, text: result.text, runner, control, inputs, clean: before === after, cost: result.cost, minutes: (Date.now() - started) / 60000, model });
    rmSync(fixture, { recursive: true, force: true });
  }
  summarizeReview(label);
};

// Scores one report against its key; `root` holds the reviewed code (findings may name absolute paths in it).
const scoreReview = ({ out, root, key, text, runner, control, inputs, clean, cost, minutes, model }) => {
    const parsed = parseReport(text, root);
    let matches = [];
    let matchCost = 0;
    if (parsed.findings.length) {
      const listing = parsed.findings.map((finding, index) => `${index}. ${finding.file}:${finding.line} [${finding.severity} ${finding.tag}] ${finding.message}`).join("\n");
      const answer = claude(root, `An automated reviewer audited this project after known defects were injected into it.

Injected defects (answer key):
${JSON.stringify(key, null, 2)}

The reviewer's findings, numbered:
${listing}

For each finding, set "defect" to the id of the injected defect it reports (the same problem in the same file, within a few lines), or null. A finding with a defect has verdict "seeded". For a finding without one, read the code and answer "real" when the problem exists, "false" when it does not.`,
      MATCH_SCHEMA, { model, tools: "Read,Grep,Glob", budget: 2 });
      matches = answer.data.findings;
      matchCost = answer.cost;
    }
    const verdictOf = (index) => matches.find((match) => match.index === index)?.verdict ?? "false";
    const found = new Set(matches.map(({ defect }) => defect).filter(Boolean));
    const recallOf = (group) => {
      const ids = key.filter(({ caughtBy }) => !group || caughtBy === group).map(({ id }) => id);
      return ids.length ? ids.filter((id) => found.has(id)).length / ids.length : null;
    };
    const findings = parsed.findings.map((finding, index) => ({ ...finding, defect: matches.find((match) => match.index === index)?.defect ?? null, verdict: verdictOf(index) }));
    const metricsOut = {
      runner, control, inputs, findings,
      recall: { all: recallOf(null), lint: recallOf("lint"), llm: recallOf("llm"), render: recallOf("render") },
      precision: findings.length ? findings.filter(({ verdict }) => verdict !== "false").length / findings.length : null,
      falsePositives: findings.filter(({ verdict }) => verdict === "false").length,
      verdict: parsed.verdict,
      verdictOk: control ? parsed.verdict !== null : parsed.verdict === "fix p0 first",
      count: findings.length,
      countOk: runner === "claude-audit" || findings.length <= 20,
      formatOk: findings.length > 0 && parsed.strict === findings.length && parsed.verdict !== null,
      clean,
      library: parsed.library,
      costUSD: (cost ?? 0) + matchCost,
      matchCostUSD: matchCost,
      minutes,
    };
    writeJson(path.join(out, "review.json"), metricsOut);
    process.stdout.write(`Reviewed ${path.basename(out)}: recall ${fixed(metricsOut.recall.all, 2)}, precision ${fixed(metricsOut.precision, 2)}, verdict ${parsed.verdict ?? "none"}, clean ${metricsOut.clean}.\n`);
};

// rescore: score saved reports again after a change to the parser or the matching, without running
// the reviewer. The fixture is gone, so the matcher reads the run's captured code with the key's defects.
const rescore = (from, { label, runner, model }) => {
  const root = path.join(RUNS, label, "review");
  const metrics = readJson(path.join(RUNS, from, "metrics.json")) ?? fail(`No capture in runs/${from}.`);
  for (const name of readdirSync(root).filter((entry) => !runner || entry.startsWith(`${runner}-`)).sort()) {
    const previous = readJson(path.join(root, name, "review.json"));
    if (!previous) continue;
    const code = mkdtempSync(path.join(tmpdir(), "neus-rescore-"));
    cpSync(path.join(RUNS, from, "code"), code, { recursive: true });
    const key = previous.control ? [] : applyDefects(code, readJson(path.join(EVAL, "defects.json")));
    const text = readFileSync(path.join(root, name, "report.md"), "utf8").replaceAll(path.join(path.dirname(metrics.project), `review-${name}`), code);
    scoreReview({ ...previous, out: path.join(root, name), root: code, key, text, cost: previous.costUSD - (previous.matchCostUSD ?? 0), model });
    rmSync(code, { recursive: true, force: true });
  }
  summarizeReview(label);
};

const summarizeReview = (label) => {
  const root = path.join(RUNS, label, "review");
  const results = readdirSync(root).map((name) => readJson(path.join(root, name, "review.json"))).filter(Boolean);
  const groups = Object.groupBy(results, ({ runner, control }) => `${runner}${control ? " (control)" : ""}`);
  const range = (values) => {
    const list = values.filter((value) => value !== null);
    return list.length ? `${fixed(mean(list), 2)} (${fixed(Math.min(...list), 2)}–${fixed(Math.max(...list), 2)})` : "–";
  };
  const all = (list, field) => `${list.filter((entry) => entry[field]).length}/${list.length}`;
  const lines = [
    `# Review evaluation: ${label}`,
    "",
    "| Runner | Runs | Recall | Lint | LLM | Render | Precision | False + | Verdict | ≤20 | Format | Clean | Findings | $ |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...Object.entries(groups).map(([name, list]) => `| ${[
      name, list.length, range(list.map(({ recall }) => recall.all)), range(list.map(({ recall }) => recall.lint)),
      range(list.map(({ recall }) => recall.llm)), range(list.map(({ recall }) => recall.render)), range(list.map(({ precision }) => precision)),
      fixed(mean(list.map(({ falsePositives }) => falsePositives))), all(list, "verdictOk"), all(list, "countOk"), all(list, "formatOk"), all(list, "clean"),
      fixed(mean(list.map(({ count }) => count))), fixed(mean(list.map(({ costUSD }) => costUSD)), 2),
    ].join(" | ")} |`),
    "",
    "Gates: recall 0.8 or more (LLM-only defects 0.6), precision 0.7 or more, verdict, format and a clean tree in every run.",
    "",
  ];
  writeFileSync(path.join(root, "summary.md"), lines.join("\n"));
  process.stdout.write(`Wrote runs/${label}/review/summary.md\n`);
};

// ---------------------------------------------------------------------------------------------
// selftest: the logic that turns transcripts and reports into scores.

const selftest = () => {
  const brief = { mode: "full", surface: "page", body: "A landing page for AuraFlow." };
  let calls = 0;
  const tool = (name, input, id = `${name}-${calls += 1}`) => ({ type: "assistant", message: { id: `m-${id}`, usage: { input_tokens: 10, output_tokens: 5 }, content: [{ type: "tool_use", id, name, input }] } });
  const lines = [
    { type: "user", message: { content: "<command-name>/neus-design</command-name>\n<command-args>A landing page\n for AuraFlow.</command-args>" } },
    tool("Bash", { command: "npx neus-ui context --for page; npx neus-ui inspire --help" }),
    tool("WebSearch", { query: "site:dribbble.com/shots meditation app landing page" }),
    tool("Bash", { command: "npx neus-ui inspire https://dribbble.com/shots/1-calm https://ar.pinterest.com/pin/2/ https://www.awwwards.com/sites/still" }),
    tool("Read", { file_path: "/p/.neus/inspiration/sheet.png" }),
    tool("Write", { file_path: "/p/design/inspiration/board.md" }),
    { type: "assistant", message: { id: "m-text", content: [{ type: "text", text: "**Full mode**: a new public page." }] } },
    tool("AskUserQuestion", { questions: [{ question: "Brand?", options: [{ label: "Sage (Recommended)" }, { label: "Keep" }] }, { question: "Pictures?", options: [{ label: "Placeholders (Recommended)" }, { label: "Mine" }] }] }, "ask1"),
    { type: "user", toolUseResult: { answers: { "Brand?": "Sage (Recommended)", "Pictures?": "Placeholders (Recommended)" } }, message: { content: [{ type: "tool_result", tool_use_id: "ask1" }] } },
    tool("Bash", { command: "npx neus-ui init --primary \"#55652f\" --brand \"Sage\"" }),
    tool("Bash", { command: "npx neus-ui docs Hero && npx neus-ui docs Card" }),
    tool("Write", { file_path: "/p/design/specs/landing.md" }),
    tool("Write", { file_path: "/p/src/main.tsx" }),
    tool("Write", { file_path: "/p/src/App.tsx" }),
    tool("Bash", { command: "npx tsc --noEmit && npx neus-ui lint src" }),
    tool("Bash", { command: "npx neus-ui shot /" }),
    tool("Read", { file_path: "/p/.neus/shots/index-1440.png" }),
    tool("Read", { file_path: "/p/.neus/shots/index-390.png" }),
    tool("Read", { file_path: "/p/.neus/shots/sections/index-1440-01-header.png" }),
    tool("Skill", { skill: "neus-ui-audit" }),
    tool("Agent", { subagent_type: "neus-reviewer", prompt: "…" }, "agent1"),
    { type: "user", isCompactSummary: true, message: { content: "This session is being continued from a previous conversation." } },
  ];
  const { events, tokens } = claudeEvents(lines, [{ toolUseId: "agent1", finished: true }]);
  assert.equal(tokens.input, 10 * lines.filter(({ message }) => message?.usage).length);
  const sectionPictures = ["index-1440-01-header.png", "index-390-01-header.png"];
  const result = processChecks(events, { brief, variant: "brand", used: ["Hero", "CardHeader"], brand: "Sage", inspire: true,
    sectionPictures, helperReads: ["/p/.neus/shots/sections/index-390-01-header.png"] });
  assert.equal(result.checks.clean.pass, null);
  const withClean = (extra) => processChecks(claudeEvents([...lines, ...extra]).events,
    { brief, variant: "brand", used: ["Hero", "CardHeader"], brand: "Sage", inspire: true, clean: true }).checks.clean;
  assert.equal(withClean([]).detail, "never ran");
  assert.equal(withClean([tool("Bash", { command: "npx neus-ui clean" })]).pass, true);
  assert.equal(withClean([tool("Bash", { command: "npx neus-ui clean" }), tool("Bash", { command: "npx neus-ui shot /" })]).detail, "before the last shot");
  const failing = Object.entries(result.checks).filter(([, { pass }]) => pass === false).map(([name]) => name);
  assert.deepEqual(failing, []);
  assert.equal(result.mode, "full");
  assert.equal(result.questions.answeredRecommended, true);
  assert.equal(result.checks.derive.pass, null);
  assert.deepEqual(result.inspiration.galleries, ["dribbble", "pinterest", "awwwards"]);
  assert.equal(processChecks(events, { brief, variant: "brand", used: ["Hero", "CardHeader"], brand: "Sage" }).checks.inspiration.pass, null);
  assert.equal(result.checks.sections.detail, "2/2 pictures at 1440 and 390 opened");
  const unread = processChecks(events, { brief, variant: "brand", used: ["Hero", "CardHeader"], brand: "Sage", inspire: true, sectionPictures });
  assert.equal(unread.checks.sections.detail, "1/2 pictures at 1440 and 390 opened, not 390-01-header");

  // A second question round, a missing guide and lint before the last edit all fail; so does inspiration
  // captured after the questions, with no search and no board.
  const lintAt = lines.findIndex((line) => line.message?.content?.[0]?.input?.command?.startsWith("npx tsc"));
  const askAt = lines.findIndex((line) => line.message?.content?.[0]?.name === "AskUserQuestion");
  const worse = [lines[0], lines[1], ...lines.slice(6, askAt + 2), lines[3], ...lines.slice(askAt + 2, lintAt),
    tool("Bash", { command: "npx neus-ui lint" }), tool("AskUserQuestion", { questions: [] }, "ask2"), tool("Edit", { file_path: "/p/src/App.tsx" }), ...lines.slice(lintAt + 1)];
  const bad = processChecks(claudeEvents(worse).events, { brief, variant: "brand", used: ["Hero", "Testimonial"], brand: "Sage", inspire: true }).checks;
  assert.equal(bad.questions.pass, false);
  assert.equal(bad.docs.pass, false);
  assert.equal(bad.lint.pass, false);
  assert.equal(bad.inspiration.detail, "0 search(es), galleries: dribbble, pinterest, awwwards, missing search, before the questions, sheet opened, board");

  const codex = codexEvents([
    { type: "event_msg", payload: { type: "user_message", message: "$neus-design A landing page for AuraFlow." } },
    { type: "response_item", payload: { type: "custom_tool_call", name: "exec", input: "await tools.exec_command({cmd:\"npx neus-ui shot /\"}); await tools.view_image({path:\".neus/shots/index-390.png\"})" } },
  ]);
  assert.deepEqual(codex.events.map(({ kind }) => kind), ["user", "bash", "read"]);
  assert.equal(codex.events[2].file, ".neus/shots/index-390.png");
  const message = (role, text) => ({ type: "response_item", payload: { type: "message", role, content: [{ type: "input_text", text }] } });
  const newer = codexEvents([
    message("user", "# AGENTS.md instructions for /project"),
    message("user", "$neus-design A landing page for AuraFlow."),
    { type: "response_item", payload: { type: "custom_tool_call", name: "exec", input: String.raw`tools.apply_patch("*** Begin Patch\n*** Add File: /p/design/specs/a.md\n+# A")` } },
    { type: "response_item", payload: { type: "custom_tool_call", name: "exec", input: "for (const path of [\"a-1440.png\",\"a-390.png\"]) image((await tools.view_image({path})).image_url);" } },
    { type: "response_item", payload: { type: "function_call", name: "spawn_agent", arguments: "{\"task_name\":\"review\",\"agent_type\":\"neus-reviewer\"}" } },
    { type: "response_item", payload: { type: "agent_message", author: "/root/review", content: [{ type: "input_text", text: "Message Type: FINAL_ANSWER" }] } },
  ]).events;
  assert.deepEqual(newer.map(({ kind }) => kind), ["user", "write", "read", "read", "agent"]);
  assert.equal(newer[1].file, "/p/design/specs/a.md");
  assert.equal(newer[4].finished, true);
  assert.deepEqual(bashEvents("mkdir -p src && cat > src/App.tsx <<'EOF'\nconst a = 1 > 0;\nEOF").map(({ file }) => file), [undefined, "src/App.tsx"]);

  assert.deepEqual(applyDefect("a\nb\nc\n", "b", "x\ny"), { text: "a\nx\ny\nc\n", line: 2, delta: 1 });
  assert.equal(applyDefect("a\n", "", "/* top */\n").line, 1);
  assert.equal(applyDefect("a\n", "missing", "x"), null);

  assert.equal(versusResult("A", "B"), "win");
  assert.equal(versusResult("B", "A"), "loss");
  assert.equal(versusResult("A", "A"), "tie");
  assert.equal(versusResult("tie", "B"), "tie");
  assert.equal(majority(["win", "win"]), "win");
  assert.equal(majority(["win", "tie", "loss"]), "tie");
  assert.equal(majority(["tie", "loss", "loss"]), "loss");

  const report = parseReport("## src/App.tsx\n\nsrc/App.tsx:42 [P0 a11y] icon-only action without accessible name\n- `src/App.css:3` [P1 neus] raw color\n\n[library] Sidebar routes\n\nVerdict: fix P0 first");
  assert.equal(report.findings.length, 2);
  assert.equal(report.findings[1].file, "src/App.css");
  assert.equal(report.verdict, "fix p0 first");
  assert.equal(report.library, 1);
  assert.equal(report.strict, 2);
  const bold = parseReport("- `src/App.tsx:78` **[P0 render]** fixed width overflows");
  assert.equal(bold.findings.length, 1);
  assert.equal(bold.strict, 0);
  const linked = parseReport("[App.tsx:78](/tmp/fixture/src/App.tsx:78) [P0 render] fixed width overflows", "/tmp/fixture");
  assert.deepEqual([linked.findings[0].file, linked.findings[0].line, linked.strict], ["src/App.tsx", 78, 0]);
  const kept = keptReferences("# Board\n\n## References\n1. Lead: A — https://dribbble.com/shots/1-a\n2. C — https://x.com\n\n## Rejected\n- B — https://onepagelove.com/b: no grid\n",
    [{ input: "https://x.com", file: "3.png" }, { input: "https://onepagelove.com/b", file: "2.jpg" }, { input: "https://dribbble.com/shots/1-a", file: "1.jpg" }]);
  assert.deepEqual(kept.map(({ file }) => file), ["1.jpg", "3.png"]);
  const asked = [
    { question: "Pictures?", options: [{ label: "Preview with Pixabay (Recommended)", description: "a key" }, { label: "My photos" },
      { label: "Placeholders", description: "replace later" }] },
    { question: "Likeness?", options: [{ label: "1 · Language only" }, { label: "2 · One device" }, { label: "4 · Its hero and sections" }] },
    { question: "Facts?", options: [{ label: "Leave them out (Recommended)" }, { label: "I will type them" }] },
  ];
  assert.deepEqual(autoAnswers(asked, { likeness: 3 }), { "Pictures?": "Placeholders", "Likeness?": "2 · One device", "Facts?": "Leave them out (Recommended)" });
  assert.equal(autoAnswers([{ question: "Q", options: [{ label: "Nivel 1" }, { label: "Nivel 3" }] }])["Q"], "Nivel 3");
  assert.equal(autoAnswers(asked, { pixabay: true })["Pictures?"], "Preview with Pixabay (Recommended)");
  assert.equal(boardLikeness("# Board\nLikeness: 3 of 5 · ceiling 4 (a gallery shot)\n"), 3);
  assert.equal(boardLikeness("# Board\n"), null);
  process.stdout.write("selftest passed\n");
};

// ---------------------------------------------------------------------------------------------

const USAGE = `Usage: node eval/score.mjs <command>

  prepare <run|${Object.keys(SUITES).join("|")}> --label <label> [--agent claude|codex] [--kit <tgz>]
  run <run|${Object.keys(SUITES).join("|")}> --label <label> [--kit <tgz>] [--likeness 3] [--budget 60]
  capture <project> --brief <id> --variant brand|derived --label <label> [--agent claude|codex] [--url <base>] [--transcript <file>]
  reprocess --label <label>
  judge --label <label> [--run <id>] [--force] [--model opus] [--versus <label>]
  summary --label <label> [--against <label>]
  review --from <label>/<run> --label <label> --runner ${RUNNERS.join("|")} [--runs 3] [--control] [--dry]
  rescore --from <label>/<run> --label <label> [--runner <runner>]
  selftest`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    brief: { type: "string" }, variant: { type: "string" }, label: { type: "string" }, url: { type: "string" },
    agent: { type: "string" }, transcript: { type: "string" }, run: { type: "string" }, force: { type: "boolean" },
    model: { type: "string", default: "opus" }, from: { type: "string" }, runner: { type: "string" },
    runs: { type: "string" }, control: { type: "boolean" }, dry: { type: "boolean" }, against: { type: "string" },
    kit: { type: "string" }, likeness: { type: "string" }, budget: { type: "string" }, versus: { type: "string" },
  },
});
const [command, target] = positionals;
const need = (...names) => {
  const missing = names.filter((name) => !values[name]);
  if (missing.length) fail(`Missing --${missing.join(", --")}.\n\n${USAGE}`);
};

if (command === "prepare") {
  if (!target) fail(USAGE);
  need("label");
  prepare(target, values);
} else if (command === "run") {
  if (!target) fail(USAGE);
  need("label");
  await run(target, values);
} else if (command === "capture") {
  if (!target) fail(USAGE);
  need("brief", "variant", "label");
  capture(target, values);
} else if (command === "reprocess") {
  need("label");
  reprocess(values.label);
} else if (command === "judge") {
  need("label");
  await judge(values.label, values);
} else if (command === "summary") {
  need("label");
  summarize(values.label, values);
} else if (command === "review") {
  need("from", "label", "runner");
  review(values.from, { ...values, runs: Number(values.runs ?? 3) });
} else if (command === "rescore") {
  need("from", "label");
  rescore(values.from, values);
} else if (command === "selftest") {
  selftest();
} else {
  fail(USAGE);
}
