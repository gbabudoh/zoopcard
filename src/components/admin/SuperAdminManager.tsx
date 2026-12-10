"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus, Loader2, Shield, Check, Ban, RotateCcw } from "lucide-react";
import { ADMIN_PERMISSIONS } from "@/lib/admin-permissions";

interface AdminAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: "ADMIN" | "SUPER_ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  permissions: string[];
  createdAt: string;
}

export default function SuperAdminManager() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Basic Admin form state
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    "VIEW_ANALYTICS",
    "MODERATE_CONTENT",
  ]);
  const [creating, setCreating] = useState(false);
  const [createdMsg, setCreatedMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/admins")
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => null);
          throw new Error(err?.error ?? "Failed to load admin accounts");
        }
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setAdmins(data.admins ?? []);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function toggleNewPermission(key: string) {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setCreatedMsg(null);

    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          username,
          email,
          password,
          permissions: selectedPermissions,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error ?? "Could not create admin account");
      }

      setAdmins((prev) => [data.admin, ...prev]);
      setDisplayName("");
      setUsername("");
      setEmail("");
      setPassword("");
      setCreatedMsg(`Created basic admin @${data.admin.username}`);
      setTimeout(() => setCreatedMsg(null), 3000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
    }
  }

  async function toggleExistingPermission(admin: AdminAccount, key: string) {
    const nextPermissions = admin.permissions.includes(key)
      ? admin.permissions.filter((p) => p !== key)
      : [...admin.permissions, key];

    try {
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: admin.id, permissions: nextPermissions }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(err?.error ?? "Failed to update permissions");
        return;
      }
      const { admin: updated } = await res.json();
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? updated : a)));
    } catch {
      setError("Network error updating permissions");
    }
  }

  async function toggleAdminStatus(admin: AdminAccount) {
    const nextStatus = admin.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId: admin.id, status: nextStatus }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        setError(err?.error ?? "Failed to update admin status");
        return;
      }
      const { admin: updated } = await res.json();
      setAdmins((prev) => prev.map((a) => (a.id === admin.id ? updated : a)));
    } catch {
      setError("Network error updating status");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent-tint text-accent text-[11px] font-bold uppercase tracking-wider mb-2">
            <Shield className="w-3 h-3" />
            Super Admin Exclusive
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            Admin Accounts &amp; Permission Grants
          </h1>
          <p className="text-sm text-muted mt-1">
            Create basic administrator accounts and grant or revoke granular platform permissions.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-badge-closed-bg text-badge-closed-text text-xs font-medium">
          {error}
        </div>
      )}

      {/* Create Basic Admin Form */}
      <form
        onSubmit={handleCreateAdmin}
        className="bg-card border border-border rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-bold text-text-primary">Create Basic Admin Account</h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Full Name"
            required
            className="px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
            required
            className="px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@zoopcard.app"
            required
            className="px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Temp password (8+ chars)"
            minLength={8}
            required
            className="px-3.5 py-2 rounded-xl bg-subtle border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
          />
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Grant Permissions
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {ADMIN_PERMISSIONS.map((perm) => {
              const checked = selectedPermissions.includes(perm.key);
              return (
                <label
                  key={perm.key}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border transition-colors cursor-pointer ${
                    checked
                      ? "bg-accent-tint border-accent"
                      : "bg-subtle border-border hover:border-text-muted/50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleNewPermission(perm.key)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <div>
                    <p className="text-xs font-bold text-text-primary">{perm.label}</p>
                    <p className="text-[11px] text-muted leading-snug">{perm.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          {createdMsg ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-badge-open-text">
              <Check className="w-3.5 h-3.5" />
              {createdMsg}
            </span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={creating}
            className="px-5 py-2 rounded-full bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
          >
            {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Create Admin Account
          </button>
        </div>
      </form>

      {/* Existing Admins List */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-bold text-text-primary">Existing Administrators</h2>
        </div>

        {loading ? (
          <div className="p-8 flex items-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading administrator accounts...
          </div>
        ) : (
          <div className="divide-y divide-border">
            {admins.map((admin) => (
              <div key={admin.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-text-primary">
                        {admin.displayName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          admin.role === "SUPER_ADMIN"
                            ? "bg-accent-tint text-accent"
                            : "bg-subtle border border-border text-text-primary"
                        }`}
                      >
                        {admin.role}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          admin.status === "ACTIVE"
                            ? "bg-badge-open-bg text-badge-open-text"
                            : "bg-badge-closed-bg text-badge-closed-text"
                        }`}
                      >
                        {admin.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      @{admin.username} · {admin.email}
                    </p>
                  </div>

                  {admin.role !== "SUPER_ADMIN" && (
                    <button
                      type="button"
                      onClick={() => toggleAdminStatus(admin)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        admin.status === "ACTIVE"
                          ? "bg-badge-closed-bg text-badge-closed-text"
                          : "bg-badge-open-bg text-badge-open-text"
                      }`}
                    >
                      {admin.status === "ACTIVE" ? (
                        <>
                          <Ban className="w-3 h-3" />
                          Suspend Admin
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3 h-3" />
                          Restore Admin
                        </>
                      )}
                    </button>
                  )}
                </div>

                {admin.role === "SUPER_ADMIN" ? (
                  <p className="text-xs text-muted">
                    Full unrestricted access across all platform modules and admin management.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ADMIN_PERMISSIONS.map((perm) => {
                      const granted = admin.permissions.includes(perm.key);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() => toggleExistingPermission(admin, perm.key)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                            granted
                              ? "bg-accent-tint border-accent text-accent font-semibold"
                              : "bg-subtle border-border text-muted hover:text-text-primary"
                          }`}
                        >
                          {granted ? "✓ " : "+ "}
                          {perm.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
