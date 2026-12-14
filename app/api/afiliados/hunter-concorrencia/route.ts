import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { loadAffiliateGeminiKey } from "@/lib/saas/gemini-affiliate-key";
import {
  CONCORRENTES,
  type OportunidadeConcorrencia,
  resolveHunterPais,
} from "@/lib/saas/hunter-concorrencia";
import { analiseTemplate, frasesComerciais } from "@/lib/saas/hunter-analise-leve";
import { leadsRadarReserva, publicarLojasHunter } from "@/lib/saas/lojas-globais";
import { buscarConcorrentesOverpass } from "@/lib/saas/overpass-concorrencia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function adminEmails(): string[] {
  return String(process.env.HUNTER_ADMIN_EMAILS || "")
    .split(/[,;\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

async function isHunterAdmin(
  request: Request,
  email: string | undefined,
): Promise<boolean> {
  const listed = adminEmails();
  if (email && listed.includes(email.trim().toLowerCase())) return true;
  const admin = await assertAdminRequest(request);
  return admin.ok;
}

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      pais?: string;
      country?: string;
      cidade?: string;
      nicho?: string;
      concorrente?: string;
      offset?: number;
      page?: number;
    };

    const paisMeta = resolveHunterPais(body.pais || body.country);
    const nicho = String(body.nicho || "").trim();
    if (!nicho) {
      return NextResponse.json(
        { error: "Nicho é obrigatório para o scan nacional." },
        { status: 400 },
      );
    }

    const offset =
      Math.max(0, Number(body.offset) || 0) ||
      Math.max(0, (Number(body.page) || 0) * 50);

    const admin = await isHunterAdmin(request, user.email);
    const cidadeBusca =
      String(body.cidade || "").trim() ||
      (paisMeta.code === "ES"
        ? "Madrid"
        : paisMeta.code === "PT"
          ? "Lisboa"
          : paisMeta.code === "MX"
            ? "Cidade do México"
            : paisMeta.code === "US"
              ? "Miami"
              : "São Paulo");
    const busca = await buscarConcorrentesOverpass({
      cidade: cidadeBusca,
      pais: paisMeta.region,
      nicho,
      limite: 25,
    });
    if (busca.mapaIndisponivel) {
      const reserva = await leadsRadarReserva({
        userId: user.id,
        nicho,
        pais: paisMeta.code,
      });
      const economiaReserva = reserva.lojas.reduce(
        (total, item) => total + item.economiaEstimadaMes,
        0,
      );
      return NextResponse.json({
        ok: true,
        source: "radar_global",
        pais: paisMeta.code,
        offset,
        admin,
        radarSalvo: 0,
        oportunidades: reserva.lojas,
        results: reserva.lojas,
        leads: reserva.lojas,
        kpis: {
          lojasEncontradas: reserva.lojas.length,
          economiaTotalMes: economiaReserva,
          ticketMedioEconomia: reserva.lojas.length
            ? Math.round(economiaReserva / reserva.lojas.length)
            : 0,
          plataformas: new Set(reserva.lojas.map((item) => item.concorrenteNome)).size,
          pais: paisMeta.code,
          paisLabel: paisMeta.label,
        },
        diagnostico: reserva.aviso,
      });
    }
    const alvo = CONCORRENTES.find((item) => item.id === String(body.concorrente || "").trim());
    const filtrados = alvo
      ? busca.lojas.filter((loja) =>
          alvo.hosts.some((host) => loja.url.toLowerCase().includes(host)),
        )
      : busca.lojas;
    if (filtrados.length === 0) {
      return NextResponse.json(
        {
          error:
            "Não encontrei estabelecimentos com site ou Instagram nessa cidade. Tente outro nicho ou outra cidade.",
        },
        { status: 404 },
      );
    }

    const loaded = await loadAffiliateGeminiKey(user.id);
    const frases = loaded.ok
      ? await frasesComerciais({
          apiKey: loaded.key,
          pais: paisMeta.code,
          lojas: filtrados.map((loja) => ({
            nome: loja.nome,
            plataforma: loja.plataforma,
            cidade: loja.cidade,
            url: loja.url,
          })),
        })
      : new Map<string, string>();

    const oportunidades: OportunidadeConcorrencia[] = filtrados.map((loja) => {
      const digitos = loja.telefone.replace(/\D/g, "");
      const telefone =
        digitos && !digitos.startsWith(paisMeta.ddi) && digitos.length <= 13
          ? `${paisMeta.ddi}${digitos}`
          : digitos;
      return {
        nome: loja.nome,
        cidade: loja.cidade,
        cidadeUF: loja.endereco ? `${loja.cidade} · ${loja.endereco}` : loja.cidade,
        pais: paisMeta.code,
        concorrenteNome: loja.plataforma,
        concorrenteUrl: loja.url,
        telefoneWhatsapp: telefone,
        economiaEstimadaMes: 1200,
        motivoOportunidade:
          frases.get(loja.url) || analiseTemplate(loja.plataforma, paisMeta.code),
      };
    });

    const published = await publicarLojasHunter({
      userId: user.id,
      nicho,
      cidade: cidadeBusca,
      pais: paisMeta.code,
      items: oportunidades,
    });
    if (published.warning) {
      console.error("[Modo Hunter Error]", "radar", published.warning);
    }
    if (published.lojas.length === 0) {
      return NextResponse.json(
        {
          error:
            "Você já recebeu as lojas disponíveis desta cidade. Tente outro nicho ou outra cidade.",
        },
        { status: 409 },
      );
    }
    const radarSalvo = published.saved;
    const lista = published.lojas;
    const economia = lista.reduce((total, item) => total + item.economiaEstimadaMes, 0);
    return NextResponse.json({
      ok: true,
      source: "overpass",
      pais: paisMeta.code,
      offset,
      admin,
      radarSalvo,
      oportunidades: lista,
      results: lista,
      leads: lista,
      kpis: {
        lojasEncontradas: lista.length,
        economiaTotalMes: economia,
        ticketMedioEconomia: lista.length ? Math.round(economia / lista.length) : 0,
        plataformas: new Set(lista.map((item) => item.concorrenteNome)).size,
        pais: paisMeta.code,
        paisLabel: paisMeta.label,
      },
      diagnostico: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    console.error("[Modo Hunter Error]", 500, message.slice(0, 300));
    return NextResponse.json(
      {
        error:
          message && !/api[_ ]?key|AIza/i.test(message)
            ? message
            : "Falha no Modo Hunter.",
      },
      { status: 500 },
    );
  }
}
