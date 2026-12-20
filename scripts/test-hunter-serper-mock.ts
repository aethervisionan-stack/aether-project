/**
 * Valida a busca ao vivo do Hunter com Serper simulada + fallback público.
 * Reproduz o caso de produção: São Paulo / Hamburgueria, URLs sem cidade,
 * páginas lentas e snippet com WhatsApp.
 */

import { buscarLojasConcorrentes } from "../lib/hunter/competitorSearch";

type Organic = { title: string; link: string; snippet: string };

const SERPER_HITS: Organic[] = [
  {
    title: "Smash House - Cardápio Digital",
    link: "https://pedido.anota.ai/loja/smash-house-sp",
    snippet: "Hamburgueria em São Paulo. WhatsApp (11) 98888-1001",
  },
  {
    title: "Burger Lab | Goomer",
    link: "https://burgerlab.goomer.app/",
    snippet: "Peça online. Telefone 11 97777-2002",
  },
  {
    title: "Brasa Burger - Cardápio Web",
    link: "https://app.cardapioweb.com/brasa_burger",
    snippet: "Delivery de hambúrguer. WhatsApp 11966663003",
  },
  {
    title: "Ponto do Burger - MenuDino",
    link: "https://pontodoburger.menudino.com/",
    snippet: "Cardápio em São Paulo",
  },
  {
    title: "Fire Grill - OlaClick",
    link: "https://firegrill.ola.click/",
    snippet: "Hamburgueria delivery",
  },
  {
    title: "Norte Burger - iFood",
    link: "https://www.ifood.com.br/delivery/sao-paulo-sp/norte-burger",
    snippet: "Hambúrguer artesanal",
  },
];

const PUBLIC_HTML = `
  <a href="https://pedido.anota.ai/loja/smash-house-sp">Smash House</a>
  <a href="https://burgerlab.goomer.app/">Burger Lab</a>
  <a href="https://app.cardapioweb.com/brasa_burger">Brasa Burger</a>
`;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function htmlResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html" },
  });
}

function foldMarca(q: string): string {
  const blob = q.toLowerCase();
  if (blob.includes("goomer")) return "goomer";
  if (blob.includes("cardapio web")) return "cardapioweb";
  if (blob.includes("menudino")) return "menudino";
  if (blob.includes("olaclick")) return "olaclick";
  if (blob.includes("ifood")) return "ifood";
  return "anota";
}

