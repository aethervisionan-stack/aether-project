import type { AssessmentMode } from "@/src/types/quiz";
import type { IqLocale } from "@/src/lib/iqLocale";

export type IqLandingCopy = {
  loading: string;
  navLabel: string;
  nav: { href: "#iniciar" | "#metodologia" | "#ranking"; label: string }[];
  eyebrow: string;
  heroTitle: string;
  heroBody: string;
  pills: { t: string; d: string }[];
  startTitle: string;
  startBody: string;
  nameLabel: string;
  namePlaceholder: string;
  nameHelp: string;
  modeEyebrow: string;
  optionEyebrow: string;
  modeHintEmpty: string;
  modeRequired: string;
  cta: string;
  howEyebrow: string;
  howTitle: string;
  howBody: string;
  scaleLabel: string;
  transparency: { t: string; d: string; span: string }[];
  footer: string;
  modes: Record<AssessmentMode, { label: string; blurb: string }>;
};

const EN: IqLandingCopy = {
  loading: "Loading assessment…",
  navLabel: "Test navigation",
  nav: [
    { href: "#iniciar", label: "Start" },
    { href: "#metodologia", label: "How it works" },
    { href: "#ranking", label: "Ranking" },
  ],
  eyebrow: "Online test · Profile and IQ",
  heroTitle: "See how you think",
  heroBody:
    "See your strengths, what still slows you down, and where you tend to shine — logic, memory, spatial reasoning, or quick decisions. Quiz with a ranking on this device.",
  pills: [
    {
      t: "Your profile",
      d: "Balanced, or with different strengths — the summary of your session",
    },
    {
      t: "Strengths and gaps",
      d: "What helps you do well, and what still pulls the result down",
    },
    {
      t: "Where you shine",
      d: "The kind of task you tend to do best",
    },
  ],
  startTitle: "Start the test",
  startBody:
    "Name is optional. Pick a type. Each type keeps its own progress.",
  nameLabel: "Name or nickname",
  namePlaceholder: "e.g. Alex (blank → {anon})",
  nameHelp:
    "Use a real name if you want to show up clearly on this device’s ranking. If you leave it blank, you appear as {anon}.",
  modeEyebrow: "Test type",
  optionEyebrow: "Option",
  modeHintEmpty: "Click a type to see the tutorial and the rules.",
  modeRequired: "Choose a test type to continue.",
  cta: "Go to preparation",
  howEyebrow: "How it works",
  howTitle: "Clear about what this is",
  howBody:
    "What the test is based on, how the questions are built, and what the result means — in plain language.",
  scaleLabel: "Score: average 100",
  transparency: [
    {
      t: "What we look at",
      d: "The test looks at six areas: words, logic, spatial reasoning, short-term memory, speed, and reaction time. Each has its own questions. Overall IQ comes from how you do across them — not from memorizing school subjects.",
      span: "md:col-span-2 md:row-span-1",
    },
    {
      t: "How the questions work",
      d: "Items go from easier to harder, as figures or text. Each has one correct answer, with an explanation. We also look at time and hesitation to see whether the result stayed stable.",
      span: "md:col-span-1",
    },
  ],
  footer:
    "TestLineQi — an online test made with care, so you can understand your profile with clarity and confidence.",
  modes: {
    figures: {
      label: "Geometric figures",
      blurb:
        "3×3 figure puzzles: logic and spatial reasoning. Up to 8 options per item.",
    },
    questions: {
      label: "Questions",
      blurb:
        "Text questions across six areas: words, logic, space, memory, speed, and reaction.",
    },
    hybrid: {
      label: "Complete / Hybrid",
      blurb:
        "Figures and questions mixed, from easy to hard — the fullest profile.",
    },
  },
};

