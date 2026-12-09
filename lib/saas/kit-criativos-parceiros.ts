/**
 * Kit de Vídeos & Criativos Prontos — demos Brava/Bella/Kuro/Roxo/Atelier/Vibe.
 * Mockup de celular realista (moldura + status bar + vitrine na tela).
 * Usado no portal /parceiros (Canvas + MediaRecorder) e no export Desktop.
 */

import { DEMO_NICHES, type DemoNiche } from "@/lib/saas/demo-niches";

export const KIT_CTA_URL = "https://mynewstore.com.br";
export const KIT_CTA_LINE = "Link da bio · mynewstore.com.br";
export const KIT_REEL_W = 1080;
export const KIT_REEL_H = 1920;
export const KIT_FEED_W = 1080;
export const KIT_FEED_H = 1350;
export const KIT_FPS = 30;
/** ~2.2s por cena × 4 cenas + CTA (cena 4) ≈ 8.8s */
export const KIT_SCENE_FRAMES = 66;
export const KIT_TOTAL_FRAMES = KIT_SCENE_FRAMES * 4;

export type KitSceneId = 0 | 1 | 2 | 3;

export type KitCreative = {
  id: string;
  shortName: string;
  fileStem: string;
  demo: DemoNiche;
  hook: string;
  sceneLines: [string, string, string, string];
  caption: string;
  hashtags: string;
};

const BY_SLUG = Object.fromEntries(DEMO_NICHES.map((d) => [d.slug, d])) as Record<
  string,
  DemoNiche
>;

function kit(
  partial: Omit<KitCreative, "demo"> & { slug: string },
): KitCreative {
  const demo = BY_SLUG[partial.slug];
  if (!demo) throw new Error(`Demo niche missing: ${partial.slug}`);
  return {
    id: partial.id,
    shortName: partial.shortName,
    fileStem: partial.fileStem,
    demo,
    hook: partial.hook,
    sceneLines: partial.sceneLines,
    caption: partial.caption,
    hashtags: partial.hashtags,
  };
}

