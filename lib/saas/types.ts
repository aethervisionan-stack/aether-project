export type EstiloSite =
  | "Moderno Escuro"
  | "Limpo Corporativo"
  | "Acolhedor Local";

export type ServicoItem = {
  titulo: string;
  descricao: string;
};

export type ConteudoSite = {
  headline: string;
  subheadline: string;
  sobreNos: string;
  servicos: ServicoItem[];
  diferenciais: string[];
  ctaTexto: string;
};

export type SiteRecord = {
  id: string;
  nome_empresa: string;
  dominio: string;
  whatsapp: string;
  cidade: string;
  estilo: EstiloSite;
  conteudo_json: ConteudoSite;
  imagens_urls: string[];
  status_pagamento: "pendente" | "ativo" | string;
};

export const ESTILOS: EstiloSite[] = [
  "Moderno Escuro",
  "Limpo Corporativo",
  "Acolhedor Local",
];
