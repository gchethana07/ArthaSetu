import {
  FinancialMemoryState,
  TimePeriod,
} from "@/types/financial";
import { getPeriodBounds } from "@/data/sampleMemory";
import { computeCommitmentStatus, normalizeText } from "@/engine/memoryEngine";
import { formatINR, formatShortDate } from "@/lib/format";

export type TimelineEventCategory =
  | "Expense"
  | "Income"
  | "Commitment"
  | "Money Lent"
  | "Money Borrowed"
  | "Repayment"
  | "Savings";

export type TimelineStatusFilter =
  | "all"
  | "completed"
  | "pending"
  | "upcoming"
  | "overdue"
  | "repaid";

export type TimelineDateFilter = "all" | TimePeriod | "upcoming_future" | "custom";

export interface DerivedTimelineItem {
  id: string;
  date: string; // YYYY-MM-DD
  sortPriority: number;
  title: string;
  subtitle: string;
  amount: number;
  eventType: TimelineEventCategory;
  statusLabel: string;
  statusTone: "completed" | "pending" | "upcoming" | "overdue" | "repaid";
  relatedEntity?: string;
  recordId: string;
  relationshipGroupId?: string;
  relationshipLabel?: string;
  relationshipSummary?: string;
  parentRecordId?: string;
}

export interface TimelineFilterOptions {
  dateFilter?: TimelineDateFilter;
  customStartDate?: string;
  customEndDate?: string;
  eventType?: "All" | TimelineEventCategory;
  statusFilter?: TimelineStatusFilter;
  searchQuery?: string;
  sortOrder?: "newest" | "oldest";
}

export interface RelationshipTimelineGroup {
  groupId: string;
  title: string;
  category: string;
  summary: string;
  statusLabel: string;
  statusTone: DerivedTimelineItem["statusTone"];
  latestDate: string;
  items: DerivedTimelineItem[];
}

