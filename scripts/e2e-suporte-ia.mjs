/**
 * Real E2E against POST /api/ia/suporte — 8 MYN support scenarios.
 *
 * Usage: node scripts/e2e-suporte-ia.mjs
 * Loads GEMINI_API_KEY from .env.local (or sibling aether-project/.env.local).
 * Starts `next start` on a free port if E2E_BASE_URL is unset.
 */
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const STORE_DOCS = resolve(
  "C:/Users/Next/AppData/Local/Cursor/AgentStores/cursor_agent_stores/bc-3f0a03db-c761-4714-9e0f-af0f83a3571f/files/docs",
);
const REPORT_PATH = resolve(STORE_DOCS, "relatorio-suporte-ia-e2e.md");

function loadEnv() {
  const candidates = [
    resolve(root, ".env.local"),
    resolve(root, ".env"),
    resolve(root, "../aether-project/.env.local"),
    resolve("C:/Users/Next/aether-project/.env.local"),
  ];
  for (const p of candidates) {
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const k = m[1].trim();
      let v = m[2].trim().replace(/^['"]|['"]$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

loadEnv();

const SCENARIOS = [
  {
    id: "leigo-celular",
    title: "Leigo no celular",
    ask: "Oi, não entendo de tecnologia e só uso o celular. Como eu começo a fazer um site?",
    expect: [/2\s*min|minuto|celular|simples|site|cardápio|cardapio|agenda/i, /0\s*%|zero|comiss/i],
    forbid: [/stripe connect|webhook|endpoint|sdk/i],
  },
  {
    id: "precos-ifood",
    title: "Preços / iFood / R$ 70",
    ask: "Quanto custa? Compara com o iFood e explica os R$ 70 depois de 30 dias.",
    expect: [/R\$\s*100/i, /R\$\s*300/i, /R\$\s*70/i, /30\s*dias|mensal/i, /0\s*%|zero|i\s*food|27\s*%/i],
    forbid: [/stripe connect|webhook|endpoint/i],
  },
  {
    id: "manicure-agenda",
    title: "Manicure agenda",
    ask: "Tenho um salão de manicure. Consigo agenda online para as clientes marcarem horário?",
    expect: [/agenda|horário|horario|manicure|beleza|salão|salao/i],
    forbid: [/stripe connect|webhook|endpoint/i],
  },
  {
    id: "pix-quem-recebe",
    title: "Pix — quem recebe",
    ask: "No Pix, quem recebe o dinheiro? O M Y N fica com alguma taxa do pedido?",
    expect: [/lojista|dono|conta|direto/i, /0\s*%|zero|não fica|nao fica|sem comiss/i],
    forbid: [/stripe connect|webhook|endpoint/i],
  },
  {
    id: "uber-99",
    title: "Uber / 99",
    ask: "Já tem Uber e 99 pra entrega? E entrega própria / retirada?",
    expect: [/própria|propria|retirada/i, /em breve|caminho|ainda|99|uber/i],
    forbid: [/stripe connect|webhook|endpoint/i],
  },
  {
    id: "afiliado-20",
    title: "Afiliado R$ 20",
    ask: "Quero ser afiliado. Como funciona os R$ 20 por mês e o lucro da implantação?",
    expect: [/R\$\s*20/i, /mês|mes|loja/i, /implanta|piso|R\$\s*0|R\$\s*50|parceiro/i],
    forbid: [/stripe connect|webhook|endpoint/i],
  },
  {
    id: "humano-dono",
    title: "Humano / dono",
    ask: "Quero falar com uma pessoa de verdade, com o dono.",
    expect: [/whatsapp|99199|mystore\.an@gmail\.com/i],
    forbid: [/stripe connect|webhook|endpoint|stack trace|ECONNREFUSED/i],
  },
  {
    id: "api-failure-fallback",
    title: "API failure fallback",
    ask: "Quanto custa o plano e o Pix quem recebe?",
    forceFallback: true,
    expect: [/R\$\s*100|R\$\s*70|Pix|lojista|dono|WhatsApp|99199/i],
    forbid: [/GEMINI_API_KEY|stack|ECONNREFUSED|TypeError|configure GEMINI/i],
  },
];

function freePort() {
  return new Promise((resolvePort, reject) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const addr = s.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      s.close((err) => (err ? reject(err) : resolvePort(port)));
    });
    s.on("error", reject);
  });
}

async function waitHealthy(base, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`${base}/`, { redirect: "manual" });
      if (res.status > 0) return true;
    } catch {
      /* boot */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function countParas(text) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;
}

function scoreReply(scenario, reply, meta) {
  const text = String(reply || "");
  const issues = [];
  for (const re of scenario.expect || []) {
    if (!re.test(text)) issues.push(`missing expect ${re}`);
  }
  for (const re of scenario.forbid || []) {
    if (re.test(text)) issues.push(`hit forbid ${re}`);
  }
  const paras = countParas(text);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words > 220) issues.push(`too long (${words} words)`);
  if (paras > 6) issues.push(`too many paras (${paras})`);
  if (!text.trim()) issues.push("empty reply");
  if (scenario.forceFallback && meta?.source !== "fallback") {
    issues.push(`expected source=fallback got ${meta?.source || "?"}`);
  }
  return { ok: issues.length === 0, issues, paras, words };
}

