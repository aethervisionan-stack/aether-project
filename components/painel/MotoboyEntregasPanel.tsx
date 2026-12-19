"use client";

import { useEffect, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import { waLink } from "@/components/saas/layouts/shared";

export function MotoboyEntregasPanel({
  siteId,
  storeName,
}: {
  siteId: string;
  storeName: string;
}) {
  const [slug, setSlug] = useState("");
  const [token, setToken] = useState("");
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState("");
  const [corridas, setCorridas] = useState(0);
  const [taxas, setTaxas] = useState(0);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [drivers, setDrivers] = useState<
    {
      id: string;
      nome: string;
      whatsapp: string;
      pix: string;
      status: string;
      online: boolean;
      corridasHoje: number;
      taxasHoje: number;
    }[]
  >([]);
  const [autoRoute, setAutoRoute] = useState(false);
  const [routeMode, setRouteMode] = useState<"todos_online" | "principal">(
    "todos_online",
  );
  const [principalId, setPrincipalId] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const savingRef = useState({ current: false })[0];

  const link =
    slug && token && typeof window !== "undefined"
      ? `${window.location.origin}/entregador/${slug}?token=${encodeURIComponent(token)}`
      : "";
  const inviteLink = slug
    ? `https://mynewstore.com.br/entregador?loja=${encodeURIComponent(slug)}`
    : "";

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
          token?: string;
          pin?: string;
          motoboy_whatsapp?: string;
          corridasHoje?: number;
          taxasHoje?: number;
        };
        if (!res.ok || !data.ok || cancelled || savingRef.current) return;
        setSlug(data.slug || "");
        const partners = await fetch(
          `/api/lojista/entregadores?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store", credentials: "include" },
        );
        const partnerData = (await partners.json()) as {
          ok?: boolean;
          drivers?: typeof drivers;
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
        setToken(data.token || "");
        setPin(data.pin || "");
        setPhone(data.motoboy_whatsapp || "");
        setCorridas(Number(data.corridasHoje) || 0);
        setTaxas(Number(data.taxasHoje) || 0);
      } catch {
        /* o card tenta de novo no próximo foco */
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [savingRef, siteId]);

  async function savePin() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lojista/entregador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          siteId,
          pin,
          motoboy_whatsapp: phone,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        token?: string;
        pin?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível salvar o PIN.");
      }
      if (data.token) setToken(data.token);
      if (data.pin) setPin(data.pin);
      setMsg("PIN e WhatsApp do motoboy salvos.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setMsg(link);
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
        drivers?: typeof drivers;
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
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao salvar.");
    } finally {
      savingRef.current = false;
      setBusyKey("");
    }
  }

  const wa = waLink(
    phone,
    `Link das entregas da ${storeName}: ${link}${pin ? ` · PIN ${pin}` : ""}`,
  );

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
          🛵 Link Direto do Motoboy
        </h2>
        <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
          O entregador abre o portal no celular, vê só os pedidos em rota e confirma a entrega.
        </p>
        <label className="mt-4 block text-[13px] font-semibold text-zinc-950">
          PIN de 4 dígitos
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D+/g, "").slice(0, 4))}
            inputMode="numeric"
            placeholder="0000"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[16px] font-semibold tracking-[0.3em] text-zinc-950"
          />
        </label>
        <label className="mt-3 block text-[13px] font-semibold text-zinc-950">
          WhatsApp do motoboy
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="WhatsApp do entregador"
            className="mt-1 min-h-11 w-full rounded-xl border border-zinc-300 px-3 text-[14px] font-semibold text-zinc-950"
          />
        </label>
        <button
          type="button"
          disabled={saving || pin.length !== 4}
          onClick={() => void savePin()}
          className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          {saving ? "Salvando…" : "Salvar PIN do entregador"}
        </button>
        <div className="mt-3 grid gap-2 min-[520px]:grid-cols-2">
          <button
            type="button"
            disabled={!link}
            onClick={() => void copyLink()}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 disabled:opacity-40"
          >
            {copied ? "Link copiado" : "📋 Copiar Link do Entregador"}
          </button>
          <a
            href={phone && link ? wa : undefined}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[13px] font-semibold text-white ${
              phone && link ? "bg-emerald-600" : "pointer-events-none bg-zinc-300"
            }`}
          >
            📲 Enviar Link no WhatsApp do Motoboy
          </a>
        </div>
        {link ? (
          <p className="mt-3 break-all text-[12px] font-medium text-zinc-600">{link}</p>
        ) : null}
        {msg ? (
          <p className="mt-2 text-[13px] font-semibold text-zinc-950">{msg}</p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
          🤝 Motoboys Parceiros Vinculados
        </h2>
        <p className="mt-1 text-[13px] font-medium leading-relaxed text-zinc-700">
          Envie o convite, aprove o vínculo e acompanhe o acerto de cada motoboy.
        </p>
        <div className="mt-3 grid gap-2 min-[520px]:grid-cols-2">
          <button
            type="button"
            disabled={!inviteLink}
            onClick={() => {
              if (!inviteLink) return;
              void navigator.clipboard.writeText(inviteLink).then(() => {
                setInviteCopied(true);
                window.setTimeout(() => setInviteCopied(false), 1600);
              });
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 disabled:opacity-40"
          >
            {inviteCopied ? "Convite copiado" : "📋 Copiar Link de Cadastro do Motoboy"}
          </button>
          <a
            href={
              inviteLink
                ? phone
                  ? waLink(
                      phone,
                      `Convite para entregar na ${storeName}: ${inviteLink}`,
                    )
                  : `https://wa.me/?text=${encodeURIComponent(`Convite para entregar na ${storeName}: ${inviteLink}`)}`
                : undefined
            }
            target="_blank"
            rel="noreferrer"
            className={`inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[13px] font-semibold text-white ${
              inviteLink ? "bg-emerald-600" : "pointer-events-none bg-zinc-300"
            }`}
          >
            📲 Enviar Convite no WhatsApp
          </a>
        </div>
        {inviteLink ? (
          <p className="mt-2 break-all text-[12px] font-medium text-zinc-600">{inviteLink}</p>
        ) : null}

        <label className="mt-4 flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-zinc-200 px-3 py-2 text-[13px] font-semibold text-zinc-950">
          ⚡ Roteamento Automático: Enviar pedidos pagos direto para o motoboy parceiro vinculado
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
            className={`min-h-11 rounded-full px-3 text-[13px] font-semibold ${
              routeMode === "todos_online"
                ? "bg-zinc-950 text-white"
                : "border border-zinc-300 bg-white text-zinc-950"
            }`}
          >
            Todos os motoboys aprovados online
          </button>
          <button
            type="button"
            disabled={busyKey === "roteamento"}
            onClick={() => {
              setRouteMode("principal");
              void mutateDrivers(
                {
                  action: "roteamento",
                  roteamento_automatico: autoRoute,
                  roteamento_modo: "principal",
                  motoboy_principal_id: principalId,
                },
                "roteamento",
              );
            }}
            className={`min-h-11 rounded-full px-3 text-[13px] font-semibold ${
              routeMode === "principal"
                ? "bg-zinc-950 text-white"
                : "border border-zinc-300 bg-white text-zinc-950"
            }`}
          >
            1 Motoboy Principal
          </button>
        </div>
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
            drivers.map((driver) => (
              <li
                key={driver.id}
                className="rounded-2xl border border-zinc-200 px-3 py-3"
              >
                <p className="text-[14px] font-semibold text-zinc-950">
                  {driver.nome} · {driver.online ? "🟢 Online" : "⚪ Offline"} ·{" "}
                  {driver.status}
                </p>
                <p className="mt-1 text-[13px] font-medium text-zinc-700">
                  WhatsApp {driver.whatsapp} · Pix {driver.pix || "não informado"}
                </p>
                <p className="mt-1 text-[13px] font-semibold text-zinc-950">
                  Hoje: {driver.corridasHoje} corrida
                  {driver.corridasHoje === 1 ? "" : "s"} · {formatBRL(driver.taxasHoje)} a receber
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {driver.status === "aprovado" ? (
                    <span className="inline-flex min-h-11 items-center rounded-full bg-emerald-50 px-3 text-[13px] font-semibold text-emerald-800">
                      ✅ Aprovado
                    </span>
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
                      {busyKey === `aprovar-${driver.id}` ? "Salvando..." : "✅ Aprovar Vínculo"}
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
                      {busyKey === `pausar-${driver.id}` ? "Salvando..." : "⏸️ Pausar"}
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
                          ? "⭐ Motoboy Principal"
                          : "⭐ Definir como Principal"}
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
                    {busyKey === `remover-${driver.id}` ? "Salvando..." : "🗑️ Remover"}
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-zinc-950">
          💰 Acerto do Dia (Entregadores)
        </h2>
        <p className="mt-1 text-[13px] font-medium text-zinc-700">
          Soma automática das corridas concluídas hoje para acertar o motoboy no fim do turno.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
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
        </div>
      </section>
    </div>
  );
}
