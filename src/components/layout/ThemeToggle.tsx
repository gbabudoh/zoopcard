"use client";

import { useSyncExternalStore } from "react";
import { Sun, Moon, Contrast } from "lucide-react";

type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "zoopcard-theme";
const THEME_EVENT = "zoopcard-theme-change";

const options: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Contrast },
];

function readTheme(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Ignore storage access failures (e.g. restricted browsing contexts).
  }
  return "system";
}

function readEffectiveDark(): boolean {
  if (typeof window === "undefined") return false;
  const mode = readTheme();
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  if (mode === "light" || mode === "dark") {
    root.classList.add(mode);
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage access failures.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
    media.removeEventListener("change", callback);
  };
}

export default function ThemeToggle({
  variant = "segmented",
}: {
  variant?: "segmented" | "compact";
}) {
  const mode = useSyncExternalStore(subscribe, readTheme, () => "system");
  const isDark = useSyncExternalStore(subscribe, readEffectiveDark, () => false);

  if (variant === "compact") {
    const nextMode: ThemeMode = isDark ? "light" : "dark";
    const Icon = isDark ? Sun : Moon;

    return (
      <button
        type="button"
        onClick={() => applyTheme(nextMode)}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        title={isDark ? "Switch to light mode" : "Switch to dark mode"}
        className="p-2 rounded-full bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
      >
        <Icon className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-subtle border border-border"
    >
      {options.map((opt) => {
        const active = mode === opt.value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => applyTheme(opt.value)}
            aria-pressed={active}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              active
                ? "bg-card text-text-primary border border-border"
                : "text-muted hover:text-text-primary border border-transparent"
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${active ? "text-accent" : ""}`} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
