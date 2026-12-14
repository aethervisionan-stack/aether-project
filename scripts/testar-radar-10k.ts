import { readFileSync } from "node:fs";

function carregarEnv() {
  const texto = readFileSync(".env.local", "utf8").replace(/^\uFEFF/, "");
  for (const linha of texto.split(/\r?\n/)) {
    const corte = linha.indexOf("=");
    if (corte <= 0 || linha.trim().startsWith("#")) continue;
    const chave = linha.slice(0, corte).trim();
    const valor = linha.slice(corte + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[chave]) process.env[chave] = valor;
  }
}

type Pagina = {
  lojas: Array<{ id: string; nome: string; cidade: string; estado?: string; nicho: string; url: string }>;
  paginacao: { total: number; pagina: number; paginas: number };
  warning?: string;
};

async function main() {
  carregarEnv();
  const { paginarLojasBrasil } = await import("../lib/saas/lojas-globais");
  const falhas: string[] = [];

  async function checar(
    nome: string,
    opts: { estado?: string; cidade?: string; nicho?: string; pagina?: number },
    validar: (pagina: Pagina) => string | null,
  ) {
    const pagina = (await paginarLojasBrasil(opts)) as Pagina;
    const erro = validar(pagina);
    if (erro) {
      falhas.push(`${nome}: ${erro}`);
      console.log(`FAIL ${nome} — ${erro}`);
      return pagina;
    }
    console.log(`OK ${nome} — ${pagina.lojas.length} cards · total ${pagina.paginacao.total}`);
    return pagina;
  }

  for (const uf of ["SP", "RJ", "MG", "PR", "BA"]) {
    await checar(`estado ${uf}`, { estado: uf, nicho: "Todos", pagina: 1 }, (pagina) => {
      if (pagina.lojas.length === 0) return "lista vazia";
      const fora = pagina.lojas.filter((loja) => loja.estado !== uf);
      return fora.length ? `${fora.length} lojas fora de ${uf}` : null;
    });
  }

  for (const cidade of ["Bauru", "São Paulo", "Sao Paulo", "Curitiba", "Salvador"]) {
    await checar(`cidade ${cidade}`, { cidade, nicho: "Todos", pagina: 1 }, (pagina) => {
      if (pagina.lojas.length === 0) return "lista vazia";
      const alvo = cidade
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      const fora = pagina.lojas.filter((loja) => {
        const nome = loja.cidade
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
        return !nome.includes(alvo);
      });
      return fora.length ? `${fora.length} lojas de outra cidade` : null;
    });
  }

  for (const nicho of ["Hamburgueria", "Pizzaria", "Açaí", "Acai", "Barbearia"]) {
    await checar(`nicho ${nicho}`, { nicho, pagina: 1 }, (pagina) => {
      if (pagina.lojas.length === 0) return "lista vazia";
      return null;
    });
  }

  const vistas = new Set<string>();
  for (const numero of [1, 2, 3]) {
    const pagina = await checar(`página ${numero}`, { nicho: "Todos", pagina: numero }, (atual) => {
      if (atual.lojas.length === 0) return "lista vazia";
      if (atual.lojas.length > 20) return `${atual.lojas.length} cards`;
      return null;
    });
    for (const loja of pagina?.lojas || []) {
      if (vistas.has(loja.url)) falhas.push(`página ${numero} repetiu ${loja.nome}`);
      vistas.add(loja.url);
    }
  }

  if (falhas.length) {
    console.log(`\n${falhas.length} falha(s)`);
    process.exit(1);
  }
  console.log("\nRadar nacional validado.");
}

main().catch((erro) => {
  console.error(erro instanceof Error ? erro.message : "Falha no teste.");
  process.exit(1);
});
