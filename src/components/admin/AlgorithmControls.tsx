"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

interface AlgorithmConfigState {
  likeWeight: number;
  rezoopWeight: number;
  cardWeight: number;
  recencyHalfLifeHours: number;
  verifiedBoost: number;
  allowRegistration: boolean;
  maintenanceMode: boolean;
}

export default function AlgorithmControls() {
  const [config, setConfig] = useState<AlgorithmConfigState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/algorithms")
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          throw new Error(err?.error ?? "Failed to load algorithm config");
        }
        return res.json();
      })
      .then((data) => setConfig(data.config))
      .catch((err: Error) => setError(err.message));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const res = await fetch("/api/admin/algorithms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error ?? "Failed to save");
      }
      const data = await res.json();
      setConfig(data.config);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (error && !config) {
    return (
      <div className="bg-card border border-border rounded-2xl p-6 text-sm text-badge-closed-text">
        {error}
      </div>
    );
  }

  if (!config) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted py-12">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading algorithm configuration...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary">
          Feed Algorithms &amp; Platform Controls
        </h1>
        <p className="text-sm text-muted mt-1">
          Tune transparent ranking weights for For You &amp; Trending feeds and global platform flags.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-text-primary">Ranking Weights</h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1">Like Weight</label>
              <input
                type="number"
                step="0.1"
                value={config.likeWeight}
                onChange={(e) => setConfig({ ...config, likeWeight: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">Re-zoop Weight</label>
              <input
                type="number"
                step="0.1"
                value={config.rezoopWeight}
                onChange={(e) => setConfig({ ...config, rezoopWeight: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Card-Rail Reply Weight
              </label>
              <input
                type="number"
                step="0.1"
                value={config.cardWeight}
                onChange={(e) => setConfig({ ...config, cardWeight: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Recency Half-Life (hours)
              </label>
              <input
                type="number"
                min={1}
                value={config.recencyHalfLifeHours}
                onChange={(e) =>
                  setConfig({ ...config, recencyHalfLifeHours: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1">
                Verified Author Multiplier
              </label>
              <input
                type="number"
                step="0.05"
                min={1}
                value={config.verifiedBoost}
                onChange={(e) => setConfig({ ...config, verifiedBoost: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-text-primary">Platform Switches</h2>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-text-primary">Allow New Registrations</p>
              <p className="text-xs text-muted">
                Enable or pause public account signups on /register.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.allowRegistration}
              onChange={(e) => setConfig({ ...config, allowRegistration: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 pt-3 border-t border-border cursor-pointer">
            <div>
              <p className="text-sm font-medium text-text-primary">Maintenance Mode</p>
              <p className="text-xs text-muted">
                Flag platform maintenance state for scheduled upgrades.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.maintenanceMode}
              onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
              className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
            />
          </label>
        </div>

        <div className="flex items-center justify-between">
          {saved ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-badge-open-text">
              <Check className="w-3.5 h-3.5" />
              Algorithm settings saved &amp; audited
            </span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-full bg-cta-dark hover:bg-cta-dark-hover disabled:opacity-60 text-cta-dark-text text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
}
