import type { MetadataRoute } from "next";

function getBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXTAUTH_URL ||
    "https://zoopcard.com";
  return raw.replace(/\/+$/, "");
}

const PUBLIC_ALLOW = [
  "/",
  "/explore",
  "/guide",
  "/faq",
  "/welcome",
  "/about",
  "/guidelines",
  "/privacy",
  "/terms",
  "/u/",
  "/llms.txt",
  "/llms-full.txt",
];

const PRIVATE_DISALLOW = [
  "/admin/",
  "/api/",
  "/settings",
  "/messages",
  "/notifications",
  "/bookmarks",
  "/views",
  "/network",
];

// Explicit allowlist for traditional search engines & AI search / GEO crawlers
const AI_AND_SEARCH_AGENTS = [
  "*",
  "Googlebot",
  "Google-Extended", // Gemini AI
  "GPTBot",          // ChatGPT / OpenAI
  "OAI-SearchBot",   // OpenAI Search
  "ChatGPT-User",    // ChatGPT Browse
  "PerplexityBot",   // Perplexity AI
  "Perplexity-User", // Perplexity User Fetch
  "ClaudeBot",       // Claude AI / Anthropic
  "Claude-Web",
  "anthropic-ai",
  "GrokBot",         // Grok AI / xAI
  "xAI-Bot",
  "QwenBot",         // Qwen AI / Alibaba
  "MoonshotBot",     // Kimi AI / Moonshot
  "KimiBot",
  "Applebot-Extended",
  "DuckAssistBot",
];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();

  return {
    rules: AI_AND_SEARCH_AGENTS.map((userAgent) => ({
      userAgent,
      allow: PUBLIC_ALLOW,
      disallow: PRIVATE_DISALLOW,
    })),
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
