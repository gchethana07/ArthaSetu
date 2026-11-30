import {
  CommitmentRecord,
  ExchangeRecord,
  ExpenseRecord,
  FinancialMemoryState,
  IncomeRecord,
  SavingsGoalRecord,
  TimePeriod,
  TimelineEvent,
  UserPreferences,
} from "@/types/financial";

export const DEFAULT_REFERENCE_DATE = "2026-11-29";

export const DEMO_PREFERENCES: UserPreferences = {
  displayName: "Aarav (Demo Profile)",
  mode: "demo",
  preferredLanguage: "English",
  alwaysConfirmBeforeSaving: true,
  voicePromptSuggestions: true,
};

export const INITIAL_EXPENSES: ExpenseRecord[] = [
  {
    id: "exp-1",
    amount: 300,
    category: "Groceries",
    date: "2026-11-29",
    description: "Fresh vegetables and daily groceries",
    status: "completed",
    notes: "Local kirana store",
  },
  {
    id: "exp-2",
    amount: 150,
    category: "Transport",
    date: "2026-11-27",
    description: "Metro & auto commute",
    status: "completed",
  },
  {
    id: "exp-3",
    amount: 250,
    category: "Food",
    date: "2026-11-25",
    description: "Lunch tiffin",
    status: "completed",
  },
  {
    id: "exp-4",
    amount: 1200,
    category: "Groceries",
    date: "2026-10-18",
    description: "Monthly staples & rice",
    status: "completed",
  },
  {
    id: "exp-5",
    amount: 450,
    category: "Utilities",
    date: "2026-10-12",
    description: "Prepaid mobile recharge",
    status: "completed",
  },
];

export const INITIAL_INCOME: IncomeRecord[] = [
  {
    id: "inc-1",
    amount: 5000,
    source: "Part-time work",
    date: "2026-11-24",
    description: "Part-time tutoring & design support",
    status: "completed",
  },
  {
    id: "inc-2",
    amount: 4500,
    source: "Part-time work",
    date: "2026-10-25",
    description: "Part-time work payout",
    status: "completed",
  },
];

export const INITIAL_COMMITMENTS: CommitmentRecord[] = [
  {
    id: "com-1",
    amount: 1500,
    payee: "Electricity Board (TSSPDCL)",
    dueDate: "2026-12-04",
    dueLabel: "Next Friday · Dec 4",
    status: "due_soon",
    recurrence: "Monthly",
    recurrenceGroupId: "rec-electricity",
    notes: "Not yet paid — not counted as spent",
  },
  {
    id: "com-2",
    amount: 8000,
    payee: "House Rent",
    dueDate: "2026-12-05",
    dueLabel: "Next month · Dec 5",
    status: "upcoming",
    recurrence: "Monthly",
    recurrenceGroupId: "rec-rent",
    notes: "Monthly rent obligation",
  },
  {
    id: "com-3",
    amount: 450,
    payee: "Community Water Maintenance",
    dueDate: "2026-11-24",
    dueLabel: "Nov 24 (5 days past due)",
    status: "overdue",
    recurrence: "Monthly",
    recurrenceGroupId: "rec-water",
    notes: "Pending payment — check before double-paying",
  },
  {
    id: "com-4",
    amount: 299,
    payee: "Mobile Plan",
    dueDate: "2026-11-18",
    dueLabel: "Nov 18",
    status: "paid",
    paidDate: "2026-11-18",
    recurrence: "Monthly",
    recurrenceGroupId: "rec-mobile",
    notes: "Settled on Nov 18",
  },
];

export const INITIAL_EXCHANGES: ExchangeRecord[] = [
  {
    id: "exc-1",
    direction: "lent",
    person: "Ravi",
    originalAmount: 2000,
    amountRepaid: 0,
    remainingAmount: 2000,
    date: "2026-11-28",
    status: "pending",
    repayments: [],
    note: "Informal loan — awaiting repayment",
  },
  {
    id: "exc-2",
    direction: "borrowed",
    person: "Priya",
    originalAmount: 3000,
    amountRepaid: 0,
    remainingAmount: 3000,
    date: "2026-11-22",
    status: "pending",
    repayments: [],
    note: "To be returned after next payout",
  },
  {
    id: "exc-3",
    direction: "lent",
    person: "Kiran",
    originalAmount: 800,
    amountRepaid: 800,
    remainingAmount: 0,
    date: "2026-11-10",
    status: "repaid",
    repayments: [
      {
        id: "rep-1",
        exchangeId: "exc-3",
        amount: 800,
        date: "2026-11-19",
        note: "Returned in full via UPI",
      },
    ],
    note: "Settled in full",
  },
];

export const INITIAL_SAVINGS_GOALS: SavingsGoalRecord[] = [
  {
    id: "sav-1",
    name: "Laptop",
    targetAmount: 20000,
    currentAmount: 5000,
    targetDate: "2027-03-31",
    status: "active",
    contributions: [
      {
        id: "con-1",
        goalId: "sav-1",
        amount: 3000,
        date: "2026-10-28",
        note: "Initial savings set aside",
      },
      {
        id: "con-2",
        goalId: "sav-1",
        amount: 2000,
        date: "2026-11-24",
        note: "Added from part-time income",
      },
    ],
  },
];

