// Assembles the minimal node_modules tree needed by `prisma migrate deploy` in
// the runtime image. Next's standalone output already contains the app runtime
// dependencies, so the full production node_modules (nearly 1 GB) would be
// almost entirely unused in the container.

import fetchEngine from "@prisma/fetch-engine";
import enginesPkg from "@prisma/engines-version";
import fs from "node:fs";
import path from "node:path";

const { BinaryType, download } = fetchEngine;
const { enginesVersion } = enginesPkg;

const sourceRoot = path.resolve("node_modules");
const destRoot = path.resolve("prisma-runtime/node_modules");
const prismaTarget =
  process.arch === "arm64" ? "linux-musl-arm64-openssl-3.0.x" : "linux-musl-openssl-3.0.x";
const engineName = `schema-engine-${prismaTarget}`;
const sourceEngine = path.join(sourceRoot, "@prisma", "engines", engineName);

if (!fs.existsSync(sourceEngine)) {
  console.log(`Fetching Prisma schema engine for ${prismaTarget}...`);
  await download({
    binaries: { [BinaryType.SchemaEngineBinary]: path.join(sourceRoot, "@prisma", "engines") },
    version: enginesVersion,
    binaryTargets: [prismaTarget],
    showProgress: true,
    failSilent: false,
  });
}

const seen = new Set();

function visit(pkg) {
  if (seen.has(pkg)) return;
  seen.add(pkg);

  const pkgDir = path.join(sourceRoot, pkg);
  const pkgJsonPath = path.join(pkgDir, "package.json");
  if (!fs.existsSync(pkgJsonPath)) return;

  const destDir = path.join(destRoot, pkg);
  fs.mkdirSync(path.dirname(destDir), { recursive: true });
  fs.cpSync(pkgDir, destDir, { recursive: true });

  const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
  for (const dep of Object.keys(pkgJson.dependencies ?? {})) visit(dep);
  for (const dep of Object.keys(pkgJson.optionalDependencies ?? {})) {
    if (fs.existsSync(path.join(sourceRoot, dep, "package.json"))) visit(dep);
  }
}

fs.rmSync(path.resolve("prisma-runtime"), { recursive: true, force: true });
for (const pkg of ["prisma", "dotenv"]) visit(pkg);

// These are only used by `prisma studio` / dev-server features.
for (const unused of [
  "@prisma/studio-core/dist/ui",
  "@prisma/studio-core/dist/metafile-cjs.json",
  "@prisma/studio-core/dist/metafile-esm.json",
  "@prisma/dev/dist/runtime-assets",
]) {
  fs.rmSync(path.join(destRoot, unused), { recursive: true, force: true });
}

const arch = process.arch === "arm64" ? "arm64" : "x64";
const engine = path.join(destRoot, "@prisma", "engines", engineName);
if (!fs.existsSync(engine)) {
  throw new Error(`Prisma musl schema engine missing at ${engine} (${arch})`);
}

console.log(`Prepared ${seen.size} Prisma runtime packages`);
