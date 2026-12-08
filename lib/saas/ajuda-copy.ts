/** Exact PT-BR help copy for (?) AjudaTooltip — do not paraphrase. */
export const AJUDA = {
  dominioComBr:
    "É o endereço oficial da sua loja na internet (ex: sualoja.com.br). Registro de 1 ano incluso na ativação do Domínio Oficial Exclusivo.",
  subdominioGratis:
    "Endereço gratuito incluso na plataforma (ex: sualoja.vitrineapp.com.br), com SSL. Sem custo de registro .com.br.",
  tipoDominio:
    "Escolha o endereço grátis incluso (subdomínio) ou o domínio oficial .com.br exclusivo com registro de 1 ano.",
  siteVitrineVsLoja:
    "No Site Catálogo o cliente escolhe e finaliza o pedido conversando com você no WhatsApp. Na Loja Completa ele paga direto no site via Pix e você já recebe o pedido pago.",
  chavePixCarteira:
    "É onde o dinheiro das suas vendas cai direto na sua conta bancária, sem passar pela nossa mão.",
  entrega99:
    "Quando seu cliente paga o pedido com entrega, o frete já é cobrado dele e o sistema chama um motoqueiro parceiro da 99 até a sua loja sem custo para você.",
  uberDirect:
    "Cada loja usa as próprias chaves Uber Direct (Customer ID, Client ID e Client Secret). Em demo o frete e o rastreio são simulados; em produção a autenticação vai para auth.uber.com.",
  paletaConversao:
    "Cores testadas psicologicamente para despertar apetite e aumentar o número de clientes que fecham o pedido.",
  sslSeguranca:
    "Proteção automática que mostra o cadeado seguro no navegador dos seus clientes.",
} as const;

export type AjudaKey = keyof typeof AJUDA;
