/**
 * Busca real do Modo Hunter: Pizzaria em São Paulo e Hamburgueria em Bauru.
 * Exige dezenas de lojas reais com nome, endereço, telefone e link ativo.
 */

import { spawn, type ChildProcess } from "node:child_process";
import dotenv from "dotenv";
import { hostCardapioWhitelist } from "../lib/saas/hunter-concorrencia";
import { checarUrlViva } from "../lib/hunter/validarLeads";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3015";

type Lead = {
  nome?: string;
  cidade?: string;
  cidadeUF?: string;
  concorrenteUrl?: string;
  telefoneWhatsapp?: string;
  siteExpirado?: boolean;
  linkVivo?: boolean;
  plataformaAtiva?: boolean;
  whatsappStatus?: string;
};

function fail(message: string): never {
  throw new Error(message);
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
  const comNome = lista.filter((item) => String(item.nome || "").trim().length >= 2);
  const comEndereco = lista.filter((item) =>
    String(item.cidadeUF || item.cidade || "").trim().length >= 2,
  );
  const comTelefone = lista.filter(
    (item) => String(item.telefoneWhatsapp || "").replace(/\D/g, "").length >= 10,
  );
  const comCelular = lista.filter((item) => item.whatsappStatus === "valido");
  const comUrlAtiva = lista.filter((item) => {
    const url = String(item.concorrenteUrl || "").trim();
    if (!url || item.siteExpirado) return false;
    return item.linkVivo !== false;
  });
  const comTelefoneEUrl = lista.filter((item) => {
    const tel = String(item.telefoneWhatsapp || "").replace(/\D/g, "").length >= 10;
    const url = String(item.concorrenteUrl || "").trim();
    return tel && url && !item.siteExpirado;
  });
  const expiradosFalsos = lista.filter(
    (item) =>
      item.siteExpirado &&
      hostCardapioWhitelist(String(item.concorrenteUrl || "")),
  );
  return {
    total: lista.length,
    comNome: comNome.length,
    comEndereco: comEndereco.length,
    comTelefone: comTelefone.length,
    comCelular: comCelular.length,
    comUrlAtiva: comUrlAtiva.length,
    comTelefoneEUrl: comTelefoneEUrl.length,
    expiradosFalsos: expiradosFalsos.length,
    amostra: lista.slice(0, 8).map((item) => ({
      nome: item.nome,
      cidade: item.cidadeUF || item.cidade,
      telefone: item.telefoneWhatsapp || "",
      url: item.concorrenteUrl || "",
      vivo: Boolean(item.linkVivo || item.plataformaAtiva),
      wa: item.whatsappStatus || "",
    })),
  };
}

async function main() {
  const ifood = await checarUrlViva("https://www.ifood.com.br/delivery/sao-paulo-sp");
  const morto = await checarUrlViva("https://este-dominio-hunter-nao-existe-xyz123.invalid");
  if (!ifood.vivo || ifood.siteExpirado) {
    fail("Whitelist iFood deveria permanecer ativa sem timeout.");
  }
  if (!morto.siteExpirado) {
    fail("Domínio inexistente deveria marcar siteExpirado por ENOTFOUND.");
  }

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
      { path: "/api/hunter/buscar", cidade: "São Paulo", nicho: "Pizzaria" },
      { path: "/api/afiliados/hunter-concorrencia", cidade: "Bauru", nicho: "Hamburgueria" },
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
      if (stats.total < 50) {
        fail(
          `${busca.nicho} em ${busca.cidade} retornou ${stats.total} lojas; o mínimo é 50.`,
        );
      }
      if (stats.comNome < 50 || stats.comEndereco < 40) {
        fail(
          `${busca.nicho} em ${busca.cidade} veio sem nomes/endereços reais suficientes.`,
        );
      }
      if (stats.comTelefone < 20) {
        fail(
          `${busca.nicho} em ${busca.cidade} retornou só ${stats.comTelefone} telefones válidos.`,
        );
      }
      if (stats.comUrlAtiva < 20) {
        fail(
          `${busca.nicho} em ${busca.cidade} retornou só ${stats.comUrlAtiva} links ativos.`,
        );
      }
      if (stats.expiradosFalsos > 0) {
        fail("Cardápios da whitelist foram marcados como expirados.");
      }
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          erros: 0,
          whitelistIfood: ifood,
          dnsMorto: { siteExpirado: morto.siteExpirado, status: morto.status },
          buscas: relatorio,
        },
        null,
        2,
      ),
    );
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
