import {
  CommitmentRecord,
  CommitmentStatus,
  ExchangeRecord,
  ExpenseRecord,
  FinancialMemoryState,
  FinancialSummary,
  IncomeRecord,
  SavingsGoalRecord,
  TimePeriod,
  TimelineEvent,
} from "@/types/financial";
import { filterByPeriod } from "@/data/sampleMemory";
import { formatINR, formatShortDate } from "@/lib/format";

export type EngineErrorCode =
  | "VALIDATION_ERROR"
  | "DUPLICATE_RECORD"
  | "NOT_FOUND"
  | "ALREADY_PAID"
  | "CANCELLED"
  | "NO_MATCHING_RECORD"
  | "AMBIGUOUS_RECORD"
  | "EXCEEDS_REMAINING"
  | "MATCHING_COMMITMENT";

export type EngineResult =
  | {
      ok: true;
      state: FinancialMemoryState;
      message: string;
      createdRecordId?: string;
    }
  | {
      ok: false;
      code: EngineErrorCode;
      message: string;
      candidates?: ExchangeRecord[];
      matchingCommitments?: CommitmentRecord[];
    };

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(dateStr);
}

export function isValidPositiveAmount(amount: number): boolean {
  return typeof amount === "number" && Number.isFinite(amount) && amount > 0;
}

export function computeCommitmentStatus(
  dueDate: string,
  referenceDate: string,
  currentStatus?: CommitmentStatus
): CommitmentStatus {
  if (currentStatus === "paid" || currentStatus === "cancelled") {
    return currentStatus;
  }
  const dueMs = new Date(`${dueDate}T00:00:00Z`).getTime();
  const refMs = new Date(`${referenceDate}T00:00:00Z`).getTime();
  const diffDays = Math.round((dueMs - refMs) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "overdue";
  if (diffDays <= 7) return "due_soon";
  return "upcoming";
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonthsIso(isoDate: string, months: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) {
    d.setUTCDate(0);
  }
  return d.toISOString().slice(0, 10);
}

function prependTimeline(
  timeline: TimelineEvent[],
  event: TimelineEvent
): TimelineEvent[] {
  return [event, ...timeline].sort((a, b) => b.date.localeCompare(a.date));
}

export function findMatchingOpenCommitments(
  state: FinancialMemoryState,
  queryText: string
): CommitmentRecord[] {
  const q = normalizeText(queryText);
  if (!q) return [];
  const tokens = q
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !["bill", "paid", "payment", "pay", "for", "the"].includes(t));

  if (tokens.length === 0) return [];

  return state.commitments.filter((c) => {
    if (c.status === "paid" || c.status === "cancelled") return false;
    const payeeNorm = normalizeText(c.payee);
    return tokens.some((token) => payeeNorm.includes(token));
  });
}

