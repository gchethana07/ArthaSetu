"use client";

import React, { useState } from "react";
import { Check, Copy, ShieldCheck, Ban } from "lucide-react";

interface ColorToken {
  name: string;
  hex: string;
  role: string;
  swatchStyle: string;
}

const COLOR_TOKENS: ColorToken[] = [
  {
    name: "Warm Canvas",
    hex: "#FAF9F5",
    role: "Primary app background — calm paper tone",
    swatchStyle: "bg-[#FAF9F5] border border-[#E6E3DA]",
  },
  {
    name: "Elevated Surface",
    hex: "#FFFFFF",
    role: "Cards, voice confirmation & focus panels",
    swatchStyle: "bg-[#FFFFFF] border border-[#E6E3DA]",
  },
  {
    name: "Deep Forest Green",
    hex: "#114B3A",
    role: "Primary accent, voice CTA & settled state",
    swatchStyle: "bg-[#114B3A]",
  },
  {
    name: "Muted Teal",
    hex: "#1A6B5A",
    role: "Secondary accent, highlights & section tags",
    swatchStyle: "bg-[#1A6B5A]",
  },
  {
    name: "Soft Sage Tint",
    hex: "#E9F2EE",
    role: "Calm active surface & gentle confirmation tint",
    swatchStyle: "bg-[#E9F2EE] border border-[#C8DDD4]",
  },
  {
    name: "Primary Charcoal Ink",
    hex: "#141B18",
    role: "High-readability headings & ₹ currency figures",
    swatchStyle: "bg-[#141B18]",
  },
  {
    name: "Secondary Slate Ink",
    hex: "#47544F",
    role: "Body descriptions & conversational context",
    swatchStyle: "bg-[#47544F]",
  },
  {
    name: "Subtle Stone Border",
    hex: "#E6E3DA",
    role: "Restrained card borders & hairline dividers",
    swatchStyle: "bg-[#E6E3DA]",
  },
];

const STATUS_SEMANTICS = [
  {
    label: "Completed / Paid",
    description: "Settled expenses and bills marked paid",
    badgeClass:
      "bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)] border-[#C8DDD4]",
  },
  {
    label: "Upcoming",
    description: "Future commitments, rent & scheduled bills",
    badgeClass:
      "bg-[var(--status-upcoming-bg)] text-[var(--status-upcoming-ink)] border-[#C5DCE2]",
  },
  {
    label: "Pending / Due Soon",
    description: "Outstanding loans, borrowings & imminent dues",
    badgeClass:
      "bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)] border-[#E9D7B2]",
  },
  {
    label: "Overdue",
    description: "Unpaid obligations past their due date",
    badgeClass:
      "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-ink)] border-[#E9C5C2]",
  },
];

export function DesignSystemSpec() {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopy = (hex: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(hex).catch(() => {});
    }
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1500);
  };

  return (
    <section
      aria-label="Level 0 Brand and Design System Specification"
      className="space-y-8"
    >
      {/* Color Tokens */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="text-xs font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
              Color System
            </span>
            <h2 className="mt-1 text-xl font-semibold text-[var(--ink-primary)]">
              Warm-neutral canvas with deep forest green &amp; teal
            </h2>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">
            Click any swatch to copy hex token
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COLOR_TOKENS.map((token) => (
            <button
              key={token.hex}
              type="button"
              onClick={() => handleCopy(token.hex)}
              className="group flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 text-left transition-colors hover:border-[#C8DDD4] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              <div
                className={`h-14 w-full rounded-lg ${token.swatchStyle}`}
                aria-hidden="true"
              />
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--ink-primary)]">
                  {token.name}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--ink-muted)]">
                  {copiedHex === token.hex ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--accent-forest)]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                      {token.hex}
                    </>
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {token.role}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Typography & Status Semantics */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]">
          <span className="text-xs font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
            Typography &amp; Financial Hierarchy
          </span>
          <h3 className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
            Plus Jakarta Sans · Tabular Indian Rupee Figures
          </h3>

          <div className="mt-5 space-y-4 divide-y divide-[var(--border-hairline)]">
            <div className="pt-1">
              <p className="text-xs text-[var(--ink-muted)]">
                Hero Identity Statement (36–40px / Semibold)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)]">
                Speak naturally. Understand your money.
              </p>
            </div>
            <div className="pt-4">
              <p className="text-xs text-[var(--ink-muted)]">
                Financial Figure (Tabular Numerals · ₹ INR)
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-6">
                <span className="tabular-currency text-2xl font-semibold text-[var(--ink-primary)]">
                  ₹20,000
                </span>
                <span className="tabular-currency text-xl font-semibold text-[var(--accent-forest)]">
                  ₹1,500
                </span>
                <span className="tabular-currency text-base font-medium text-[var(--ink-secondary)]">
                  ₹300.00
                </span>
              </div>
            </div>
            <div className="pt-4">
              <p className="text-xs text-[var(--ink-muted)]">
                Companion Copy (15–16px / Readable Line Height)
              </p>
              <p className="mt-1 text-[15px] leading-relaxed text-[var(--ink-secondary)]">
                Not just what you spent. What you owe, what you are owed, and
                what is coming next.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)]">
          <span className="text-xs font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
            Status Distinctions &amp; Restraint Rules
          </span>
          <h3 className="mt-1 text-lg font-semibold text-[var(--ink-primary)]">
            Clear labels without accounting clutter
          </h3>

          <div className="mt-5 space-y-3">
            {STATUS_SEMANTICS.map((status) => (
              <div
                key={status.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-4 py-2.5"
              >
                <span className="text-xs text-[var(--ink-secondary)]">
                  {status.description}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${status.badgeClass}`}
                >
                  {status.label}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#C8DDD4] bg-[var(--accent-tint)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-forest)]">
                <ShieldCheck className="h-4 w-4" />
                <span>Embraced</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Restrained radii (10–14px), generous whitespace, voice-first
                entry, explicit confirmation.
              </p>
            </div>
            <div className="rounded-xl border border-[#E9C5C2] bg-[var(--status-overdue-bg)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--status-overdue-ink)]">
                <Ban className="h-4 w-4" />
                <span>Avoided</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                Generic purple gradients, dense accounting tables, excessive
                charts, unconfirmed writes.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
