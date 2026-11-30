export type NavSectionId =
  | "home"
  | "talk"
  | "memory"
  | "spent"
  | "commitments"
  | "exchanged"
  | "savings"
  | "activity"
  | "profile";

export type TimePeriod = "this_week" | "this_month" | "last_month";

export type CommitmentStatus =
  | "upcoming"
  | "due_soon"
  | "overdue"
  | "paid"
  | "cancelled";

export type ExchangeStatus = "pending" | "partially_repaid" | "repaid";

export interface ExpenseRecord {
  id: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  description: string;
  status: "completed";
  notes?: string;
  linkedCommitmentId?: string;
}

export interface IncomeRecord {
  id: string;
  amount: number;
  source: string;
  date: string; // YYYY-MM-DD
  description: string;
  status: "completed";
  notes?: string;
}

export interface CommitmentRecord {
  id: string;
  amount: number;
  payee: string;
  dueDate: string; // YYYY-MM-DD
  dueLabel: string;
  status: CommitmentStatus;
  recurrence?: "Monthly" | "Weekly" | "One-time";
  paidDate?: string;
  linkedExpenseId?: string;
  recurrenceGroupId?: string;
  notes?: string;
}

export interface RepaymentEntry {
  id: string;
  exchangeId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface ExchangeRecord {
  id: string;
  direction: "lent" | "borrowed";
  person: string;
  originalAmount: number;
  amountRepaid: number;
  remainingAmount: number;
  date: string; // YYYY-MM-DD
  status: ExchangeStatus;
  repayments: RepaymentEntry[];
  note?: string;
}

export interface SavingsContribution {
  id: string;
  goalId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface SavingsGoalRecord {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  status: "active" | "completed";
  contributions: SavingsContribution[];
}

export interface TimelineEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle: string;
  amount: number;
  eventType:
    | "Expense"
    | "Income"
    | "Commitment"
    | "Money Lent"
    | "Money Borrowed"
    | "Repayment"
    | "Savings";
  statusLabel: string;
  statusTone: "completed" | "pending" | "upcoming" | "overdue" | "repaid";
  relatedEntity?: string;
  relatedRecordId?: string;
}

export interface UserPreferences {
  displayName: string;
  mode: "demo" | "personal";
  preferredLanguage:
    | "English"
    | "Hindi / Hinglish"
    | "Telugu / Telugu-English"
    | "Tamil"
    | "Kannada";
  alwaysConfirmBeforeSaving: boolean;
  voicePromptSuggestions: boolean;
}

export interface FinancialMemoryState {
  referenceDate: string; // YYYY-MM-DD
  expenses: ExpenseRecord[];
  income: IncomeRecord[];
  commitments: CommitmentRecord[];
  exchanges: ExchangeRecord[];
  savingsGoals: SavingsGoalRecord[];
  timeline: TimelineEvent[];
}

export interface FinancialSummary {
  periodExpensesTotal: number;
  periodIncomeTotal: number;
  allExpensesTotal: number;
  allIncomeTotal: number;
  upcomingCommitmentsTotal: number;
  openCommitmentsCount: number;
  overdueCommitmentsTotal: number;
  overdueCommitmentsCount: number;
  outstandingLentTotal: number;
  totalRecoveredFromLent: number;
  outstandingBorrowedTotal: number;
  totalRepaidOnBorrowed: number;
  totalSavingsSaved: number;
  totalSavingsTarget: number;
  savingsProgressPercent: number;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  preferences: UserPreferences;
}

export type MemoryMutationPayload =
  | {
      op: "recordExpense";
      input: {
        amount: number;
        category: string;
        date: string;
        description: string;
        notes?: string;
        linkedCommitmentId?: string;
      };
      options?: { allowDuplicate?: boolean };
    }
  | {
      op: "recordIncome";
      input: {
        amount: number;
        source: string;
        date: string;
        description: string;
      };
      options?: { allowDuplicate?: boolean };
    }
  | {
      op: "createCommitment";
      input: {
        amount: number;
        payee: string;
        dueDate: string;
        dueLabel?: string;
        recurrence?: "Monthly" | "Weekly" | "One-time";
        notes?: string;
      };
    }
  | {
      op: "payCommitment";
      input: {
        commitmentId: string;
        paidDate: string;
        scheduleNextOccurrence?: boolean;
      };
    }
  | {
      op: "cancelCommitment";
      commitmentId: string;
    }
  | {
      op: "recordExchange";
      input: {
        direction: "lent" | "borrowed";
        person: string;
        amount: number;
        date: string;
        note?: string;
      };
      options?: { allowDuplicate?: boolean };
    }
  | {
      op: "recordRepayment";
      input: {
        exchangeId?: string;
        person?: string;
        direction?: "lent" | "borrowed";
        amount: number;
        date: string;
        note?: string;
      };
    }
  | {
      op: "createSavingsGoal";
      input: {
        name: string;
        targetAmount: number;
        initialAmount?: number;
        targetDate: string;
      };
    }
  | {
      op: "addSavingsContribution";
      input: {
        goalId: string;
        amount: number;
        date: string;
        note?: string;
      };
    }
  | {
      op: "importDemoState";
      state: FinancialMemoryState;
    }
  | {
      op: "clearAllMemory";
    };

