"use client";

import { Bike, Wallet, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Icon3D } from "@/components/ui/Icon3D";
import { formatBRL } from "@/lib/saas/commerce";
import { waLink } from "@/components/saas/layouts/shared";

type DriverRow = {
  id: string;
  nome: string;
  whatsapp: string;
  pix: string;
  pin?: string;
  status: string;
  online: boolean;
  corridasHoje: number;
  taxasHoje: number;
};

export function MotoboyEntregasPanel({
  siteId,
  storeName,
}: {
  siteId: string;
  storeName: string;
}) {
  const [slug, setSlug] = useState("");
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState("");
  const [corridas, setCorridas] = useState(0);
  const [taxas, setTaxas] = useState(0);
  const [emRota, setEmRota] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [pixCopiedId, setPixCopiedId] = useState("");
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [autoRoute, setAutoRoute] = useState(false);
  const [routeMode, setRouteMode] = useState<"todos_online" | "principal">(
    "todos_online",
  );
  const [principalId, setPrincipalId] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [novoNome, setNovoNome] = useState("");
  const [novoWhats, setNovoWhats] = useState("");
  const [novoPin, setNovoPin] = useState("");
  const [novoPix, setNovoPix] = useState("");
  const [savingDriver, setSavingDriver] = useState(false);
  const savingRef = useState({ current: false })[0];
  const acertoDrivers = useMemo(
    () =>
      [...drivers].sort((left, right) => {
        const byRuns =
          (Number(right.corridasHoje) || 0) - (Number(left.corridasHoje) || 0);
        if (byRuns !== 0) return byRuns;
        return left.nome.localeCompare(right.nome, "pt-BR");
      }),
    [drivers],
  );

  const inviteLink = slug
    ? `https://mynewstore.com.br/entregador?loja=${encodeURIComponent(slug)}`
    : "";
  const inviteMessage = inviteLink
    ? `Convite para entregar na ${storeName}. Abra este link: ${inviteLink}. Para entrar, informe o PIN da loja ${pin || "de 4 dígitos"}. Se ainda não tiver cadastro, crie o seu no mesmo link e informe sua chave Pix para receber os acertos.`
    : "";
  const inviteWa = inviteLink
    ? phone
      ? waLink(phone, inviteMessage)
      : `https://wa.me/?text=${encodeURIComponent(inviteMessage)}`
    : undefined;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(
          `/api/lojista/entregador?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store", credentials: "include" },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          slug?: string;
          pin?: string;
          motoboy_whatsapp?: string;
          corridasHoje?: number;
          taxasHoje?: number;
          pedidosEmRota?: number;
        };
        if (!res.ok || !data.ok || cancelled || savingRef.current) return;
        setSlug(data.slug || "");
        const partners = await fetch(
          `/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store", credentials: "include" },
        );
        const partnerData = (await partners.json()) as {
          ok?: boolean;
          drivers?: DriverRow[];
          roteamento_automatico?: boolean;
          roteamento_modo?: "todos_online" | "principal";
          motoboy_principal_id?: string;
        };
        if (partnerData.ok) {
          setDrivers(partnerData.drivers || []);
          setAutoRoute(partnerData.roteamento_automatico === true);
          setRouteMode(
            partnerData.roteamento_modo === "principal" ? "principal" : "todos_online",
          );
          setPrincipalId(partnerData.motoboy_principal_id || "");
        }
        setPin(data.pin || "");
        setPhone(data.motoboy_whatsapp || "");
        setCorridas(Number(data.corridasHoje) || 0);
        setTaxas(Number(data.taxasHoje) || 0);
        setEmRota(Number(data.pedidosEmRota) || 0);
      } catch {
        /* o card tenta de novo no próximo foco */
      }
    }
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 4000);
    function onVisible() {
      if (document.visibilityState === "visible") void load();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [savingRef, siteId]);

  useEffect(() => {
    if (!siteId) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    let cancelled = false;
    let channel: { unsubscribe?: () => void } | null = null;
    async function refreshDrivers() {
      try {
        const partners = await fetch(
          `/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store", credentials: "include" },
        );
        const partnerData = (await partners.json()) as {
          ok?: boolean;
          drivers?: DriverRow[];
        };
        if (!cancelled && partnerData.ok) setDrivers(partnerData.drivers || []);
      } catch {
        /* o intervalo de 4s tenta de novo */
      }
    }
    void import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelled) return;
      const client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const sub = client
        .channel(`frota-${siteId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "entregadores_parceiros",
            filter: `site_id=eq.${siteId}`,
          },
          () => {
            void refreshDrivers();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "sites",
            filter: `id=eq.${siteId}`,
          },
          () => {
            void refreshDrivers();
          },
        )
        .subscribe();
      channel = { unsubscribe: () => void client.removeChannel(sub) };
    });
    return () => {
      cancelled = true;
      channel?.unsubscribe?.();
    };
  }, [siteId]);

  async function copyInvite() {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 1600);
    } catch {
      setMsg(inviteLink);
    }
  }

  async function copyPix(driver: DriverRow) {
    const chave = String(driver.pix || "").trim();
    if (!chave) {
      setMsg("Este motoboy ainda não cadastrou a chave Pix.");
      return;
    }
    try {
      await navigator.clipboard.writeText(chave);
      setPixCopiedId(driver.id);
      setMsg("Chave Pix copiada!");
      window.setTimeout(() => setPixCopiedId(""), 1600);
    } catch {
      setMsg(chave);
    }
  }

  function accessMessage(driver: DriverRow): string {
    return `Acesso de entregas da ${storeName}. Abra este link: ${inviteLink}. Entre com o WhatsApp ${driver.whatsapp} e o PIN ${driver.pin || "cadastrado"}.`;
  }

  async function saveNewDriver() {
    setSavingDriver(true);
    setMsg(null);
    savingRef.current = true;
    try {
      const res = await fetch("/api/lojista/entregadores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          siteId,
          action: "cadastrar",
          nome: novoNome,
          whatsapp: novoWhats,
          pin: novoPin,
          pix: novoPix,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        drivers?: DriverRow[];
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível cadastrar o motoboy.");
      }
      if (data.drivers) setDrivers(data.drivers);
      setNovoNome("");
      setNovoWhats("");
      setNovoPin("");
      setNovoPix("");
      setMsg("Motoboy cadastrado e vinculado.");
      try {
        const refreshed = await fetch(
          `/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store", credentials: "include" },
        );
        const board = (await refreshed.json()) as {
          ok?: boolean;
          drivers?: DriverRow[];
        };
        if (board.ok && board.drivers) setDrivers(board.drivers);
      } catch {
        /* a resposta do cadastro já atualizou as listas */
      }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao cadastrar.");
    } finally {
      savingRef.current = false;
      setSavingDriver(false);
    }
  }

  async function mutateDrivers(body: Record<string, unknown>, key: string) {
    if (!siteId) {
      setMsg("Loja não identificada. Recarregue o painel.");
      return;
    }
    setBusyKey(key);
    savingRef.current = true;
    setMsg(null);
    try {
      const res = await fetch("/api/lojista/entregadores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ siteId, ...body }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        drivers?: DriverRow[];
        roteamento_automatico?: boolean;
        roteamento_modo?: "todos_online" | "principal";
        motoboy_principal_id?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar.");
      }
      if (data.drivers) setDrivers(data.drivers);
      if (typeof data.roteamento_automatico === "boolean") {
        setAutoRoute(data.roteamento_automatico);
      }
      if (data.roteamento_modo) {
        setRouteMode(data.roteamento_modo === "principal" ? "principal" : "todos_online");
      }
      if (typeof data.motoboy_principal_id === "string") {
        setPrincipalId(data.motoboy_principal_id);
      }
      if (body.action === "acerto") setMsg("Acerto marcado como pago.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      savingRef.current = false;
      setBusyKey("");
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-950">
          Convidar & Conectar Motoboy
        </h2>
        <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
          Um único link para o motoboy entrar com o PIN da loja ou criar o cadastro com a chave Pix.
        </p>
        {inviteLink ? (
          <p className="mt-3 break-all rounded-2xl bg-zinc-50 px-3 py-3 text-[13px] font-semibold text-zinc-950">
            {inviteLink}
          </p>
        ) : (
          <p className="mt-3 text-[13px] font-medium text-zinc-600">
            Carregando o link oficial da loja…
          </p>
        )}
        <div className="mt-3 grid gap-2 min-[520px]:grid-cols-2">
          <button
            type="button"
            disabled={!inviteLink}
            onClick={() => void copyInvite()}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-zinc-950 px-4 text-[14px] font-semibold text-white disabled:opacity-40"
          >
            {inviteCopied ? "Link de convite copiado" : "Copiar Link de Convite"}
          </button>
          <a
            href={inviteWa}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex min-h-12 items-center justify-center rounded-full px-4 text-[14px] font-semibold text-white ${
              inviteLink ? "bg-emerald-600" : "pointer-events-none bg-zinc-300"
            }`}
          >
            Enviar no WhatsApp
          </a>
        </div>
        {pin ? (
          <p className="mt-3 text-[12px] font-medium text-zinc-600">
            PIN geral da loja: <span className="font-semibold tracking-[0.2em] text-zinc-800">{pin}</span>
          </p>
        ) : null}
        <div className="mt-5 grid gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3">
          <h3 className="text-[14px] font-semibold tracking-tight text-zinc-950">
            Cadastrar & Vincular Motoboy Agora
          </h3>
          <label className="block text-[12px] font-semibold text-zinc-700">
            Nome do Motoboy
            <input
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-semibold text-zinc-950"
              placeholder="Nome completo"
            />
          </label>
          <label className="block text-[12px] font-semibold text-zinc-700">
            WhatsApp
            <input
              value={novoWhats}
              onChange={(e) => setNovoWhats(e.target.value)}
              inputMode="tel"
              className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-semibold text-zinc-950"
              placeholder="WhatsApp do motoboy"
            />
          </label>
          <label className="block text-[12px] font-semibold text-zinc-700">
            PIN de 4 dígitos
            <input
              value={novoPin}
              onChange={(e) => setNovoPin(e.target.value.replace(/\D+/g, "").slice(0, 4))}
              inputMode="numeric"
              className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[16px] font-semibold tracking-[0.2em] text-zinc-950"
              placeholder="0000"
            />
          </label>
          <label className="block text-[12px] font-semibold text-zinc-700">
            Chave Pix (opcional)
            <input
              value={novoPix}
              onChange={(e) => setNovoPix(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-semibold text-zinc-950"
              placeholder="Para o acerto do fim do turno"
            />
          </label>
          <button
            type="button"
            disabled={savingDriver}
            onClick={() => void saveNewDriver()}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-emerald-600 px-4 text-[14px] font-semibold text-white disabled:opacity-40"
          >
            {savingDriver ? "Salvando…" : "Salvar e Vincular Motoboy"}
          </button>
        </div>
        {msg ? (
          <p className="mt-2 text-[13px] font-semibold text-zinc-950">{msg}</p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
              Motoboys Parceiros Vinculados
            </h2>
            <p className="mt-1 text-[13px] font-semibold text-zinc-950">
              Frota Vinculada: {drivers.filter((driver) => driver.status === "aprovado").length} ativo(s)
            </p>
            <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
              Os motoboys vinculados pelo formulário acima entram nesta lista na hora, já aprovados.
            </p>
          </div>
        </div>

        <label className="group mt-4 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-zinc-200 px-3 py-2 text-[13px] font-semibold text-zinc-950">
          <span className="inline-flex items-start gap-2">
            <Icon3D icon={Zap} variant="emerald" />
            <span>
              Despacho Automático: Repassar dados da entrega para o motoboy assim que o pedido for aprovado (o valor da venda fica 100% na sua conta)
            </span>
          </span>
          <input
            type="checkbox"
            checked={autoRoute}
            onChange={(e) => {
              const next = e.target.checked;
              setAutoRoute(next);
              void mutateDrivers(
                {
                  action: "roteamento",
                  roteamento_automatico: next,
                  roteamento_modo: routeMode,
                  motoboy_principal_id: principalId,
                },
                "roteamento",
              );
            }}
          />
        </label>
        <div className="mt-2 grid gap-2 min-[520px]:grid-cols-2">
          <button
            type="button"
            disabled={busyKey === "roteamento"}
            onClick={() => {
              setRouteMode("todos_online");
              void mutateDrivers(
                {
                  action: "roteamento",
                  roteamento_automatico: autoRoute,
                  roteamento_modo: "todos_online",
                  motoboy_principal_id: principalId,
                },
                "roteamento",
              );
            }}
            className={`min-h-14 rounded-2xl px-3 py-2 text-left text-[13px] font-semibold leading-snug ${
              routeMode === "todos_online"
                ? "bg-zinc-950 text-white"
                : "border border-zinc-300 bg-white text-zinc-950"
            }`}
          >
            Fila Aberta da Frota (Motoboy clica em &quot;Pegar Entrega&quot;)
          </button>
          <button
            type="button"
            disabled={busyKey === "roteamento"}
            onClick={() => {
              setRouteMode("principal");
              setAutoRoute(true);
              void mutateDrivers(
                {
                  action: "roteamento",
                  roteamento_automatico: true,
                  roteamento_modo: "principal",
                  motoboy_principal_id: principalId,
                },
                "roteamento",
              );
            }}
            className={`min-h-14 rounded-2xl px-3 py-2 text-left text-[13px] font-semibold leading-snug ${
              routeMode === "principal"
                ? "bg-zinc-950 text-white"
                : "border border-zinc-300 bg-white text-zinc-950"
            }`}
          >
            Entrega Direta (1 Motoboy Principal)
          </button>
        </div>
        <p className="mt-2 text-[12px] font-medium leading-relaxed text-zinc-600">
          {routeMode === "principal"
            ? "O pedido pronto vai direto para o motoboy principal, sem passar pela fila."
            : "Padrão recomendado: o pedido pronto aparece em Disponíveis na Fila e trava para o primeiro entregador que aceitar."}
        </p>
        {routeMode === "principal" ? (
          <select
            value={principalId}
            onChange={(e) => {
              const next = e.target.value;
              setPrincipalId(next);
              void mutateDrivers(
                {
                  action: "roteamento",
                  roteamento_automatico: autoRoute,
                  roteamento_modo: "principal",
                  motoboy_principal_id: next,
                },
                "roteamento",
              );
            }}
            className="mt-2 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          >
            <option value="">Escolha o motoboy principal</option>
            {drivers
              .filter((driver) => driver.status === "aprovado")
              .map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driver.nome}
                </option>
              ))}
          </select>
        ) : null}

        <ul className="mt-4 space-y-3">
          {drivers.length === 0 ? (
            <li className="text-[13px] font-medium text-zinc-600">
              Nenhum motoboy pediu vínculo ainda.
            </li>
          ) : (
            drivers.map((driver) => {
              const awaiting =
                driver.status === "pendente" || driver.status === "pausado";
              return (
                <li
                  key={driver.id}
                  className={`rounded-2xl border px-3 py-3 ${
                    awaiting
                      ? "border-amber-200 bg-amber-50/70"
                      : "border-zinc-200"
                  }`}
                >
                  <p className="inline-flex flex-wrap items-center gap-2 text-[14px] font-semibold text-zinc-950">
                    {driver.nome}
                    <span
                      className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-[12px] font-semibold ${
                        driver.online
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-zinc-200 text-zinc-700"
                      }`}
                    >
                      {driver.online ? "Online" : "Offline"}
                    </span>
                  </p>
                  <p className="mt-1 text-[13px] font-medium text-zinc-700">
                    WhatsApp {driver.whatsapp} · Pix {driver.pix || "não informado"}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-zinc-950">
                      Hoje: {driver.corridasHoje} corrida
                      {driver.corridasHoje === 1 ? "" : "s"} · {formatBRL(driver.taxasHoje)} a receber
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyPix(driver)}
                      className="inline-flex min-h-11 items-center rounded-full border border-zinc-300 bg-white px-3 text-[13px] font-semibold text-zinc-950"
                    >
                      {pixCopiedId === driver.id ? "Chave Pix copiada!" : "Copiar Chave Pix"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        busyKey === `acerto-${driver.id}` || driver.taxasHoje <= 0
                      }
                      onClick={() =>
                        void mutateDrivers(
                          { action: "acerto", driverId: driver.id },
                          `acerto-${driver.id}`,
                        )
                      }
                      className="inline-flex min-h-11 items-center rounded-full bg-zinc-950 px-3 text-[13px] font-semibold text-white disabled:opacity-40"
                    >
                      {busyKey === `acerto-${driver.id}`
                        ? "Salvando..."
                        : driver.taxasHoje <= 0
                          ? "Acerto em dia"
                          : "Marcar Acerto Pago"}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {awaiting ? (
                      <span className="inline-flex min-h-11 items-center rounded-full bg-amber-100 px-3 text-[13px] font-semibold text-amber-900">
                        Aguardando Aprovação
                      </span>
                    ) : null}
                    {driver.status === "aprovado" ? (
                      <>
                        <span className="inline-flex min-h-11 items-center rounded-full bg-emerald-50 px-3 text-[13px] font-semibold text-emerald-800">
                          Aprovado
                        </span>
                        <a
                          href={
                            inviteLink
                              ? waLink(driver.whatsapp, accessMessage(driver))
                              : undefined
                          }
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-semibold text-white ${
                            inviteLink ? "bg-emerald-600" : "pointer-events-none bg-zinc-300"
                          }`}
                        >
                          Enviar Acesso no WhatsApp
                        </a>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey === `aprovar-${driver.id}`}
                        onClick={() =>
                          void mutateDrivers(
                            { action: "aprovar", driverId: driver.id },
                            `aprovar-${driver.id}`,
                          )
                        }
                        className="inline-flex min-h-11 items-center rounded-full bg-emerald-600 px-3 text-[13px] font-semibold text-white disabled:opacity-50"
                      >
                        {busyKey === `aprovar-${driver.id}` ? "Salvando..." : "Aprovar Vínculo"}
                      </button>
                    )}
                    {driver.status === "aprovado" ? (
                      <button
                        type="button"
                        disabled={busyKey === `pausar-${driver.id}`}
                        onClick={() =>
                          void mutateDrivers(
                            { action: "pausar", driverId: driver.id },
                            `pausar-${driver.id}`,
                          )
                        }
                        className="inline-flex min-h-11 items-center rounded-full border border-zinc-300 px-3 text-[13px] font-semibold text-zinc-950 disabled:opacity-50"
                      >
                        {busyKey === `pausar-${driver.id}` ? "Salvando..." : "Pausar"}
                      </button>
                    ) : null}
                    {driver.status === "aprovado" ? (
                      <button
                        type="button"
                        disabled={busyKey === `principal-${driver.id}`}
                        onClick={() =>
                          void mutateDrivers(
                            {
                              action: "roteamento",
                              roteamento_automatico: autoRoute,
                              roteamento_modo: "principal",
                              motoboy_principal_id: driver.id,
                            },
                            `principal-${driver.id}`,
                          )
                        }
                        className="inline-flex min-h-11 items-center rounded-full border border-zinc-300 px-3 text-[13px] font-semibold text-zinc-950 disabled:opacity-50"
                      >
                        {busyKey === `principal-${driver.id}`
                          ? "Salvando..."
                          : principalId === driver.id
                            ? "Motoboy Principal"
                            : "Definir como Principal"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busyKey === `remover-${driver.id}`}
                      onClick={() =>
                        void mutateDrivers(
                          { action: "remover", driverId: driver.id },
                          `remover-${driver.id}`,
                        )
                      }
                      className="inline-flex min-h-11 items-center rounded-full border border-zinc-300 px-3 text-[13px] font-semibold text-zinc-950 disabled:opacity-50"
                    >
                      {busyKey === `remover-${driver.id}` ? "Salvando..." : "Remover"}
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-tight text-zinc-950">
          <Icon3D icon={Wallet} variant="amber" />
          Acerto do Dia (Entregadores)
        </h2>
        <p className="mt-1 text-[13px] font-medium text-zinc-700">
          Soma automática das corridas concluídas hoje para acertar o motoboy no fim do turno.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-2 min-[520px]:grid-cols-3">
          <div className="rounded-2xl bg-zinc-50 px-3 py-3">
            <p className="text-[12px] font-semibold text-zinc-600">Corridas hoje</p>
            <p className="mt-1 text-[1.4rem] font-semibold tabular-nums text-zinc-950">
              {corridas}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-50 px-3 py-3">
            <p className="text-[12px] font-semibold text-zinc-600">Taxas de entrega</p>
            <p className="mt-1 text-[1.4rem] font-semibold tabular-nums text-zinc-950">
              {formatBRL(taxas)}
            </p>
          </div>
          <div className="rounded-2xl bg-zinc-50 px-3 py-3">
            <p className="text-[12px] font-semibold text-zinc-600">Pedidos em Rota Agora</p>
            <p className="mt-1 text-[1.4rem] font-semibold tabular-nums text-zinc-950">
              {emRota}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <h3 className="inline-flex items-center gap-2 text-[14px] font-semibold tracking-tight text-zinc-950">
            <Icon3D icon={Bike} variant="emerald" />
            Produtividade & Acerto Individual por Motoboy
          </h3>
          <p className="mt-1 text-[13px] font-medium text-zinc-700">
            Todos os motoboys vinculados, com as entregas concluídas hoje e o valor a pagar de cada um.
          </p>
          {acertoDrivers.length === 0 ? (
            <p className="mt-3 text-[13px] font-medium text-zinc-600">
              Nenhum motoboy vinculado ainda.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {acertoDrivers.map((driver) => {
                const corridasHoje = Number(driver.corridasHoje) || 0;
                const valorReceberHoje = Number(driver.taxasHoje) || 0;
                return (
                  <li
                    key={`acerto-${driver.id}`}
                    className="rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-3"
                  >
                    <div className="flex flex-col gap-2 min-[520px]:flex-row min-[520px]:items-start min-[520px]:justify-between">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-zinc-950">
                          {driver.nome}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-[12px] font-semibold ${
                              driver.online
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-zinc-200 text-zinc-700"
                            }`}
                          >
                            {driver.online ? "Online" : "Offline"}
                          </span>
                          <span className="text-[13px] font-semibold text-zinc-800">
                            PIN {driver.pin || "----"}
                          </span>
                        </div>
                      </div>
                      <div className="min-[520px]:text-right">
                        <p className="text-[15px] font-semibold tabular-nums text-zinc-950">
                          {corridasHoje} entrega(s) hoje
                        </p>
                        <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-950">
                          {formatBRL(valorReceberHoje)} a pagar
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-col gap-2 min-[420px]:flex-row min-[420px]:flex-wrap">
                      <button
                        type="button"
                        onClick={() => void copyPix(driver)}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-zinc-300 bg-white px-3 text-[13px] font-semibold text-zinc-950 min-[420px]:w-auto"
                      >
                        {pixCopiedId === driver.id
                          ? "Chave Pix copiada!"
                          : "Copiar Chave Pix"}
                      </button>
                      <button
                        type="button"
                        disabled={
                          busyKey === `acerto-${driver.id}` || valorReceberHoje <= 0
                        }
                        onClick={() =>
                          void mutateDrivers(
                            { action: "acerto", driverId: driver.id },
                            `acerto-${driver.id}`,
                          )
                        }
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-zinc-950 px-3 text-[13px] font-semibold text-white disabled:opacity-40 min-[420px]:w-auto"
                      >
                        {busyKey === `acerto-${driver.id}`
                          ? "Salvando..."
                          : valorReceberHoje <= 0
                            ? "Acerto em dia"
                            : "Zerar / Marcar Acerto Pago"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
