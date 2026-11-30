"use client";

import React, { useState } from "react";
import {
  UserCheck,
  Globe2,
  ShieldCheck,
  Palette,
  RotateCcw,
  Lock,
  LogOut,
  LogIn,
  UserPlus,
  Download,
  Trash2,
} from "lucide-react";
import { UserPreferences } from "@/types/financial";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import { DesignSystemSpec } from "@/components/level0/DesignSystemSpec";

interface ProfilePreferencesSectionProps {
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
}

const LANGUAGES: UserPreferences["preferredLanguage"][] = [
  "English",
  "Hindi / Hinglish",
  "Telugu / Telugu-English",
  "Tamil",
  "Kannada",
];

export function ProfilePreferencesSection({
  preferences,
  onUpdatePreferences,
}: ProfilePreferencesSectionProps) {
  const {
    authMode,
    user,
    syncStatus,
    registerAccount,
    signIn,
    signOut,
    importDemoIntoAccount,
    clearPersonalMemory,
    resetToDemo,
  } = useFinancialMemory();

  const [showDesignSpec, setShowDesignSpec] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  // Auth form state (when in Demo Mode)
  const [authTab, setAuthTab] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [importDemoOnSignup, setImportDemoOnSignup] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmClearPersonal, setConfirmClearPersonal] = useState(false);

  const isAuthenticated = authMode === "authenticated" && user !== null;

  const handleReset = () => {
    resetToDemo();
    setResetNotice("Restored initial demo financial memory records.");
    setTimeout(() => setResetNotice(null), 3000);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthFeedback(null);

    const res =
      authTab === "register"
        ? await registerAccount({
            email,
            password,
            displayName,
            importDemoData: importDemoOnSignup,
          })
        : await signIn({ email, password });

    setAuthBusy(false);
    setAuthFeedback(res);
    if (res.ok) {
      setPassword("");
    }
  };

  const handleImportDemo = async () => {
    setAuthBusy(true);
    const res = await importDemoIntoAccount();
    setAuthBusy(false);
    setAuthFeedback(res);
  };

  const handleClearPersonal = async () => {
    setAuthBusy(true);
    const res = await clearPersonalMemory();
    setAuthBusy(false);
    setConfirmClearPersonal(false);
    setAuthFeedback(res);
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    await signOut();
    setAuthBusy(false);
    setAuthFeedback({
      ok: true,
      message:
        "Signed out safely. You are now viewing the isolated Sample / Demo session.",
    });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-forest)] text-white">
              {isAuthenticated ? (
                <Lock className="h-5 w-5" aria-hidden="true" />
              ) : (
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
                  Profile &amp; Preferences
                </h1>
                {isAuthenticated ? (
                  <span className="rounded-full border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-forest)]">
                    Private Account · Persisted
                  </span>
                ) : (
                  <span className="rounded-full border border-[#E9D7B2] bg-[var(--status-pending-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-pending-ink)]">
                    Sample / Demo Mode
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                {isAuthenticated
                  ? `${user.displayName} (${user.email}) · Isolated server-persisted financial memory`
                  : `${preferences.displayName} · Local browser demo sandbox (not synced to an account)`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[#C8DDD4] hover:text-[var(--accent-forest)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset demo memory</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDesignSpec((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[#C8DDD4] hover:text-[var(--accent-forest)] cursor-pointer"
            >
              <Palette className="h-3.5 w-3.5" />
              <span>
                {showDesignSpec
                  ? "Hide Design System"
                  : "View Level 0 Design System"}
              </span>
            </button>
          </div>
        </div>

        {resetNotice && (
          <div className="mt-4 rounded-xl border border-[#C8DDD4] bg-[var(--status-settled-bg)] px-4 py-2.5 text-xs font-medium text-[var(--status-settled-ink)]">
            {resetNotice}
          </div>
        )}
      </section>

      {/* Account, Isolation & Persistent Storage Panel */}
      <section
        aria-label="Private account and persistent storage"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              {isAuthenticated
                ? "Private Financial Memory Account"
                : "Save Your Financial Memory Privately"}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {isAuthenticated
                ? "Every record you confirm is validated server-side through the Financial Memory Engine and isolated strictly to your user ID."
                : "Demo Mode stores sample data only in your browser. Create an account or sign in to keep your own private, persistent records across refreshes and restarts."}
            </p>
          </div>

          {isAuthenticated && (
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--ink-secondary)]">
              Sync status:{" "}
              <strong className="text-[var(--accent-forest)]">
                {syncStatus === "syncing"
                  ? "Saving..."
                  : syncStatus === "error"
                    ? "Attention needed"
                    : "Saved on server"}
              </strong>
            </span>
          )}
        </div>

        {authFeedback && (
          <div
            role="status"
            className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
              authFeedback.ok
                ? "border-[#C8DDD4] bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)]"
                : "border-[#F2D0CB] bg-[var(--status-overdue-bg)] text-[var(--status-overdue-ink)]"
            }`}
          >
            {authFeedback.message}
          </div>
        )}

        {isAuthenticated ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleImportDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
              <span>Copy local demo entries into this account</span>
            </button>

            {!confirmClearPersonal ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => setConfirmClearPersonal(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#F2D0CB] bg-[var(--status-overdue-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--status-overdue-ink)] disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear personal memory</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F2D0CB] bg-[var(--status-overdue-bg)] px-3 py-2">
                <span className="text-xs font-medium text-[var(--status-overdue-ink)]">
                  Delete all saved records in your private account?
                </span>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleClearPersonal}
                  className="rounded-lg bg-[var(--status-overdue-ink)] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearPersonal(false)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--ink-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={authBusy}
              onClick={handleSignOut}
              className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out (return to Demo Mode)</span>
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setAuthFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  authTab === "register"
                    ? "bg-[var(--bg-surface)] text-[var(--accent-forest)] shadow-xs"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  authTab === "login"
                    ? "bg-[var(--bg-surface)] text-[var(--accent-forest)] shadow-xs"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            </div>

            <form
              onSubmit={handleAuthSubmit}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              {authTab === "register" && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[var(--ink-secondary)]">
                    Display Name
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Ananya"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent-forest)]"
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--ink-secondary)]">
                  Email Address
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent-forest)]"
                />
              </label>

              <label
                className={`block space-y-1 ${
                  authTab === "register" ? "sm:col-span-2" : ""
                }`}
              >
                <span className="text-xs font-medium text-[var(--ink-secondary)]">
                  Password (minimum 8 characters)
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] outline-none focus:border-[var(--accent-forest)]"
                />
              </label>

              {authTab === "register" && (
                <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3 text-xs sm:col-span-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importDemoOnSignup}
                    onChange={(e) => setImportDemoOnSignup(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#114B3A]"
                  />
                  <span>
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Copy my current Demo entries into this new account
                    </strong>
                    <span className="mt-0.5 block text-[var(--ink-muted)]">
                      Leave unchecked to start with a clean empty personal
                      financial memory. Your browser&apos;s Demo sandbox remains
                      safe either way.
                    </span>
                  </span>
                </label>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-forest-hover)] disabled:opacity-50 cursor-pointer"
                >
                  {authTab === "register" ? (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>
                        {authBusy ? "Creating account..." : "Create Private Account"}
                      </span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      <span>{authBusy ? "Signing in..." : "Sign In"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Spoken Language Preferences */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-[var(--accent-teal)]" />
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Preferred Spoken Language
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            ArthaSetu understands everyday code-switching across Indian
            languages.
          </p>

          <div className="mt-4 space-y-2">
            {LANGUAGES.map((lang) => {
              const selected = preferences.preferredLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({
                      ...preferences,
                      preferredLanguage: lang,
                    })
                  }
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                    selected
                      ? "border-[var(--accent-forest)] bg-[var(--accent-tint)] font-semibold text-[var(--accent-forest)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--ink-primary)] hover:border-[#C8DDD4]"
                  }`}
                >
                  <span>{lang}</span>
                  {selected && (
                    <span className="text-xs font-semibold">Selected</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Privacy, Safety & Trust */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-forest)]" />
            <h2 className="text-base font-semibold text-[var(--ink-primary)]">
              Safety, Confirmation &amp; Trust
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Built for everyday trust without asking for sensitive banking
            credentials.
          </p>

          <div className="mt-4 space-y-3">
            <label className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[var(--ink-primary)]">
                  Always confirm before saving
                </p>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Show a clear preview of amount, person, and date before
                  writing any record.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.alwaysConfirmBeforeSaving}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    alwaysConfirmBeforeSaving: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 accent-[#114B3A]"
              />
            </label>

            <label className="flex items-start justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-[var(--ink-primary)]">
                  Show natural voice suggestions
                </p>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Display multilingual phrase examples inside Talk to ArthaSetu.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.voicePromptSuggestions}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    voicePromptSuggestions: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 accent-[#114B3A]"
              />
            </label>

            <div className="rounded-xl border border-[#C8DDD4] bg-[var(--accent-tint)] p-4">
              <p className="text-xs font-semibold text-[var(--accent-forest)]">
                No Banking Credentials Required
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                ArthaSetu never asks for bank passwords, UPI PINs, or OTPs. It
                acts as your personal conversational financial memory.
              </p>
            </div>
          </div>
        </section>
      </div>

      {showDesignSpec && <DesignSystemSpec />}
    </div>
  );
}