export const KIT_CREATIVES: readonly KitCreative[] = [
  kit({
    id: "brava",
    slug: "hamburgueria",
    shortName: "Brava",
    fileStem: "01-brava-smash-burger",
    hook: "Smash no ponto. Pedido no Pix.",
    sceneLines: [
      "Smash, bacon e milkshake em HD",
      "Brava Smash Burger — delivery próprio",
      "0% por pedido · Pix direto · Uber ou sua equipe",
      KIT_CTA_LINE,
    ],
    caption: `Seu burger ainda sem cardápio digital próprio?

Montei a prévia da Brava Smash Burger em minutos — fotos 4K, Pix direto e entrega automática.

Ativação R$ 100 (subdomínio) ou R$ 300 (.com.br) + R$ 70/mês só depois de 30 dias.
Zero taxa por pedido vs ~27% nos apps.

Comenta QUERO ou chama no link da bio que eu monto a sua prévia agora.`,
    hashtags:
      "#MyNewStore #CardapioDigital #Hamburgueria #Delivery #Pix #Empreendedorismo #LinkDaBio",
  }),
  kit({
    id: "bella",
    slug: "pizzaria",
    shortName: "Bella",
    fileStem: "02-bella-massa-forneria",
    hook: "Forno quente. Pedido no site.",
    sceneLines: [
      "Calabresa, margherita e quatro queijos",
      "Bella Massa Forneria — vitrine HD",
      "Cardápio próprio · 0% comissão · Pix",
      KIT_CTA_LINE,
    ],
    caption: `Pizzaria sem site próprio ainda deixa dinheiro no app.

Prévia Bella Massa Forneria: fotos HD, pedido no Pix e entrega Uber ou da casa.

R$ 100 ou R$ 300 na ativação · R$ 70/mês só após 30 dias · 0% por pedido.

Link da bio → eu monto a prévia da sua forneria agora.`,
    hashtags:
      "#MyNewStore #Pizzaria #CardapioDigital #Delivery #Pix #Forneria #LinkDaBio",
  }),
  kit({
    id: "kuro",
    slug: "sushi",
    shortName: "Kuro",
    fileStem: "03-kuro-sushi-house",
    hook: "Combinados frescos. Canal próprio.",
    sceneLines: [
      "Nigiri, hot roll e sashimi em 4K",
      "Kuro Sushi House — oriental HD",
      "Sem taxa por pedido · Pix · entrega",
      KIT_CTA_LINE,
    ],
    caption: `Sushi house ainda dependendo só do app?

Prévia Kuro Sushi House: combinados em 4K, Pix direto e zero comissão por pedido.

Ativação R$ 100 / R$ 300 · mensalidade só depois de 30 dias.

Chama no link da bio — monto a prévia e te mando no WhatsApp.`,
    hashtags:
      "#MyNewStore #Sushi #Japonesa #CardapioDigital #Delivery #Pix #LinkDaBio",
  }),
  kit({
    id: "roxo",
    slug: "acai",
    shortName: "Roxo",
    fileStem: "04-roxo-nativo-acai",
    hook: "Açaí tropical. Pedido na bio.",
    sceneLines: [
      "Copo Ninho & Morango e bowls tropicais",
      "Roxo Nativo Açaí — loja digital",
      "Fotos 4K · Pix · 0% por pedido",
      KIT_CTA_LINE,
    ],
    caption: `Açaí sem cardápio digital próprio?

Prévia Roxo Nativo Açaí pronta: bowls HD, Pix e entrega rápida.

R$ 100 ou R$ 300 pra ativar · R$ 70/mês só após 30 dias · zero taxa por pedido.

Link da bio — eu monto a sua loja agora.`,
    hashtags:
      "#MyNewStore #Acai #Delivery #CardapioDigital #Pix #Empreender #LinkDaBio",
  }),
  kit({
    id: "atelier",
    slug: "salao",
    shortName: "Atelier",
    fileStem: "05-atelier-lumiere-beleza",
    hook: "Agenda visual. WhatsApp sem taxa.",
    sceneLines: [
      "Corte, cor e estética com vitrine HD",
      "Atelier Lumière Beleza — agenda digital",
      "Sem taxa por serviço · WhatsApp · Pix",
      KIT_CTA_LINE,
    ],
    caption: `Salão ainda marcando só no Instagram Direct?

Prévia Atelier Lumière Beleza: vitrine HD, agenda e WhatsApp sem taxa de app.

Ativação R$ 100 / R$ 300 · R$ 70/mês só depois de 30 dias.

Link da bio — monto a prévia do seu salão agora.`,
    hashtags:
      "#MyNewStore #SalaoDeBeleza #Beleza #AgendaOnline #WhatsApp #Pix #LinkDaBio",
  }),
  kit({
    id: "vibe",
    slug: "manicure",
    shortName: "Vibe",
    fileStem: "06-vibe-nails-studio",
    hook: "Nail art em HD. Reserva na bio.",
    sceneLines: [
      "Manicure, gel e nail art em catálogo",
      "Vibe Nails Studio — vitrine digital",
      "Catálogo 4K · WhatsApp · 0% taxa",
      KIT_CTA_LINE,
    ],
    caption: `Studio de unhas sem vitrine digital?

Prévia Vibe Nails Studio: catálogo HD, reserva no WhatsApp e zero taxa por serviço.

R$ 100 ou R$ 300 na ativação · mensal só após 30 dias.

Comenta QUERO ou chama no link da bio.`,
    hashtags:
      "#MyNewStore #Manicure #Unhas #NailArt #Beleza #WhatsApp #LinkDaBio",
  }),
  kit({
    id: "gelada",
    slug: "bebidas",
    shortName: "Gelada",
    fileStem: "07-gelada-express-bebidas",
    hook: "Bebida gelada. Pedido no Pix.",
    sceneLines: [
      "Cerveja, whisky, refri e vinho em 4K",
      "Gelada Express Disk Bebidas — delivery",
      "0% por pedido · Pix direto · disk rápido",
      KIT_CTA_LINE,
    ],
    caption: `Disk de bebidas ainda só no WhatsApp sem vitrine?

Prévia Gelada Express: packs em 4K, Pix direto e zero comissão por pedido.

Ativação R$ 100 / R$ 300 · R$ 70/mês só depois de 30 dias.

Link da bio — monto a prévia do seu disk agora.`,
    hashtags:
      "#MyNewStore #DiskBebidas #Delivery #Cerveja #Pix #CardapioDigital #LinkDaBio",
  }),
  kit({
    id: "sabor",
    slug: "marmitaria",
    shortName: "Sabor",
    fileStem: "08-sabor-da-casa-marmitaria",
    hook: "Marmitex no ponto. Canal próprio.",
    sceneLines: [
      "Picanha, frango, strogonoff e feijoada",
      "Sabor da Casa Marmitaria — cardápio HD",
      "Fotos 4K · Pix · 0% por pedido",
      KIT_CTA_LINE,
    ],
    caption: `Marmitaria ainda perdendo margem nos apps?

Prévia Sabor da Casa: marmitex em 4K, Pix direto e entrega sem comissão.

R$ 100 ou R$ 300 na ativação · mensal só após 30 dias.

Comenta QUERO ou chama no link da bio.`,
    hashtags:
      "#MyNewStore #Marmitaria #Delivery #CardapioDigital #Pix #PratoFeito #LinkDaBio",
  }),
] as const;

export function kitCaptionFull(item: KitCreative): string {
  return `${item.caption.trim()}\n\n${item.hashtags.trim()}`;
}

export function kitSceneAt(frame: number): KitSceneId {
  const s = Math.floor(frame / KIT_SCENE_FRAMES);
  if (s <= 0) return 0;
  if (s === 1) return 1;
  if (s === 2) return 2;
  return 3;
}

export function kitSceneProgress(frame: number): number {
  return (frame % KIT_SCENE_FRAMES) / KIT_SCENE_FRAMES;
}

/** Hex → rgb tuple */
export function kitHexRgb(hex: string): [number, number, number] {
  const h = String(hex || "#18181B").replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h.padEnd(6, "0").slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [24, 24, 27];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
