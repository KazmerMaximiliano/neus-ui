import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { NEUS_DIR } from "./neus.consts.mjs";
import { stopServer } from "./shot.mjs";

const HELP = `Usage: npx neus-ui clean

Stops the dev server neus-ui shot started and deletes ${NEUS_DIR}/: the reference captures,
screenshots, comparisons and logs neus-ui inspire and neus-ui shot left there. The design skill
runs it once every check of a page is done; the next round captures again.

With NEUS_KEEP_ARTIFACTS set it stops the server and keeps the files (evaluation runs read them).

Options:
  -h, --help   Show this help`;

const size = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile()).reduce((sum, entry) => sum + statSync(path.join(entry.parentPath, entry.name)).size, 0);

export const run = (argv, root = process.cwd()) => {
  const { values } = parseArgs({ args: argv, options: { help: { type: "boolean", short: "h" } } });
  if (values.help) {
    process.stdout.write(`${HELP}\n`);
    return 0;
  }
  const dir = path.join(root, NEUS_DIR);
  if (!existsSync(dir)) {
    process.stdout.write(`Nothing to clean: there is no ${NEUS_DIR}/.\n`);
    return 0;
  }
  const stopped = stopServer(root);
  if (process.env.NEUS_KEEP_ARTIFACTS) {
    process.stdout.write(`${stopped}\nKept ${NEUS_DIR}/ (NEUS_KEEP_ARTIFACTS is set).\n`);
    return 0;
  }
  const megabytes = size(dir) / 1024 / 1024;
  rmSync(dir, { recursive: true, force: true });
  process.stdout.write(`${stopped}\nRemoved ${NEUS_DIR}/ (${megabytes.toFixed(1)} MB).\n`);
  return 0;
};
