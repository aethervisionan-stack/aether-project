"use client";

import {
  CalendarDays,
  Check,
  Copy,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import {
  cityToMerchantCity,
  formatBRL,
  themeForTemplateLoja,
  type CatalogoProduto,
  type LojaTemplateTheme,
} from "@/lib/saas/commerce";
import { buildPixCopyPaste } from "@/lib/pix";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import { waLink } from "@/components/saas/layouts/shared";
import { MediaPlaceholder } from "@/components/saas/layouts/placeholders";

type CartLine = { id: string; qty: number };

type Props = {
  site: SiteRecord;
  content: ConteudoSite;
  onContentChange?: (next: ConteudoSite) => void;
  ownerMode?: boolean;
  theme?: LojaTemplateTheme;
};

export function TransactionPanel({
  site,
  content,
  onContentChange,
  ownerMode = false,
  theme: themeProp,
}: Props) {
  const isCompleto =
    content.modoPrincipal === "loja" || content.tipoSite === "completo";
  const lojaOn =
    content.modoPrincipal === "loja" ||
    content.recursosVendas.includes("loja");
  const scheduleOn =
    content.modoPrincipal !== "loja" &&
    content.recursosVendas.includes("agendamento_online");
  const theme = themeProp || themeForTemplateLoja(content.templateLoja);
  const primary = content.corPrimaria || theme.accentFallback;
  const secondary = content.corSecundaria || theme.accentFallback;
  const cardClass = theme.dark
    ? "border border-white/10 bg-[#141414] text-stone-100"
    : "border border-slate-200 bg-white text-slate-900";
  const sectionClass = theme.dark ? "bg-transparent" : "bg-white";

  const catalog = content.catalogo;
  const categories = useMemo(() => {
    const ownerOrder = (content.categoriasOrdem || []).filter(Boolean);
    if (ownerOrder.length > 0) {
      const active = new Set(ownerOrder.map((c) => c.toLowerCase()));
      const extras = Array.from(
        new Set(
          catalog
            .map((c) => c.categoria || "Geral")
            .filter((c) => !active.has(c.toLowerCase())),
        ),
      );
      return ["Todos", ...ownerOrder, ...extras];
    }
    const set = new Set(catalog.map((c) => c.categoria || "Geral"));
    return ["Todos", ...Array.from(set)];
  }, [catalog, content.categoriasOrdem]);

  const [category, setCategory] = useState("Todos");
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [interest, setInterest] = useState<CartLine[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(
    "delivery",
  );
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [payMethod, setPayMethod] = useState<
    "pix" | "card" | "on_delivery" | "link"
  >("pix");
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [paidBanner, setPaidBanner] = useState<{
    orderId: string;
    ticketMessage: string;
  } | null>(null);

  const [svc, setSvc] = useState(content.servicos[0]?.titulo || "");
  const [day, setDay] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [slot, setSlot] = useState("09:00");

  const groupedSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchQ = (item: CatalogoProduto) =>
      !q ||
      item.nome.toLowerCase().includes(q) ||
      item.descricao.toLowerCase().includes(q);

    if (category !== "Todos") {
      return [
        {
          title: category,
          items: catalog.filter(
            (item) => item.categoria === category && matchQ(item),
          ),
        },
      ].filter((s) => s.items.length > 0);
    }

    const ownerOrder = (content.categoriasOrdem || []).filter(Boolean);
    const order =
      ownerOrder.length > 0
        ? ownerOrder
        : Array.from(
            new Set(catalog.map((c) => c.categoria || "Geral")),
          );

    const sections = order.map((title) => ({
      title,
      items: catalog.filter(
        (item) => (item.categoria || "Geral") === title && matchQ(item),
      ),
    }));

    const known = new Set(order.map((c) => c.toLowerCase()));
    const orphans = catalog.filter(
      (item) =>
        !known.has((item.categoria || "Geral").toLowerCase()) && matchQ(item),
    );
    if (orphans.length) {
      sections.push({ title: "Outros", items: orphans });
    }
    return sections.filter((s) => s.items.length > 0);
  }, [catalog, category, content.categoriasOrdem, query]);

  function linesFrom(source: CartLine[]) {
    return source
      .map((line) => {
        const product = catalog.find((c) => c.id === line.id);
        if (!product) return null;
        return { product, qty: line.qty, subtotal: product.preco * line.qty };
      })
      .filter(Boolean) as {
      product: CatalogoProduto;
      qty: number;
      subtotal: number;
    }[];
  }

  const lines = linesFrom(cart);
  const interestLines = linesFrom(interest);
  const total = lines.reduce((sum, l) => {
    const part =
      Number.isFinite(l.subtotal) && Number.isFinite(l.product.preco)
        ? l.subtotal
        : (Number.isFinite(l.product.preco) ? l.product.preco : 0) *
          (Number.isFinite(l.qty) ? l.qty : 0);
    return sum + (Number.isFinite(part) ? part : 0);
  }, 0);
  const cartCount = cart.reduce(
    (sum, l) => sum + (Number.isFinite(l.qty) ? l.qty : 0),
    0,
  );
  const interestCount = interest.reduce(
    (sum, l) => sum + (Number.isFinite(l.qty) ? l.qty : 0),
    0,
  );

  const pixPayload =
    content.chavePix && total > 0
      ? buildPixCopyPaste({
          pixKey: content.chavePix,
          merchantName: site.nome_empresa,
          merchantCity: cityToMerchantCity(site.cidade),
          amountBrl: total,
          txid: `VT${Date.now().toString(36)}`.slice(0, 25),
        })
      : "";

  function bumpList(
    setter: Dispatch<SetStateAction<CartLine[]>>,
    id: string,
  ) {
    setter((prev) => {
      const found = prev.find((l) => l.id === id);
      if (found) {
        return prev.map((l) =>
          l.id === id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [...prev, { id, qty: 1 }];
    });
  }

  function addToCart(id: string) {
    bumpList(setCart, id);
    setDrawerOpen(true);
  }

  function addInterest(id: string) {
    bumpList(setInterest, id);
  }

  function setQty(
    setter: Dispatch<SetStateAction<CartLine[]>>,
    id: string,
    qty: number,
  ) {
    setter((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty } : l))
        .filter((l) => l.qty > 0),
    );
  }

  function copyPix() {
    if (!pixPayload) return;
    void navigator.clipboard.writeText(pixPayload);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function itemWhatsApp(item: CatalogoProduto) {
    const msg = `Olá! Tenho interesse em *${item.nome}* (${formatBRL(item.preco)}) da ${site.nome_empresa}.`;
    window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
  }

  function sendInterestList() {
    if (interestLines.length === 0) return;
    const itemsText = interestLines
      .map(
        (l) =>
          `• ${l.qty}x ${l.product.nome} — ${formatBRL(l.subtotal)}`,
      )
      .join("\n");
    const msg =
      `*Lista de interesse — ${site.nome_empresa}*\n\n${itemsText}\n\n` +
      `*Total estimado:* ${formatBRL(interestLines.reduce((s, l) => s + l.subtotal, 0))}\n` +
      `*Cliente:* ${customerName || "—"}\n` +
      (notes.trim() ? `*Obs.:* ${notes.trim()}\n` : "");
    window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
  }

  async function confirmOrder() {
    if (lines.length === 0 || confirming) return;
    setConfirming(true);
    setPaidBanner(null);
    try {
      const res = await fetch("/api/orders/confirm-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          empresa: site.nome_empresa,
          whatsapp: site.whatsapp,
          payMethod,
          fulfillment,
          customerName,
          address,
          notes,
          total,
          pixPayload: payMethod === "pix" ? pixPayload : undefined,
          lines: lines.map((l) => ({
            product: l.product,
            qty: l.qty,
            subtotal: l.subtotal,
          })),
        }),
      });
      const data = (await res.json()) as {
        confirmed?: boolean;
        status?: string;
        ticketMessage?: string;
        order?: { id: string; ticketMessage: string; status: string };
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(
          data.error ||
            "Não foi possível confirmar o pagamento. Tente de novo.",
        );
      }

      const ticket = data.ticketMessage || data.order.ticketMessage;
      if (data.confirmed || data.order.status === "paid") {
        setPaidBanner({ orderId: data.order.id, ticketMessage: ticket });
      }
      window.open(waLink(site.whatsapp, ticket), "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error(err);
      // Fallback WhatsApp receipt if API unavailable
      const itemsText = lines
        .map(
          (l) =>
            `• ${l.qty}x ${l.product.nome} — ${formatBRL(l.subtotal)}`,
        )
        .join("\n");
      const fulfillmentLabel =
        fulfillment === "delivery" ? "Entrega" : "Retirada";
      const payLabel =
        payMethod === "pix"
          ? "Pix Instantâneo"
          : payMethod === "card"
            ? "Cartão"
            : payMethod === "on_delivery"
              ? "Pagar na entrega/retirada"
              : "Link de pagamento";
      let msg = `*Novo pedido — ${site.nome_empresa}*\n\n${itemsText}\n\n*Total:* ${formatBRL(total)}\n*Modalidade:* ${fulfillmentLabel}\n*Pagamento:* ${payLabel}\n*Cliente:* ${customerName || "—"}\n`;
      if (fulfillment === "delivery") msg += `*Endereço:* ${address || "—"}\n`;
      if (notes.trim()) msg += `*Obs.:* ${notes.trim()}\n`;
      window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
    } finally {
      setConfirming(false);
    }
  }

  function confirmSchedule() {
    const msg = `*Agendamento — ${site.nome_empresa}*\n\nServiço: ${svc}\nData: ${day}\nHorário: ${slot}\nCliente: ${customerName || "—"}\nObs.: ${notes || "—"}`;
    window.open(waLink(site.whatsapp, msg), "_blank", "noopener,noreferrer");
  }

  function updateProduct(id: string, patch: Partial<CatalogoProduto>) {
    if (!onContentChange) return;
    onContentChange({
      ...content,
      catalogo: content.catalogo.map((c) =>
        c.id === id ? { ...c, ...patch } : c,
      ),
    });
  }

  function addOwnerProduct() {
    if (!onContentChange) return;
    const id = `owner-${Date.now()}`;
    onContentChange({
      ...content,
      catalogo: [
        ...content.catalogo,
        {
          id,
          nome: "Novo produto",
          descricao: "Descrição curta",
          preco: 29.9,
          categoria: "Mais Pedidos",
          destaque: false,
          imagemUrl: undefined,
        },
      ],
    });
  }

  if (!lojaOn && !scheduleOn) return null;

  return (
    <section
      className="relative z-30"
      style={{
        borderTop: `1px solid ${theme.headerBorder}`,
        background: sectionClass === "bg-white" ? theme.shellBg : "transparent",
        color: theme.text,
      }}
    >
      {paidBanner && (
        <div className="border-b border-emerald-500/30 bg-emerald-50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="text-sm font-semibold text-emerald-800">
              ✅ Pagamento confirmado · Pedido #
              {paidBanner.orderId.slice(0, 8).toUpperCase()} · status{" "}
              <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold uppercase text-white">
                Pago
              </span>
            </p>
            <button
              type="button"
              onClick={() =>
                window.open(
                  waLink(site.whatsapp, paidBanner.ticketMessage),
                  "_blank",
                  "noopener,noreferrer",
                )
              }
              className="rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              Reabrir ticket WhatsApp
            </button>
          </div>
        </div>
      )}

      {lojaOn && (
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p
                className="text-xs font-semibold uppercase tracking-[0.16em]"
                style={{ color: theme.muted }}
              >
                {theme.eyebrow}
              </p>
              <h2
                className={`mt-1 text-3xl font-semibold tracking-tight ${
                  content.templateLoja === "cardapio_gourmet"
                    ? "font-serif"
                    : ""
                }`}
              >
                {isCompleto ? "Peça agora" : "Conheça o cardápio"}
              </h2>
              {!isCompleto && (
                <p className="mt-1 text-sm" style={{ color: theme.muted }}>
                  Sem checkout automático — fale no WhatsApp ou monte uma lista
                  de interesse.
                </p>
              )}
            </div>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar item…"
              className="w-full rounded-xl px-3 py-2 text-sm sm:max-w-xs"
              style={{
                border: `1px solid ${theme.cardBorder}`,
                background: theme.cardBg,
                color: theme.text,
              }}
            />
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  category === c
                    ? "text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700"
                }`}
                style={category === c ? { background: primary } : undefined}
              >
                {c}
              </button>
            ))}
          </div>

          {ownerMode && (
            <div className="mb-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-800">
                  Edição do dono — produtos
                  {isCompleto ? " e Pix" : ""}
                </p>
                <button
                  type="button"
                  onClick={addOwnerProduct}
                  className="rounded-full px-3 py-1.5 text-xs font-bold text-white"
                  style={{ background: primary }}
                >
                  + Adicionar produto
                </button>
              </div>
              {isCompleto && (
                <label className="mt-3 block text-xs font-semibold text-slate-600">
                  Chave Pix
                  <input
                    value={content.chavePix}
                    onChange={(e) =>
                      onContentChange?.({
                        ...content,
                        chavePix: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                  />
                </label>
              )}
            </div>
          )}

          <div className="space-y-10">
            {groupedSections.map((section) => (
              <section key={section.title}>
                <div className="mb-4 flex items-center gap-3">
                  <h3
                    className="text-lg font-semibold tracking-tight"
                    style={{ color: theme.dark ? "#fafaf9" : "#0f172a" }}
                  >
                    {section.title}
                  </h3>
                  <span
                    className="h-px flex-1"
                    style={{ background: `${primary}33` }}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {section.items.map((item) => (
                    <article
                      key={item.id}
                      className={`flex flex-col overflow-hidden shadow-sm ${
                        content.templateLoja === "vitrine_moderna"
                          ? "rounded-2xl"
                          : content.templateLoja === "cardapio_gourmet"
                            ? "rounded-xl"
                            : "rounded-3xl"
                      } ${cardClass}`}
                      style={{
                        borderColor: theme.cardBorder,
                        background: theme.cardBg,
                      }}
                    >
                      {item.imagemUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imagemUrl}
                          alt={item.nome}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      ) : (
                        <MediaPlaceholder
                          primary={primary}
                          secondary={secondary}
                          variant="product"
                          label={item.nome}
                          className="aspect-[4/3] w-full"
                        />
                      )}
                      <div className="flex flex-1 flex-col p-4">
                        <div className="mb-3 flex items-start justify-between gap-2">
                          {ownerMode ? (
                            <input
                              value={item.nome}
                              onChange={(e) =>
                                updateProduct(item.id, {
                                  nome: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 px-2 py-1 text-sm font-semibold"
                            />
                          ) : (
                            <h3 className="text-base font-semibold text-slate-900">
                              {item.nome}
                            </h3>
                          )}
                          {item.destaque && (
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                              style={{ background: primary }}
                            >
                              Destaque
                            </span>
                          )}
                        </div>
                        {ownerMode ? (
                          <textarea
                            value={item.descricao}
                            onChange={(e) =>
                              updateProduct(item.id, {
                                descricao: e.target.value,
                              })
                            }
                            className="min-h-[64px] rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-600"
                          />
                        ) : (
                          <p className="text-sm leading-relaxed text-slate-600">
                            {item.descricao}
                          </p>
                        )}
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                          {ownerMode ? (
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.preco}
                              onChange={(e) =>
                                updateProduct(item.id, {
                                  preco:
                                    Number.parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-28 rounded-lg border border-slate-200 px-2 py-1 text-sm font-bold"
                              style={{ color: primary }}
                            />
                          ) : (
                            <p
                              className="text-lg font-bold"
                              style={{ color: primary }}
                            >
                              {formatBRL(item.preco)}
                            </p>
                          )}
                          {isCompleto ? (
                            <button
                              type="button"
                              onClick={() => addToCart(item.id)}
                              className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-bold text-white"
                              style={{ background: primary }}
                            >
                              <Plus className="size-3.5" />
                              Adicionar
                            </button>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => itemWhatsApp(item)}
                                className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-bold text-white"
                                style={{ background: primary }}
                              >
                                <MessageCircle className="size-3.5" />
                                WhatsApp
                              </button>
                              <button
                                type="button"
                                onClick={() => addInterest(item.id)}
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
                              >
                                <Heart className="size-3.5" />
                                Interesse
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
            {groupedSections.length === 0 && (
              <p className="text-sm" style={{ color: theme.muted }}>
                Nenhum item nesta categoria ainda.
              </p>
            )}
          </div>

          {!isCompleto && interestCount > 0 && (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  Lista de interesse · {interestCount}{" "}
                  {interestCount === 1 ? "item" : "itens"}
                </p>
                <button
                  type="button"
                  onClick={() => setInterest([])}
                  className="text-xs font-semibold text-slate-500 underline"
                >
                  Limpar
                </button>
              </div>
              <ul className="mb-3 space-y-1 text-sm text-slate-700">
                {interestLines.map((l) => (
                  <li key={l.product.id} className="flex justify-between gap-2">
                    <span>
                      {l.qty}x {l.product.nome}
                    </span>
                    <span className="font-semibold">
                      {formatBRL(l.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mb-3 grid gap-2 sm:grid-cols-2">
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Seu nome"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observações"
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={sendInterestList}
                className="w-full rounded-2xl px-4 py-3 text-sm font-bold text-white"
                style={{ background: primary }}
              >
                Enviar lista no WhatsApp
              </button>
            </div>
          )}
        </div>
      )}

      {scheduleOn && (
        <div className="border-t border-slate-100 bg-slate-50">
          <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
            <div className="mb-6 flex items-center gap-2">
              <CalendarDays className="size-5" style={{ color: primary }} />
              <h2 className="text-2xl font-semibold text-slate-900">
                Agendamento online
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">
                Serviço
                <select
                  value={svc}
                  onChange={(e) => setSvc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                >
                  {content.servicos.map((s) => (
                    <option key={s.titulo} value={s.titulo}>
                      {s.titulo}
                    </option>
                  ))}
                  {catalog.map((c) => (
                    <option key={c.id} value={c.nome}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Dia
                <input
                  type="date"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Horário
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                >
                  {[
                    "09:00",
                    "10:00",
                    "11:00",
                    "14:00",
                    "15:00",
                    "16:00",
                    "17:00",
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Seu nome
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={confirmSchedule}
              className="mt-5 rounded-full px-5 py-3 text-sm font-bold text-white"
              style={{ background: primary }}
            >
              Confirmar no WhatsApp
            </button>
          </div>
        </div>
      )}

      {isCompleto && lojaOn && cartCount > 0 && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="fixed bottom-24 right-5 z-40 inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-white shadow-lg"
          style={{ background: primary }}
        >
          <ShoppingBag className="size-4" />
          Carrinho · {cartCount} {cartCount === 1 ? "item" : "itens"} ·{" "}
          {formatBRL(total)}
        </button>
      )}

      {isCompleto && lojaOn && drawerOpen && (
        <div
          className="fixed inset-0 z-[75] flex justify-end bg-black/45"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col bg-white text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
              <h3 className="text-base font-semibold">Seu pedido</h3>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-full bg-slate-100 p-2"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {lines.length === 0 && (
                <p className="text-sm text-slate-500">
                  Seu carrinho está vazio. Adicione itens do cardápio.
                </p>
              )}
              {lines.map((l) => (
                <div
                  key={l.product.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{l.product.nome}</p>
                    <p className="text-xs text-slate-500">
                      {formatBRL(l.product.preco)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="rounded-full border p-1"
                      onClick={() => setQty(setCart, l.product.id, l.qty - 1)}
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-semibold">
                      {l.qty}
                    </span>
                    <button
                      type="button"
                      className="rounded-full border p-1"
                      onClick={() => setQty(setCart, l.product.id, l.qty + 1)}
                    >
                      <Plus className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      className="rounded-full border p-1 text-red-500"
                      onClick={() => setQty(setCart, l.product.id, 0)}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="grid gap-2 pt-2">
                <div className="inline-flex rounded-full border border-slate-200 p-1">
                  {(["delivery", "pickup"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFulfillment(mode)}
                      className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold ${
                        fulfillment === mode
                          ? "bg-slate-900 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {mode === "delivery" ? "Entrega" : "Retirada"}
                    </button>
                  ))}
                </div>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Seu nome"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                {fulfillment === "delivery" && (
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Endereço completo"
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                )}
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observações"
                  className="min-h-[70px] rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />

                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Pagamento
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["pix", "Pix Instantâneo"],
                      ["card", "Cartão"],
                      ["on_delivery", "Na entrega"],
                      ["link", "Link"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPayMethod(id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        payMethod === id
                          ? "border-transparent text-white"
                          : "border-slate-200"
                      }`}
                      style={
                        payMethod === id ? { background: primary } : undefined
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {payMethod === "pix" && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    {!content.chavePix ? (
                      <p className="text-xs text-amber-700">
                        Defina a chave Pix na edição do dono ou no
                        formulário para gerar o QR.
                      </p>
                    ) : total <= 0 ? (
                      <p className="text-xs text-slate-500">
                        Adicione itens para gerar o Pix.
                      </p>
                    ) : (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(pixPayload)}`}
                          alt="QR Code Pix"
                          className="mx-auto size-44 rounded-xl bg-white p-2"
                        />
                        <p className="mt-2 break-all rounded-lg bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-600">
                          {pixPayload}
                        </p>
                        <button
                          type="button"
                          onClick={copyPix}
                          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                        >
                          {copied ? (
                            <>
                              <Check className="size-3.5 text-emerald-600" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              Copiar código Pix
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">Total</span>
                <span className="text-lg font-bold">{formatBRL(total)}</span>
              </div>
              <button
                type="button"
                disabled={lines.length === 0 || confirming}
                onClick={() => void confirmOrder()}
                className="w-full rounded-2xl px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                style={{ background: primary }}
              >
                {confirming
                  ? "Confirmando pagamento…"
                  : "Confirmar pagamento e pedir"}
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
