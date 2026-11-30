"use client";

import React, { useState } from "react";
import {
  Home,
  Mic,
  Network,
  Wallet,
  CalendarClock,
  Handshake,
  PiggyBank,
  History,
  User,
  Menu,
  X,
  Lock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { ArthaSetuLogo } from "@/components/brand/ArthaSetuLogo";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import { NavSectionId } from "@/types/financial";

export interface NavItem {
  id: NavSectionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home / Overview", shortLabel: "Home", icon: Home },
  { id: "talk", label: "Talk to ArthaSetu", shortLabel: "Talk", icon: Mic },
  {
    id: "memory",
    label: "Financial Memory",
    shortLabel: "Memory",
    icon: Network,
  },
  { id: "spent", label: "Money Spent", shortLabel: "Spent", icon: Wallet },
  {
    id: "commitments",
    label: "Upcoming Commitments",
    shortLabel: "Bills",
    icon: CalendarClock,
  },
  {
    id: "exchanged",
    label: "Money Lent & Borrowed",
    shortLabel: "Exchanged",
    icon: Handshake,
  },
  {
    id: "savings",
    label: "Savings Goals",
    shortLabel: "Savings",
    icon: PiggyBank,
  },
  {
    id: "activity",
    label: "Activity / History",
    shortLabel: "Activity",
    icon: History,
  },
  {
    id: "profile",
    label: "Profile & Preferences",
    shortLabel: "Profile",
    icon: User,
  },
];

interface AppShellProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onSelectSection,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { authMode, user, syncStatus, syncError, clearSyncError } =
    useFinancialMemory();

  const handleNavClick = (section: NavSectionId) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Desktop Left Navigation Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-hairline)] px-5 py-5">
          <ArthaSetuLogo size="sm" />
          <p className="mt-2 text-[11px] font-medium text-[var(--ink-muted)]">
            Your financial life, remembered.
          </p>
        </div>

        {/* Prominent Microphone Primary Action */}
        <div className="px-4 pt-5 pb-3">
          <button
            type="button"
            onClick={() => handleNavClick("talk")}
            className={`flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
              activeSection === "talk"
                ? "bg-[#0C3A2C] text-white shadow-[var(--shadow-mic)]"
                : "bg-[var(--accent-forest)] text-white shadow-[var(--shadow-mic)] hover:bg-[var(--accent-forest-hover)]"
            }`}
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
            <span>Talk to ArthaSetu</span>
          </button>
        </div>

        <nav
          aria-label="Primary sections"
          className="flex-1 space-y-1 px-3 py-2"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[var(--accent-tint)] font-semibold text-[var(--accent-forest)]"
                    : "font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-[var(--accent-forest)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-hairline)] p-4">
          <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Speak naturally. Understand your money. Everyday Access for All.
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Mobile Header + Desktop Context Strip) */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <ArthaSetuLogo size="sm" />
            </div>

            <div className="hidden lg:flex lg:items-center lg:gap-2">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                ArthaSetu
              </span>
              <span className="text-xs text-[var(--ink-muted)]">/</span>
              <span className="text-xs font-semibold text-[var(--ink-primary)]">
                {NAV_ITEMS.find((i) => i.id === activeSection)?.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {authMode === "authenticated" && user ? (
                <button
                  type="button"
                  onClick={() => handleNavClick("profile")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-forest)] hover:border-[var(--accent-forest)] cursor-pointer"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span className="max-w-[140px] truncate">
                    {user.displayName}
                  </span>
                  {syncStatus === "syncing" ? (
                    <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                      · Saving…
                    </span>
                  ) : syncStatus === "saved" ? (
                    <CheckCircle2
                      className="h-3 w-3 text-[var(--accent-forest)]"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavClick("profile")}
                  className="hidden items-center gap-1.5 rounded-full border border-[#E9D7B2] bg-[var(--status-pending-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--status-pending-ink)] hover:border-[#D4B980] sm:inline-flex cursor-pointer"
                >
                  <span>Sample / Demo Mode · Sign in</span>
                </button>
              )}

              {activeSection !== "talk" && (
                <button
                  type="button"
                  onClick={() => handleNavClick("talk")}
                  className="hidden items-center gap-1.5 rounded-xl bg-[var(--accent-forest)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] sm:inline-flex lg:hidden cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Speak</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle all sections menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] lg:hidden cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Drawer Menu showing all 9 sections */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile all sections"
              className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden"
            >
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm cursor-pointer ${
                        isActive
                          ? "bg-[var(--accent-tint)] font-semibold text-[var(--accent-forest)]"
                          : "font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </header>

        {/* Main Workspace Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-8 lg:pb-12">
          {syncError && (
            <div
              role="alert"
              className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-[#F2D0CB] bg-[var(--status-overdue-bg)] px-4 py-3 text-xs text-[var(--status-overdue-ink)]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{syncError}</span>
              </div>
              <button
                type="button"
                onClick={clearSyncError}
                className="shrink-0 font-semibold underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-20 lg:pb-0">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p className="font-medium text-[var(--ink-secondary)]">
              “ArthaSetu doesn&apos;t just remember your transactions. It
              remembers your financial commitments and helps you understand the
              bigger picture.”
            </p>
            <span className="shrink-0">
              ArthaSetu · Calm Conversational Financial Memory
            </span>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar with Prominent Center Microphone */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-2 py-1.5 backdrop-blur-sm lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center gap-1">
          <button
            type="button"
            onClick={() => handleNavClick("home")}
            className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium cursor-pointer ${
              activeSection === "home"
                ? "text-[var(--accent-forest)] font-semibold"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <Home className="h-4 w-4" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick("commitments")}
            className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium cursor-pointer ${
              activeSection === "commitments"
                ? "text-[var(--accent-forest)] font-semibold"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <CalendarClock className="h-4 w-4" />
            <span>Bills</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick("talk")}
            aria-label="Talk to ArthaSetu"
            className="mx-auto flex h-12 w-12 -translate-y-2 items-center justify-center rounded-full bg-[var(--accent-forest)] text-white shadow-[var(--shadow-mic)] hover:bg-[var(--accent-forest-hover)] cursor-pointer"
          >
            <Mic className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => handleNavClick("exchanged")}
            className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium cursor-pointer ${
              activeSection === "exchanged"
                ? "text-[var(--accent-forest)] font-semibold"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <Handshake className="h-4 w-4" />
            <span>Loans</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium cursor-pointer ${
              mobileMenuOpen
                ? "text-[var(--accent-forest)] font-semibold"
                : "text-[var(--ink-muted)]"
            }`}
          >
            <Menu className="h-4 w-4" />
            <span>All (9)</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