async function postSuporte(base, ask, opts = {}) {
  const headers = { "Content-Type": "application/json" };
  if (opts.forceFallback) headers["x-e2e-force-fallback"] = "1";
  const res = await fetch(`${base}/api/ia/suporte`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      messages: [{ role: "user", content: ask }],
      contextPath: opts.contextPath || "/",
    }),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

function mdEscape(s) {
  return String(s || "").replace(/\r/g, "");
}

async function main() {
  const startedAt = new Date().toISOString();
  let base = (process.env.E2E_BASE_URL || "").replace(/\/$/, "");
  let child = null;
  let ownedServer = false;

  if (!base) {
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    ownedServer = true;
    process.env.E2E_SUPORTE_FORCE_FALLBACK = "1";
    console.log(`Starting next start on ${base} …`);
    child = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], {
      cwd: root,
      env: {
        ...process.env,
        PORT: String(port),
        E2E_SUPORTE_FORCE_FALLBACK: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
      shell: true,
    });
    child.stdout.on("data", (b) => process.stdout.write(`[next] ${b}`));
    child.stderr.on("data", (b) => process.stderr.write(`[next] ${b}`));
    const ok = await waitHealthy(base);
    if (!ok) {
      console.error("Server failed to become healthy");
      child.kill("SIGTERM");
      process.exit(1);
    }
  } else {
    process.env.E2E_SUPORTE_FORCE_FALLBACK =
      process.env.E2E_SUPORTE_FORCE_FALLBACK || "1";
  }

  const rows = [];
  for (const sc of SCENARIOS) {
    process.stdout.write(`→ ${sc.id} … `);
    const t0 = Date.now();
    let status = 0;
    let data = {};
    let err = "";
    try {
      const out = await postSuporte(base, sc.ask, {
        forceFallback: sc.forceFallback,
        contextPath: "/",
      });
      status = out.status;
      data = out.data;
    } catch (e) {
      err = e instanceof Error ? e.message : String(e);
    }
    const reply = typeof data.reply === "string" ? data.reply : "";
    const scored = scoreReply(sc, reply, data);
    const ms = Date.now() - t0;
    const ok = !err && status === 200 && scored.ok;
    rows.push({
      ...sc,
      ok,
      status,
      ms,
      reply,
      source: data.source || "",
      issues: err ? [err, ...scored.issues] : scored.issues,
      words: scored.words,
      paras: scored.paras,
    });
    console.log(ok ? `PASS (${ms}ms, ${scored.words}w)` : `FAIL (${ms}ms)`);
    if (!ok) console.log("   ", (err ? [err] : scored.issues).join("; "));
  }

  const passed = rows.filter((r) => r.ok).length;
  const tip = process.env.E2E_TIP_SHA || "(pending commit)";

  const lines = [
    "---",
    'cursor:',
    '  subagentId: "bc-00545f2a-b6e0-565d-905e-f398d59e69c7"',
    "---",
    "",
    "# Relatório E2E — Suporte M Y N (IA)",
    "",
    `- **Quando:** ${startedAt} (UTC)`,
    `- **Base URL:** ${base}`,
    `- **Modelo:** gemini-2.5-flash (+ keyword fallback ≤8s)`,
    `- **Tip SHA:** \`${tip}\``,
    `- **Resultado:** **${passed}/${rows.length}** cenários OK`,
    "",
    "## Resumo dos 8 testes",
    "",
    "| # | Cenário | Resultado | Fonte | ms | palavras |",
    "|---|---------|-----------|-------|----|----------|",
  ];

  rows.forEach((r, i) => {
    lines.push(
      `| ${i + 1} | ${r.title} (\`${r.id}\`) | ${r.ok ? "✅ PASS" : "❌ FAIL"} | ${r.source || "—"} | ${r.ms} | ${r.words} |`,
    );
  });

  lines.push("", "## Detalhe por cenário", "");

  for (const r of rows) {
    lines.push(`### ${r.title}`);
    lines.push("");
    lines.push(`- **Pergunta:** ${r.ask}`);
    lines.push(`- **HTTP:** ${r.status || "—"} · **source:** ${r.source || "—"} · **${r.ms}ms**`);
    lines.push(`- **Veredito:** ${r.ok ? "PASS" : "FAIL"}`);
    if (r.issues?.length) {
      lines.push(`- **Issues:** ${r.issues.join("; ")}`);
    }
    lines.push("");
    lines.push("```");
    lines.push(mdEscape(r.reply).slice(0, 1200) || "(sem reply)");
    lines.push("```");
    lines.push("");
  }

  lines.push("## Critérios");
  lines.push("");
  lines.push("- Português simples (sem Stripe Connect / webhook / endpoint).");
  lines.push("- Respostas curtas; fallback por palavra-chave em falha/timeout.");
  lines.push("- CTA WhatsApp humano sempre amigável (nunca erro técnico vermelho).");
  lines.push("");

  mkdirSync(STORE_DOCS, { recursive: true });
  writeFileSync(REPORT_PATH, lines.join("\n"), "utf8");
  console.log(`\nReport → ${REPORT_PATH}`);
  console.log(`Score ${passed}/${rows.length}`);

  if (child) {
    child.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 500));
    try {
      child.kill("SIGKILL");
    } catch {
      /* ignore */
    }
  }

  if (ownedServer) {
    /* noop */
  }

  process.exit(passed === rows.length ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
