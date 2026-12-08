/** Client-safe Uber Direct constants (no Node crypto). */

export const UBER_DIRECT_AUTH_URL = "https://auth.uber.com/oauth/v2/token";
export const UBER_DIRECT_API_BASE = "https://api.uber.com";
export const UBER_DIRECT_SCOPE = "eats.deliveries";

export const UBER_DEMO_NOTICE =
  "Simulação de Entrega: cálculo automático e acompanhamento em tempo real";

export const UBER_DEMO_TRACKING_STEPS = [
  "Buscando entregador",
  "Entregador a caminho da loja",
  "Pedido coletado",
  "Em rota de entrega",
  "Entregue",
] as const;

export type UberDemoTrackingStep = (typeof UBER_DEMO_TRACKING_STEPS)[number];
