import type { CardType } from "@/types";

export interface WritingIssue {
  id: string;
  kind: "spelling" | "repeat" | "spacing" | "capitalization";
  wrong: string;
  suggestion: string;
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
  tomorow: "tomorrow",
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
  platfrom: "platform",
  mesage: "message",
  follwing: "following",
  amzing: "amazing",
  soical: "social",
  helllo: "hello",
  helo: "hello",
  wrold: "world",
  pepole: "people",
  poeple: "people",
  shoud: "should",
  woud: "would",
  coud: "could",
  thnaks: "thanks",
  thanx: "thanks",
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

// Core English vocabulary for fuzzy spell detection
const COMMON_WORDS = new Set(
  (
    "about above across after again against almost alone along already also although always " +
    "amazing among amount another answer anyone anything anywhere appear around arrive article " +
    "ask asked asking avoid away back bad balance base based basic basically battle bear beat " +
    "beautiful because become becomes becoming before begin beginning behind believe below best " +
    "better between beyond big bill black block blog blood blue board body book both bottom box " +
    "boy break bring brother brought brown budget build building built business busy buy call " +
    "called calling calm came camera campaign can cannot capital card cards care career careful " +
    "carry case catch cause center central century certain certainly chain chair chance change " +
    "changed changes changing channel character charge check checked checking child children choice " +
    "choose church circle citizen city claim class clean clear clearly close closed closer cloud " +
    "club coach cold collect collection college color come comes coming comment comments common " +
    "community company compare complete completely computer concern condition conference confirm " +
    "connect connected connecting connection consider content continue control conversation copy " +
    "correct cost could country couple course cover covered create created creating creation " +
    "creator creators credit crime critical cross crowd culture cup current currently customer cut " +
    "daily dark data date daughter day days dead deal dear death debate decide decision deep " +
    "defense degree deliver design designed designer detail details determine develop development " +
    "device difference different difficult digital direct direction directly discuss discussion " +
    "disease display distance do doctor does doing dollar done door double down draft draw dream " +
    "drive drop drug during each early earth east easy eat economic economy edge edit education " +
    "effect effective effort eight either election else email empty end energy enjoy enough enter " +
    "entire environment equal especially establish even evening event ever every everybody everyone " +
    "everything evidence exact exactly example except exchange excited exciting executive exist " +
    "expect experience expert explain explore express extend extra eye eyes face fact factor fail " +
    "fall family famous far farm fast father fear feature features feel feeling feet fell few " +
    "field fight figure file fill film final finally financial find finding fine finger finish " +
    "fire firm first fish five fix fixed flat floor fly focus follow followed follower followers " +
    "following food foot football for force foreign forest forget form formal former forward found " +
    "four free freedom fresh friend friends from front full fun function future game garden gas " +
    "gate gather general generally generation get getting girl give given gives giving glass global " +
    "go goal goes going gold good got government great green ground group grow growth guess guest " +
    "guide gun guy had hair half hand handle happen happened happens happy hard hardly has hate " +
    "have having he head health hear heard heart heat heavy hello help helpful her here herself " +
    "high higher highly him himself his history hit hold home hope horse hospital hot hotel hour " +
    "hours house how however huge human hundred hung husband idea identify if image imagine impact " +
    "important improve include including income increase indeed independent indicate individual " +
    "industry info information inside instead interest interesting international into introduce " +
    "investigate investment involve involved is issue issues it item items its itself job join " +
    "joined journey joy judge jump just keep keeping kept key kid kill kind king kitchen knew " +
    "know knowing knowledge known lack lady land language large largely last late later latest " +
    "laugh launch law lawyer lay lead leader learn learning least leave led left leg legal less " +
    "let letter level library lie life lift light like liked likely limit line link list listen " +
    "little live lived living local locate location lock long look looked looking lose loss lost " +
    "lot lots love loved lovely low lower luck lunch machine made magazine main mainly maintain " +
    "major majority make maker makes making man manage management manager many map mark market " +
    "marry mass master match material matter may maybe me meal mean meaning means measure media " +
    "medical meet meeting member members memory mention mentioned message messages method middle " +
    "might mile military million mind mine minute minutes miss missing mission mistake mix mobile " +
    "mode model modern moment money month months more morning most mother motion mouth move " +
    "moved movement moving much music must my myself name named nation national natural nature " +
    "near nearly necessary need needed needs negative network never new news next nice night no " +
    "nobody noise none normal north not note notes nothing notice now number numerous object " +
    "obvious obviously occur occurred ocean of off offer office officer official often oh oil ok " +
    "okay old on once one online only open opened opening operate opinion opportunity option or " +
    "order ordinary organization organize other others otherwise our ours ourselves out outside " +
    "over overall own owner page pages pain paint pair paper parent parents park part particular " +
    "particularly partly partner party pass passed past path pattern pay payment peace people " +
    "per percent perfect perform performance perhaps period person personal phone photo pick " +
    "picture piece place plan plane plant platform play played player players playing please " +
    "pleasure plenty plus pocket point points police policy political politics poor popular " +
    "population position positive possible possibly post posted posting potential power powerful " +
    "practice prepare present president press pressure pretty prevent price pride primary print " +
    "prior privacy private probably problem problems process produce product production profile " +
    "program project promise promote proper properly property protect protection prove provide " +
    "provided public pull purpose push put quality question questions quick quickly quiet quite " +
    "race radio raise ran range rate rather reach react reaction read reading ready real reality " +
    "realize really reason receive received recent recently recognize recommend record red reduce " +
    "refer reflect region regular relate relationship relative release relevant relief remain " +
    "remember remove repeat replace reply report represent request require research resource " +
    "respect respond response responsibility rest result results return reveal review rich ride " +
    "right rights ring rise risk road rock role roll room rough round route row rule rules run " +
    "running safe safer safety said same sample sand save saved saving say saying says scale " +
    "scene school science score screen sea search season seat second secret section security see " +
    "seem seemed seems seen self sell send sending sense sent sentence separate serious serve " +
    "service session set setting settings settle seven several severe sex shake shall shape share " +
    "shared sharing sharp she sheet shelf shift shine ship shirt shock shoe shoot shop short " +
    "should shoulder show showed showing shown shows side sign signal simple simply since sing " +
    "single sister sit site sitting situation six size skill skin sky sleep slight slightly slip " +
    "slow slowly small smart smile smoke smooth snow so social society soft software soil sold " +
    "solid solution solve some somebody somehow someone something sometimes somewhat somewhere " +
    "son song soon sorry sort soul sound source south space speak speaking special specific " +
    "speech speed spend spent spirit split spoke sport spot spread spring square stable staff " +
    "stage stand standard star start started starting state statement station stay stayed staying " +
    "steal step stick still stock stomach stone stood stop stopped store storm story straight " +
    "strange strategy street strength stress stretch strike strong strongly structure struggle " +
    "student students study stuff style subject submit success successful such sudden suddenly " +
    "suffer suggest suit summer sun super supply support supposed sure surely surface surprise " +
    "surround survey survive suspect sweet swim switch system table take taken takes taking talk " +
    "talked talking tall tap tape target task taste tax teach teacher team tech technology tell " +
    "telling ten tend term terms test text than thank thanks that the their them themselves then " +
    "theory there therefore these they thick thin thing things think thinking third this those " +
    "though thought thoughts thousand threat three through throughout throw thus ticket tie " +
    "tight time times tiny tip tired title to today together told tomorrow tone tonight too took " +
    "tool tools top topic topics total totally touch tough tour toward towards town track trade " +
    "tradition traffic train training transfer transform transition travel treat tree trend " +
    "trending trial trick tried trip trouble true truly trust truth try trying turn turned " +
    "turning twelve twenty twice two type types typical under understand union unique unit unite " +
    "university unless until up update updated updates upon upper urban urge us use used useful " +
    "user users using usual usually vacation valid value values variety various vast version " +
    "very victim video videos view viewed viewer views village visit visitor voice volume vote " +
    "wait waiting wake walk walking wall want wanted wanting wants war warm warn warning was " +
    "wash waste watch watching water wave way ways we weak wealth weapon wear weather web " +
    "website wedding week weekend weeks weigh weight welcome well went were west western wet " +
    "what whatever wheel when whenever where whereas wherever whether which while white who " +
    "whoever whole whom whose why wide widely wife wild will willing win wind window wine wing " +
    "winner winter wire wise wish with within without woman women wonder wonderful won wood word " +
    "words wore work worked worker working works world worried worry worse worst worth would " +
    "write writer writing written wrong wrote yard yeah year years yellow yes yesterday yet you " +
    "young your yours yourself yourselves zero zone zoop zoopcard"
  ).split(/\s+/)
);

const WORDS_BY_LENGTH = new Map<number, string[]>();
for (const w of COMMON_WORDS) {
  const len = w.length;
  const list = WORDS_BY_LENGTH.get(len) ?? [];
  list.push(w);
  WORDS_BY_LENGTH.set(len, list);
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 1) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function isKnownWord(lower: string): boolean {
  if (COMMON_WORDS.has(lower)) return true;
  if (lower.endsWith("s") && COMMON_WORDS.has(lower.slice(0, -1))) return true;
  if (lower.endsWith("es") && COMMON_WORDS.has(lower.slice(0, -2))) return true;
  if (lower.endsWith("ed") && COMMON_WORDS.has(lower.slice(0, -2))) return true;
  if (lower.endsWith("ing") && COMMON_WORDS.has(lower.slice(0, -3))) return true;
  if (lower.endsWith("ly") && COMMON_WORDS.has(lower.slice(0, -2))) return true;
  return false;
}

function findFuzzyCorrection(lower: string): string | null {
  if (lower.length < 4 || isKnownWord(lower)) return null;
  const candidates: string[] = [
    ...(WORDS_BY_LENGTH.get(lower.length) ?? []),
    ...(WORDS_BY_LENGTH.get(lower.length - 1) ?? []),
    ...(WORDS_BY_LENGTH.get(lower.length + 1) ?? []),
  ];

  let best: string | null = null;
  let bestDist = 99;
  for (const cand of candidates) {
    if (cand[0] !== lower[0] && cand.length < 5) continue;
    const d = damerauLevenshtein(lower, cand);
    if (d === 1 && d < bestDist) {
      bestDist = d;
      best = cand;
      break;
    }
  }
  return best;
}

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

