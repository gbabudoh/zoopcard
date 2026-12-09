"use client";

import { useSyncExternalStore } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

type ThemeMode = "light" | "dark" | "system";

const STORAGE_KEY = "zoopcard-theme";
const THEME_EVENT = "zoopcard-theme-change";

const options: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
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
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export default function ThemeToggle({
  variant = "segmented",
}: {
  variant?: "segmented" | "compact";
}) {
  const mode = useSyncExternalStore(subscribe, readTheme, () => "system");

  if (variant === "compact") {
    const currentIndex = options.findIndex((o) => o.value === mode);
    const next = options[(currentIndex + 1) % options.length];
    const CurrentIcon = options[currentIndex]?.icon ?? Monitor;

    return (
      <button
        type="button"
        onClick={() => applyTheme(next.value)}
        aria-label={`Theme: ${mode}. Switch to ${next.label}`}
        title={`Theme: ${mode} (tap for ${next.label})`}
        className="p-2 rounded-xl bg-subtle border border-border text-text-primary hover:border-text-muted/50 transition-colors cursor-pointer"
      >
        <CurrentIcon className="w-4 h-4" />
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