export function recordExpense(
  state: FinancialMemoryState,
  input: {
    amount: number;
    category: string;
    date: string;
    description: string;
    notes?: string;
  },
  options?: {
    allowDuplicate?: boolean;
    skipCommitmentCheck?: boolean;
  }
): EngineResult {
  if (!isValidPositiveAmount(input.amount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Expense amount must be a positive number.",
    };
  }
  if (!isValidIsoDate(input.date)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid date (YYYY-MM-DD).",
    };
  }
  const category = input.category.trim();
  const description = input.description.trim();
  if (!category || !description) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Category and description are required for an expense.",
    };
  }

  // Relationship check: does this expense match an existing open commitment?
  if (!options?.skipCommitmentCheck) {
    const matches = findMatchingOpenCommitments(
      state,
      `${category} ${description}`
    );
    if (matches.length > 0) {
      return {
        ok: false,
        code: "MATCHING_COMMITMENT",
        matchingCommitments: matches,
        message: `This looks like a payment for an existing open commitment (${matches[0].payee}, ${formatINR(matches[0].amount)}). Mark that commitment as Paid instead to avoid creating an unrelated duplicate expense.`,
      };
    }
  }

  // Duplicate check
  if (!options?.allowDuplicate) {
    const duplicate = state.expenses.find(
      (e) =>
        e.amount === input.amount &&
        e.date === input.date &&
        normalizeText(e.category) === normalizeText(category) &&
        normalizeText(e.description) === normalizeText(description)
    );
    if (duplicate) {
      return {
        ok: false,
        code: "DUPLICATE_RECORD",
        message: `An identical expense (${category} · ${formatINR(input.amount)} on ${formatShortDate(input.date)}) is already recorded.`,
      };
    }
  }

  const newExpense: ExpenseRecord = {
    id: createId("exp"),
    amount: input.amount,
    category,
    date: input.date,
    description,
    status: "completed",
    notes: input.notes?.trim() || undefined,
  };

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: newExpense.date,
    title: `Spent ${formatINR(newExpense.amount)} on ${newExpense.category}`,
    subtitle: newExpense.description,
    amount: newExpense.amount,
    eventType: "Expense",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedRecordId: newExpense.id,
  };

  return {
    ok: true,
    createdRecordId: newExpense.id,
    message: `Saved expense: ${formatINR(newExpense.amount)} for ${newExpense.category}.`,
    state: {
      ...state,
      expenses: [newExpense, ...state.expenses],
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function recordIncome(
  state: FinancialMemoryState,
  input: {
    amount: number;
    source: string;
    date: string;
    description: string;
    notes?: string;
  },
  options?: { allowDuplicate?: boolean }
): EngineResult {
  if (!isValidPositiveAmount(input.amount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Income amount must be a positive number.",
    };
  }
  if (!isValidIsoDate(input.date)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid date (YYYY-MM-DD).",
    };
  }
  const source = input.source.trim();
  const description = input.description.trim();
  if (!source || !description) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Source and description are required for income.",
    };
  }

  if (!options?.allowDuplicate) {
    const duplicate = state.income.find(
      (i) =>
        i.amount === input.amount &&
        i.date === input.date &&
        normalizeText(i.source) === normalizeText(source) &&
        normalizeText(i.description) === normalizeText(description)
    );
    if (duplicate) {
      return {
        ok: false,
        code: "DUPLICATE_RECORD",
        message: `An identical income record (${source} · ${formatINR(input.amount)} on ${formatShortDate(input.date)}) already exists.`,
      };
    }
  }

  const newIncome: IncomeRecord = {
    id: createId("inc"),
    amount: input.amount,
    source,
    date: input.date,
    description,
    status: "completed",
    notes: input.notes?.trim() || undefined,
  };

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: newIncome.date,
    title: `Received ${formatINR(newIncome.amount)} from ${newIncome.source}`,
    subtitle: newIncome.description,
    amount: newIncome.amount,
    eventType: "Income",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedRecordId: newIncome.id,
  };

  return {
    ok: true,
    createdRecordId: newIncome.id,
    message: `Saved income: ${formatINR(newIncome.amount)} from ${newIncome.source}.`,
    state: {
      ...state,
      income: [newIncome, ...state.income],
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function createCommitment(
  state: FinancialMemoryState,
  input: {
    amount: number;
    payee: string;
    dueDate: string;
    dueLabel?: string;
    recurrence?: "Monthly" | "Weekly" | "One-time";
    notes?: string;
  }
): EngineResult {
  if (!isValidPositiveAmount(input.amount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Commitment amount must be a positive number.",
    };
  }
  if (!isValidIsoDate(input.dueDate)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid due date (YYYY-MM-DD).",
    };
  }
  const payee = input.payee.trim();
  if (!payee) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Payee or provider name is required.",
    };
  }

  const duplicate = state.commitments.find(
    (c) =>
      c.status !== "cancelled" &&
      normalizeText(c.payee) === normalizeText(payee) &&
      c.dueDate === input.dueDate &&
      c.amount === input.amount
  );
  if (duplicate) {
    return {
      ok: false,
      code: "DUPLICATE_RECORD",
      message: `A commitment for ${payee} (${formatINR(input.amount)} due ${formatShortDate(input.dueDate)}) already exists.`,
    };
  }

  const status = computeCommitmentStatus(input.dueDate, state.referenceDate);
  const recurrence = input.recurrence ?? "One-time";
  const commitment: CommitmentRecord = {
    id: createId("com"),
    amount: input.amount,
    payee,
    dueDate: input.dueDate,
    dueLabel: input.dueLabel?.trim() || formatShortDate(input.dueDate),
    status,
    recurrence,
    recurrenceGroupId:
      recurrence !== "One-time" ? createId("rec") : undefined,
    notes:
      input.notes?.trim() || "Upcoming obligation — not counted as spent yet",
  };

  const statusLabel =
    status === "overdue"
      ? "Overdue"
      : status === "due_soon"
        ? "Due soon"
        : "Upcoming";

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: state.referenceDate,
    title: `${commitment.payee} ${formatINR(commitment.amount)} marked as ${statusLabel.toLowerCase()}`,
    subtitle: `Due ${commitment.dueLabel} · Not counted as spent yet`,
    amount: commitment.amount,
    eventType: "Commitment",
    statusLabel,
    statusTone: status === "overdue" ? "overdue" : "upcoming",
    relatedEntity: commitment.payee,
    relatedRecordId: commitment.id,
  };

  return {
    ok: true,
    createdRecordId: commitment.id,
    message: `Added ${statusLabel.toLowerCase()} commitment: ${commitment.payee} (${formatINR(commitment.amount)}).`,
    state: {
      ...state,
      commitments: [commitment, ...state.commitments],
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function payCommitment(
  state: FinancialMemoryState,
  input: {
    commitmentId: string;
    paidDate: string;
    paidAmount?: number;
    scheduleNextOccurrence?: boolean;
  }
): EngineResult {
  const target = state.commitments.find((c) => c.id === input.commitmentId);
  if (!target) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Matching commitment record was not found.",
    };
  }
  if (target.status === "paid" || target.linkedExpenseId) {
    return {
      ok: false,
      code: "ALREADY_PAID",
      message: `${target.payee} is already marked as Paid. Blocked to prevent double-counting.`,
    };
  }
  if (target.status === "cancelled") {
    return {
      ok: false,
      code: "CANCELLED",
      message: `${target.payee} was cancelled and cannot be paid.`,
    };
  }
  if (!isValidIsoDate(input.paidDate)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid payment date (YYYY-MM-DD).",
    };
  }

  const settlementAmount = input.paidAmount ?? target.amount;
  if (!isValidPositiveAmount(settlementAmount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Payment amount must be greater than zero.",
    };
  }

  // Create exactly one linked ExpenseRecord for this settled commitment
  const linkedExpense: ExpenseRecord = {
    id: createId("exp"),
    amount: settlementAmount,
    category: "Bills & Obligations",
    date: input.paidDate,
    description: `Settled ${target.payee}`,
    status: "completed",
    linkedCommitmentId: target.id,
    notes: `Linked to commitment ${target.id}`,
  };

  let updatedCommitments = state.commitments.map((c) =>
    c.id === target.id
      ? {
          ...c,
          status: "paid" as const,
          paidDate: input.paidDate,
          linkedExpenseId: linkedExpense.id,
          notes: `Paid on ${formatShortDate(input.paidDate)}`,
        }
      : c
  );

  // Optional recurring next occurrence linked via recurrenceGroupId
  if (
    input.scheduleNextOccurrence &&
    target.recurrence &&
    target.recurrence !== "One-time"
  ) {
    const nextDueDate =
      target.recurrence === "Weekly"
        ? addDaysIso(target.dueDate, 7)
        : addMonthsIso(target.dueDate, 1);

    const groupId = target.recurrenceGroupId ?? createId("rec");
    const alreadyScheduled = updatedCommitments.some(
      (c) =>
        c.recurrenceGroupId === groupId &&
        c.dueDate === nextDueDate &&
        c.status !== "cancelled"
    );

    if (!alreadyScheduled) {
      const nextStatus = computeCommitmentStatus(
        nextDueDate,
        state.referenceDate
      );
      const nextOccurrence: CommitmentRecord = {
        id: createId("com"),
        amount: target.amount,
        payee: target.payee,
        dueDate: nextDueDate,
        dueLabel: formatShortDate(nextDueDate),
        status: nextStatus,
        recurrence: target.recurrence,
        recurrenceGroupId: groupId,
        notes: `Next ${target.recurrence.toLowerCase()} occurrence`,
      };
      updatedCommitments = [nextOccurrence, ...updatedCommitments];
    }
  }

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: input.paidDate,
    title: `Paid ${target.payee} (${formatINR(settlementAmount)})`,
    subtitle: "Commitment settled · Linked expense recorded once",
    amount: settlementAmount,
    eventType: "Commitment",
    statusLabel: "Paid",
    statusTone: "completed",
    relatedEntity: target.payee,
    relatedRecordId: target.id,
  };

  return {
    ok: true,
    createdRecordId: linkedExpense.id,
    message: `Marked ${target.payee} as Paid (${formatINR(settlementAmount)}) and linked settlement without double-counting.`,
    state: {
      ...state,
      commitments: updatedCommitments,
      expenses: [linkedExpense, ...state.expenses],
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function cancelCommitment(
  state: FinancialMemoryState,
  commitmentId: string
): EngineResult {
  const target = state.commitments.find((c) => c.id === commitmentId);
  if (!target) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Commitment record not found.",
    };
  }
  if (target.status === "paid") {
    return {
      ok: false,
      code: "ALREADY_PAID",
      message: `${target.payee} is already Paid and cannot be cancelled.`,
    };
  }
  if (target.status === "cancelled") {
    return {
      ok: false,
      code: "CANCELLED",
      message: `${target.payee} is already cancelled.`,
    };
  }

  const updatedCommitments = state.commitments.map((c) =>
    c.id === commitmentId
      ? { ...c, status: "cancelled" as const, notes: "Cancelled by user" }
      : c
  );

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: state.referenceDate,
    title: `Cancelled commitment: ${target.payee}`,
    subtitle: `${formatINR(target.amount)} removed from upcoming obligations`,
    amount: target.amount,
    eventType: "Commitment",
    statusLabel: "Cancelled",
    statusTone: "completed",
    relatedEntity: target.payee,
    relatedRecordId: target.id,
  };

  return {
    ok: true,
    message: `Cancelled ${target.payee}.`,
    state: {
      ...state,
      commitments: updatedCommitments,
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function recordExchange(
  state: FinancialMemoryState,
  input: {
    direction: "lent" | "borrowed";
    person: string;
    amount: number;
    date: string;
    note?: string;
  },
  options?: { allowDuplicate?: boolean }
): EngineResult {
  if (!isValidPositiveAmount(input.amount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Amount must be a positive number.",
    };
  }
  if (!isValidIsoDate(input.date)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid date (YYYY-MM-DD).",
    };
  }
  const person = input.person.trim();
  if (!person) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Person name is required.",
    };
  }

  if (!options?.allowDuplicate) {
    const duplicate = state.exchanges.find(
      (e) =>
        e.direction === input.direction &&
        normalizeText(e.person) === normalizeText(person) &&
        e.originalAmount === input.amount &&
        e.date === input.date
    );
    if (duplicate) {
      return {
        ok: false,
        code: "DUPLICATE_RECORD",
        message: `An identical ${input.direction} record with ${person} (${formatINR(input.amount)} on ${formatShortDate(input.date)}) already exists.`,
      };
    }
  }

  const exchange: ExchangeRecord = {
    id: createId("exc"),
    direction: input.direction,
    person,
    originalAmount: input.amount,
    amountRepaid: 0,
    remainingAmount: input.amount,
    date: input.date,
    status: "pending",
    repayments: [],
    note: input.note?.trim() || undefined,
  };

  const title =
    input.direction === "lent"
      ? `Lent ${formatINR(exchange.originalAmount)} to ${exchange.person}`
      : `Borrowed ${formatINR(exchange.originalAmount)} from ${exchange.person}`;

  const subtitle =
    input.direction === "lent"
      ? `Receivable created · ${formatINR(exchange.remainingAmount)} remaining`
      : `Payable recorded (not counted as income) · ${formatINR(exchange.remainingAmount)} remaining`;

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: exchange.date,
    title,
    subtitle,
    amount: exchange.originalAmount,
    eventType: input.direction === "lent" ? "Money Lent" : "Money Borrowed",
    statusLabel: "Pending",
    statusTone: "pending",
    relatedEntity: exchange.person,
    relatedRecordId: exchange.id,
  };

  return {
    ok: true,
    createdRecordId: exchange.id,
    message: title,
    state: {
      ...state,
      exchanges: [exchange, ...state.exchanges],
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function findOpenExchangesForPerson(
  state: FinancialMemoryState,
  person: string,
  direction?: "lent" | "borrowed"
): ExchangeRecord[] {
  const norm = normalizeText(person);
  if (!norm) return [];
  return state.exchanges.filter(
    (e) =>
      e.remainingAmount > 0 &&
      (!direction || e.direction === direction) &&
      (normalizeText(e.person) === norm ||
        normalizeText(e.person).includes(norm))
  );
}

export function recordRepayment(
  state: FinancialMemoryState,
  input: {
    person?: string;
    exchangeId?: string;
    direction?: "lent" | "borrowed";
    amount: number;
    date: string;
    note?: string;
  }
): EngineResult {
  if (!isValidPositiveAmount(input.amount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Repayment amount must be a positive number.",
    };
  }
  if (!isValidIsoDate(input.date)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid repayment date (YYYY-MM-DD).",
    };
  }

  let target: ExchangeRecord | undefined;

  if (input.exchangeId) {
    target = state.exchanges.find((e) => e.id === input.exchangeId);
    if (!target) {
      return {
        ok: false,
        code: "NOT_FOUND",
        message: "Selected loan or borrowing record was not found.",
      };
    }
    if (target.remainingAmount <= 0) {
      return {
        ok: false,
        code: "ALREADY_PAID",
        message: `The record with ${target.person} is already fully repaid.`,
      };
    }
  } else {
    const person = input.person?.trim() || "";
    if (!person) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please specify who made or received the repayment.",
      };
    }
    const candidates = findOpenExchangesForPerson(
      state,
      person,
      input.direction
    );
    if (candidates.length === 0) {
      return {
        ok: false,
        code: "NO_MATCHING_RECORD",
        message: `No outstanding loan or borrowing record found for ${person}.`,
      };
    }
    if (candidates.length > 1) {
      return {
        ok: false,
        code: "AMBIGUOUS_RECORD",
        candidates,
        message: `${person} has ${candidates.length} open records. Please select which one this repayment belongs to.`,
      };
    }
    target = candidates[0];
  }

  if (input.amount > target.remainingAmount) {
    return {
      ok: false,
      code: "EXCEEDS_REMAINING",
      message: `Repayment (${formatINR(input.amount)}) exceeds the remaining balance with ${target.person} (${formatINR(target.remainingAmount)}).`,
    };
  }

  const repaymentEntry = {
    id: createId("rep"),
    exchangeId: target.id,
    amount: input.amount,
    date: input.date,
    note: input.note?.trim() || undefined,
  };

  const nextRepayments = [...target.repayments, repaymentEntry];
  const nextRepaid = nextRepayments.reduce((sum, r) => sum + r.amount, 0);
  const nextRemaining = Math.max(0, target.originalAmount - nextRepaid);
  const nextStatus: ExchangeRecord["status"] =
    nextRemaining === 0 ? "repaid" : "partially_repaid";

  const updatedExchanges = state.exchanges.map((e) =>
    e.id === target!.id
      ? {
          ...e,
          repayments: nextRepayments,
          amountRepaid: nextRepaid,
          remainingAmount: nextRemaining,
          status: nextStatus,
        }
      : e
  );

  const title =
    target.direction === "lent"
      ? `${target.person} repaid ${formatINR(input.amount)}`
      : `Repaid ${formatINR(input.amount)} to ${target.person}`;

  const subtitle =
    nextRemaining === 0
      ? `Linked to ${formatShortDate(target.date)} record · Settled in full`
      : `Linked to ${formatShortDate(target.date)} record · ${formatINR(nextRemaining)} remaining`;

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: input.date,
    title,
    subtitle,
    amount: input.amount,
    eventType: "Repayment",
    statusLabel: nextRemaining === 0 ? "Repaid" : "Partially Repaid",
    statusTone: nextRemaining === 0 ? "repaid" : "pending",
    relatedEntity: target.person,
    relatedRecordId: target.id,
  };

  return {
    ok: true,
    createdRecordId: repaymentEntry.id,
    message:
      nextRemaining === 0
        ? `${title}. Balance with ${target.person} is now settled in full.`
        : `${title}. Remaining balance with ${target.person}: ${formatINR(nextRemaining)}.`,
    state: {
      ...state,
      exchanges: updatedExchanges,
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function createSavingsGoal(
  state: FinancialMemoryState,
  input: {
    name: string;
    targetAmount: number;
    initialAmount?: number;
    targetDate: string;
  }
): EngineResult {
  const name = input.name.trim();
  if (!name) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Savings goal name is required.",
    };
  }
  if (!isValidPositiveAmount(input.targetAmount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Target amount must be a positive number.",
    };
  }
  const initialAmount = input.initialAmount ?? 0;
  if (
    typeof initialAmount !== "number" ||
    !Number.isFinite(initialAmount) ||
    initialAmount < 0
  ) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Initial saved amount cannot be negative.",
    };
  }
  if (!isValidIsoDate(input.targetDate)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid target date (YYYY-MM-DD).",
    };
  }

  const existing = state.savingsGoals.find(
    (g) => normalizeText(g.name) === normalizeText(name)
  );
  if (existing) {
    return {
      ok: false,
      code: "DUPLICATE_RECORD",
      message: `A savings goal named "${existing.name}" already exists. Add a contribution to it instead.`,
    };
  }

  const goalId = createId("sav");
  const contributions =
    initialAmount > 0
      ? [
          {
            id: createId("con"),
            goalId,
            amount: initialAmount,
            date: state.referenceDate,
            note: "Initial savings set aside",
          },
        ]
      : [];

  const goal: SavingsGoalRecord = {
    id: goalId,
    name,
    targetAmount: input.targetAmount,
    currentAmount: initialAmount,
    targetDate: input.targetDate,
    status: initialAmount >= input.targetAmount ? "completed" : "active",
    contributions,
  };

  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: state.referenceDate,
    title: `Created savings goal: ${goal.name} (${formatINR(goal.targetAmount)})`,
    subtitle:
      initialAmount > 0
        ? `Starting with ${formatINR(initialAmount)}`
        : "Goal created",
    amount: initialAmount > 0 ? initialAmount : goal.targetAmount,
    eventType: "Savings",
    statusLabel: goal.status === "completed" ? "Completed" : "Active",
    statusTone: "completed",
    relatedEntity: goal.name,
    relatedRecordId: goal.id,
  };

  return {
    ok: true,
    createdRecordId: goal.id,
    message: `Created savings goal "${goal.name}" with target ${formatINR(goal.targetAmount)}.`,
    state: {
      ...state,
      savingsGoals: [goal, ...state.savingsGoals],
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function addSavingsContribution(
  state: FinancialMemoryState,
  input: {
    goalId: string;
    amount: number;
    date: string;
    note?: string;
  }
): EngineResult {
  const goal = state.savingsGoals.find((g) => g.id === input.goalId);
  if (!goal) {
    return {
      ok: false,
      code: "NOT_FOUND",
      message: "Savings goal not found.",
    };
  }
  if (!isValidPositiveAmount(input.amount)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Contribution amount must be a positive number.",
    };
  }
  if (!isValidIsoDate(input.date)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Please provide a valid date (YYYY-MM-DD).",
    };
  }

  const contribution = {
    id: createId("con"),
    goalId: goal.id,
    amount: input.amount,
    date: input.date,
    note: input.note?.trim() || undefined,
  };

  const updatedContributions = [...goal.contributions, contribution];
  const nextCurrent = updatedContributions.reduce(
    (sum, c) => sum + c.amount,
    0
  );
  const nextStatus: SavingsGoalRecord["status"] =
    nextCurrent >= goal.targetAmount ? "completed" : "active";

  const updatedGoals = state.savingsGoals.map((g) =>
    g.id === goal.id
      ? {
          ...g,
          contributions: updatedContributions,
          currentAmount: nextCurrent,
          status: nextStatus,
        }
      : g
  );

  const pct = Math.min(100, Math.round((nextCurrent / goal.targetAmount) * 100));
  const timelineEvent: TimelineEvent = {
    id: createId("tl"),
    date: input.date,
    title: `Added ${formatINR(input.amount)} to ${goal.name} savings goal`,
    subtitle: `Total saved: ${formatINR(nextCurrent)} of ${formatINR(goal.targetAmount)} (${pct}%)`,
    amount: input.amount,
    eventType: "Savings",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedEntity: goal.name,
    relatedRecordId: goal.id,
  };

  return {
    ok: true,
    createdRecordId: contribution.id,
    message: `Added ${formatINR(input.amount)} to ${goal.name} (${pct}% of target).`,
    state: {
      ...state,
      savingsGoals: updatedGoals,
      timeline: prependTimeline(state.timeline, timelineEvent),
    },
  };
}

