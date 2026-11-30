"use client";

import React, { useMemo } from "react";
import {
  Mic,
  ArrowRight,
  Wallet,
  TrendingUp,
  CalendarClock,
  ArrowUpRight,
  ArrowDownLeft,
  PiggyBank,
  AlertCircle,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import { NavSectionId, TimePeriod } from "@/types/financial";
import { filterByPeriod, PERIOD_LABELS } from "@/data/sampleMemory";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import { buildDashboardSnapshot } from "@/engine/dashboardAnalytics";
import { DashboardVisualizations } from "@/components/dashboard/DashboardVisualizations";
import { DemoJourneyGuide } from "@/components/dashboard/DemoJourneyGuide";
import {
  formatINR,
  formatShortDate,
  getStatusBadgeClasses,
} from "@/lib/format";

interface HomeOverviewSectionProps {
  onNavigate: (section: NavSectionId) => void;
  onLaunchTalkPrompt?: (utterance: string) => void;
}

export function HomeOverviewSection({
  onNavigate,
  onLaunchTalkPrompt,
}: HomeOverviewSectionProps) {
  const { state, period, setPeriod, summary, authMode } = useFinancialMemory();

  const periodExpenses = filterByPeriod(
    state.expenses,
    period,
    state.referenceDate
  );
  const dashboardSnapshot = useMemo(
    () => buildDashboardSnapshot(state, period),
    [state, period]
  );
  const recentEvents = dashboardSnapshot.recentEvents;
  const openCommitments = state.commitments.filter(
    (c) => c.status === "upcoming" || c.status === "due_soon" || c.status === "overdue"
  );
  const primaryGoal = state.savingsGoals[0];

  return (
    <div className="space-y-6">
      {/* Primary Voice-First Companion Bar */}
      <section
        aria-label="Voice entry prompt"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
              Your financial life, remembered.
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-[1.65rem]">
              Financial Overview
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Not just what you spent. What you owe, what you are owed, and what
              is coming next.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("talk")}
            className="inline-flex shrink-0 items-center justify-center gap-3 rounded-xl bg-[var(--accent-forest)] px-5 py-3.5 text-sm font-semibold text-white shadow-[var(--shadow-mic)] transition-colors hover:bg-[var(--accent-forest-hover)] cursor-pointer"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
              <Mic className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Talk to ArthaSetu</span>
            <ArrowRight className="h-4 w-4 opacity-80" aria-hidden="true" />
          </button>
        </div>

        {/* Period Filter */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
          <span className="text-xs font-medium text-[var(--ink-muted)]">
            Showing completed cash flow for:
          </span>
          <div
            role="group"
            aria-label="Select time period"
            className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1"
          >
            {(Object.keys(PERIOD_LABELS) as TimePeriod[]).map((key) => {
              const active = period === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--accent-forest)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {PERIOD_LABELS[key]}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {authMode === "demo" && (
        <DemoJourneyGuide
          onNavigate={onNavigate}
          onLaunchTalkPrompt={onLaunchTalkPrompt}
        />
      )}

      {/* Financial Position Grid (6 Clear Cards — Distinct Cash Flow, Commitments, Exchanges, Savings) */}
      <section
        aria-label="Financial position summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {/* 1. Total Expenses */}
        <button
          type="button"
          onClick={() => onNavigate("spent")}
          className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[#C8DDD4] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                "completed"
              )}`}
            >
              Completed
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Total Expenses ({PERIOD_LABELS[period]})
            </p>
            <p className="tabular-currency mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
              {formatINR(summary.periodExpensesTotal)}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              {periodExpenses.length} completed{" "}
              {periodExpenses.length === 1 ? "expense" : "expenses"} · Upcoming
              bills excluded
            </p>
          </div>
        </button>

        {/* 2. Total Income */}
        <button
          type="button"
          onClick={() => onNavigate("spent")}
          className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[#C8DDD4] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                "completed"
              )}`}
            >
              Received
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Total Income ({PERIOD_LABELS[period]})
            </p>
            <p className="tabular-currency mt-1 text-2xl font-semibold text-[var(--accent-forest)]">
              {formatINR(summary.periodIncomeTotal)}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              Borrowed money &amp; loan repayments not counted as income
            </p>
          </div>
        </button>

        {/* 3. Upcoming Payments */}
        <button
          type="button"
          onClick={() => onNavigate("commitments")}
          className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[#C5DCE2] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C5DCE2] bg-[var(--status-upcoming-bg)] text-[var(--status-upcoming-ink)]">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                summary.overdueCommitmentsCount > 0 ? "overdue" : "upcoming"
              )}`}
            >
              {summary.overdueCommitmentsCount > 0
                ? `${summary.overdueCommitmentsCount} Overdue`
                : `${summary.openCommitmentsCount} Upcoming`}
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Upcoming &amp; Due Payments
            </p>
            <p className="tabular-currency mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
              {formatINR(summary.upcomingCommitmentsTotal)}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              {summary.openCommitmentsCount} unpaid commitments · Not yet spent
            </p>
          </div>
        </button>

        {/* 4. Money Lent (Owed to you) */}
        <button
          type="button"
          onClick={() => onNavigate("exchanged")}
          className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[#E9D7B2] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9D7B2] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)]">
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                "pending"
              )}`}
            >
              Pending Receivable
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Outstanding Money Lent
            </p>
            <p className="tabular-currency mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
              {formatINR(summary.outstandingLentTotal)}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              Recovered so far: {formatINR(summary.totalRecoveredFromLent)} ·
              Separate from income
            </p>
          </div>
        </button>

        {/* 5. Money Borrowed (You owe) */}
        <button
          type="button"
          onClick={() => onNavigate("exchanged")}
          className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[#E9D7B2] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E9D7B2] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)]">
              <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                "pending"
              )}`}
            >
              Pending Payable
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Outstanding Money Borrowed
            </p>
            <p className="tabular-currency mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
              {formatINR(summary.outstandingBorrowedTotal)}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
              Amount you still owe others
            </p>
          </div>
        </button>

        {/* 6. Savings Goal Progress */}
        <button
          type="button"
          onClick={() => onNavigate("savings")}
          className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[#C8DDD4] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]">
              <PiggyBank className="h-4 w-4" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                "completed"
              )}`}
            >
              {summary.savingsProgressPercent}% Saved
            </span>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              Savings Goal {primaryGoal ? `· ${primaryGoal.name}` : ""}
            </p>
            <p className="tabular-currency mt-1 text-2xl font-semibold text-[var(--ink-primary)]">
              {formatINR(summary.totalSavingsSaved)}{" "}
              <span className="text-sm font-normal text-[var(--ink-muted)]">
                / {formatINR(summary.totalSavingsTarget)}
              </span>
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
              <div
                className="h-full rounded-full bg-[var(--accent-forest)] transition-all"
                style={{ width: `${summary.savingsProgressPercent}%` }}
              />
            </div>
          </div>
        </button>
      </section>

      {/* Level 6 Canonical Financial Visualizations */}
      <DashboardVisualizations
        snapshot={dashboardSnapshot}
        onNavigate={onNavigate}
      />

      {/* Two-Column Companion Detail: Important Upcoming Commitments + Recent Financial Events */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Important Upcoming Commitments */}
        <section
          aria-label="Important upcoming commitments"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Important Upcoming Commitments
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Tracked separately from completed expenses
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("commitments")}
              className="text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {openCommitments.length === 0 ? (
              <p className="py-6 text-sm text-[var(--ink-muted)]">
                All upcoming commitments are settled.
              </p>
            ) : (
              openCommitments.slice(0, 4).map((commitment) => {
                const statusLabel =
                  commitment.status === "overdue"
                    ? "Overdue"
                    : commitment.status === "due_soon"
                      ? "Due soon"
                      : "Upcoming";

                return (
                  <div
                    key={commitment.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {commitment.status === "overdue" ? (
                          <AlertCircle
                            className="h-3.5 w-3.5 shrink-0 text-[var(--status-overdue-ink)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock3
                            className="h-3.5 w-3.5 shrink-0 text-[var(--accent-teal)]"
                            aria-hidden="true"
                          />
                        )}
                        <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                          {commitment.payee}
                        </p>
                      </div>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {commitment.dueLabel}
                        {commitment.recurrence
                          ? ` · ${commitment.recurrence}`
                          : ""}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                        {formatINR(commitment.amount)}
                      </p>
                      <span
                        className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                          commitment.status === "overdue"
                            ? "overdue"
                            : commitment.status === "due_soon"
                              ? "due_soon"
                              : "upcoming"
                        )}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Recent Financial Events */}
        <section
          aria-label="Recent financial events"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink-primary)]">
                Recent Financial Events
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                Clear distinction across completed, pending, overdue &amp;
                repaid items
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("activity")}
              className="text-xs font-semibold text-[var(--accent-forest)] hover:underline cursor-pointer"
            >
              Full timeline
            </button>
          </div>

          <div className="mt-4 divide-y divide-[var(--border-hairline)]">
            {recentEvents.length === 0 ? (
              <p className="py-6 text-sm text-[var(--ink-muted)]">
                No financial events recorded yet. Use Talk to ArthaSetu to log
                your first entry.
              </p>
            ) : (
              recentEvents.map((event) => (
              <div
                key={event.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--ink-secondary)]">
                    {event.statusTone === "completed" ||
                    event.statusTone === "repaid" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-forest)]" />
                    ) : event.statusTone === "overdue" ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[var(--status-overdue-ink)]" />
                    ) : (
                      <Clock3 className="h-3.5 w-3.5 text-[var(--status-pending-ink)]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                      {event.title}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-muted)]">
                      {formatShortDate(event.date)} · {event.eventType} ·{" "}
                      {event.subtitle}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="tabular-currency text-sm font-semibold text-[var(--ink-primary)]">
                    {formatINR(event.amount)}
                  </p>
                  <span
                    className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                      event.statusTone
                    )}`}
                  >
                    {event.statusLabel}
                  </span>
                </div>
              </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