function hitMock(marca: string, page: number, indice: number) {
  const n = `${page}${indice}`;
  if (marca === "goomer") {
    return {
      title: `Burger Lab ${n} - Goomer`,
      link: `https://burgerlab${n}.goomer.app/`,
      snippet: "Hamburgueria em São Paulo. WhatsApp (11) 97777-2002",
    };
  }
  if (marca === "cardapioweb") {
    return {
      title: `Brasa Burger ${n} - Cardápio Web`,
      link: `https://app.cardapioweb.com/brasa_burger_${n}`,
      snippet: "Delivery de hambúrguer. WhatsApp 11966663003",
    };
  }
  if (marca === "menudino") {
    return {
      title: `Ponto do Burger ${n} - MenuDino`,
      link: `https://pontodoburger${n}.menudino.com/`,
      snippet: "Cardápio em São Paulo",
    };
  }
  if (marca === "olaclick") {
    return {
      title: `Fire Grill ${n} - OlaClick`,
      link: `https://firegrill${n}.ola.click/`,
      snippet: "Hamburgueria delivery",
    };
  }
  if (marca === "ifood") {
    return {
      title: `Norte Burger ${n} - iFood`,
      link: `https://www.ifood.com.br/delivery/sao-paulo-sp/norte-burger-${n}`,
      snippet: "Hambúrguer artesanal",
    };
  }
  return {
    title: `Smash House ${n} - Cardápio Digital`,
    link: `https://pedido.anota.ai/loja/smash-house-${n}`,
    snippet: "Hamburgueria em São Paulo. WhatsApp (11) 98888-1001",
  };
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

async function main() {
  const originalFetch = globalThis.fetch;
  const chamadas: string[] = [];
  let serperCalls = 0;
  let scrapeCalls = 0;
  const modo = String(process.env.HUNTER_TEST_MODE || "serper");

  process.env.SERPER_API_KEY = modo === "publico" ? "" : "serper-test-key";

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlOf(input);
    chamadas.push(url);
    const signal = init?.signal;
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const esperar = (ms: number) =>
      new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        });
      });

    if (url.includes("google.serper.dev/search") || url.includes("serper.dev")) {
      serperCalls += 1;
      const headers = init?.headers;
      const key = String(
        headers instanceof Headers
          ? headers.get("X-API-KEY") || ""
          : (headers as Record<string, string> | undefined)?.["X-API-KEY"] ||
              (headers as Record<string, string> | undefined)?.["x-api-key"] ||
              "",
      );
      if (modo !== "publico" && key !== "serper-test-key") {
        return jsonResponse({ message: "Unauthorized" }, 403);
      }
      const payload = JSON.parse(String(init?.body || "{}")) as {
        q?: string;
        gl?: string;
        hl?: string;
        num?: number;
        page?: number;
      };
      if (payload.gl !== "br" || payload.hl !== "pt-br" || Number(payload.num) !== 20) {
        return jsonResponse({ message: "payload inválido", organic: [] }, 400);
      }
      if (/\sOR\s/i.test(String(payload.q || ""))) {
        return jsonResponse({ message: "query com OR não suportada neste teste", organic: [] }, 400);
      }
      if (
        /\bsite:/i.test(String(payload.q || "")) ||
        /&/.test(String(payload.q || "")) ||
        /\.(ai|app|com|br)\b/i.test(String(payload.q || "")) ||
        /"[^"]+"/i.test(String(payload.q || ""))
      ) {
        return jsonResponse(
          { message: "Query pattern not allowed for free accounts." },
          400,
        );
      }
      const page = Math.max(1, Number(payload.page) || 1);
      const marca = foldMarca(String(payload.q || ""));
      const organic = [
        {
          title: "Clínica Estética Bella - Cardápio",
          link: "https://pedido.anota.ai/loja/clinica-estetica-bella",
          snippet: "Salão de beleza, manicure e pet shop em São Paulo",
        },
        ...Array.from({ length: 8 }, (_, indice) =>
          hitMock(marca, page, indice),
        ),
      ];
      return jsonResponse({ organic });
    }

    const paginaLoja =
      /^https:\/\/(pedido\.anota\.ai\/|app\.cardapioweb\.com\/|www\.ifood\.com\.br\/|[a-z0-9-]+\.(goomer\.app|menudino\.com|ola\.click))/i.test(
        url,
      );
    if (paginaLoja) {
      scrapeCalls += 1;
      await esperar(6000);
      return htmlResponse("<html><title>Loja</title><body>Cardápio sem cidade</body></html>");
    }

    if (
      url.includes("duckduckgo.com") ||
      url.includes("bing.com") ||
      url.includes("google.com") ||
      url.includes("yahoo.com") ||
      url.includes("jina.ai")
    ) {
      return htmlResponse(PUBLIC_HTML);
    }

    if (url.includes("menudino.com/api") || url.includes("consumerapis.com") || url.includes("ola.click/pt")) {
      return jsonResponse({ merchants: [] });
    }

    return htmlResponse("", 404);
  }) as typeof fetch;

  const inicio = Date.now();
  try {
    const lojas = await buscarLojasConcorrentes({
      cidade: "São Paulo",
      nicho: "Hamburgueria",
    });
    const elapsed = Date.now() - inicio;
    const falhas: string[] = [];
    if (modo === "publico") {
      if (lojas.length < 3) falhas.push(`esperava pelo menos 3 lojas, veio ${lojas.length}`);
    } else if (lojas.length < 25) {
      falhas.push(`esperava pelo menos 25 lojas, veio ${lojas.length}`);
    }
    if (elapsed > 9000) {
      falhas.push(`busca levou ${elapsed}ms e estoura o limite de 10s da Vercel Hobby`);
    }
    if (modo !== "publico") {
      if (serperCalls < 6) falhas.push(`Serper deveria receber as 6 consultas paginadas, veio ${serperCalls}`);
      if (serperCalls > 8) falhas.push(`Serper recebeu consultas demais: ${serperCalls}`);
      const serperInitOk = chamadas.some((item) => item.includes("google.serper.dev/search"));
      if (!serperInitOk) falhas.push("a chamada da Serper não usou https://google.serper.dev/search");
    }
    if (scrapeCalls > 8) {
      falhas.push(`scraping síncrono demais: ${scrapeCalls} páginas`);
    }
    if (lojas.some((loja) => /clinica|estetica|salao|pet shop/i.test(`${loja.nome} ${loja.url}`))) {
      falhas.push("o filtro de serviços deixou passar clínica, salão ou pet shop");
    }
    const comWhats = lojas.filter((loja) => loja.telefone.replace(/\D/g, "").length >= 10);
    if (modo !== "publico" && comWhats.length < 1) {
      falhas.push("o snippet da Serper não gerou WhatsApp");
    }
    console.log(
      JSON.stringify(
        {
          modo,
          elapsed,
          total: lojas.length,
          serperCalls,
          scrapeCalls,
          nomes: lojas.map((loja) => `${loja.plataforma}:${loja.nome}`),
        },
        null,
        2,
      ),
    );
    if (falhas.length) {
      console.error(falhas.join("\n"));
      process.exitCode = 1;
    } else {
      console.log("OK hunter serper mock");
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
}

void main();