export function buildFinancialTimeline(
  state: FinancialMemoryState
): DerivedTimelineItem[] {
  const items: DerivedTimelineItem[] = [];

  // 1. Completed Expenses (excluding commitment settlements — those render via the settled commitment so nothing is double-counted)
  for (const exp of state.expenses) {
    if (exp.linkedCommitmentId) {
      continue;
    }
    items.push({
      id: `tl-${exp.id}`,
      date: exp.date,
      sortPriority: 2,
      title: `Spent ${formatINR(exp.amount)} on ${exp.category}`,
      subtitle: exp.description,
      amount: exp.amount,
      eventType: "Expense",
      statusLabel: "Completed",
      statusTone: "completed",
      relatedEntity: exp.category,
      recordId: exp.id,
    });
  }

  // 2. Recorded Income
  for (const inc of state.income) {
    items.push({
      id: `tl-${inc.id}`,
      date: inc.date,
      sortPriority: 2,
      title: `Received ${formatINR(inc.amount)} from ${inc.source}`,
      subtitle: inc.description,
      amount: inc.amount,
      eventType: "Income",
      statusLabel: "Received",
      statusTone: "completed",
      relatedEntity: inc.source,
      recordId: inc.id,
    });
  }

  // 3. Commitments & Recurring Obligation Chains
  const recurringGroups = new Map<string, number>();
  for (const c of state.commitments) {
    if (c.recurrenceGroupId) {
      recurringGroups.set(
        c.recurrenceGroupId,
        (recurringGroups.get(c.recurrenceGroupId) ?? 0) + 1
      );
    }
  }

  for (const c of state.commitments) {
    const dynamicStatus = computeCommitmentStatus(
      c.dueDate,
      state.referenceDate,
      c.status
    );
    const groupKey = c.recurrenceGroupId
      ? `commitment:${c.recurrenceGroupId}`
      : `commitment:${c.id}`;
    const cycleCount = c.recurrenceGroupId
      ? recurringGroups.get(c.recurrenceGroupId) ?? 1
      : 1;

    if (dynamicStatus === "paid") {
      const eventDate = c.paidDate || c.dueDate;
      items.push({
        id: `tl-${c.id}`,
        date: eventDate,
        sortPriority: 3,
        title: `Paid ${c.payee} (${formatINR(c.amount)})`,
        subtitle: `Settled commitment (originally due ${formatShortDate(c.dueDate)})${c.recurrence && c.recurrence !== "One-time" ? ` · ${c.recurrence}` : ""}`,
        amount: c.amount,
        eventType: "Commitment",
        statusLabel: "Paid",
        statusTone: "completed",
        relatedEntity: c.payee,
        recordId: c.id,
        relationshipGroupId: groupKey,
        relationshipLabel:
          cycleCount > 1
            ? `Recurring · ${c.payee}`
            : `Bill Settlement · ${c.payee}`,
        relationshipSummary: c.linkedExpenseId
          ? `Linked settlement ${c.linkedExpenseId} · No duplicate expense`
          : "Settled commitment",
      });
    } else if (dynamicStatus === "cancelled") {
      items.push({
        id: `tl-${c.id}`,
        date: c.dueDate,
        sortPriority: 1,
        title: `Cancelled commitment: ${c.payee}`,
        subtitle: `${formatINR(c.amount)} removed from upcoming obligations`,
        amount: c.amount,
        eventType: "Commitment",
        statusLabel: "Cancelled",
        statusTone: "completed",
        relatedEntity: c.payee,
        recordId: c.id,
        relationshipGroupId: groupKey,
        relationshipLabel: `Commitment · ${c.payee}`,
        relationshipSummary: "Cancelled",
      });
    } else {
      const statusLabel =
        dynamicStatus === "overdue"
          ? "Overdue"
          : dynamicStatus === "due_soon"
            ? "Due soon"
            : "Upcoming";
      const statusTone: DerivedTimelineItem["statusTone"] =
        dynamicStatus === "overdue" ? "overdue" : "upcoming";

      items.push({
        id: `tl-${c.id}`,
        date: c.dueDate,
        sortPriority: 4,
        title: `${c.payee} ${formatINR(c.amount)} (${statusLabel.toLowerCase()})`,
        subtitle: `Due ${c.dueLabel}${c.recurrence && c.recurrence !== "One-time" ? ` · ${c.recurrence}` : ""} · Not counted as spent yet`,
        amount: c.amount,
        eventType: "Commitment",
        statusLabel,
        statusTone,
        relatedEntity: c.payee,
        recordId: c.id,
        relationshipGroupId: groupKey,
        relationshipLabel:
          cycleCount > 1
            ? `Recurring · ${c.payee}`
            : `Commitment · ${c.payee}`,
        relationshipSummary:
          dynamicStatus === "overdue"
            ? `Past due (${formatShortDate(c.dueDate)})`
            : `Scheduled for ${formatShortDate(c.dueDate)}`,
      });
    }
  }

  // 4. Lending, Borrowing & Linked Repayments
  for (const exc of state.exchanges) {
    const groupKey = `exchange:${exc.id}`;
    const isLent = exc.direction === "lent";
    const statusLabel =
      exc.status === "repaid"
        ? "Repaid"
        : exc.status === "partially_repaid"
          ? "Partially Repaid"
          : "Pending";
    const statusTone: DerivedTimelineItem["statusTone"] =
      exc.status === "repaid" ? "repaid" : "pending";

    items.push({
      id: `tl-${exc.id}`,
      date: exc.date,
      sortPriority: 2,
      title: isLent
        ? `Lent ${formatINR(exc.originalAmount)} to ${exc.person}`
        : `Borrowed ${formatINR(exc.originalAmount)} from ${exc.person}`,
      subtitle:
        exc.remainingAmount === 0
          ? `Settled in full (${formatINR(exc.amountRepaid)} repaid)`
          : `${formatINR(exc.remainingAmount)} remaining${exc.amountRepaid > 0 ? ` (${formatINR(exc.amountRepaid)} repaid)` : ""}`,
      amount: exc.originalAmount,
      eventType: isLent ? "Money Lent" : "Money Borrowed",
      statusLabel,
      statusTone,
      relatedEntity: exc.person,
      recordId: exc.id,
      relationshipGroupId: groupKey,
      relationshipLabel: `${isLent ? "Loan to" : "Borrowed from"} ${exc.person}`,
      relationshipSummary:
        exc.remainingAmount === 0
          ? `Settled in full (${exc.repayments.length} repayment${exc.repayments.length === 1 ? "" : "s"})`
          : `${formatINR(exc.remainingAmount)} of ${formatINR(exc.originalAmount)} remaining`,
    });

    // Running balance for each chronological repayment
    const sortedRepayments = [...exc.repayments].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    let cumulativeRepaid = 0;

    for (const rep of sortedRepayments) {
      cumulativeRepaid += rep.amount;
      const remainingAfter = Math.max(0, exc.originalAmount - cumulativeRepaid);

      items.push({
        id: `tl-${rep.id}`,
        date: rep.date,
        sortPriority: 3,
        title: isLent
          ? `${exc.person} repaid ${formatINR(rep.amount)}`
          : `Repaid ${formatINR(rep.amount)} to ${exc.person}`,
        subtitle:
          remainingAfter === 0
            ? `Linked to ${formatShortDate(exc.date)} ${isLent ? "loan" : "borrowing"} · Settled in full`
            : `Linked to ${formatShortDate(exc.date)} ${isLent ? "loan" : "borrowing"} · ${formatINR(remainingAfter)} left`,
        amount: rep.amount,
        eventType: "Repayment",
        statusLabel: remainingAfter === 0 ? "Repaid" : "Partially Repaid",
        statusTone: remainingAfter === 0 ? "repaid" : "pending",
        relatedEntity: exc.person,
        recordId: rep.id,
        parentRecordId: exc.id,
        relationshipGroupId: groupKey,
        relationshipLabel: `${isLent ? "Loan to" : "Borrowed from"} ${exc.person}`,
        relationshipSummary:
          remainingAfter === 0
            ? "Settled in full"
            : `${formatINR(remainingAfter)} remaining after this repayment`,
      });
    }
  }

  // 5. Savings Goals & Contributions
  for (const goal of state.savingsGoals) {
    const groupKey = `savings:${goal.id}`;
    const sortedContribs = [...goal.contributions].sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    if (sortedContribs.length === 0) {
      items.push({
        id: `tl-${goal.id}`,
        date: state.referenceDate,
        sortPriority: 1,
        title: `Created savings goal: ${goal.name}`,
        subtitle: `Target ${formatINR(goal.targetAmount)} · ₹0 saved yet`,
        amount: goal.targetAmount,
        eventType: "Savings",
        statusLabel: "Active",
        statusTone: "upcoming",
        relatedEntity: goal.name,
        recordId: goal.id,
        relationshipGroupId: groupKey,
        relationshipLabel: `Savings Goal · ${goal.name}`,
        relationshipSummary: `Target ${formatINR(goal.targetAmount)}`,
      });
    } else {
      let runningSaved = 0;
      for (const con of sortedContribs) {
        runningSaved += con.amount;
        const pct = Math.min(
          100,
          Math.round((runningSaved / goal.targetAmount) * 100)
        );
        items.push({
          id: `tl-${con.id}`,
          date: con.date,
          sortPriority: 2,
          title: `Added ${formatINR(con.amount)} to ${goal.name} savings`,
          subtitle: `${con.note ? `${con.note} · ` : ""}Saved ${formatINR(runningSaved)} of ${formatINR(goal.targetAmount)} (${pct}%)`,
          amount: con.amount,
          eventType: "Savings",
          statusLabel: runningSaved >= goal.targetAmount ? "Completed" : "Saved",
          statusTone: "completed",
          relatedEntity: goal.name,
          recordId: con.id,
          parentRecordId: goal.id,
          relationshipGroupId: groupKey,
          relationshipLabel: `Savings Goal · ${goal.name}`,
          relationshipSummary: `${formatINR(goal.currentAmount)} of ${formatINR(goal.targetAmount)} (${Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))}%)`,
        });
      }
    }
  }

  return sortTimelineItems(items, "newest");
}

