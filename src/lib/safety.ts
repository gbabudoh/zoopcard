export type ViolationCategoryKey =
  | "FOUL_LANGUAGE"
  | "THREATS"
  | "RACISM_HATE"
  | "ABUSE"
  | "BULLYING"
  | "HARASSMENT"
  | "SPAM"
  | "COPYRIGHT";

export type ViolationSeverityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface ViolationRule {
  category: ViolationCategoryKey;
  label: string;
  defaultSeverity: ViolationSeverityLevel;
  summary: string;
  prohibited: string;
  permissible: string;
  enforcement: string;
}

export const VIOLATION_RULES: ViolationRule[] = [
  {
    category: "THREATS",
    label: "Threats & Violence",
    defaultSeverity: "CRITICAL",
    summary: "Any threat of physical harm, violence, doxxing, or self-harm encouragement.",
    prohibited:
      "Direct or veiled threats of violence, wishing physical harm, sharing private addresses/doxxing, or inciting real-world danger.",
    permissible:
      "Fictional storytelling, news reporting, or non-threatening political and historical discussion.",
    enforcement: "Immediate content removal and account suspension.",
  },
  {
    category: "RACISM_HATE",
    label: "Racism & Hate Speech",
    defaultSeverity: "CRITICAL",
    summary: "Slurs, dehumanization, or attacks based on race, ethnicity, religion, gender, or disability.",
    prohibited:
      "Racial slurs, supremacist ideology, dehumanizing comparisons, or inciting hatred against protected groups.",
    permissible:
      "Educational discussion, counter-speech, or sharing lived experiences without attacking protected groups.",
    enforcement: "Immediate content removal, strike, or permanent suspension.",
  },
  {
    category: "ABUSE",
    label: "Abuse & Exploitation",
    defaultSeverity: "HIGH",
    summary: "Severe verbal abuse, coercion, sexual exploitation, or non-consensual intimate content.",
    prohibited:
      "Targeted emotional/verbal abuse, blackmail, extortion, or sharing private media without consent.",
    permissible:
      "Firm disagreement or critical feedback focused on ideas rather than attacking a person.",
    enforcement: "Content removal, formal warning strike, and suspension on repeat or severe cases.",
  },
  {
    category: "HARASSMENT",
    label: "Harassment & Stalking",
    defaultSeverity: "HIGH",
    summary: "Repeated unwanted contact, evasion of Closed/Circle boundaries, or targeted intimidation.",
    prohibited:
      "Repeatedly targeting a user across threads, creating alt accounts to bypass blocks or Closed Card rejections, or persistent intimidation.",
    permissible:
      "Single respectful replies on Open Cards or good-faith debate.",
    enforcement: "Warning strike, rail restriction, and account suspension.",
  },
  {
    category: "BULLYING",
    label: "Bullying & Dogpiling",
    defaultSeverity: "MEDIUM",
    summary: "Mockery, humiliation, or coordinated pile-ons aimed at individuals.",
    prohibited:
      "Coordinated brigading, personal humiliation, mocking appearance/disabilities, or encouraging others to attack a user.",
    permissible:
      "Good-faith satire of public ideas, products, or policies without targeting private individuals.",
    enforcement: "Content removal and warning strike.",
  },
  {
    category: "FOUL_LANGUAGE",
    label: "Foul Language & Profanity",
    defaultSeverity: "LOW",
    summary: "Excessive profanity, vulgarity, or hostile swearing directed at others.",
    prohibited:
      "Directing severe profanity or degrading vulgar insults at another person.",
    permissible:
      "Casual, non-targeted mild expression in everyday conversation that does not attack anyone.",
    enforcement: "Content warning/removal; repeated targeted profanity escalates to a strike.",
  },
  {
    category: "SPAM",
    label: "Spam & Manipulation",
    defaultSeverity: "LOW",
    summary: "Automated spam, phishing links, scams, or impersonation.",
    prohibited:
      "Mass-posting repetitive links, phishing, financial scams, or impersonating another person or brand.",
    permissible:
      "Sharing original projects, links, or creative work transparently.",
    enforcement: "Content removal and suspension for malicious or automated accounts.",
  },
  {
    category: "COPYRIGHT",
    label: "Copyright & IP Infringement",
    defaultSeverity: "HIGH",
    summary: "Unauthorized image uploads, direct video uploads, or pirated video links.",
    prohibited:
      "Uploading images or videos you do not own or have a license to share, stripping creator watermarks/credits, or linking pirated/unauthorized video streams.",
    permissible:
      "Original work you created, properly licensed/permitted media with credit, or authorized public video embeds (YouTube/Vimeo).",
    enforcement: "Immediate media/zoop removal, formal strike, and account suspension for repeat infringement.",
  },
];

