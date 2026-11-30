"use client";

import React, { useMemo, useState } from "react";
import {
  History,
  CheckCircle2,
  AlertCircle,
  Clock3,
  Link2,
  ArrowUpDown,
  Search,
  Layers,
  List,
  X,
} from "lucide-react";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import {
  buildFinancialTimeline,
  filterFinancialTimeline,
  groupTimelineByRelationship,
  TimelineDateFilter,
  TimelineEventCategory,
  TimelineStatusFilter,
} from "@/engine/timelineEngine";
import {
  formatINR,
  formatShortDate,
  getStatusBadgeClasses,
} from "@/lib/format";

const CATEGORY_OPTIONS: ("All" | TimelineEventCategory)[] = [
  "All",
  "Expense",
  "Income",
  "Commitment",
  "Money Lent",
  "Money Borrowed",
  "Repayment",
  "Savings",
];

const DATE_FILTER_OPTIONS: { id: TimelineDateFilter; label: string }[] = [
  { id: "all", label: "All dates" },
  { id: "this_week", label: "This week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "upcoming_future", label: "Upcoming / Due" },
  { id: "custom", label: "Custom range" },
];

const STATUS_FILTER_OPTIONS: { id: TimelineStatusFilter; label: string }[] = [
  { id: "all", label: "All statuses" },
  { id: "completed", label: "Completed / Paid" },
  { id: "pending", label: "Pending" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "repaid", label: "Repaid" },
];

export function ActivityHistorySection() {
  const { state } = useFinancialMemory();

  const [viewMode, setViewMode] = useState<"chronological" | "grouped">(
    "chronological"
  );
  const [dateFilter, setDateFilter] = useState<TimelineDateFilter>("all");
  const [customStartDate, setCustomStartDate] = useState("2026-11-01");
  const [customEndDate, setCustomEndDate] = useState("2026-12-31");
  const [eventType, setEventType] = useState<"All" | TimelineEventCategory>(
    "All"
  );
  const [statusFilter, setStatusFilter] = useState<TimelineStatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [focusedGroupId, setFocusedGroupId] = useState<string | null>(null);

  const allTimelineItems = useMemo(
    () => buildFinancialTimeline(state),
    [state]
  );

  const filteredItems = useMemo(() => {
    const base = filterFinancialTimeline(
      allTimelineItems,
      {
        dateFilter,
        customStartDate,
        customEndDate,
        eventType,
        statusFilter,
        searchQuery,
        sortOrder,
      },
      state.referenceDate
    );
    if (!focusedGroupId) return base;
    return base.filter((item) => item.relationshipGroupId === focusedGroupId);
  }, [
    allTimelineItems,
    dateFilter,
    customStartDate,
    customEndDate,
    eventType,
    statusFilter,
    searchQuery,
    sortOrder,
    state.referenceDate,
    focusedGroupId,
  ]);

  const relationshipGroups = useMemo(
    () => groupTimelineByRelationship(filteredItems, state),
    [filteredItems, state]
  );

  const hasActiveFilters =
    dateFilter !== "all" ||
    eventType !== "All" ||
    statusFilter !== "all" ||
    searchQuery.trim() !== "" ||
    focusedGroupId !== null;

  const clearAllFilters = () => {
    setDateFilter("all");
    setEventType("All");
    setStatusFilter("all");
    setSearchQuery("");
    setFocusedGroupId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] text-[var(--accent-forest)]">
              <History className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
                Financial Memory Timeline
              </h1>
              <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">
                Chronological history derived directly from your stored records
                — showing how loans, repayments, bills, and savings connect over
                time.
              </p>
            </div>
          </div>

          {/* View Mode & Sort Order */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Timeline view mode"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1"
            >
              <button
                type="button"
                onClick={() => setViewMode("chronological")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === "chronological"
                    ? "bg-[var(--bg-surface)] text-[var(--accent-forest)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chronological</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grouped")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === "grouped"
                    ? "bg-[var(--bg-surface)] text-[var(--accent-forest)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Relationship Chains</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) =>
                  prev === "newest" ? "oldest" : "newest"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:border-[#C8DDD4] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {sortOrder === "newest" ? "Newest first" : "Oldest first"}
              </span>
            </button>
          </div>
        </div>

        {/* Search + Date + Status Filters */}
        <div className="mt-5 grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search person, bill, or category…"
              aria-label="Search timeline events"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pr-3 pl-9 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-forest)] focus:outline-none sm:text-sm"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={dateFilter}
              onChange={(e) =>
                setDateFilter(e.target.value as TimelineDateFilter)
              }
              aria-label="Filter timeline by date"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-forest)] focus:outline-none sm:text-sm"
            >
              {DATE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Date: {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as TimelineStatusFilter)
              }
              aria-label="Filter timeline by status"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--ink-primary)] focus:border-[var(--accent-forest)] focus:outline-none sm:text-sm"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom Date Range Inputs */}
        {dateFilter === "custom" && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-4 py-2.5 text-xs">
            <span className="font-medium text-[var(--ink-secondary)]">
              Range:
            </span>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              aria-label="Custom start date"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs"
            />
            <span className="text-[var(--ink-muted)]">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              aria-label="Custom end date"
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs"
            />
          </div>
        )}

        {/* Event Category Pills */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setEventType(opt)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  eventType === opt
                    ? "border-[var(--accent-forest)] bg-[var(--accent-forest)] text-white"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--ink-secondary)] hover:border-[#C8DDD4]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear filters</span>
            </button>
          )}
        </div>

        {/* Focused Relationship Chip */}
        {focusedGroupId && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3.5 py-2 text-xs text-[var(--accent-forest)]">
            <span className="font-semibold">
              Showing linked events in relationship chain ({filteredItems.length}{" "}
              {filteredItems.length === 1 ? "event" : "events"})
            </span>
            <button
              type="button"
              onClick={() => setFocusedGroupId(null)}
              className="font-semibold underline cursor-pointer"
            >
              Show all
            </button>
          </div>
        )}
      </section>

      {/* Main Timeline Body */}
      {viewMode === "chronological" ? (
        <section
          aria-label="Chronological financial events"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
        >
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-[var(--ink-secondary)]">
                {allTimelineItems.length === 0
                  ? "No financial events have been recorded yet."
                  : "No timeline events match the selected filters."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-3 rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-4 py-2 text-xs font-semibold text-[var(--accent-forest)] cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-[15px] before:w-px before:bg-[var(--border-subtle)]">
              {filteredItems.map((item) => (
                <article
                  key={item.id}
                  className="relative flex items-start gap-4 pl-10"
                >
                  {/* Timeline Node Icon */}
                  <div className="absolute top-1.5 left-0 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xs">
                    {item.statusTone === "completed" ||
                    item.statusTone === "repaid" ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--accent-forest)]" />
                    ) : item.statusTone === "overdue" ? (
                      <AlertCircle className="h-4 w-4 text-[var(--status-overdue-ink)]" />
                    ) : (
                      <Clock3 className="h-4 w-4 text-[var(--status-pending-ink)]" />
                    )}
                  </div>

                  {/* Event Card */}
                  <div className="flex flex-1 flex-col justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--accent-teal)]">
                          {formatShortDate(item.date)}
                        </span>
                        <span className="rounded-md bg-[var(--bg-surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                          {item.eventType}
                        </span>
                        {item.relationshipGroupId && item.relationshipLabel && (
                          <button
                            type="button"
                            onClick={() =>
                              setFocusedGroupId((prev) =>
                                prev === item.relationshipGroupId
                                  ? null
                                  : item.relationshipGroupId!
                              )
                            }
                            title="Filter to linked relationship events"
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-forest)] hover:bg-[#DCECE5] cursor-pointer"
                          >
                            <Link2 className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{item.relationshipLabel}</span>
                          </button>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {item.subtitle}
                      </p>
                      {item.relationshipSummary && (
                        <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                          Relationship status: {item.relationshipSummary}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-left sm:text-right">
                      <p className="tabular-currency text-base font-semibold text-[var(--ink-primary)]">
                        {formatINR(item.amount)}
                      </p>
                      <span
                        className={`mt-1 inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                          item.statusTone
                        )}`}
                      >
                        {item.statusLabel}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* Grouped Relationship Chains View */
        <section
          aria-label="Relationship chains timeline"
          className="space-y-4"
        >
          {relationshipGroups.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
              <p className="text-sm font-medium text-[var(--ink-secondary)]">
                No linked relationship chains match the current filters.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-3 rounded-xl border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-4 py-2 text-xs font-semibold text-[var(--accent-forest)] cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            relationshipGroups.map((group) => (
              <article
                key={group.groupId}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3.5">
                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
                      {group.category}
                    </span>
                    <h2 className="mt-0.5 text-base font-semibold text-[var(--ink-primary)]">
                      {group.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {group.summary}
                    </p>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                      group.statusTone
                    )}`}
                  >
                    {group.statusLabel}
                  </span>
                </div>

                <div className="mt-3.5 space-y-2.5">
                  {group.items.map((step, idx) => (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--ink-primary)]">
                          <span className="mr-2 text-[var(--accent-teal)]">
                            {idx + 1}. {formatShortDate(step.date)}
                          </span>
                          {step.title}
                        </p>
                        <p className="mt-0.5 truncate text-[var(--ink-muted)]">
                          {step.subtitle}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tabular-currency font-semibold text-[var(--ink-primary)]">
                          {formatINR(step.amount)}
                        </p>
                        <span
                          className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                            step.statusTone
                          )}`}
                        >
                          {step.statusLabel}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}