export function calculateFinancialSummary(
  state: FinancialMemoryState,
  period: TimePeriod
): FinancialSummary {
  const periodExpenses = filterByPeriod(
    state.expenses,
    period,
    state.referenceDate
  );
  const periodIncome = filterByPeriod(
    state.income,
    period,
    state.referenceDate
  );

  const openCommitments = state.commitments.filter(
    (c) => c.status === "upcoming" || c.status === "due_soon" || c.status === "overdue"
  );
  const overdueCommitments = openCommitments.filter(
    (c) => c.status === "overdue"
  );

  const lentRecords = state.exchanges.filter((e) => e.direction === "lent");
  const borrowedRecords = state.exchanges.filter(
    (e) => e.direction === "borrowed"
  );

  const totalSavingsSaved = state.savingsGoals.reduce(
    (sum, g) => sum + g.currentAmount,
    0
  );
  const totalSavingsTarget = state.savingsGoals.reduce(
    (sum, g) => sum + g.targetAmount,
    0
  );

  return {
    periodExpensesTotal: periodExpenses.reduce((sum, e) => sum + e.amount, 0),
    periodIncomeTotal: periodIncome.reduce((sum, i) => sum + i.amount, 0),
    allExpensesTotal: state.expenses.reduce((sum, e) => sum + e.amount, 0),
    allIncomeTotal: state.income.reduce((sum, i) => sum + i.amount, 0),
    upcomingCommitmentsTotal: openCommitments.reduce(
      (sum, c) => sum + c.amount,
      0
    ),
    openCommitmentsCount: openCommitments.length,
    overdueCommitmentsTotal: overdueCommitments.reduce(
      (sum, c) => sum + c.amount,
      0
    ),
    overdueCommitmentsCount: overdueCommitments.length,
    outstandingLentTotal: lentRecords.reduce(
      (sum, e) => sum + e.remainingAmount,
      0
    ),
    totalRecoveredFromLent: lentRecords.reduce(
      (sum, e) => sum + e.amountRepaid,
      0
    ),
    outstandingBorrowedTotal: borrowedRecords.reduce(
      (sum, e) => sum + e.remainingAmount,
      0
    ),
    totalRepaidOnBorrowed: borrowedRecords.reduce(
      (sum, e) => sum + e.amountRepaid,
      0
    ),
    totalSavingsSaved,
    totalSavingsTarget,
    savingsProgressPercent:
      totalSavingsTarget > 0
        ? Math.min(
            100,
            Math.round((totalSavingsSaved / totalSavingsTarget) * 100)
          )
        : 0,
  };
}

