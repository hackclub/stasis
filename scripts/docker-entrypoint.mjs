// Runs Prisma migrations, then replaces this process with the Next.js server.
// The hardened runtime image has no shell, so both steps run via Node.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");

// DHI's os-release (ID=dhi) isn't detected as musl by Prisma, so point it at
// the musl schema engine fetched during the build.
const prismaTarget =
  process.arch === "arm64" ? "linux-musl-arm64-openssl-3.0.x" : "linux-musl-openssl-3.0.x";
const schemaEngine = path.join(
  root,
  "node_modules",
  "@prisma",
  "engines",
  `schema-engine-${prismaTarget}`,
);
if (!fs.existsSync(schemaEngine)) {
  throw new Error(`Prisma schema engine not found at ${schemaEngine}`);
}
process.env.PRISMA_SCHEMA_ENGINE_BINARY = schemaEngine;

const migrate = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});

if (migrate.error) throw migrate.error;
if (migrate.status !== 0) {
  process.exit(migrate.status ?? 1);
}

const server = path.join(root, "server.js");
if (typeof process.execve !== "function") {
  throw new Error("process.execve is required to start the server (Node.js 22.15+)");
}
process.execve(process.execPath, [process.execPath, server], process.env);
