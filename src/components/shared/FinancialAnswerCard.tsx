"use client";

import React from "react";
import {
  Sparkles,
  ArrowRight,
  Info,
  HelpCircle,
} from "lucide-react";
import { FinancialQAResult } from "@/engine/financialQA";
import { formatINR, getStatusBadgeClasses } from "@/lib/format";
import { NavSectionId } from "@/types/financial";

interface FinancialAnswerCardProps {
  result: FinancialQAResult;
  onSelectQuery?: (query: string) => void;
  onNavigate?: (section: NavSectionId) => void;
}

const SECTION_LABELS: Record<NavSectionId, string> = {
  home: "Financial Overview",
  talk: "Talk to ArthaSetu",
  memory: "Financial Memory",
  spent: "Money Spent & Income",
  commitments: "Upcoming Commitments",
  exchanged: "Money Lent & Borrowed",
  savings: "Savings Goals",
  activity: "Activity & History",
  profile: "Profile & Preferences",
};

export function FinancialAnswerCard({
  result,
  onSelectQuery,
  onNavigate,
}: FinancialAnswerCardProps) {
  const isClarification = result.kind === "clarification";

  return (
    <section
      aria-label="Financial intelligence response"
      className={`rounded-2xl border p-5 shadow-[var(--shadow-card)] sm:p-6 ${
        isClarification
          ? "border-[#E9D7B2] bg-[var(--status-pending-bg)]"
          : "border-[#C8DDD4] bg-[var(--bg-surface)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${
            isClarification
              ? "border-[#E9D7B2] bg-white text-[var(--status-pending-ink)]"
              : "border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]"
          }`}
        >
          {isClarification ? (
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{result.categoryLabel}</span>
        </span>

        {result.recommendedSection && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate(result.recommendedSection!)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
          >
            <span>Open {SECTION_LABELS[result.recommendedSection]}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <h2 className="tabular-currency mt-3 text-lg font-semibold text-[var(--ink-primary)] sm:text-xl">
        {result.headline}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
        {result.answer}
      </p>

      {/* Connected Financial Summary 6-Part Separated Grid */}
      {result.summaryBreakdown && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              Money Received ({result.summaryBreakdown.periodLabel})
            </p>
            <p className="tabular-currency mt-1 text-lg font-semibold text-[var(--accent-forest)]">
              {formatINR(result.summaryBreakdown.moneyReceived)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              Income only (excludes loans)
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">
              Money Spent ({result.summaryBreakdown.periodLabel})
            </p>
            <p className="tabular-currency mt-1 text-lg font-semibold text-[var(--ink-primary)]">
              {formatINR(result.summaryBreakdown.moneySpent)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              Completed expenses only
            </p>
          </div>

          <div className="rounded-xl border border-[#C5DCE2] bg-[var(--status-upcoming-bg)] p-3.5">
            <p className="text-[11px] font-medium text-[var(--status-upcoming-ink)]">
              Money to Be Paid (Open Bills)
            </p>
            <p className="tabular-currency mt-1 text-lg font-semibold text-[var(--ink-primary)]">
              {formatINR(result.summaryBreakdown.moneyToBePaid)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--status-upcoming-ink)]">
              {result.summaryBreakdown.overdueAmount > 0
                ? `Includes ${formatINR(result.summaryBreakdown.overdueAmount)} overdue`
                : "Not yet counted as spent"}
            </p>
          </div>

          <div className="rounded-xl border border-[#E9D7B2] bg-[var(--status-pending-bg)] p-3.5">
            <p className="text-[11px] font-medium text-[var(--status-pending-ink)]">
              Money Owed to You
            </p>
            <p className="tabular-currency mt-1 text-lg font-semibold text-[var(--ink-primary)]">
              {formatINR(result.summaryBreakdown.moneyOwedToUser)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--status-pending-ink)]">
              Outstanding receivables
            </p>
          </div>

          <div className="rounded-xl border border-[#E9D7B2] bg-[var(--status-pending-bg)] p-3.5">
            <p className="text-[11px] font-medium text-[var(--status-pending-ink)]">
              Money You Owe Others
            </p>
            <p className="tabular-currency mt-1 text-lg font-semibold text-[var(--ink-primary)]">
              {formatINR(result.summaryBreakdown.moneyUserOwesOthers)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--status-pending-ink)]">
              Outstanding payables
            </p>
          </div>

          <div className="rounded-xl border border-[#C8DDD4] bg-[var(--status-settled-bg)] p-3.5">
            <p className="text-[11px] font-medium text-[var(--status-settled-ink)]">
              Savings Progress
            </p>
            <p className="tabular-currency mt-1 text-lg font-semibold text-[var(--ink-primary)]">
              {formatINR(result.summaryBreakdown.savingsSaved)}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                / {formatINR(result.summaryBreakdown.savingsTarget)}
              </span>
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-[var(--accent-forest)]"
                style={{ width: `${result.summaryBreakdown.savingsPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Supporting Records */}
      {result.records.length > 0 && (
        <div className="mt-4 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-4">
          {result.records.map((rec) => (
            <div
              key={rec.id}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-[var(--ink-primary)]">
                  {rec.label}
                </p>
                <p className="truncate text-[var(--ink-muted)]">{rec.detail}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="tabular-currency font-semibold text-[var(--ink-primary)]">
                  {formatINR(rec.amount)}
                </p>
                <span
                  className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                    rec.statusTone
                  )}`}
                >
                  {rec.statusLabel}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Clarification Chips */}
      {result.clarificationChips &&
        result.clarificationChips.length > 0 &&
        onSelectQuery && (
          <div className="mt-4 flex flex-wrap gap-2">
            {result.clarificationChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSelectQuery(chip)}
                className="rounded-lg border border-[#E9D7B2] bg-white px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-forest)] hover:text-[var(--accent-forest)] cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

      {result.notes && (
        <p className="mt-4 flex items-start gap-1.5 text-xs text-[var(--ink-muted)]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-teal)]" />
          <span>{result.notes}</span>
        </p>
      )}
    </section>
  );
}