export interface IntegrityReport {
  valid: boolean;
  issues: string[];
}

export function verifyMemoryIntegrity(
  state: FinancialMemoryState
): IntegrityReport {
  const issues: string[] = [];

  // 1. Check no commitment is linked to multiple expenses
  const linkedCommitmentIds = state.expenses
    .map((e) => e.linkedCommitmentId)
    .filter((id): id is string => Boolean(id));
  if (new Set(linkedCommitmentIds).size !== linkedCommitmentIds.length) {
    issues.push("Duplicate expense linked to the same commitment.");
  }

  // 2. Check every linked expense points to a commitment marked paid
  for (const exp of state.expenses) {
    if (exp.linkedCommitmentId) {
      const c = state.commitments.find(
        (item) => item.id === exp.linkedCommitmentId
      );
      if (!c) {
        issues.push(`Expense ${exp.id} references missing commitment.`);
      } else if (c.status !== "paid") {
        issues.push(`Commitment ${c.id} has linked expense but is not Paid.`);
      }
    }
  }

  // 3. Check exchange balance invariants
  for (const exc of state.exchanges) {
    const sumRepaid = exc.repayments.reduce((s, r) => s + r.amount, 0);
    if (sumRepaid !== exc.amountRepaid) {
      issues.push(`Exchange ${exc.id} amountRepaid mismatch.`);
    }
    if (exc.originalAmount - sumRepaid !== exc.remainingAmount) {
      issues.push(`Exchange ${exc.id} remainingAmount mismatch.`);
    }
    if (exc.remainingAmount < 0) {
      issues.push(`Exchange ${exc.id} has negative remainingAmount.`);
    }
  }

  // 4. Check savings goals sum invariants
  for (const goal of state.savingsGoals) {
    const sumContrib = goal.contributions.reduce((s, c) => s + c.amount, 0);
    if (sumContrib !== goal.currentAmount) {
      issues.push(`Savings goal ${goal.id} currentAmount mismatch.`);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
