import {
  formatIqMoney,
  iqQuote,
  type IqCheckoutProvider,
  type IqPayCurrency,
} from "@/lib/iq-payment/pricing";

export type IqCheckoutCopy = {
  provider: IqCheckoutProvider;
  currency: IqPayCurrency;
  resultLabel: string;
  aiLabel: string;
  comboLabel: string;
  kickerResult: string;
  kickerAi: string;
  titleResult: string;
  titleAi: string;
  bodyResult: string;
  bodyCombo: string;
  bodyAi: string;
  benefitsResult: readonly string[];
  benefitsAi: readonly string[];
  addonTitle: string;
  addonBody: string;
  buttonResult: string;
  buttonCombo: string;
  buttonAi: string;
  generating: string;
  footnote: string;
  pixScan: string;
  pixCopied: string;
  pixCopy: string;
  pixOpenBody: string;
  pixOpenButton: string;
  stripeBody: string;
  stripeButton: string;
  awaiting: string;
  simButton: string;
  simBusy: string;
  newQr: string;
  newPayment: string;
  payError: string;
  copyError: string;
  simUnavailable: string;
  simFail: string;
};

/** Checkout card copy for the active language. Prices come from the pricing module. */
export function iqCheckoutCopy(locale: unknown): IqCheckoutCopy {
  const quote = iqQuote(locale, "en");
  const resultLabel = formatIqMoney(quote.resultCents, quote.currency);
  const aiLabel = formatIqMoney(quote.aiCents, quote.currency);
  const comboLabel = formatIqMoney(
    quote.resultCents + quote.aiCents,
    quote.currency,
  );
  if (quote.locale === "pt") {
    return {
      provider: quote.provider,
      currency: quote.currency,
      resultLabel,
      aiLabel,
      comboLabel,
      kickerResult: "Selo de conclusão",
      kickerAi: "Complemento · Assistente IA",
      titleResult: "Seu resultado está pronto",
      titleAi: "Quer conversar com a IA sobre o seu resultado?",
      bodyResult: `Você terminou o teste. Com ${resultLabel} via Pix você apoia os servidores deste projeto e libera o Hall of Fame, a revisão e o restante do seu resultado.`,
      bodyCombo: `Com ${comboLabel} via Pix você libera o resultado e já leva o assistente de IA para ler o seu perfil com você.`,
      bodyAi: `Seu perfil já está liberado. Por mais ${aiLabel} via Pix você abre o assistente de IA do seu resultado — forças, o que treinar e dúvidas desta sessão.`,
      benefitsResult: [
        "Seu QI estimado, explicado com clareza",
        "Entrada no Hall of Fame",
        "Perfil completo, em linguagem simples",
        "Revisão das perguntas + cartão para compartilhar",
      ],
      benefitsAi: [
        "Assistente de IA focado só no seu resultado",
        "Perguntas sobre forças, fraquezas e próximos passos",
        "Conversas em português, com base nesta sessão",
      ],
      addonTitle: `Quero o assistente de IA junto (+${aiLabel})`,
      addonBody:
        "Assim que o resultado abrir, você já conversa sobre o que ele significa pra você — forças, o que treinar e próximos passos.",
      buttonResult: `Desbloquear meu resultado por ${resultLabel}`,
      buttonCombo: `Desbloquear resultado + IA por ${comboLabel}`,
      buttonAi: `Liberar assistente por +${aiLabel}`,
      generating: "Gerando Pix…",
      footnote:
        "Pagamento Pix via InfinitePay. A liberação só acontece depois da confirmação do pagamento.",
      pixScan: "Escaneie o QR Code ou copie o código Pix abaixo.",
      pixCopied: "Código Pix copiado",
      pixCopy: "Copiar código Pix",
      pixOpenBody:
        "Abra a InfinitePay para pagar com Pix. Depois volte aqui — a liberação acontece assim que o pagamento confirmar.",
      pixOpenButton: "Abrir InfinitePay para pagar Pix",
      stripeBody: "",
      stripeButton: "",
      awaiting: "Aguardando confirmação do pagamento…",
      simButton: "Simular pagamento (somente localhost / dev)",
      simBusy: "Simulando…",
      newQr: "Gerar novo QR Pix",
      newPayment: "Gerar novo pagamento",
      payError: "Erro ao gerar Pix. Tente de novo — sua sessão permanece salva.",
      copyError:
        "Não foi possível copiar automaticamente. Selecione o código e copie manualmente.",
      simUnavailable:
        "Simulação não disponível neste host. Use localhost em desenvolvimento.",
      simFail: "Falha ao simular pagamento local.",
    };
  }
  return {
    provider: quote.provider,
    currency: quote.currency,
    resultLabel,
    aiLabel,
    comboLabel,
    kickerResult: "Finished",
    kickerAi: "Add-on · AI assistant",
    titleResult: "Your result is ready",
    titleAi: "Want to talk with the AI about your result?",
    bodyResult: `You finished the test. ${resultLabel} by card opens the Hall of Fame, the review, and the rest of your result.`,
    bodyCombo: `${comboLabel} by card opens your result and the AI assistant together.`,
    bodyAi: `Your result is already open. ${aiLabel} adds an AI assistant for this session — strengths, what to practice, and questions about this test.`,
    benefitsResult: [
      "Your estimated IQ, in plain language",
      "A place in the Hall of Fame",
      "Your full profile, in plain language",
      "Question review and a card to share",
    ],
    benefitsAi: [
      "An AI assistant focused on your result",
      "Questions about strengths, gaps, and next steps",
      "The chat uses this session only",
    ],
    addonTitle: `Add the AI assistant (+${aiLabel})`,
    addonBody:
      "When the result opens, you can already talk about what it means for you — strengths, what to practice, and next steps.",
    buttonResult: `Unlock my result for ${resultLabel}`,
    buttonCombo: `Unlock result + AI for ${comboLabel}`,
    buttonAi: `Add the assistant for ${aiLabel}`,
    generating: "Opening Stripe…",
    footnote:
      "Card payment via Stripe. Access opens only after the payment is confirmed.",
    pixScan: "",
    pixCopied: "",
    pixCopy: "",
    pixOpenBody: "",
    pixOpenButton: "",
    stripeBody:
      "Continue to Stripe to pay by card. You come back here when the payment is confirmed.",
    stripeButton: "Continue to Stripe",
    awaiting: "Waiting for payment confirmation…",
    simButton: "Simulate payment (localhost / dev only)",
    simBusy: "Simulating…",
    newQr: "New Pix QR",
    newPayment: "Start a new payment",
    payError: "Could not open checkout. Try again — your session is still saved.",
    copyError: "Could not copy automatically. Select the code and copy it.",
    simUnavailable:
      "Simulation is not available on this host. Use localhost in development.",
    simFail: "Could not simulate the local payment.",
  };
}

