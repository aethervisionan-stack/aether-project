#!/usr/bin/env node
/**
 * Start Next.js on an exclusive local port.
 * Prefers 3010; if taken, advances to the next free port (never kills listeners).
 */
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PREFERRED_PORT = Number(process.env.PORT || 3010);
const MAX_TRIES = 30;

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, "0.0.0.0");
  });
}

async function findFreePort(start) {
  for (let i = 0; i < MAX_TRIES; i++) {
    const port = start + i;
    if (await isPortFree(port)) return port;
  }
  throw new Error(
    `No free port found from ${start} to ${start + MAX_TRIES - 1}`,
  );
}

const port = await findFreePort(PREFERRED_PORT);
if (port !== PREFERRED_PORT) {
  console.log(
    `[dev-port] Port ${PREFERRED_PORT} busy — using free port ${port} (did not kill existing listeners).`,
  );
} else {
  console.log(`[dev-port] Using exclusive port ${port}`);
}

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, "..");
const nextBin = path.join(
  projectRoot,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);

const child = spawn(
  process.execPath,
  [nextBin, "dev", "--turbopack", "-p", String(port)],
  {
    cwd: projectRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(port),
    },
  },
);

const forward = (signal) => {
  if (!child.killed) child.kill(signal);
};

process.on("SIGINT", () => forward("SIGINT"));
process.on("SIGTERM", () => forward("SIGTERM"));

child.on("exit", (code, signal) => {
  if (signal) process.exit(1);
  process.exit(code ?? 0);
});