export const INITIAL_TIMELINE: TimelineEvent[] = [
  {
    id: "tl-1",
    date: "2026-11-29",
    title: "Spent ₹300 on Groceries",
    subtitle: "Fresh vegetables and daily groceries",
    amount: 300,
    eventType: "Expense",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedRecordId: "exp-1",
  },
  {
    id: "tl-2",
    date: "2026-11-28",
    title: "Lent ₹2,000 to Ravi",
    subtitle: "Receivable created · ₹2,000 remaining",
    amount: 2000,
    eventType: "Money Lent",
    statusLabel: "Pending",
    statusTone: "pending",
    relatedEntity: "Ravi",
    relatedRecordId: "exc-1",
  },
  {
    id: "tl-3",
    date: "2026-11-28",
    title: "Electricity bill ₹1,500 due next Friday",
    subtitle: "Electricity Board (TSSPDCL) · Not counted as spent yet",
    amount: 1500,
    eventType: "Commitment",
    statusLabel: "Upcoming",
    statusTone: "upcoming",
    relatedEntity: "Electricity Board",
    relatedRecordId: "com-1",
  },
  {
    id: "tl-4",
    date: "2026-11-27",
    title: "Spent ₹150 on Transport",
    subtitle: "Metro & auto commute",
    amount: 150,
    eventType: "Expense",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedRecordId: "exp-2",
  },
  {
    id: "tl-5",
    date: "2026-11-25",
    title: "Spent ₹250 on Food",
    subtitle: "Lunch tiffin",
    amount: 250,
    eventType: "Expense",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedRecordId: "exp-3",
  },
  {
    id: "tl-6",
    date: "2026-11-24",
    title: "Community Water Maintenance ₹450",
    subtitle: "Past due date (Nov 24) · Requires settlement",
    amount: 450,
    eventType: "Commitment",
    statusLabel: "Overdue",
    statusTone: "overdue",
    relatedEntity: "Community Water Maintenance",
    relatedRecordId: "com-3",
  },
  {
    id: "tl-7",
    date: "2026-11-24",
    title: "Received ₹5,000 from Part-time work",
    subtitle: "Part-time tutoring & design support",
    amount: 5000,
    eventType: "Income",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedRecordId: "inc-1",
  },
  {
    id: "tl-8",
    date: "2026-11-24",
    title: "Added ₹2,000 to Laptop savings goal",
    subtitle: "Total saved: ₹5,000 of ₹20,000 (25%)",
    amount: 2000,
    eventType: "Savings",
    statusLabel: "Completed",
    statusTone: "completed",
    relatedEntity: "Laptop",
    relatedRecordId: "sav-1",
  },
  {
    id: "tl-9",
    date: "2026-11-22",
    title: "Borrowed ₹3,000 from Priya",
    subtitle: "Payable recorded · ₹3,000 remaining",
    amount: 3000,
    eventType: "Money Borrowed",
    statusLabel: "Pending",
    statusTone: "pending",
    relatedEntity: "Priya",
    relatedRecordId: "exc-2",
  },
  {
    id: "tl-10",
    date: "2026-11-19",
    title: "Kiran repaid ₹800",
    subtitle: "Linked to Nov 10 loan · Settled in full",
    amount: 800,
    eventType: "Repayment",
    statusLabel: "Repaid",
    statusTone: "repaid",
    relatedEntity: "Kiran",
    relatedRecordId: "exc-3",
  },
];

export function createInitialMemoryState(): FinancialMemoryState {
  return {
    referenceDate: DEFAULT_REFERENCE_DATE,
    expenses: structuredClone(INITIAL_EXPENSES),
    income: structuredClone(INITIAL_INCOME),
    commitments: structuredClone(INITIAL_COMMITMENTS),
    exchanges: structuredClone(INITIAL_EXCHANGES),
    savingsGoals: structuredClone(INITIAL_SAVINGS_GOALS),
    timeline: structuredClone(INITIAL_TIMELINE),
  };
}

export function getPeriodBounds(
  period: TimePeriod,
  referenceDate: string = DEFAULT_REFERENCE_DATE
): { start: string; end: string; monthPrefix?: string } {
  const ref = new Date(`${referenceDate}T00:00:00Z`);
  if (period === "this_week") {
    // Monday-to-Sunday week containing referenceDate
    const day = ref.getUTCDay(); // 0 = Sun, 1 = Mon, ...
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(ref);
    monday.setUTCDate(ref.getUTCDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return {
      start: monday.toISOString().slice(0, 10),
      end: sunday.toISOString().slice(0, 10),
    };
  }
  if (period === "this_month") {
    const monthPrefix = referenceDate.slice(0, 7);
    return {
      start: `${monthPrefix}-01`,
      end: `${monthPrefix}-31`,
      monthPrefix,
    };
  }
  // last_month
  const prevMonth = new Date(
    Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() - 1, 1)
  );
  const prevPrefix = prevMonth.toISOString().slice(0, 7);
  return {
    start: `${prevPrefix}-01`,
    end: `${prevPrefix}-31`,
    monthPrefix: prevPrefix,
  };
}

export function filterByPeriod<T extends { date: string }>(
  records: T[],
  period: TimePeriod,
  referenceDate: string = DEFAULT_REFERENCE_DATE
): T[] {
  const bounds = getPeriodBounds(period, referenceDate);
  return records.filter((item) => {
    if (bounds.monthPrefix) {
      return item.date.startsWith(bounds.monthPrefix);
    }
    return item.date >= bounds.start && item.date <= bounds.end;
  });
}

export const PERIOD_LABELS: Record<TimePeriod, string> = {
  this_week: "This week",
  this_month: "This month",
  last_month: "Last month",
};
