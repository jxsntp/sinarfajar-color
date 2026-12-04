import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { Prisma, PrismaClient } from "@prisma/client";

function configureWindowsPrismaEngine() {
  if (
    process.platform !== "win32" ||
    process.env.PRISMA_QUERY_ENGINE_LIBRARY ||
    process.env.PRISMA_QUERY_ENGINE_BINARY
  ) return;

  try {
    const nodeModule = process.getBuiltinModule("node:module");
    const fromProject = nodeModule.createRequire(join(process.cwd(), "package.json"));
    const fromPrisma = nodeModule.createRequire(fromProject.resolve("prisma/package.json"));
    const { enginesVersion } = fromPrisma("@prisma/engines") as { enginesVersion: string };
    const engine = join(dirname(fromPrisma.resolve("@prisma/engines/package.json")), "query_engine-windows.dll.node");
    // The CLI copies this library into the generated client. Loading the matching
    // source keeps Windows from locking the copy that prisma generate replaces.
    const version = Prisma.prismaVersion;
    if ("engine" in version && version.engine === enginesVersion && existsSync(engine)) {
      process.env.PRISMA_QUERY_ENGINE_LIBRARY = engine;
    }
  } catch (error) {
    // A runtime installation can omit the Prisma CLI and use its generated copy.
    if (!(error instanceof Error && "code" in error && error.code === "MODULE_NOT_FOUND")) throw error;
  }
}

const shared = globalThis as typeof globalThis & { inauraDb?: PrismaClient };
configureWindowsPrismaEngine();
// Development and tests reach the hosted database across the network (docs/DECISIONS.md, 2026-12-04),
// so a transaction needs more time there than next to the database in the hosted region.
const remote = process.env.APP_ENV === "development";
/** Transaction options: the given timeout in hosted environments, at least a minute in development. */
export function transactionTime(timeout = 5_000) {
  return remote ? { timeout: Math.max(timeout, 60_000), maxWait: 20_000 } : { timeout };
}
export const db = shared.inauraDb ?? new PrismaClient({
  errorFormat: "minimal",
  ...(remote ? { transactionOptions: transactionTime() } : {}),
});
if (process.env.NODE_ENV !== "production") shared.inauraDb = db;
