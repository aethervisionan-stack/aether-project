/**
 * Carga massiva contínua do Banco de Dados do Modo Hunter.
 * Uso: npm run hunter:fill-db
 * Não para até hunter_leads_db atingir 100.000 lojas ou a grade do Brasil acabar.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";
import {
  buscarLojasOpenStreetMap,
  buscarLojasOpenStreetMapBbox,
} from "../lib/hunter/competitorSearch";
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

const PROGRESSO_PATH = resolve(process.cwd(), "scripts/.hunter-fill-progress.json");
const CELULA = 0.45;
const PAUSA_MS = 1800;

type FaseFill = 1 | 2;

type ProgressoFill = {
  fase: FaseFill;
  indiceCidade: number;
  uf: string;
  indiceQuadrante: number;
  cidadesConcluidas: string[];
  quadrantesConcluidos: string[];
};

type BBox = { latMin: number; lonMin: number; latMax: number; lonMax: number };

const ESTADOS_FASE2 = [
  "SP",
  "MG",
  "RJ",
  "PR",
  "SC",
  "RS",
  "GO",
  "DF",
  "ES",
  "BA",
  "PE",
  "CE",
  "RN",
  "PB",
  "AL",
  "SE",
  "MA",
  "PI",
  "MT",
  "MS",
  "PA",
  "AM",
  "RO",
  "TO",
] as const;

const BBOX_UF: Record<(typeof ESTADOS_FASE2)[number], BBox> = {
  SP: { latMin: -25.35, lonMin: -53.2, latMax: -19.75, lonMax: -44.1 },
  MG: { latMin: -22.95, lonMin: -51.1, latMax: -14.2, lonMax: -39.85 },
  RJ: { latMin: -23.4, lonMin: -44.9, latMax: -20.75, lonMax: -40.95 },
  PR: { latMin: -26.75, lonMin: -54.65, latMax: -22.5, lonMax: -48.0 },
  SC: { latMin: -29.4, lonMin: -53.85, latMax: -25.95, lonMax: -48.3 },
  RS: { latMin: -33.75, lonMin: -57.65, latMax: -27.05, lonMax: -49.7 },
  GO: { latMin: -19.5, lonMin: -53.25, latMax: -12.4, lonMax: -45.9 },
  DF: { latMin: -16.05, lonMin: -48.3, latMax: -15.5, lonMax: -47.3 },
  ES: { latMin: -21.3, lonMin: -41.9, latMax: -17.85, lonMax: -39.65 },
  BA: { latMin: -18.35, lonMin: -46.65, latMax: -8.5, lonMax: -37.3 },
  PE: { latMin: -9.5, lonMin: -41.4, latMax: -7.25, lonMax: -34.8 },
  CE: { latMin: -7.85, lonMin: -41.45, latMax: -2.75, lonMax: -37.2 },
  RN: { latMin: -6.99, lonMin: -38.6, latMax: -4.8, lonMax: -34.95 },
  PB: { latMin: -8.3, lonMin: -38.8, latMax: -6.0, lonMax: -34.8 },
  AL: { latMin: -10.5, lonMin: -38.25, latMax: -8.8, lonMax: -35.15 },
  SE: { latMin: -11.6, lonMin: -38.25, latMax: -9.5, lonMax: -36.4 },
  MA: { latMin: -10.3, lonMin: -48.75, latMax: -1.0, lonMax: -41.8 },
  PI: { latMin: -10.95, lonMin: -45.95, latMax: -2.7, lonMax: -40.35 },
  MT: { latMin: -18.05, lonMin: -61.65, latMax: -7.3, lonMax: -50.2 },
  MS: { latMin: -24.1, lonMin: -58.2, latMax: -17.15, lonMax: -50.9 },
  PA: { latMin: -9.85, lonMin: -58.9, latMax: 2.6, lonMax: -46.0 },
  AM: { latMin: -9.85, lonMin: -73.8, latMax: 2.25, lonMax: -56.1 },
  RO: { latMin: -13.7, lonMin: -66.85, latMax: -7.9, lonMax: -59.75 },
  TO: { latMin: -13.5, lonMin: -50.75, latMax: -5.15, lonMax: -45.7 },
};

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatar(n: number) {
  return n.toLocaleString("pt-BR");
}

function progressoVazio(): ProgressoFill {
  return {
    fase: 1,
    indiceCidade: 0,
    uf: ESTADOS_FASE2[0],
    indiceQuadrante: 0,
    cidadesConcluidas: [],
    quadrantesConcluidos: [],
  };
}

function lerProgresso(): ProgressoFill {
  try {
    if (!existsSync(PROGRESSO_PATH)) return progressoVazio();
    const bruto = JSON.parse(readFileSync(PROGRESSO_PATH, "utf8")) as Partial<ProgressoFill>;
    return {
      ...progressoVazio(),
      ...bruto,
      fase: bruto.fase === 2 ? 2 : 1,
      indiceCidade: Math.max(0, Number(bruto.indiceCidade) || 0),
      indiceQuadrante: Math.max(0, Number(bruto.indiceQuadrante) || 0),
      cidadesConcluidas: Array.isArray(bruto.cidadesConcluidas) ? bruto.cidadesConcluidas : [],
      quadrantesConcluidos: Array.isArray(bruto.quadrantesConcluidos)
        ? bruto.quadrantesConcluidos
        : [],
    };
  } catch {
    return progressoVazio();
  }
}

function salvarProgresso(progresso: ProgressoFill) {
  writeFileSync(PROGRESSO_PATH, `${JSON.stringify(progresso, null, 2)}\n`, "utf8");
}

function gradeUf(uf: (typeof ESTADOS_FASE2)[number]): BBox[] {
  const box = BBOX_UF[uf];
  const celulas: BBox[] = [];
  for (let lat = box.latMin; lat < box.latMax; lat += CELULA) {
    for (let lon = box.lonMin; lon < box.lonMax; lon += CELULA) {
      celulas.push({
        latMin: Number(lat.toFixed(4)),
        lonMin: Number(lon.toFixed(4)),
        latMax: Number(Math.min(box.latMax, lat + CELULA).toFixed(4)),
        lonMax: Number(Math.min(box.lonMax, lon + CELULA).toFixed(4)),
      });
    }
  }
  return celulas;
}

function oportunidadesDeLojas(
  lojas: Array<{
    nome: string;
    url: string;
    plataforma: string;
    telefone: string;
    cidade: string;
    nicho?: string;
    semSite?: boolean;
  }>,
  cidadePadrao: string,
  uf: string,
): OportunidadeConcorrencia[] {
  return lojas.map((loja) => ({
    nome: loja.nome,
    cidade: loja.cidade || cidadePadrao,
    cidadeUF: `${loja.cidade || cidadePadrao} · ${uf}`,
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
}

async function gravarLote(
  items: OportunidadeConcorrencia[],
): Promise<{ achadas: number; novas: number; whatsapp: number; total: number; erro?: string }> {
  const salvo = await salvarLeadsHunterDb({
    nicho: "Todos os Nichos",
    items,
    teto: 2500,
  });
  const total = (await contarLeadsHunterDb()).total;
  return {
    achadas: items.length,
    novas: salvo.saved,
    whatsapp: items.filter((lead) => leadTemWhatsappHunterDb(lead.telefoneWhatsapp)).length,
    total,
    erro: salvo.saveError,
  };
}

async function main() {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const service = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !service) {
    throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local.");
  }

  const progresso = lerProgresso();
  let total = (await contarLeadsHunterDb()).total;
  console.log(
    `Hunter fill contínuo · fase ${progresso.fase} · total inicial ${formatar(total)} · teto ${formatar(HUNTER_DB_TETO)}`,
  );
  if (total >= HUNTER_DB_TETO) {
    console.log(`Teto de ${formatar(HUNTER_DB_TETO)} lojas já atingido.`);
    return;
  }

  if (progresso.fase === 1) {
    const cidades = HUNTER_FILL_CIDADES;
    for (let i = progresso.indiceCidade; i < cidades.length; i += 1) {
      if (total >= HUNTER_DB_TETO) break;
      const item = cidades[i];
      const rotulo = `${item.cidade}/${item.uf}`;
      progresso.indiceCidade = i;
      salvarProgresso(progresso);
      try {
        const lojas = await buscarLojasOpenStreetMap(item.cidade, item.uf, "Todos os Nichos", {
          longo: true,
          limite: 2500,
        });
        const items = oportunidadesDeLojas(lojas, item.cidade, item.uf);
        const gravado = await gravarLote(items);
        total = gravado.total;
        if (gravado.erro) {
          console.log(`[${i + 1}/${cidades.length}] ${rotulo} -> erro ao gravar: ${gravado.erro}`);
        } else {
          console.log(
            `[${i + 1}/${cidades.length}] ${rotulo} -> ${lojas.length} achadas | +${gravado.novas} novas salvas (${gravado.whatsapp} com WhatsApp) | Total no banco: ${formatar(total)}`,
          );
        }
      } catch (err) {
        const mensagem = err instanceof Error ? err.message : String(err);
        console.log(`[${i + 1}/${cidades.length}] ${rotulo} -> pulando: ${mensagem}`);
      }
      progresso.indiceCidade = i + 1;
      if (!progresso.cidadesConcluidas.includes(rotulo)) progresso.cidadesConcluidas.push(rotulo);
      salvarProgresso(progresso);
      if (total < HUNTER_DB_TETO) await esperar(PAUSA_MS);
    }
    if (total < HUNTER_DB_TETO) {
      progresso.fase = 2;
      progresso.uf = ESTADOS_FASE2[0];
      progresso.indiceQuadrante = 0;
      salvarProgresso(progresso);
    }
  }

  if (total < HUNTER_DB_TETO) {
    const inicioUf = Math.max(
      0,
      ESTADOS_FASE2.indexOf(progresso.uf as (typeof ESTADOS_FASE2)[number]),
    );
    for (let u = inicioUf; u < ESTADOS_FASE2.length; u += 1) {
      if (total >= HUNTER_DB_TETO) break;
      const uf = ESTADOS_FASE2[u];
      const grade = gradeUf(uf);
      const inicioQ = u === inicioUf ? progresso.indiceQuadrante : 0;
      for (let q = inicioQ; q < grade.length; q += 1) {
        if (total >= HUNTER_DB_TETO) break;
        const chave = `${uf}:${q}`;
        progresso.fase = 2;
        progresso.uf = uf;
        progresso.indiceQuadrante = q;
        salvarProgresso(progresso);
        try {
          const lojas = await buscarLojasOpenStreetMapBbox(grade[q], uf, "Todos os Nichos", {
            longo: true,
            limite: 2500,
          });
          const items = oportunidadesDeLojas(lojas, uf, uf);
          const gravado = await gravarLote(items);
          total = gravado.total;
          if (gravado.erro) {
            console.log(
              `[Fase 2 · ${uf} Q-${q + 1}/${grade.length}] -> erro ao gravar: ${gravado.erro}`,
            );
          } else {
            console.log(
              `[Fase 2 · ${uf} Q-${q + 1}/${grade.length}] -> ${lojas.length} achadas | +${gravado.novas} novas salvas (${gravado.whatsapp} com WhatsApp) | Total no banco: ${formatar(total)} / ${formatar(HUNTER_DB_TETO)}`,
            );
          }
        } catch (err) {
          const mensagem = err instanceof Error ? err.message : String(err);
          console.log(`[Fase 2 · ${uf} Q-${q + 1}/${grade.length}] -> pulando: ${mensagem}`);
        }
        progresso.indiceQuadrante = q + 1;
        if (!progresso.quadrantesConcluidos.includes(chave)) {
          progresso.quadrantesConcluidos.push(chave);
        }
        salvarProgresso(progresso);
        if (total < HUNTER_DB_TETO) await esperar(PAUSA_MS);
      }
    }
  }

  total = (await contarLeadsHunterDb()).total;
  if (total >= HUNTER_DB_TETO) {
    console.log(`Hunter fill concluído. Total no banco: ${formatar(total)} / ${formatar(HUNTER_DB_TETO)}`);
  } else {
    console.log(
      `Grade do Brasil concluída. Total no banco: ${formatar(total)} / ${formatar(HUNTER_DB_TETO)}`,
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
