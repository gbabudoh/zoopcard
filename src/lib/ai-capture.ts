import { screenTextForViolations, type ViolationCategoryKey } from "@/lib/safety";

export interface LocalAiCaptureResult {
  riskScore: number; // 0 - 100
  categories: ViolationCategoryKey[];
  signals: string[];
  summary: string;
}

interface SemanticIntentRule {
  id: string;
  label: string;
  category: ViolationCategoryKey;
  weight: number;
  pattern: RegExp;
}

const INTENT_RULES: SemanticIntentRule[] = [
  {
    id: "CODED_THREAT",
    label: "Coercive or veiled threat phrasing",
    category: "THREATS",
    weight: 45,
    pattern: /\b(watch your back|find where you live|come for you|you'?re dead|end you)\b/i,
  },
  {
    id: "DOXXING_SIGNAL",
    label: "Potential personal info / doxxing pattern",
    category: "HARASSMENT",
    weight: 35,
    pattern: /\b(home address|phone number|leak(ing)? (your|his|her) (info|address|nudes))\b/i,
  },
  {
    id: "PHISHING_SCAM",
    label: "Suspicious financial / phishing lure",
    category: "SPAM",
    weight: 30,
    pattern: /\b(send (crypto|btc|usdt|eth)|double your money|claim free|verify your wallet|whatsapp me)\b/i,
  },
  {
    id: "TARGETED_INSULT",
    label: "Targeted second-person hostility",
    category: "HARASSMENT",
    weight: 25,
    pattern: /\b(you are (stupid|pathetic|worthless|trash|an idiot|a loser)|nobody likes you|shut up)\b/i,
  },
  {
    id: "LINK_FLOOD",
    label: "Multiple external URLs detected",
    category: "SPAM",
    weight: 20,
    pattern: /(https?:\/\/\S+.*){2,}/i,
  },
  {
    id: "ALL_CAPS_AGGRESSION",
    label: "High-intensity uppercase shouting",
    category: "BULLYING",
    weight: 10,
    pattern: /\b[A-Z]{5,}\b.*\b[A-Z]{5,}\b/,
  },
];

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * 100% self-contained local AI & semantic pattern capture engine.
 * Runs in-process with zero external LLM calls or data leaving the server.
 */
export function analyzeTextWithLocalAi(
  text: string,
  recentUserTexts: string[] = []
): LocalAiCaptureResult {
  const signals: string[] = [];
  const categories = new Set<ViolationCategoryKey>();
  let score = 0;

  // 1. Lexical & leetspeak safety screening
  const lexical = screenTextForViolations(text);
  if (lexical.blocked && lexical.category) {
    score += 75;
    categories.add(lexical.category);
    signals.push(`Critical policy match: ${lexical.matchedTerms.join(", ")}`);
  } else if (lexical.flagged && lexical.category) {
    score += 35;
    categories.add(lexical.category);
    signals.push(`Flagged language: ${lexical.matchedTerms.join(", ")}`);
  }

  // 2. Semantic & coded-intent rules
  for (const rule of INTENT_RULES) {
    if (rule.pattern.test(text)) {
      score += rule.weight;
      categories.add(rule.category);
      signals.push(rule.label);
    }
  }

  // 3. Repetitive / spam similarity against user's recent posts
  if (recentUserTexts.length > 0) {
    const currentTokens = tokenize(text);
    let maxSim = 0;
    for (const prev of recentUserTexts) {
      const sim = jaccardSimilarity(currentTokens, tokenize(prev));
      if (sim > maxSim) maxSim = sim;
    }
    if (maxSim >= 0.75) {
      score += 30;
      categories.add("SPAM");
      signals.push(`Near-duplicate spam pattern (${Math.round(maxSim * 100)}% similarity)`);
    }
  }

  const clamped = Math.min(100, score);
  const summary =
    clamped >= 70
      ? `High-risk capture (${clamped}/100): ${signals.join("; ")}`
      : clamped >= 30
      ? `Elevated risk (${clamped}/100): ${signals.join("; ")}`
      : signals.length > 0
      ? `Low risk (${clamped}/100): ${signals.join("; ")}`
      : "Clean — no behavioral or semantic risk signals detected.";

  return {
    riskScore: clamped,
    categories: Array.from(categories),
    signals,
    summary,
  };
}
