import React from "react";
import {
  Wallet,
  CalendarClock,
  Handshake,
  PiggyBank,
  Network,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
} from "lucide-react";

interface MemoryPillar {
  title: string;
  subtitle: string;
  amountLabel: string;
  statusLabel: string;
  statusClass: string;
  relationshipNote: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MEMORY_PILLARS: MemoryPillar[] = [
  {
    title: "Money Spent",
    subtitle: "Completed everyday expenses & income",
    amountLabel: "₹700",
    statusLabel: "Completed",
    statusClass:
      "bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)] border-[#C8DDD4]",
    relationshipNote: "Groceries ₹300 · Transport ₹150 · Food ₹250",
    icon: Wallet,
  },
  {
    title: "Money Committed",
    subtitle: "Upcoming bills, rent & future obligations",
    amountLabel: "₹9,500",
    statusLabel: "Upcoming",
    statusClass:
      "bg-[var(--status-upcoming-bg)] text-[var(--status-upcoming-ink)] border-[#C5DCE2]",
    relationshipNote: "Electricity ₹1,500 (next Friday) · Rent ₹8,000",
    icon: CalendarClock,
  },
  {
    title: "Money Exchanged",
    subtitle: "Loans, borrowings & linked repayments",
    amountLabel: "₹1,500 owed to you",
    statusLabel: "In Progress",
    statusClass:
      "bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)] border-[#E9D7B2]",
    relationshipNote: "Ravi lent ₹2,000 → repaid ₹500 · Priya borrowed ₹3,000",
    icon: Handshake,
  },
  {
    title: "Savings Intentions",
    subtitle: "Goals, targets & steady contributions",
    amountLabel: "₹5,000 / ₹20,000",
    statusLabel: "25% Saved",
    statusClass:
      "bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)] border-[#C8DDD4]",
    relationshipNote: "Laptop fund · ₹15,000 remaining to target",
    icon: PiggyBank,
  },
];

export function CompanionIdentityPreview() {
  return (
    <section
      aria-label="Connected Financial Memory Architecture"
      className="space-y-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
            Connected Financial Memory
          </span>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            A personal financial companion, not a spreadsheet
          </h2>
        </div>
        <p className="max-w-md text-sm text-[var(--ink-secondary)]">
          Each record stays separate yet connected — upcoming bills are never
          mistaken for money already spent, and repayments update existing
          loans.
        </p>
      </div>

      {/* Four Pillar Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MEMORY_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <article
              key={pillar.title}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] transition-colors hover:border-[#D4CFC4]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pillar.statusClass}`}
                  >
                    {pillar.statusLabel}
                  </span>
                </div>

                <h3 className="mt-4 text-base font-semibold text-[var(--ink-primary)]">
                  {pillar.title}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  {pillar.subtitle}
                </p>
              </div>

              <div className="mt-5 border-t border-[var(--border-hairline)] pt-3.5">
                <p className="tabular-currency text-lg font-semibold text-[var(--ink-primary)]">
                  {pillar.amountLabel}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {pillar.relationshipNote}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* 5th Area: Financial Memory Relationship Strip */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-forest)] text-white">
              <Network className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                5. Financial Memory — How events connect over time
              </h3>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                ArthaSetu links loans to repayments, bills to payments, and
                savings goals to contributions — so one question gives you the
                complete picture.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 font-medium text-[var(--ink-secondary)]">
              <Clock3 className="h-3.5 w-3.5 text-[var(--status-pending-ink)]" />
              Lent ₹2,000
            </span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8DDD4] bg-[var(--status-settled-bg)] px-3 py-1.5 font-medium text-[var(--status-settled-ink)]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Repaid ₹500 → ₹1,500 left
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