export function sortTimelineItems(
  items: DerivedTimelineItem[],
  order: "newest" | "oldest" = "newest"
): DerivedTimelineItem[] {
  return [...items].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) {
      return order === "newest" ? -cmp : cmp;
    }
    return order === "newest"
      ? b.sortPriority - a.sortPriority
      : a.sortPriority - b.sortPriority;
  });
}

export function filterFinancialTimeline(
  items: DerivedTimelineItem[],
  options: TimelineFilterOptions,
  referenceDate: string
): DerivedTimelineItem[] {
  const dateFilter = options.dateFilter ?? "all";
  const eventType = options.eventType ?? "All";
  const statusFilter = options.statusFilter ?? "all";
  const search = normalizeText(options.searchQuery ?? "");
  const sortOrder = options.sortOrder ?? "newest";

  const filtered = items.filter((item) => {
    // 1. Date / period filter
    if (dateFilter === "upcoming_future") {
      if (item.date <= referenceDate && item.statusTone !== "overdue") {
        return false;
      }
    } else if (
      dateFilter === "this_week" ||
      dateFilter === "this_month" ||
      dateFilter === "last_month"
    ) {
      const bounds = getPeriodBounds(dateFilter, referenceDate);
      if (bounds.monthPrefix) {
        if (!item.date.startsWith(bounds.monthPrefix)) return false;
      } else if (item.date < bounds.start || item.date > bounds.end) {
        return false;
      }
    } else if (dateFilter === "custom") {
      if (options.customStartDate && item.date < options.customStartDate) {
        return false;
      }
      if (options.customEndDate && item.date > options.customEndDate) {
        return false;
      }
    }

    // 2. Event category filter
    if (eventType !== "All" && item.eventType !== eventType) {
      return false;
    }

    // 3. Status filter
    if (statusFilter !== "all" && item.statusTone !== statusFilter) {
      return false;
    }

    // 4. Search query
    if (search) {
      const haystack = normalizeText(
        `${item.title} ${item.subtitle} ${item.relatedEntity ?? ""} ${item.relationshipLabel ?? ""}`
      );
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  return sortTimelineItems(filtered, sortOrder);
}

export function groupTimelineByRelationship(
  items: DerivedTimelineItem[],
  state: FinancialMemoryState
): RelationshipTimelineGroup[] {
  const groups: RelationshipTimelineGroup[] = [];
  const byGroupId = new Map<string, DerivedTimelineItem[]>();

  for (const item of items) {
    if (!item.relationshipGroupId) continue;
    const arr = byGroupId.get(item.relationshipGroupId) ?? [];
    arr.push(item);
    byGroupId.set(item.relationshipGroupId, arr);
  }

  for (const [groupId, groupItems] of byGroupId.entries()) {
    const chronological = sortTimelineItems(groupItems, "oldest");
    const latestDate = chronological[chronological.length - 1]?.date ?? state.referenceDate;

    if (groupId.startsWith("exchange:")) {
      const excId = groupId.slice("exchange:".length);
      const exc = state.exchanges.find((e) => e.id === excId);
      if (exc) {
        groups.push({
          groupId,
          title:
            exc.direction === "lent"
              ? `Money Lent to ${exc.person}`
              : `Money Borrowed from ${exc.person}`,
          category: exc.direction === "lent" ? "Receivable Chain" : "Payable Chain",
          summary:
            exc.remainingAmount === 0
              ? `Original ${formatINR(exc.originalAmount)} · Repaid ${formatINR(exc.amountRepaid)} · Settled in full`
              : `Original ${formatINR(exc.originalAmount)} · Repaid ${formatINR(exc.amountRepaid)} · ${formatINR(exc.remainingAmount)} remaining`,
          statusLabel:
            exc.status === "repaid"
              ? "Repaid"
              : exc.status === "partially_repaid"
                ? "Partially Repaid"
                : "Pending",
          statusTone: exc.status === "repaid" ? "repaid" : "pending",
          latestDate,
          items: chronological,
        });
      }
    } else if (groupId.startsWith("commitment:")) {
      const first = chronological[0];
      const latest = chronological[chronological.length - 1];
      const hasPaid = chronological.some((i) => i.statusLabel === "Paid");
      const hasOpen = chronological.some(
        (i) =>
          i.statusTone === "upcoming" || i.statusTone === "overdue"
      );

      groups.push({
        groupId,
        title: first?.relationshipLabel ?? "Commitment",
        category:
          chronological.length > 1
            ? "Recurring Obligation History"
            : "Commitment Lifecycle",
        summary: `${chronological.length} ${chronological.length === 1 ? "occurrence" : "occurrences"} · ${hasPaid ? "Includes settled cycle" : "Awaiting payment"}`,
        statusLabel: latest.statusLabel,
        statusTone: hasOpen ? latest.statusTone : "completed",
        latestDate,
        items: chronological,
      });
    } else if (groupId.startsWith("savings:")) {
      const goalId = groupId.slice("savings:".length);
      const goal = state.savingsGoals.find((g) => g.id === goalId);
      if (goal) {
        const pct = Math.min(
          100,
          Math.round((goal.currentAmount / goal.targetAmount) * 100)
        );
        groups.push({
          groupId,
          title: `Savings Goal: ${goal.name}`,
          category: "Savings Progress Chain",
          summary: `${formatINR(goal.currentAmount)} saved of ${formatINR(goal.targetAmount)} (${pct}%) across ${goal.contributions.length} contribution${goal.contributions.length === 1 ? "" : "s"}`,
          statusLabel: goal.status === "completed" ? "Completed" : `${pct}% Saved`,
          statusTone: "completed",
          latestDate,
          items: chronological,
        });
      }
    }
  }

  return groups.sort((a, b) => b.latestDate.localeCompare(a.latestDate));
}
