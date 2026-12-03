#!/usr/bin/env node
/**
 * Exclusive local port owner for THIS aether-project SaaS landing.
 * Always binds PORT (default 3010). Never migrates to another port.
 * Steals 3010 back from foreign listeners for this app only.
 */
import { createServer } from "node:net";
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const CLAIM_PORT = Number(process.env.PORT || 3010);
const CLAIM_OWNER = "aether-project-saas-loja";
const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(root, "..");
const lockDir = path.join(projectRoot, ".cursor");
const lockPath = path.join(lockDir, `dev-port-${CLAIM_PORT}.lock`);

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

function writeLock(extra = {}) {
  if (!existsSync(lockDir)) mkdirSync(lockDir, { recursive: true });
  writeFileSync(
    lockPath,
    `${JSON.stringify(
      {
        owner: CLAIM_OWNER,
        port: CLAIM_PORT,
        projectRoot,
        claimedAt: new Date().toISOString(),
        claimedBy: "scripts/dev-port.mjs",
        note: "Port 3010 reserved exclusively for aether-project SaaS Loja landing.",
        ...extra,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
}

function clearLock() {
  try {
    if (existsSync(lockPath)) unlinkSync(lockPath);
  } catch {
    /* ignore */
  }
}

function listPidsOnPort(port) {
  if (process.platform !== "win32") {
    try {
      return execFileSync("lsof", ["-ti", `tcp:${port}`], { encoding: "utf8" })
        .split(/\s+/)
        .map((s) => Number.parseInt(s, 10))
        .filter((n) => Number.isFinite(n) && n > 0);
    } catch {
      return [];
    }
  }
  try {
    const out = execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        `Get-NetTCPConnection -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 }`,
      ],
      { encoding: "utf8" },
    );
    return out
      .split(/\r?\n/)
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0);
  } catch {
    return [];
  }
}

function killPid(pid) {
  if (!pid || pid === process.pid) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      process.kill(pid, "SIGTERM");
    }
  } catch {
    /* ignore */
  }
}

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function ensureExclusivePort(port) {
  if (await isPortFree(port)) {
    console.log(`[dev-port] Claim ${port} for ${CLAIM_OWNER} (free).`);
    return;
  }
  const pids = listPidsOnPort(port);
  console.log(
    `[dev-port] Port ${port} busy [${pids.join(", ") || "unknown"}] — stealing for ${CLAIM_OWNER}.`,
  );
  for (const pid of pids) killPid(pid);
  try {
    const prev = JSON.parse(readFileSync(lockPath, "utf8"));
    if (prev.wrapperPid) killPid(prev.wrapperPid);
    if (prev.nextPid) killPid(prev.nextPid);
  } catch {
    /* ignore */
  }
  for (let i = 0; i < 20; i++) {
    if (await isPortFree(port)) {
      console.log(`[dev-port] Exclusive ownership of ${port} restored.`);
      return;
    }
    await sleep(250);
  }
  throw new Error(
    `[dev-port] Could not exclusively bind ${port} for ${CLAIM_OWNER}. Will not use another port.`,
  );
}

await ensureExclusivePort(CLAIM_PORT);

const nextBin = path.join(
  projectRoot,
  "node_modules",
  "next",
  "dist",
  "bin",
  "next",
);
if (!existsSync(nextBin)) {
  throw new Error(`[dev-port] Next.js binary missing at ${nextBin}`);
}

writeLock({ wrapperPid: process.pid, nextPid: null, status: "starting" });
console.log(`[dev-port] Using exclusive port ${CLAIM_PORT} · owner=${CLAIM_OWNER}`);

const child = spawn(
  process.execPath,
  [nextBin, "dev", "--turbopack", "-p", String(CLAIM_PORT)],
  {
    cwd: projectRoot,
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(CLAIM_PORT),
      NEXT_PUBLIC_APP_URL:
        process.env.NEXT_PUBLIC_APP_URL || `http://localhost:${CLAIM_PORT}`,
    },
  },
);

writeLock({
  wrapperPid: process.pid,
  nextPid: child.pid ?? null,
  status: "running",
});

const forward = (signal) => {
  if (!child.killed) child.kill(signal);
};
process.on("SIGINT", () => forward("SIGINT"));
process.on("SIGTERM", () => forward("SIGTERM"));
child.on("exit", (code, signal) => {
  clearLock();
  if (signal) process.exit(1);
  process.exit(code ?? 0);
});