  // 1. Spelling & fuzzy dictionary detection (skip #hashtags, @mentions, URLs, capitalized proper nouns)
  fixed = fixed.replace(
    /(^|\s)([a-zA-Z]+)(?=\s|[.,!?;:]|$)/g,
    (full, prefix: string, word: string, offset: number) => {
      const lower = word.toLowerCase();
      const preset = TYPO_MAP[lower];
      let replacement: string | null = preset ?? null;

      // Only run fuzzy dictionary on lowercase words so names/brands aren't flagged
      if (!replacement && word === lower) {
        replacement = findFuzzyCorrection(lower);
      }

      if (!replacement) return full;
      const cased = matchCase(word, replacement);
      if (cased !== word) {
        issues.push({
          id: `spell-${offset}-${word}`,
          kind: "spelling",
          wrong: word,
          suggestion: cased,
          label: `"${word}" → "${cased}"`,
        });
      }
      return `${prefix}${cased}`;
    }
  );

  // 2. Repeated consecutive words ("the the")
  fixed = fixed.replace(/\b([a-zA-Z]+)\s+\1\b/gi, (full, word: string, offset: number) => {
    issues.push({
      id: `repeat-${offset}-${word}`,
      kind: "repeat",
      wrong: full,
      suggestion: word,
      label: `Repeated "${word}"`,
    });
    return word;
  });

  // 3. Extra spaces
  if (/ {2,}/.test(fixed)) {
    issues.push({
      id: "spacing-multi",
      kind: "spacing",
      wrong: "  ",
      suggestion: " ",
      label: "Extra spaces",
    });
    fixed = fixed.replace(/ {2,}/g, " ");
  }

  // 4. Lowercase sentence starts
  fixed = fixed.replace(/(^|[.!?]\s+)([a-z])/g, (full, prefix: string, letter: string, offset: number) => {
    const upper = letter.toUpperCase();
    issues.push({
      id: `cap-${offset}-${letter}`,
      kind: "capitalization",
      wrong: letter,
      suggestion: upper,
      label: `Capitalize "${upper}"`,
    });
    return `${prefix}${upper}`;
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
