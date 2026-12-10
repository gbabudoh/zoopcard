import type { CardType } from "@/types";

export interface WritingIssue {
  kind: "spelling" | "repeat" | "spacing" | "capitalization";
  label: string;
}

export interface WritingAnalysis {
  issues: WritingIssue[];
  fixedText: string;
}

export interface ToneResult {
  status: "calm" | "caution";
  summary: string;
  flaggedLabels: string[];
  engine: "tensorflow.js" | "local-heuristic";
}

export interface WriterSuggestions {
  recommendedCard: CardType;
  cardReason: string;
  tags: string[];
}

const TYPO_MAP: Record<string, string> = {
  teh: "the",
  recieve: "receive",
  seperate: "separate",
  definately: "definitely",
  occured: "occurred",
  untill: "until",
  wierd: "weird",
  alot: "a lot",
  wich: "which",
  becuase: "because",
  thier: "their",
  freind: "friend",
  beleive: "believe",
  sucess: "success",
  enviroment: "environment",
  goverment: "government",
  publically: "publicly",
  accomodate: "accommodate",
  independant: "independent",
  neccessary: "necessary",
  tommorow: "tomorrow",
  writting: "writing",
  speach: "speech",
  realy: "really",
  comming: "coming",
  begining: "beginning",
  bussiness: "business",
  calender: "calendar",
  collegue: "colleague",
  concious: "conscious",
  embarass: "embarrass",
  existance: "existence",
  foriegn: "foreign",
  fourty: "forty",
  guarentee: "guarantee",
  happend: "happened",
  immediatly: "immediately",
  intrest: "interest",
  knowlege: "knowledge",
  mispell: "misspell",
  noticable: "noticeable",
  occassion: "occasion",
  oportunity: "opportunity",
  persistant: "persistent",
  posession: "possession",
  prefered: "preferred",
  priviledge: "privilege",
  recomend: "recommend",
  refered: "referred",
  religous: "religious",
  rember: "remember",
  rythm: "rhythm",
  similer: "similar",
  succesful: "successful",
  suprise: "surprise",
  tendancy: "tendency",
  therefor: "therefore",
  truely: "truly",
  vaccum: "vacuum",
  wether: "whether",
  whitch: "which",
  dont: "don't",
  cant: "can't",
  wont: "won't",
  ive: "I've",
  youre: "you're",
  theyre: "they're",
  doesnt: "doesn't",
  didnt: "didn't",
  isnt: "isn't",
  wasnt: "wasn't",
  shouldnt: "shouldn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
};

