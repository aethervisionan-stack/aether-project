/**
 * Busca real do Modo Hunter nas plataformas concorrentes.
 * Cidades: Bauru e São Paulo.
 * Exige URLs hospedadas em anota.ai, goomer.app, cardapioweb.com,
 * menudino.com ou olaclick.com/ola.click, com WhatsApp extraído.
 */

import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3015";

const HOSTS_CONCORRENTES = [
  "anota.ai",
  "goomer.app",
  "cardapioweb.com",
  "menudino.com",
  "olaclick.com",
  "olaclick.app",
  "ola.click",
];

type Lead = {
  nome?: string;
  cidade?: string;
  cidadeUF?: string;
  concorrenteUrl?: string;
  telefoneWhatsapp?: string;
  plataformaDetectada?: string;
  concorrenteNome?: string;
};

function fail(message: string): never {
  throw new Error(message);
}

function hostDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function ehConcorrente(url: string): boolean {
  const host = hostDe(url);
  return HOSTS_CONCORRENTES.some((item) => host === item || host.endsWith(`.${item}`));
}

function ehInstitucional(url: string): boolean {
  const host = hostDe(url);
  if (!host) return true;
  if (ehConcorrente(url)) {
    const path = (() => {
      try {
        return new URL(url).pathname;
      } catch {
        return "";
      }
    })();
    if (
      host === "anota.ai" ||
      host === "goomer.app" ||
      host === "cardapioweb.com" ||
      host === "menudino.com" ||
      host === "olaclick.com" ||
      host === "ola.click"
    ) {
      return path === "/" || path === "";
    }
    return false;
  }
  return true;
}

async function waitForServer(url: string, ms = 90000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404 || res.status === 401) return;
    } catch {
      /* still booting */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  fail(`Servidor não respondeu em ${url}`);
}

function authHeader(): string {
  const homolog = String(process.env.SAAS_HOMOLOG_SECRET || "").trim();
  if (!homolog) fail("SAAS_HOMOLOG_SECRET ausente para autenticar o teste local.");
  return `Bearer ${homolog}`;
}

async function buscar(path: string, cidade: string, nicho: string) {
  const started = Date.now();
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader(),
    },
    body: JSON.stringify({
      pais: "BR",
      cidade,
      nicho,
      incluirVistas: true,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    error?: string;
    diagnostico?: string;
    oportunidades?: Lead[];
    results?: Lead[];
    leads?: Lead[];
    source?: string;
  };
  const lista = body.oportunidades || body.results || body.leads || [];
  return { res, body, lista, ms: Date.now() - started };
}

function resumo(lista: Lead[]) {
  const concorrentes = lista.filter((item) => ehConcorrente(String(item.concorrenteUrl || "")));
  const institucionais = lista.filter((item) =>
    ehInstitucional(String(item.concorrenteUrl || "")),
  );
  const comWhatsapp = concorrentes.filter(
    (item) => String(item.telefoneWhatsapp || "").replace(/\D/g, "").length >= 10,
  );
  const porHost: Record<string, number> = {};
  for (const item of concorrentes) {
    const host = hostDe(String(item.concorrenteUrl || ""));
    const raiz =
      HOSTS_CONCORRENTES.find((candidato) => host === candidato || host.endsWith(`.${candidato}`)) ||
      host;
    porHost[raiz] = (porHost[raiz] || 0) + 1;
  }
  return {
    total: lista.length,
    concorrentes: concorrentes.length,
    institucionais: institucionais.length,
    comWhatsapp: comWhatsapp.length,
    porHost,
    amostra: concorrentes.slice(0, 12).map((item) => ({
      nome: item.nome,
      plataforma: item.plataformaDetectada || item.concorrenteNome,
      url: item.concorrenteUrl,
      whatsapp: item.telefoneWhatsapp || "",
      cidade: item.cidadeUF || item.cidade,
    })),
  };
}

async function main() {
  let child: ChildProcess | null = null;
  try {
    try {
      await waitForServer(`${BASE}/parceiros`, 2500);
    } catch {
      child = spawn("npx", ["next", "dev", "-p", "3015"], {
        cwd: process.cwd(),
        stdio: "ignore",
        shell: true,
      });
      await waitForServer(`${BASE}/parceiros`);
    }

    const buscas = [
      { path: "/api/hunter/buscar", cidade: "Bauru", nicho: "pizzaria" },
      { path: "/api/afiliados/hunter-concorrencia", cidade: "São Paulo", nicho: "pizzaria" },
    ] as const;

    const relatorio: Array<Record<string, unknown>> = [];
    for (const busca of buscas) {
      const hit = await buscar(busca.path, busca.cidade, busca.nicho);
      if (!hit.res.ok) {
        fail(
          `${busca.path} ${busca.nicho} em ${busca.cidade} falhou (${hit.res.status}): ${hit.body.error || hit.body.diagnostico || "erro"}`,
        );
      }
      const stats = resumo(hit.lista);
      console.log(
        JSON.stringify({
          endpoint: busca.path,
          cidade: busca.cidade,
          nicho: busca.nicho,
          ms: hit.ms,
          source: hit.body.source || null,
          ...stats,
        }),
      );
      relatorio.push({
        endpoint: busca.path,
        cidade: busca.cidade,
        nicho: busca.nicho,
        ms: hit.ms,
        source: hit.body.source || null,
        ...stats,
      });
      if (stats.concorrentes < 3) {
        fail(
          `${busca.cidade} retornou só ${stats.concorrentes} lojas em domínios concorrentes.`,
        );
      }
      if (stats.institucionais > 0) {
        fail(`${busca.cidade} ainda devolveu ${stats.institucionais} sites institucionais.`);
      }
      if (stats.comWhatsapp < 1) {
        fail(`${busca.cidade} não extraiu WhatsApp de nenhuma loja concorrente.`);
      }
    }

    console.log(JSON.stringify({ ok: true, erros: 0, buscas: relatorio }, null, 2));
  } finally {
    if (child?.pid) {
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", String(child.pid), "/f", "/t"], {
          stdio: "ignore",
          shell: true,
        });
      } else {
        child.kill("SIGTERM");
      }
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