const PT: IqLandingCopy = {
  loading: "Carregando avaliação…",
  navLabel: "Navegação do teste",
  nav: [
    { href: "#iniciar", label: "Iniciar" },
    { href: "#metodologia", label: "Como funciona" },
    { href: "#ranking", label: "Ranking" },
  ],
  eyebrow: "Teste online · Perfil e QI",
  heroTitle: "Descubra como você pensa",
  heroBody:
    "Veja seus pontos fortes, o que ainda trava e onde você tende a brilhar — lógica, memória, visão espacial ou decisões rápidas. Quiz com ranking neste aparelho.",
  pills: [
    {
      t: "Seu perfil",
      d: "Equilibrado ou com pontos fortes diferentes — o resumo da sua sessão",
    },
    {
      t: "Fortes e fracos",
      d: "O que te ajuda a ir bem e o que ainda puxa o resultado para baixo",
    },
    {
      t: "Onde você brilha",
      d: "O tipo de tarefa em que você tende a se sair melhor",
    },
  ],
  startTitle: "Começar o teste",
  startBody:
    "Nome opcional e escolha do tipo. Cada tipo guarda o progresso separado.",
  nameLabel: "Nome ou apelido",
  namePlaceholder: "Ex.: Maria Silva (vazio → {anon})",
  nameHelp:
    "Use um nome real se quiser aparecer com clareza no ranking deste aparelho. Se deixar em branco, fica como {anon}.",
  modeEyebrow: "Tipo de teste",
  optionEyebrow: "Opção",
  modeHintEmpty: "Clique em um tipo para ver o tutorial e as regras.",
  modeRequired: "Escolha um tipo de teste para continuar.",
  cta: "Ir para a preparação",
  howEyebrow: "Como funciona",
  howTitle: "Tudo com transparência",
  howBody:
    "Em que o teste se baseia, como as perguntas são feitas e o que o resultado significa — em linguagem clara.",
  scaleLabel: "Pontuação: média 100",
  transparency: [
    {
      t: "Em que nos baseamos",
      d: "O teste olha seis áreas: palavras, lógica, visão espacial, memória de curto prazo, velocidade e tempo de reação. Cada uma tem suas perguntas. O QI geral vem do seu desempenho no conjunto — não de decorar matéria da escola.",
      span: "md:col-span-2 md:row-span-1",
    },
    {
      t: "Como as perguntas são feitas",
      d: "As questões vão do mais fácil ao mais difícil, em figura ou texto. Cada uma tem uma resposta certa, com explicação. Também olhamos tempo e hesitação para ver se o resultado ficou estável.",
      span: "md:col-span-1",
    },
  ],
  footer:
    "TestLineQi — um teste online feito com cuidado, para você entender seu perfil com clareza e confiança.",
  modes: {
    figures: {
      label: "Figuras Geométricas",
      blurb:
        "Quebra-cabeças de figuras 3×3: lógica e visão espacial. Até 8 opções por questão.",
    },
    questions: {
      label: "Perguntas",
      blurb:
        "Perguntas de texto nas seis áreas: palavras, lógica, espaço, memória, velocidade e reação.",
    },
    hybrid: {
      label: "Completo / Híbrido",
      blurb:
        "Figuras e perguntas misturadas, do fácil ao difícil — o perfil mais completo.",
    },
  },
};

const COPY: Record<IqLocale, IqLandingCopy> = { en: EN, pt: PT };

export function iqLandingCopy(locale: IqLocale): IqLandingCopy {
  return COPY[locale];
}

const ESCALA_HELP_EN =
  "On an IQ scale, the average person scores 100. Every 15 points above or below moves you a step away from that average. The percentile says how many people score the same or lower than you.";

const ESCALA_HELP_PT =
  "No QI, a média das pessoas é 100. A cada 15 pontos acima ou abaixo, você se afasta um pouco da média. O percentil diz quantas pessoas ficam iguais ou abaixo de você.";

export function iqScaleHelp(locale: IqLocale): string {
  return locale === "pt" ? ESCALA_HELP_PT : ESCALA_HELP_EN;
}