function matchCase(original: string, replacement: string): string {
  if (original === original.toUpperCase() && original.length > 1) {
    return replacement.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function analyzeWriting(input: string): WritingAnalysis {
  if (!input.trim()) {
    return { issues: [], fixedText: input };
  }

  const issues: WritingIssue[] = [];
  let fixed = input;

  // 1. Common spelling / contraction fixes (skip hashtags & @mentions)
  fixed = fixed.replace(/(^|\s)([a-zA-Z]+)(?=\s|[.,!?;:]|$)/g, (full, prefix: string, word: string) => {
    const replacement = TYPO_MAP[word.toLowerCase()];
    if (!replacement) return full;
    const cased = matchCase(word, replacement);
    if (cased !== word) {
      issues.push({ kind: "spelling", label: `"${word}" → "${cased}"` });
    }
    return `${prefix}${cased}`;
  });

  // 2. Repeated consecutive words ("the the")
  fixed = fixed.replace(/\b([a-zA-Z]+)\s+\1\b/gi, (full, word: string) => {
    issues.push({ kind: "repeat", label: `Repeated "${word}"` });
    return word;
  });

  // 3. Extra spaces
  if (/ {2,}/.test(fixed)) {
    issues.push({ kind: "spacing", label: "Extra spaces" });
    fixed = fixed.replace(/ {2,}/g, " ");
  }

  // 4. Lowercase sentence starts
  fixed = fixed.replace(/(^|[.!?]\s+)([a-z])/g, (full, prefix: string, letter: string) => {
    issues.push({ kind: "capitalization", label: `Capitalize "${letter.toUpperCase()}"` });
    return `${prefix}${letter.toUpperCase()}`;
  });

  return { issues, fixedText: fixed };
}

export type RewriteMode = "polish" | "shorten" | "card-rail";

export function rewriteText(input: string, mode: RewriteMode): string {
  const trimmed = input.trim();
  if (!trimmed) return input;

  const { fixedText } = analyzeWriting(trimmed);

  if (mode === "polish") {
    const endsWithPunctuation = /[.!?]$/.test(fixedText);
    return endsWithPunctuation ? fixedText : `${fixedText}.`;
  }

  if (mode === "shorten") {
    return fixedText
      .replace(/\bin order to\b/gi, "to")
      .replace(/\bat the end of the day\b/gi, "ultimately")
      .replace(/\b(basically|actually|literally|really|very)\s+/gi, "")
      .replace(/ {2,}/g, " ")
      .trim();
  }

  // card-rail: break multi-sentence thoughts into clean scannable lines
  const sentences = fixedText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) return fixedText;
  return sentences.join("\n\n");
}

const TOPIC_KEYWORDS: { pattern: RegExp; tag: string }[] = [
  { pattern: /\b(ai|ml|tensorflow|model|neural|agent)\b/i, tag: "AI" },
  { pattern: /\b(tech|software|code|coding|dev|typescript|next\.?js|app)\b/i, tag: "TechInnovation" },
  { pattern: /\b(design|ux|ui|interface|layout|typography)\b/i, tag: "Design" },
  { pattern: /\b(community|people|friends|connect|conversation)\b/i, tag: "CommunityFirst" },
  { pattern: /\b(safe|safety|privacy|respect|kind|healthy)\b/i, tag: "SaferSpaces" },
  { pattern: /\b(startup|founder|ceo|business|product|launch)\b/i, tag: "BuildInPublic" },
];

export function suggestCardAndTags(input: string): WriterSuggestions {
  const lower = input.toLowerCase();
  const existingTags = new Set(
    (input.match(/#[a-zA-Z0-9_]+/g) ?? []).map((t) => t.slice(1).toLowerCase())
  );

  const tags: string[] = [];
  for (const item of TOPIC_KEYWORDS) {
    if (item.pattern.test(input) && !existingTags.has(item.tag.toLowerCase())) {
      tags.push(item.tag);
      if (tags.length >= 3) break;
    }
  }
  if (tags.length === 0 && !existingTags.has("zoopcard")) {
    tags.push("Zoopcard");
  }

  if (/\b(friends|close|family|personal|private|circle)\b/.test(lower)) {
    return {
      recommendedCard: "CIRCLE",
      cardReason: "Reads like a personal update — Circle keeps replies to followers.",
      tags,
    };
  }
  if (/\b(debate|controversial|curated|moderated|serious|feedback|review)\b/.test(lower)) {
    return {
      recommendedCard: "CLOSED",
      cardReason: "Closed Card lets you approve thoughtful replies before they join the rail.",
      tags,
    };
  }
  return {
    recommendedCard: "OPEN",
    cardReason: "Open Card invites everyone into the conversation.",
    tags,
  };
}

interface ToxicityPrediction {
  label: string;
  results: { match: boolean | null }[];
}

interface ToxicityModel {
  classify: (inputs: string[]) => Promise<ToxicityPrediction[]>;
}

let toxicityModelPromise: Promise<ToxicityModel> | null = null;

function loadBrowserScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("Browser environment required"));
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "true";
        resolve();
      },
      { once: true }
    );
    script.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), {
      once: true,
    });
    document.head.appendChild(script);
  });
}

interface ToxicityGlobal {
  load: (threshold: number, labels: string[]) => Promise<ToxicityModel>;
}

async function getToxicityModel(): Promise<ToxicityModel> {
  if (!toxicityModelPromise) {
    toxicityModelPromise = (async () => {
      await loadBrowserScript("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js");
      await loadBrowserScript(
        "https://cdn.jsdelivr.net/npm/@tensorflow-models/toxicity@1.2.2/dist/toxicity.min.js"
      );
      const win = window as unknown as { toxicity?: ToxicityGlobal };
      if (!win.toxicity) {
        throw new Error("TensorFlow.js toxicity global unavailable");
      }
      return win.toxicity.load(0.75, [
        "identity_attack",
        "insult",
        "obscene",
        "severe_toxicity",
        "threat",
        "toxicity",
      ]);
    })();
  }
  return toxicityModelPromise;
}

const HARSH_FALLBACK_PATTERN = /\b(idiot|stupid|hate|kill|trash|moron|shut up|loser)\b/i;

export async function analyzeToneWithTFJS(input: string): Promise<ToneResult> {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      status: "calm",
      summary: "Write a few words to check tone.",
      flaggedLabels: [],
      engine: "local-heuristic",
    };
  }

  try {
    const model = await getToxicityModel();
    const predictions = await model.classify([trimmed]);
    const flagged = predictions
      .filter((p) => p.results.some((r) => r.match === true))
      .map((p) => p.label.replace(/_/g, " "));

    if (flagged.length > 0) {
      return {
        status: "caution",
        summary: "This draft may sound harsh or confrontational — consider softening before posting.",
        flaggedLabels: flagged,
        engine: "tensorflow.js",
      };
    }

    return {
      status: "calm",
      summary: "Tone looks constructive and welcoming.",
      flaggedLabels: [],
      engine: "tensorflow.js",
    };
  } catch {
    const isHarsh = HARSH_FALLBACK_PATTERN.test(trimmed);
    return {
      status: isHarsh ? "caution" : "calm",
      summary: isHarsh
        ? "Detected strong or confrontational wording — consider a calmer phrasing."
        : "Tone looks clear and constructive.",
      flaggedLabels: isHarsh ? ["tone caution"] : [],
      engine: "local-heuristic",
    };
  }
}