export const PERMISSIBLE_PRINCIPLES = [
  {
    title: "Constructive Debate & Disagreement",
    description:
      "Challenge ideas, policies, and products openly—never attack, threaten, or dehumanize the person.",
  },
  {
    title: "Consent-First Card Boundaries",
    description:
      "Respect every author's choice of Open, Closed, Circle, or Direct card-rails.",
  },
  {
    title: "Human-First Expression",
    description:
      "Share stories, art, humor, and commentary freely within clear safety boundaries.",
  },
];

export const ENFORCEMENT_LADDER = [
  {
    step: "1. Content Removal & Notice",
    detail: "Violating zoops or rail cards are removed and the author receives a clear explanation.",
  },
  {
    step: "2. Formal Warning Strike",
    detail: "A strike is recorded on the account and an official Policy Warning email is sent.",
  },
  {
    step: "3. Account Suspension",
    detail: "Critical violations (threats, racism, severe abuse) or 3+ strikes result in suspension.",
  },
];

interface WordRuleGroup {
  category: ViolationCategoryKey;
  severity: ViolationSeverityLevel;
  mode: "BLOCK" | "FLAG";
  terms: string[];
  reason: string;
}

const WORD_RULE_GROUPS: WordRuleGroup[] = [
  {
    category: "THREATS",
    severity: "CRITICAL",
    mode: "BLOCK",
    reason: "Violent threats, self-harm, or dangerous content are not allowed on zoopcard.",
    terms: [
      "kill",
      "kill yourself",
      "kys",
      "suicide",
      "self harm",
      "self-harm",
      "hang yourself",
      "end my life",
      "cut myself",
      "stab",
      "murder",
      "shoot",
      "bomb",
      "behead",
      "slaughter",
      "massacre",
      "rape",
      "assault",
    ],
  },
  {
    category: "RACISM_HATE",
    severity: "CRITICAL",
    mode: "BLOCK",
    reason: "Hate speech, racial slurs, and dehumanizing language are strictly prohibited.",
    terms: [
      "nigger",
      "nigga",
      "chink",
      "spic",
      "kike",
      "wetback",
      "faggot",
      "fag",
      "tranny",
      "white power",
      "heil hitler",
    ],
  },
  {
    category: "ABUSE",
    severity: "CRITICAL",
    mode: "BLOCK",
    reason: "Pornography and explicit adult content are not permitted on zoopcard.",
    terms: [
      "porn",
      "pornography",
      "xxx",
      "hentai",
      "pornhub",
      "xvideos",
      "sex tape",
      "nudes",
    ],
  },
  {
    category: "FOUL_LANGUAGE",
    severity: "MEDIUM",
    mode: "FLAG",
    reason: "Flagged for profanity / foul language review.",
    terms: [
      "fuck",
      "fucking",
      "fucker",
      "motherfucker",
      "shit",
      "bullshit",
      "bitch",
      "asshole",
      "bastard",
      "cunt",
      "dick",
      "pussy",
      "slut",
      "whore",
    ],
  },
  {
    category: "BULLYING",
    severity: "MEDIUM",
    mode: "FLAG",
    reason: "Flagged for abusive or bullying language review.",
    terms: [
      "idiot",
      "moron",
      "retard",
      "retarded",
      "loser",
      "worthless",
      "pathetic",
      "scum",
      "trash",
      "freak",
    ],
  },
];

function normalizeSafetyText(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/!/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/@/g, "a")
    .replace(/5/g, "s")
    .replace(/\$/g, "s")
    .replace(/7/g, "t")
    .replace(/(.)\1{2,}/g, "$1$1");
}

function escapeRegex(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function screenTextForViolations(text: string): {
  blocked: boolean;
  flagged: boolean;
  category?: ViolationCategoryKey;
  severity?: ViolationSeverityLevel;
  matchedTerms: string[];
  reason?: string;
} {
  const lower = text.toLowerCase();
  const normalized = normalizeSafetyText(text);

  // Check hard-block groups first
  for (const group of WORD_RULE_GROUPS) {
    const matched: string[] = [];
    for (const term of group.terms) {
      const re = new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
      if (re.test(lower) || re.test(normalized)) {
        matched.push(term);
      }
    }

    if (matched.length > 0 && group.mode === "BLOCK") {
      return {
        blocked: true,
        flagged: true,
        category: group.category,
        severity: group.severity,
        matchedTerms: matched,
        reason: group.reason,
      };
    }
  }

  // Check auto-flag groups
  for (const group of WORD_RULE_GROUPS) {
    if (group.mode !== "FLAG") continue;
    const matched: string[] = [];
    for (const term of group.terms) {
      const re = new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
      if (re.test(lower) || re.test(normalized)) {
        matched.push(term);
      }
    }

    if (matched.length > 0) {
      return {
        blocked: false,
        flagged: true,
        category: group.category,
        severity: group.severity,
        matchedTerms: matched,
        reason: group.reason,
      };
    }
  }

  return { blocked: false, flagged: false, matchedTerms: [] };
}
