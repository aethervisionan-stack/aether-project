/**
 * Carga massiva local do Banco de Dados do Modo Hunter.
 * Uso: npm run hunter:fill-db
 */

import dotenv from "dotenv";
import { buscarLojasOpenStreetMap } from "../lib/hunter/competitorSearch";
import { HUNTER_FILL_CIDADES } from "../lib/hunter/brazilCities";
import {
  HUNTER_DB_TETO,
  contarLeadsHunterDb,
  leadTemWhatsappHunterDb,
  normalizarWhatsappHunterDb,
  salvarLeadsHunterDb,
} from "../lib/hunter/hunterLeadsDb";
import type { OportunidadeConcorrencia } from "../lib/saas/hunter-concorrencia";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatar(n: number) {
  return n.toLocaleString("pt-BR");
}

async function main() {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const service = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !service) {
    throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local.");
  }

  const cidades = HUNTER_FILL_CIDADES;
  let total = (await contarLeadsHunterDb()).total;
  console.log(
    `Hunter fill: ${cidades.length} cidades · total inicial ${formatar(total)} · teto ${formatar(HUNTER_DB_TETO)}`,
  );

  for (let i = 0; i < cidades.length; i += 1) {
    if (total >= HUNTER_DB_TETO) {
      console.log(`Teto de ${formatar(HUNTER_DB_TETO)} lojas atingido.`);
      break;
    }
    const item = cidades[i];
    const rotulo = `${item.cidade}/${item.uf}`;
    try {
      const lojas = await buscarLojasOpenStreetMap(
        item.cidade,
        item.uf,
        "Todos os Nichos",
        { longo: true, limite: 2500 },
      );
      const items: OportunidadeConcorrencia[] = lojas.map((loja) => ({
        nome: loja.nome,
        cidade: loja.cidade || item.cidade,
        cidadeUF: `${loja.cidade || item.cidade} · ${item.uf}`,
        pais: "BR",
        concorrenteNome: loja.plataforma,
        plataformaDetectada: loja.plataforma,
        nicho: loja.nicho || "Todos os Nichos",
        semSite: Boolean(loja.semSite),
        concorrenteUrl: loja.url,
        telefoneWhatsapp: normalizarWhatsappHunterDb(loja.telefone),
        economiaEstimadaMes: 0,
        motivoOportunidade: "Carga massiva do Banco de Dados do Modo Hunter.",
        chanceMigracao: 55,
      }));
      const salvo = await salvarLeadsHunterDb({
        nicho: "Todos os Nichos",
        items,
        teto: 2500,
      });
      if (salvo.saveError) {
        console.log(
          `[${i + 1}/${cidades.length}] ${rotulo} -> erro ao gravar: ${salvo.saveError}`,
        );
      } else {
        const comWhatsapp = items.filter((lead) =>
          leadTemWhatsappHunterDb(lead.telefoneWhatsapp),
        ).length;
        total = (await contarLeadsHunterDb()).total;
        console.log(
          `[${i + 1}/${cidades.length}] ${rotulo} -> ${lojas.length} achadas | +${salvo.saved} novas salvas (${comWhatsapp} com WhatsApp) | Total no banco: ${formatar(total)}`,
        );
      }
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : String(err);
      console.log(`[${i + 1}/${cidades.length}] ${rotulo} -> pulando: ${mensagem}`);
    }
    if (i < cidades.length - 1 && total < HUNTER_DB_TETO) {
      await esperar(1800);
    }
  }

  total = (await contarLeadsHunterDb()).total;
  console.log(`Hunter fill concluído. Total no banco: ${formatar(total)}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