export function iqUnlockGateCopy(locale: unknown) {
  const pt = iqQuote(locale, "en").locale === "pt";
  if (pt) {
    return {
      kicker: "Selo de conclusão",
      title: "Parabéns — você concluiu",
      checking:
        "Só um instante — confirmando se seu resultado já foi liberado…",
      ready:
        "Seu resultado já foi calculado. Falta só o passo abaixo para abrir tudo.",
      verifyError:
        "Não foi possível verificar o desbloqueio no servidor. Tente de novo — sua sessão permanece salva.",
      retrySame: "Nova tentativa (mesmo nome)",
      retryOther: "Começar com outro nome",
      aiNote:
        "O assistente de IA fica disponível depois deste complemento — seu resultado e o Hall of Fame já estão liberados.",
      aiLocked: (aiLabel: string) =>
        `Assistente ainda bloqueado. A liberação do resultado não inclui a IA — confirme o pagamento extra (${aiLabel}).`,
    };
  }
  return {
    kicker: "Finished",
    title: "You finished",
    checking: "One moment — checking whether your result is already open…",
    ready: "Your result is calculated. Use the step below to open it.",
    verifyError:
      "Could not verify the unlock with the server. Try again — your session is still saved.",
    retrySame: "Try again (same name)",
    retryOther: "Start with another name",
    aiNote:
      "The AI assistant opens after this add-on. Your result and the Hall of Fame are already open.",
    aiLocked: (aiLabel: string) =>
      `The assistant is still locked. Opening the result does not include AI — confirm the extra payment (${aiLabel}).`,
  };
}
