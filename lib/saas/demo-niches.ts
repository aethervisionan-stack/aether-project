/**
 * Home niche demo cards → /demo/[nicho]
 * Pack ids resolve via getNichePhotoPack (manicure → unhas).
 */

export type DemoNiche = {
  slug: string;
  packId: string;
  storeName: string;
  nicheLabel: string;
  cidade: string;
  blurb: string;
  rating: string;
  eta: string;
  socialProof: string[];
};

export const DEMO_NICHES: readonly DemoNiche[] = [
  {
    slug: "hamburgueria",
    packId: "hamburgueria",
    storeName: "Gordo Burguer",
    nicheLabel: "Hamburgueria",
    cidade: "Bauru",
    blurb:
      "Smash, bacon e milkshake — loja delivery completa com Pix e WhatsApp 0%.",
    rating: "4,9",
    eta: "25–40 min",
    socialProof: [
      "Ana pediu Combo Smash agora em Bauru",
      "Carlos finalizou X-Bacon via Pix",
      "Júlia pediu Milkshake · entrega 99",
    ],
  },
  {
    slug: "pizzaria",
    packId: "pizzaria",
    storeName: "Forno da Praça",
    nicheLabel: "Pizzaria",
    cidade: "Bauru",
    blurb: "Calabresa, margherita e quatro queijos com fotos HD e pedido no Pix.",
    rating: "4,8",
    eta: "30–45 min",
    socialProof: [
      "Marina pediu Calabresa agora",
      "Pedro finalizou Quatro Queijos via Pix",
      "Lia pediu Margherita · entrega 99",
    ],
  },
  {
    slug: "sushi",
    packId: "sushi",
    storeName: "Sakura Sushi",
    nicheLabel: "Sushi",
    cidade: "Bauru",
    blurb: "Combinados frescos, hot rolls e sashimi — vitrine oriental HD.",
    rating: "4,9",
    eta: "35–50 min",
    socialProof: [
      "Rafa pediu Combinado agora",
      "Bia finalizou Hot Roll via Pix",
      "Theo pediu Sashimi · entrega 99",
    ],
  },
  {
    slug: "acai",
    packId: "acai",
    storeName: "Açaí do Parque",
    nicheLabel: "Açaí",
    cidade: "Bauru",
    blurb:
      "Açaí tropical, Copo Ninho & Morango e milkshake 400ml — zero salgado.",
    rating: "4,8",
    eta: "20–35 min",
    socialProof: [
      "Carol pediu Tropical fruit acai bowl agora",
      "Diego finalizou Copo Ninho & Morango via Pix",
      "Nina pediu Milkshake 400ml · entrega 99",
    ],
  },
  {
    slug: "salao",
    packId: "salao",
    storeName: "Studio Glow",
    nicheLabel: "Salão",
    cidade: "Bauru",
    blurb: "Corte, cor e estética com agenda visual e WhatsApp sem taxa.",
    rating: "5,0",
    eta: "Sob agendamento",
    socialProof: [
      "Paula agendou Corte e Finalização",
      "Helena reservou Coloração via WhatsApp",
      "Mirela marcou Design de Sobrancelha",
    ],
  },
  {
    slug: "manicure",
    packId: "unhas",
    storeName: "Nail Lab",
    nicheLabel: "Manicure",
    cidade: "Bauru",
    blurb: "Manicure, gel e nail art — catálogo de unhas com edição ao vivo.",
    rating: "4,9",
    eta: "Sob agendamento",
    socialProof: [
      "Camila agendou Manicure Completa",
      "Bruna reservou Alongamento em Gel",
      "Paty marcou Nail Art via WhatsApp",
    ],
  },
] as const;

export function getDemoNiche(slug: string): DemoNiche | undefined {
  const key = String(slug || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return DEMO_NICHES.find((d) => d.slug === key);
}

export function demoNicheSlugs(): string[] {
  return DEMO_NICHES.map((d) => d.slug);
}
