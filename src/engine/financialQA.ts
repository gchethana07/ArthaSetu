import {
  CommitmentRecord,
  ExchangeRecord,
  FinancialMemoryState,
  NavSectionId,
  TimePeriod,
} from "@/types/financial";
import { filterByPeriod, PERIOD_LABELS } from "@/data/sampleMemory";
import {
  calculateFinancialSummary,
  computeCommitmentStatus,
  normalizeText,
} from "@/engine/memoryEngine";
import { formatINR, formatShortDate } from "@/lib/format";

export interface QASupportingRecord {
  id: string;
  label: string;
  detail: string;
  amount: number;
  statusLabel: string;
  statusTone: "completed" | "pending" | "upcoming" | "overdue" | "repaid";
}

export interface ConnectedSummaryBreakdown {
  periodLabel: string;
  moneyReceived: number;
  moneySpent: number;
  moneyToBePaid: number;
  overdueAmount: number;
  moneyOwedToUser: number;
  moneyUserOwesOthers: number;
  savingsSaved: number;
  savingsTarget: number;
  savingsPercent: number;
}

export interface FinancialQAResult {
  kind: "answer" | "clarification";
  categoryLabel: string;
  headline: string;
  answer: string;
  notes?: string;
  records: QASupportingRecord[];
  summaryBreakdown?: ConnectedSummaryBreakdown;
  clarificationChips?: string[];
  recommendedSection?: NavSectionId;
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isFinancialQuestion(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();

  // Explicit write verbs that take priority unless phrased as a question
  if (/\?$/.test(trimmed)) return true;

  if (
    /^(how much|how many|what|which|who|when|do i owe|does .+ owe|did i spend|have i|give me a summary|give me summary|show summary|financial summary|summarize|summary of my|tell me about|any overdue|upcoming bills|upcoming payments)\b/i.test(
      lower
    )
  ) {
    return true;
  }

  return false;
}

function detectRequestedPeriod(
  lower: string
): { period?: TimePeriod; customWindow?: "today" | "yesterday" | "coming_week" | "all"; label: string } {
  if (/\btoday\b/.test(lower)) {
    return { customWindow: "today", label: "Today" };
  }
  if (/\byesterday\b/.test(lower)) {
    return { customWindow: "yesterday", label: "Yesterday" };
  }
  if (/\b(coming week|next week|next 7 days|upcoming week)\b/.test(lower)) {
    return { customWindow: "coming_week", label: "Coming 7 days" };
  }
  if (/\bthis week\b/.test(lower)) {
    return { period: "this_week", label: PERIOD_LABELS.this_week };
  }
  if (/\blast month\b|\bprevious month\b/.test(lower)) {
    return { period: "last_month", label: PERIOD_LABELS.last_month };
  }
  if (/\bthis month\b|\bcurrent month\b/.test(lower)) {
    return { period: "this_month", label: PERIOD_LABELS.this_month };
  }
  if (/\b(all time|overall|total|ever)\b/.test(lower)) {
    return { customWindow: "all", label: "All recorded" };
  }
  return { label: "Unspecified" };
}

function buildConnectedSummary(
  state: FinancialMemoryState,
  period: TimePeriod
): ConnectedSummaryBreakdown {
  const summary = calculateFinancialSummary(state, period);
  return {
    periodLabel: PERIOD_LABELS[period],
    moneyReceived: summary.periodIncomeTotal,
    moneySpent: summary.periodExpensesTotal,
    moneyToBePaid: summary.upcomingCommitmentsTotal,
    overdueAmount: summary.overdueCommitmentsTotal,
    moneyOwedToUser: summary.outstandingLentTotal,
    moneyUserOwesOthers: summary.outstandingBorrowedTotal,
    savingsSaved: summary.totalSavingsSaved,
    savingsTarget: summary.totalSavingsTarget,
    savingsPercent: summary.savingsProgressPercent,
  };
}

function formatCommitmentRecords(
  commitments: CommitmentRecord[],
  referenceDate: string
): QASupportingRecord[] {
  return commitments.map((c) => {
    const dynamicStatus = computeCommitmentStatus(
      c.dueDate,
      referenceDate,
      c.status
    );
    const statusLabel =
      dynamicStatus === "paid"
        ? "Paid"
        : dynamicStatus === "cancelled"
          ? "Cancelled"
          : dynamicStatus === "overdue"
            ? "Overdue"
            : dynamicStatus === "due_soon"
              ? "Due soon"
              : "Upcoming";

    const statusTone: QASupportingRecord["statusTone"] =
      dynamicStatus === "paid" || dynamicStatus === "cancelled"
        ? "completed"
        : dynamicStatus === "overdue"
          ? "overdue"
          : "upcoming";

    return {
      id: c.id,
      label: c.payee,
      detail: `Due ${c.dueLabel}${c.recurrence ? ` · ${c.recurrence}` : ""}`,
      amount: c.amount,
      statusLabel,
      statusTone,
    };
  });
}

function formatExchangeRecords(exchanges: ExchangeRecord[]): QASupportingRecord[] {
  return exchanges.map((e) => ({
    id: e.id,
    label:
      e.direction === "lent"
        ? `${e.person} (Owed to you)`
        : `${e.person} (You owe)`,
    detail: `Original ${formatINR(e.originalAmount)} on ${formatShortDate(e.date)} · Repaid ${formatINR(e.amountRepaid)}`,
    amount: e.remainingAmount > 0 ? e.remainingAmount : e.originalAmount,
    statusLabel:
      e.status === "repaid"
        ? "Repaid"
        : e.status === "partially_repaid"
          ? "Partially Repaid"
          : "Pending",
    statusTone: e.status === "repaid" ? "repaid" : "pending",
  }));
}

function extractPersonFromQuestion(
  rawText: string,
  state: FinancialMemoryState
): { matches: ExchangeRecord[]; queriedName?: string } {
  const lower = normalizeText(rawText);

  // Check exact/substring matches against known people in exchanges first
  const knownPeople = Array.from(
    new Set(state.exchanges.map((e) => e.person))
  );
  const directMatchedPeople = knownPeople.filter((person) => {
    const pNorm = normalizeText(person);
    const regex = new RegExp(`\\b${pNorm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    return regex.test(lower);
  });

  if (directMatchedPeople.length === 1) {
    const name = directMatchedPeople[0];
    return {
      queriedName: name,
      matches: state.exchanges.filter(
        (e) => normalizeText(e.person) === normalizeText(name)
      ),
    };
  }
  if (directMatchedPeople.length > 1) {
    return {
      queriedName: directMatchedPeople.join(" / "),
      matches: state.exchanges.filter((e) =>
        directMatchedPeople.some(
          (p) => normalizeText(p) === normalizeText(e.person)
        )
      ),
    };
  }

  // Try extracting an unknown person name from "does <Name> owe" / "owe <Name>" / "from <Name>" / "with <Name>"
  const nameMatch =
    rawText.match(/\bdoes\s+([A-Z][a-zA-Z]{1,24})\s+owe\b/i) ||
    rawText.match(/\bowe\s+([A-Z][a-zA-Z]{1,24})\b/i) ||
    rawText.match(/\b(?:about|with)\s+([A-Z][a-zA-Z]{1,24})\b/i);

  if (nameMatch) {
    const candidate = nameMatch[1];
    if (!/^(me|others|anyone|someone|people|money|this|that)$/i.test(candidate)) {
      return { queriedName: candidate, matches: [] };
    }
  }

  return { matches: [] };
}

export function answerFinancialQuestion(
  rawQuery: string,
  state: FinancialMemoryState
): FinancialQAResult {
  const query = rawQuery.trim();
  const lower = query.toLowerCase();

  if (!query || /^(how much\??|what\??|summary\??)$/i.test(query)) {
    return {
      kind: "clarification",
      categoryLabel: "Clarification Needed",
      headline: "What would you like me to check?",
      answer:
        "Your question is a bit broad. Choose one of the topics below or ask about a specific person, bill, or spending category.",
      records: [],
      clarificationChips: [
        "Give me a summary of my financial situation.",
        "How much have I spent this month?",
        "Which payments are coming up?",
        "Who still owes me money?",
      ],
    };
  }

  const periodInfo = detectRequestedPeriod(lower);

  // 1. Connected Financial Summary & Obligations Overview
  if (
    /\b(summary|summarize|financial situation|overall picture|obligations should i remember|remember|my finances)\b/i.test(
      lower
    )
  ) {
    const activePeriod: TimePeriod = periodInfo.period ?? "this_month";
    const breakdown = buildConnectedSummary(state, activePeriod);
    const openCommitments = state.commitments.filter((c) => {
      const s = computeCommitmentStatus(c.dueDate, state.referenceDate, c.status);
      return s === "upcoming" || s === "due_soon" || s === "overdue";
    });
    const openLent = state.exchanges.filter(
      (e) => e.direction === "lent" && e.remainingAmount > 0
    );
    const openBorrowed = state.exchanges.filter(
      (e) => e.direction === "borrowed" && e.remainingAmount > 0
    );

    const records: QASupportingRecord[] = [
      ...formatCommitmentRecords(openCommitments, state.referenceDate),
      ...formatExchangeRecords([...openLent, ...openBorrowed]),
    ];

    const isObligationsFocus = /\bobligations?\b/i.test(lower);

    return {
      kind: "answer",
      categoryLabel: isObligationsFocus
        ? "Financial Obligations to Remember"
        : "Connected Financial Summary",
      headline: isObligationsFocus
        ? `${openCommitments.length} upcoming/overdue bills & ${openBorrowed.length} repayment obligations`
        : `Financial Situation (${breakdown.periodLabel})`,
      answer: isObligationsFocus
        ? `You have ${formatINR(breakdown.moneyToBePaid)} in open bills (${openCommitments.length} commitments${breakdown.overdueAmount > 0 ? `, including ${formatINR(breakdown.overdueAmount)} overdue` : ""}) and ${formatINR(breakdown.moneyUserOwesOthers)} borrowed from others. Separately, ${formatINR(breakdown.moneyOwedToUser)} is owed back to you.`
        : `In ${breakdown.periodLabel.toLowerCase()}, you recorded ${formatINR(breakdown.moneyReceived)} in income and ${formatINR(breakdown.moneySpent)} in completed expenses. Separately, you have ${formatINR(breakdown.moneyToBePaid)} in upcoming/overdue commitments, ${formatINR(breakdown.moneyOwedToUser)} owed to you, ${formatINR(breakdown.moneyUserOwesOthers)} you owe others, and ${formatINR(breakdown.savingsSaved)} saved toward ${formatINR(breakdown.savingsTarget)} (${breakdown.savingsPercent}%).`,
      notes:
        "Cash flow (income & completed spending) is kept strictly separate from upcoming bills, receivables, payables, and savings.",
      records,
      summaryBreakdown: breakdown,
      recommendedSection: "memory",
    };
  }

  // 2. Overdue Bills
  if (/\boverdue\b/i.test(lower)) {
    const overdue = state.commitments
      .filter(
        (c) =>
          computeCommitmentStatus(c.dueDate, state.referenceDate, c.status) ===
          "overdue"
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    if (overdue.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Upcoming Commitments",
        headline: "No overdue bills",
        answer:
          "You have no overdue bills recorded right now. All past-due commitments are either settled or none exist.",
        records: [],
        recommendedSection: "commitments",
      };
    }

    const total = overdue.reduce((s, c) => s + c.amount, 0);
    return {
      kind: "answer",
      categoryLabel: "Overdue Bills",
      headline: `${overdue.length} overdue ${overdue.length === 1 ? "bill" : "bills"} totaling ${formatINR(total)}`,
      answer: `You have ${overdue.length} overdue ${overdue.length === 1 ? "commitment" : "commitments"} totaling ${formatINR(total)}: ${overdue.map((c) => `${c.payee} (${formatINR(c.amount)}, due ${formatShortDate(c.dueDate)})`).join("; ")}.`,
      notes: "Overdue bills are not treated as completed expenses until marked paid.",
      records: formatCommitmentRecords(overdue, state.referenceDate),
      recommendedSection: "commitments",
    };
  }

  // 3. Coming Week / This Week Payments Needed & Upcoming Commitments
  if (
    /\b(coming up|upcoming|need to pay|committed for|to pay this week|payments? are coming|what bills|which bills)\b/i.test(
      lower
    )
  ) {
    const open = state.commitments
      .filter((c) => {
        const s = computeCommitmentStatus(c.dueDate, state.referenceDate, c.status);
        return s === "upcoming" || s === "due_soon" || s === "overdue";
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    if (
      periodInfo.customWindow === "coming_week" ||
      periodInfo.period === "this_week"
    ) {
      const weekEnd = addDaysIso(state.referenceDate, 7);
      const dueInComingWeek = open.filter(
        (c) => c.dueDate >= state.referenceDate && c.dueDate <= weekEnd
      );
      const overdueBeforeToday = open.filter(
        (c) =>
          computeCommitmentStatus(c.dueDate, state.referenceDate, c.status) ===
          "overdue"
      );

      const weekTotal = dueInComingWeek.reduce((s, c) => s + c.amount, 0);
      const overdueTotal = overdueBeforeToday.reduce((s, c) => s + c.amount, 0);

      if (dueInComingWeek.length === 0 && overdueBeforeToday.length === 0) {
        return {
          kind: "answer",
          categoryLabel: "Commitments · Coming 7 Days",
          headline: "₹0 committed for the coming week",
          answer: `You have no upcoming or overdue bills scheduled between ${formatShortDate(state.referenceDate)} and ${formatShortDate(weekEnd)}.`,
          records: [],
          recommendedSection: "commitments",
        };
      }

      const parts: string[] = [];
      if (dueInComingWeek.length > 0) {
        parts.push(
          `${formatINR(weekTotal)} is scheduled in the coming 7 days (${formatShortDate(state.referenceDate)}–${formatShortDate(weekEnd)}): ${dueInComingWeek.map((c) => `${c.payee} ${formatINR(c.amount)} on ${formatShortDate(c.dueDate)}`).join(", ")}`
        );
      } else {
        parts.push(
          `No new bills are due in the coming 7 days (${formatShortDate(state.referenceDate)}–${formatShortDate(weekEnd)})`
        );
      }
      if (overdueBeforeToday.length > 0) {
        parts.push(
          `plus ${formatINR(overdueTotal)} already overdue (${overdueBeforeToday.map((c) => `${c.payee} ${formatINR(c.amount)}`).join(", ")})`
        );
      }

      return {
        kind: "answer",
        categoryLabel: "Commitments · Coming Week",
        headline: `${formatINR(weekTotal)} due in the coming 7 days${overdueTotal > 0 ? ` (+ ${formatINR(overdueTotal)} overdue)` : ""}`,
        answer: `${parts.join("; ")}. Total immediate + 7-day payable commitments: ${formatINR(weekTotal + overdueTotal)}.`,
        notes: "These are open commitments and have not been counted as completed expenses.",
        records: formatCommitmentRecords(
          [...overdueBeforeToday, ...dueInComingWeek],
          state.referenceDate
        ),
        recommendedSection: "commitments",
      };
    }

    if (open.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Upcoming Commitments",
        headline: "No upcoming payments recorded",
        answer: "You currently have no unpaid upcoming commitments.",
        records: [],
        recommendedSection: "commitments",
      };
    }

    const total = open.reduce((s, c) => s + c.amount, 0);
    return {
      kind: "answer",
      categoryLabel: "Upcoming Commitments",
      headline: `${open.length} open ${open.length === 1 ? "commitment" : "commitments"} totaling ${formatINR(total)}`,
      answer: `You have ${open.length} open payments totaling ${formatINR(total)}: ${open.map((c) => `${c.payee} (${formatINR(c.amount)}, ${c.dueLabel})`).join("; ")}.`,
      notes: "Upcoming commitments remain separate from completed expenses until marked paid.",
      records: formatCommitmentRecords(open, state.referenceDate),
      recommendedSection: "commitments",
    };
  }

  // 4. Recovered from Money Lent
  if (/\b(recovered|repaid to me|got back|returned to me)\b/i.test(lower)) {
    const lent = state.exchanges.filter((e) => e.direction === "lent");
    if (lent.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Lending Recovery",
        headline: "No lending records found",
        answer: "You haven't recorded any money lent to others yet.",
        records: [],
        recommendedSection: "exchanged",
      };
    }

    const totalLent = lent.reduce((s, e) => s + e.originalAmount, 0);
    const totalRecovered = lent.reduce((s, e) => s + e.amountRepaid, 0);
    const totalRemaining = lent.reduce((s, e) => s + e.remainingAmount, 0);

    const recoveredItems = lent.filter((e) => e.amountRepaid > 0);
    return {
      kind: "answer",
      categoryLabel: "Lending Recovery",
      headline: `${formatINR(totalRecovered)} recovered of ${formatINR(totalLent)} lent`,
      answer: `Out of ${formatINR(totalLent)} total lent across ${lent.length} ${lent.length === 1 ? "loan" : "loans"}, you have recovered ${formatINR(totalRecovered)}${recoveredItems.length > 0 ? ` (${recoveredItems.map((e) => `${e.person}: ${formatINR(e.amountRepaid)}`).join(", ")})` : ""}. ${formatINR(totalRemaining)} is still outstanding.`,
      notes: "Loan repayments reduce outstanding receivables and are never counted as income.",
      records: formatExchangeRecords(lent),
      recommendedSection: "exchanged",
    };
  }

  // 5. Person-specific Lending/Borrowing Balance ("How much does Ravi owe me?", "Tell me about Ravi")
  const personLookup = extractPersonFromQuestion(query, state);
  if (
    personLookup.queriedName &&
    /\b(owe|owes|lent|borrowed|loan|repaid|returned|balance|about)\b/i.test(
      lower
    )
  ) {
    const { queriedName, matches } = personLookup;
    if (matches.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Lending & Borrowing",
        headline: `No records found for ${queriedName}`,
        answer: `No lending or borrowing record has been recorded for ${queriedName}.`,
        records: [],
        recommendedSection: "exchanged",
      };
    }

    const openMatches = matches.filter((m) => m.remainingAmount > 0);
    const askingOwedToMe = /\bowes me\b/i.test(lower);
    const askingIOwe = /\bdo i owe\b/i.test(lower);

    if (askingOwedToMe) {
      const lentToPerson = matches.filter((m) => m.direction === "lent");
      if (lentToPerson.length === 0) {
        return {
          kind: "answer",
          categoryLabel: "Lending & Borrowing",
          headline: `${queriedName} owes you ₹0`,
          answer: `There is no record of money lent to ${queriedName}.`,
          records: formatExchangeRecords(matches),
          recommendedSection: "exchanged",
        };
      }
      const totalRemaining = lentToPerson.reduce(
        (s, m) => s + m.remainingAmount,
        0
      );
      return {
        kind: "answer",
        categoryLabel: "Lending & Borrowing",
        headline: `${queriedName} owes you ${formatINR(totalRemaining)}`,
        answer:
          totalRemaining === 0
            ? `${queriedName} does not owe you anything right now — the previous loan was repaid in full.`
            : `${queriedName} currently owes you ${formatINR(totalRemaining)} across ${lentToPerson.filter((l) => l.remainingAmount > 0).length} open ${lentToPerson.filter((l) => l.remainingAmount > 0).length === 1 ? "loan" : "loans"}.`,
        records: formatExchangeRecords(lentToPerson),
        recommendedSection: "exchanged",
      };
    }

    if (askingIOwe) {
      const borrowedFromPerson = matches.filter(
        (m) => m.direction === "borrowed"
      );
      const totalRemaining = borrowedFromPerson.reduce(
        (s, m) => s + m.remainingAmount,
        0
      );
      return {
        kind: "answer",
        categoryLabel: "Lending & Borrowing",
        headline: `You owe ${queriedName} ${formatINR(totalRemaining)}`,
        answer:
          borrowedFromPerson.length === 0
            ? `You have no recorded borrowings from ${queriedName}.`
            : `You still owe ${queriedName} ${formatINR(totalRemaining)}.`,
        records: formatExchangeRecords(borrowedFromPerson),
        recommendedSection: "exchanged",
      };
    }

    // Ambiguous question about a person with multiple records
    if (openMatches.length > 1) {
      const totalLent = openMatches
        .filter((m) => m.direction === "lent")
        .reduce((s, m) => s + m.remainingAmount, 0);
      const totalBorrowed = openMatches
        .filter((m) => m.direction === "borrowed")
        .reduce((s, m) => s + m.remainingAmount, 0);

      return {
        kind: "clarification",
        categoryLabel: "Lending & Borrowing",
        headline: `${queriedName} has ${openMatches.length} open records`,
        answer: `${queriedName} has multiple records (${formatINR(totalLent)} owed to you, ${formatINR(totalBorrowed)} you owe). Which direction would you like to check?`,
        records: formatExchangeRecords(openMatches),
        clarificationChips: [
          `How much does ${queriedName} owe me?`,
          `How much do I owe ${queriedName}?`,
        ],
        recommendedSection: "exchanged",
      };
    }

    const single = matches[0];
    return {
      kind: "answer",
      categoryLabel: "Lending & Borrowing",
      headline:
        single.direction === "lent"
          ? `${single.person} owes you ${formatINR(single.remainingAmount)}`
          : `You owe ${single.person} ${formatINR(single.remainingAmount)}`,
      answer:
        single.remainingAmount === 0
          ? `Your ${single.direction} record with ${single.person} (${formatINR(single.originalAmount)}) is fully settled.`
          : single.direction === "lent"
            ? `${single.person} still owes you ${formatINR(single.remainingAmount)} (from ${formatINR(single.originalAmount)} lent on ${formatShortDate(single.date)}, ${formatINR(single.amountRepaid)} repaid).`
            : `You still owe ${single.person} ${formatINR(single.remainingAmount)} (from ${formatINR(single.originalAmount)} borrowed on ${formatShortDate(single.date)}).`,
      records: formatExchangeRecords(matches),
      recommendedSection: "exchanged",
    };
  }

  // 6. Both Outstanding Lent & Borrowed
  if (
    /\blent\b/i.test(lower) &&
    /\bborrowed\b/i.test(lower)
  ) {
    const openLent = state.exchanges.filter(
      (e) => e.direction === "lent" && e.remainingAmount > 0
    );
    const openBorrowed = state.exchanges.filter(
      (e) => e.direction === "borrowed" && e.remainingAmount > 0
    );
    const lentTotal = openLent.reduce((s, e) => s + e.remainingAmount, 0);
    const borrowedTotal = openBorrowed.reduce(
      (s, e) => s + e.remainingAmount,
      0
    );

    return {
      kind: "answer",
      categoryLabel: "Money Lent & Borrowed",
      headline: `${formatINR(lentTotal)} owed to you · ${formatINR(borrowedTotal)} you owe`,
      answer: `People still owe you ${formatINR(lentTotal)} (${openLent.length > 0 ? openLent.map((e) => `${e.person} ${formatINR(e.remainingAmount)}`).join(", ") : "none"}), while you owe others ${formatINR(borrowedTotal)} (${openBorrowed.length > 0 ? openBorrowed.map((e) => `${e.person} ${formatINR(e.remainingAmount)}`).join(", ") : "none"}).`,
      notes: "Receivables and payables are reported separately so you can see every obligation clearly.",
      records: formatExchangeRecords([...openLent, ...openBorrowed]),
      recommendedSection: "exchanged",
    };
  }

  // 7. Who owes me money?
  if (
    /\b(who.+owes me|people owe me|money.+owed to me|receivable)\b/i.test(lower)
  ) {
    const openLent = state.exchanges.filter(
      (e) => e.direction === "lent" && e.remainingAmount > 0
    );
    if (openLent.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Money Lent (Receivables)",
        headline: "Nobody owes you money right now",
        answer: "You currently have no outstanding money lent to others.",
        records: [],
        recommendedSection: "exchanged",
      };
    }

    const total = openLent.reduce((s, e) => s + e.remainingAmount, 0);
    return {
      kind: "answer",
      categoryLabel: "Money Lent (Receivables)",
      headline: `${formatINR(total)} owed to you across ${openLent.length} ${openLent.length === 1 ? "record" : "records"}`,
      answer: `People still owe you ${formatINR(total)}: ${openLent.map((e) => `${e.person} owes ${formatINR(e.remainingAmount)}`).join("; ")}.`,
      records: formatExchangeRecords(openLent),
      recommendedSection: "exchanged",
    };
  }

  // 8. How much do I owe others?
  if (
    /\b(do i still owe|do i owe|owe others|who do i owe|money borrowed|payable)\b/i.test(
      lower
    )
  ) {
    const openBorrowed = state.exchanges.filter(
      (e) => e.direction === "borrowed" && e.remainingAmount > 0
    );
    if (openBorrowed.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Money Borrowed (Payables)",
        headline: "You owe ₹0 to others",
        answer: "You currently have no outstanding borrowed money to repay.",
        records: [],
        recommendedSection: "exchanged",
      };
    }

    const total = openBorrowed.reduce((s, e) => s + e.remainingAmount, 0);
    return {
      kind: "answer",
      categoryLabel: "Money Borrowed (Payables)",
      headline: `You still owe ${formatINR(total)}`,
      answer: `You still owe ${formatINR(total)} across ${openBorrowed.length} ${openBorrowed.length === 1 ? "record" : "records"}: ${openBorrowed.map((e) => `${formatINR(e.remainingAmount)} to ${e.person}`).join("; ")}.`,
      records: formatExchangeRecords(openBorrowed),
      recommendedSection: "exchanged",
    };
  }

  // 9. Savings Progress Queries
  if (/\b(save|saved|savings|goal|laptop)\b/i.test(lower)) {
    if (state.savingsGoals.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Savings Goals",
        headline: "No savings goals recorded",
        answer: "You haven't recorded any savings goals yet.",
        records: [],
        recommendedSection: "savings",
      };
    }

    const goalMatch = state.savingsGoals.find((g) =>
      lower.includes(normalizeText(g.name))
    );
    const targetGoals = goalMatch ? [goalMatch] : state.savingsGoals;
    const totalSaved = targetGoals.reduce((s, g) => s + g.currentAmount, 0);
    const totalTarget = targetGoals.reduce((s, g) => s + g.targetAmount, 0);
    const pct =
      totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

    return {
      kind: "answer",
      categoryLabel: "Savings Goals",
      headline: `${formatINR(totalSaved)} saved of ${formatINR(totalTarget)} (${pct}%)`,
      answer: targetGoals
        .map((g) => {
          const gPct = Math.min(
            100,
            Math.round((g.currentAmount / g.targetAmount) * 100)
          );
          return `${g.name}: ${formatINR(g.currentAmount)} saved toward ${formatINR(g.targetAmount)} (${gPct}%, ${formatINR(Math.max(0, g.targetAmount - g.currentAmount))} remaining)`;
        })
        .join(". "),
      records: targetGoals.map((g) => ({
        id: g.id,
        label: g.name,
        detail: `Target ${formatINR(g.targetAmount)} by ${formatShortDate(g.targetDate)}`,
        amount: g.currentAmount,
        statusLabel: `${Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100))}%`,
        statusTone: "completed",
      })),
      recommendedSection: "savings",
    };
  }

  // 10. Income Queries
  if (/\b(income|earned|received|salary|made)\b/i.test(lower)) {
    const activePeriod = periodInfo.period ?? "this_month";
    const matching =
      periodInfo.customWindow === "all"
        ? state.income
        : filterByPeriod(state.income, activePeriod, state.referenceDate);

    if (matching.length === 0) {
      return {
        kind: "answer",
        categoryLabel: "Income Recorded",
        headline: `No income recorded (${periodInfo.period ? PERIOD_LABELS[activePeriod] : PERIOD_LABELS.this_month})`,
        answer: `No income has been recorded for ${periodInfo.period ? PERIOD_LABELS[activePeriod].toLowerCase() : "this month"}.`,
        notes: "Borrowed money and loan repayments are never counted as income.",
        records: [],
        recommendedSection: "spent",
      };
    }

    const total = matching.reduce((s, i) => s + i.amount, 0);
    return {
      kind: "answer",
      categoryLabel: "Income Recorded",
      headline: `${formatINR(total)} received (${periodInfo.customWindow === "all" ? "All recorded" : PERIOD_LABELS[activePeriod]})`,
      answer: `You have recorded ${formatINR(total)} in income across ${matching.length} ${matching.length === 1 ? "entry" : "entries"} (${matching.map((i) => `${i.source}: ${formatINR(i.amount)}`).join(", ")}).`,
      notes: "Borrowed money and repayments from loans you gave are excluded.",
      records: matching.map((i) => ({
        id: i.id,
        label: i.source,
        detail: `${formatShortDate(i.date)} · ${i.description}`,
        amount: i.amount,
        statusLabel: "Received",
        statusTone: "completed",
      })),
      recommendedSection: "spent",
    };
  }

  // 11. Spending Queries (Biggest expenses, Category spending, Period spending)
  if (
    /\b(spend|spent|expenses?|spending|biggest|largest|top|cost)\b/i.test(lower)
  ) {
    // Filter expenses by requested time window if specified
    let scopedExpenses = state.expenses;
    let scopeLabel = "All recorded";

    if (periodInfo.customWindow === "today") {
      scopedExpenses = state.expenses.filter(
        (e) => e.date === state.referenceDate
      );
      scopeLabel = "Today";
    } else if (periodInfo.customWindow === "yesterday") {
      const y = addDaysIso(state.referenceDate, -1);
      scopedExpenses = state.expenses.filter((e) => e.date === y);
      scopeLabel = "Yesterday";
    } else if (periodInfo.period) {
      scopedExpenses = filterByPeriod(
        state.expenses,
        periodInfo.period,
        state.referenceDate
      );
      scopeLabel = PERIOD_LABELS[periodInfo.period];
    } else if (!/\b(biggest|largest|top|on )\b/i.test(lower)) {
      // Unspecified general spending question ("How much did I spend?")
      const thisMonth = filterByPeriod(
        state.expenses,
        "this_month",
        state.referenceDate
      );
      const thisMonthTotal = thisMonth.reduce((s, e) => s + e.amount, 0);
      const allTotal = state.expenses.reduce((s, e) => s + e.amount, 0);

      return {
        kind: "clarification",
        categoryLabel: "Spending",
        headline: `${formatINR(thisMonthTotal)} spent this month (${formatINR(allTotal)} total recorded)`,
        answer: `Which time period did you mean? You have spent ${formatINR(thisMonthTotal)} this month and ${formatINR(allTotal)} across all recorded expenses.`,
        notes: "Upcoming unpaid bills are not included in completed spending.",
        records: thisMonth.map((e) => ({
          id: e.id,
          label: e.category,
          detail: `${formatShortDate(e.date)} · ${e.description}`,
          amount: e.amount,
          statusLabel: "Completed",
          statusTone: "completed",
        })),
        clarificationChips: [
          "How much have I spent this week?",
          "How much have I spent this month?",
          "How much have I spent last month?",
          "What are my biggest expenses?",
        ],
        recommendedSection: "spent",
      };
    }

    // Biggest / top expenses
    if (/\b(biggest|largest|top|highest)\b/i.test(lower)) {
      const ranked = [...scopedExpenses].sort((a, b) => b.amount - a.amount);
      if (ranked.length === 0) {
        return {
          kind: "answer",
          categoryLabel: "Biggest Expenses",
          headline: `No expenses recorded (${scopeLabel})`,
          answer: `There are no completed expenses recorded for ${scopeLabel.toLowerCase()}.`,
          records: [],
          recommendedSection: "spent",
        };
      }
      const top = ranked.slice(0, 5);
      return {
        kind: "answer",
        categoryLabel: `Biggest Expenses (${scopeLabel})`,
        headline: `Top expense: ${top[0].category} (${formatINR(top[0].amount)})`,
        answer: `Your largest recorded expenses (${scopeLabel.toLowerCase()}) are: ${top.map((e, idx) => `${idx + 1}. ${e.category} — ${formatINR(e.amount)} (${formatShortDate(e.date)})`).join("; ")}.`,
        notes: "Includes completed expenses only; unpaid upcoming commitments are excluded.",
        records: top.map((e) => ({
          id: e.id,
          label: e.category,
          detail: `${formatShortDate(e.date)} · ${e.description}`,
          amount: e.amount,
          statusLabel: "Completed",
          statusTone: "completed",
        })),
        recommendedSection: "spent",
      };
    }

    // Category-specific spending ("How much did I spend on food?")
    const catMatch = query.match(
      /\b(?:on|for)\s+([A-Za-z][A-Za-z\s-]{1,28}?)(?:\s+(?:this|last|today|yesterday|ever|overall)|\?|$)/i
    );
    if (catMatch) {
      const rawTopic = catMatch[1].trim();
      const topicNorm = normalizeText(rawTopic);
      const matching = scopedExpenses.filter(
        (e) =>
          normalizeText(e.category).includes(topicNorm) ||
          normalizeText(e.description).includes(topicNorm) ||
          topicNorm.includes(normalizeText(e.category))
      );

      if (matching.length === 0) {
        return {
          kind: "answer",
          categoryLabel: "Category Spending",
          headline: `No expenses recorded for "${rawTopic}"`,
          answer: `You have not recorded any completed expenses for "${rawTopic}"${periodInfo.period ? ` in ${scopeLabel.toLowerCase()}` : ""}.`,
          records: [],
          recommendedSection: "spent",
        };
      }

      const total = matching.reduce((s, e) => s + e.amount, 0);
      return {
        kind: "answer",
        categoryLabel: `Spending · ${rawTopic}`,
        headline: `${formatINR(total)} spent on ${rawTopic}`,
        answer: `You spent ${formatINR(total)} on ${rawTopic} across ${matching.length} ${matching.length === 1 ? "expense" : "expenses"} (${matching.map((e) => `${formatINR(e.amount)} on ${formatShortDate(e.date)}`).join(", ")}).`,
        records: matching.map((e) => ({
          id: e.id,
          label: e.category,
          detail: `${formatShortDate(e.date)} · ${e.description}`,
          amount: e.amount,
          statusLabel: "Completed",
          statusTone: "completed",
        })),
        recommendedSection: "spent",
      };
    }

    // Total spending for period
    const total = scopedExpenses.reduce((s, e) => s + e.amount, 0);
    if (scopedExpenses.length === 0) {
      return {
        kind: "answer",
        categoryLabel: `Spending (${scopeLabel})`,
        headline: `₹0 spent (${scopeLabel})`,
        answer: `No completed expenses have been recorded for ${scopeLabel.toLowerCase()}.`,
        notes: "Unpaid upcoming bills are tracked separately and not counted here.",
        records: [],
        recommendedSection: "spent",
      };
    }

    return {
      kind: "answer",
      categoryLabel: `Spending (${scopeLabel})`,
      headline: `${formatINR(total)} spent (${scopeLabel})`,
      answer: `You spent ${formatINR(total)} in ${scopeLabel.toLowerCase()} across ${scopedExpenses.length} completed ${scopedExpenses.length === 1 ? "expense" : "expenses"}.`,
      notes: "Upcoming bills are excluded until they are marked paid.",
      records: scopedExpenses.map((e) => ({
        id: e.id,
        label: e.category,
        detail: `${formatShortDate(e.date)} · ${e.description}`,
        amount: e.amount,
        statusLabel: "Completed",
        statusTone: "completed",
      })),
      recommendedSection: "spent",
    };
  }

  // Fallback clarification for unrecognized questions
  return {
    kind: "clarification",
    categoryLabel: "Ask ArthaSetu",
    headline: "I'm not sure which financial record you're asking about",
    answer:
      "I calculate answers strictly from your stored records. Try asking about your spending, upcoming or overdue bills, who owes you money, what you owe others, or a full summary.",
    records: [],
    clarificationChips: [
      "Give me a summary of my financial situation.",
      "How much have I spent this month?",
      "What bills are overdue?",
      "How much does Ravi owe me?",
    ],
  };
}
