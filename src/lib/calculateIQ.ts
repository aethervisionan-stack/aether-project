/**
 * Deterministic weighted IQ scorer (pure math).
 * Maps session answers → iqScore (100±15, clamp ~70–145) + CHC domain breakdown.
 */
import type { QuizItem } from "@/src/types/quiz";
import { isMatrixItem } from "@/src/types/quiz";

export const IQ_DOMAINS = [
  "fluid_reasoning",
  "visual_processing",
  "working_memory",
  "quantitative_reasoning",
] as const;

export type IqDomain = (typeof IQ_DOMAINS)[number];

export const DEFAULT_QUESTION_WEIGHT = 1.5;
export const DEFAULT_CHC_DOMAIN: IqDomain = "fluid_reasoning";

/** Minimal question shape accepted by calculateIQ (bank items or adapters). */
export type CalculateIqQuestion = {
  id: number;
  correctIndex: number;
  /** Scoring weight; defaults to 1.5 when missing/invalid */
  weight?: number;
  /** CHC domain bucket; defaults to fluid_reasoning when missing */
  chcDomain?: IqDomain;
};

export type DomainScores = Record<IqDomain, number>;

export type CalculateIqOutput = {
  /** Sum of weights for correctly answered items */
  weightedScore: number;
  /** Sum of weights across all scored items */
  maxWeightedScore: number;
  /** weightedScore / maxWeightedScore (0–1) */
  accuracyRatio: number;
  /** Point estimate on Wechsler-like 100±15, clamped ~70–145 */
  iqScore: number;
  /** Per-domain weighted accuracy × 100 (0–100); 0 when domain has no items */
  domainScores: DomainScores;
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function isIqDomain(value: unknown): value is IqDomain {
  return (
    typeof value === "string" &&
    (IQ_DOMAINS as readonly string[]).includes(value)
  );
}

/** Resolve weight with product default 1.5. */
export function resolveQuestionWeight(weight: unknown): number {
  if (typeof weight === "number" && Number.isFinite(weight) && weight > 0) {
    return weight;
  }
  return DEFAULT_QUESTION_WEIGHT;
}

/** Resolve domain with product default fluid_reasoning. */
export function resolveChcDomain(domain: unknown): IqDomain {
  return isIqDomain(domain) ? domain : DEFAULT_CHC_DOMAIN;
}

/**
 * Map existing QuizItem CHC index / skills onto the four product domains.
 * Prefer an explicit `chcDomain` when present on the item.
 */
export function mapQuizItemToDomain(item: QuizItem): IqDomain {
  const explicit = (item as QuizItem & { chcDomain?: unknown }).chcDomain;
  if (isIqDomain(explicit)) return explicit;

  if (isMatrixItem(item)) {
    if (item.categories.includes("numerical")) {
      return "quantitative_reasoning";
    }
  } else if (item.skills.includes("numeric")) {
    return "quantitative_reasoning";
  }

  switch (item.index) {
    case "fluido":
      return "fluid_reasoning";
    case "espacial":
    case "velocidade_processamento":
      return "visual_processing";
    case "memoria_trabalho":
    case "tempo_reacao":
      return "working_memory";
    case "verbal":
      // Verbal loads onto fluid reasoning when no numeric skill tagged above
      return "fluid_reasoning";
    default:
      return DEFAULT_CHC_DOMAIN;
  }
}

/** Adapt live bank items into the pure scorer input shape. */
export function quizItemsToCalculateQuestions(
  items: QuizItem[],
): CalculateIqQuestion[] {
  return items.map((item) => ({
    id: item.id,
    correctIndex: item.correctIndex,
    weight: resolveQuestionWeight(item.weight),
    chcDomain: mapQuizItemToDomain(item),
  }));
}

/**
 * Convert positional `(number | null)[]` answers into `Record<questionId, selectedIndex>`.
 * Null / unanswered entries are omitted (scored as incorrect via missing key).
 */
export function answersArrayToRecord(
  items: { id: number }[],
  answers: ReadonlyArray<number | null | undefined>,
): Record<number, number> {
  const out: Record<number, number> = {};
  for (let i = 0; i < items.length; i++) {
    const selected = answers[i];
    if (typeof selected === "number" && Number.isFinite(selected)) {
      out[items[i].id] = selected;
    }
  }
  return out;
}

function emptyDomainScores(): DomainScores {
  return {
    fluid_reasoning: 0,
    visual_processing: 0,
    working_memory: 0,
    quantitative_reasoning: 0,
  };
}

/**
 * Map accuracy ratio → IQ on mean 100 / SD 15, stretched so
 * 0% ≈ 70 and 100% ≈ 145 (clamped). Midpoint 50% → 100.
 */
export function accuracyRatioToIq(accuracyRatio: number): number {
  const ratio = clamp(finiteOr(accuracyRatio, 0), 0, 1);
  // 100 + 45 * (2r − 1) → 55…145 before clamp; 50% → 100
  const raw = 100 + 45 * (2 * ratio - 1);
  return Math.round(clamp(raw, 70, 145));
}

/**
 * Pure deterministic scorer.
 * @param questions item bank (id + correctIndex + optional weight/chcDomain)
 * @param answers map of questionId → selected option index
 */
export function calculateIQ(
  questions: CalculateIqQuestion[],
  answers: Record<number, number>,
): CalculateIqOutput {
  let weightedScore = 0;
  let maxWeightedScore = 0;
  const domainCorrect = emptyDomainScores();
  const domainTotal = emptyDomainScores();

  for (const q of questions) {
    const weight = resolveQuestionWeight(q.weight);
    const domain = resolveChcDomain(q.chcDomain);
    maxWeightedScore += weight;
    domainTotal[domain] += weight;

    const selected = answers[q.id];
    const correct =
      typeof selected === "number" &&
      Number.isFinite(selected) &&
      selected === q.correctIndex;

    if (correct) {
      weightedScore += weight;
      domainCorrect[domain] += weight;
    }
  }

  const accuracyRatio =
    maxWeightedScore > 0
      ? clamp(weightedScore / maxWeightedScore, 0, 1)
      : 0;

  const domainScores = emptyDomainScores();
  for (const domain of IQ_DOMAINS) {
    const total = domainTotal[domain];
    domainScores[domain] =
      total > 0
        ? Math.round(clamp((domainCorrect[domain] / total) * 100, 0, 100))
        : 0;
  }

  return {
    weightedScore: finiteOr(weightedScore, 0),
    maxWeightedScore: finiteOr(maxWeightedScore, 0),
    accuracyRatio: finiteOr(accuracyRatio, 0),
    iqScore: accuracyRatioToIq(accuracyRatio),
    domainScores,
  };
}
