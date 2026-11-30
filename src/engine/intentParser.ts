import {
  CommitmentRecord,
  ExchangeRecord,
  FinancialMemoryState,
  SavingsGoalRecord,
} from "@/types/financial";
import {
  findMatchingOpenCommitments,
  findOpenExchangesForPerson,
  normalizeText,
} from "@/engine/memoryEngine";
import {
  answerFinancialQuestion,
  FinancialQAResult,
  isFinancialQuestion,
} from "@/engine/financialQA";
import { formatINR, formatShortDate } from "@/lib/format";

export type ParsedIntentType =
  | "expense"
  | "income"
  | "commitment_create"
  | "commitment_pay"
  | "lent"
  | "borrowed"
  | "repayment"
  | "savings_goal"
  | "savings_contribution";

export interface ParsedFinancialDraft {
  intent: ParsedIntentType;
  rawText: string;
  amount?: number;
  date: string;
  dateLabel: string;
  category?: string;
  description?: string;
  source?: string;
  payee?: string;
  recurrence?: "Monthly" | "Weekly" | "One-time";
  person?: string;
  direction?: "lent" | "borrowed";
  goalName?: string;
  targetDate?: string;
  matchedCommitment?: CommitmentRecord;
  matchedExchange?: ExchangeRecord;
  matchedGoal?: SavingsGoalRecord;
}

export type ClarificationReason =
  | "ambiguous_amount"
  | "missing_amount"
  | "missing_person"
  | "ambiguous_repayment"
  | "missing_loan_match"
  | "ambiguous_commitment"
  | "existing_savings_goal"
  | "unrecognized_intent";

export type IntentParseOutcome =
  | {
      kind: "ready";
      draft: ParsedFinancialDraft;
    }
  | {
      kind: "clarification";
      reason: ClarificationReason;
      question: string;
      partialDraft?: Partial<ParsedFinancialDraft>;
      amountChoices?: number[];
      exchangeChoices?: ExchangeRecord[];
      commitmentChoices?: CommitmentRecord[];
      goalChoice?: SavingsGoalRecord;
    }
  | {
      kind: "question";
      qaResult: FinancialQAResult;
    };

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonths(isoDate: string, months: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() !== day) {
    d.setUTCDate(0);
  }
  return d.toISOString().slice(0, 10);
}

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export function extractDateFromText(
  text: string,
  referenceDate: string
): { date: string; label: string } {
  const lower = text.toLowerCase();

  if (/\byesterday\b|\bkal\b|\bninna\b|\bnetru\b/.test(lower)) {
    const d = addDays(referenceDate, -1);
    return { date: d, label: `Yesterday (${formatShortDate(d)})` };
  }
  if (/\btoday\b|\baaj\b|\beroju\b|\binnaiku\b|\bivattu\b/.test(lower)) {
    return { date: referenceDate, label: `Today (${formatShortDate(referenceDate)})` };
  }
  if (/\btomorrow\b/.test(lower)) {
    const d = addDays(referenceDate, 1);
    return { date: d, label: `Tomorrow (${formatShortDate(d)})` };
  }

  const nextWeekdayMatch = lower.match(
    /\b(next|this)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/
  );
  if (nextWeekdayMatch) {
    const targetDay = WEEKDAY_INDEX[nextWeekdayMatch[2]];
    const ref = new Date(`${referenceDate}T00:00:00Z`);
    const currentDay = ref.getUTCDay();
    let delta = (targetDay - currentDay + 7) % 7;
    if (delta === 0) delta = 7;
    const d = addDays(referenceDate, delta);
    const prefix = nextWeekdayMatch[1] === "next" ? "Next" : "This";
    const dayName =
      nextWeekdayMatch[2][0].toUpperCase() + nextWeekdayMatch[2].slice(1);
    return { date: d, label: `${prefix} ${dayName} (${formatShortDate(d)})` };
  }

  if (/\bnext week\b/.test(lower)) {
    const d = addDays(referenceDate, 7);
    return { date: d, label: `Next week (${formatShortDate(d)})` };
  }

  if (/\bnext month\b/.test(lower)) {
    const d = addMonths(referenceDate, 1);
    return { date: d, label: `Next month (${formatShortDate(d)})` };
  }

  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return { date: isoMatch[1], label: formatShortDate(isoMatch[1]) };
  }

  return { date: referenceDate, label: `Today (${formatShortDate(referenceDate)})` };
}

function parseNumericToken(raw: string): number | undefined {
  const cleaned = raw.replace(/[,₹\s]/g, "").replace(/^(rs\.?|inr)/i, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function extractAmountsFromText(text: string): {
  ambiguousChoices?: number[];
  amount?: number;
} {
  // Check explicit "X or Y" / "X / Y" amount ambiguity
  const orMatch = text.match(
    /(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:or|\/)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)/i
  );
  if (orMatch) {
    const a = parseNumericToken(orMatch[1]);
    const b = parseNumericToken(orMatch[2]);
    if (a && b && a !== b) {
      return { ambiguousChoices: [a, b] };
    }
  }

  const numericMatches = [
    ...text.matchAll(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)/gi),
  ];

  // Filter out 4-digit year values inside YYYY-MM-DD
  const validNumbers = numericMatches
    .filter((m) => {
      const idx = m.index ?? 0;
      const around = text.slice(Math.max(0, idx - 1), idx + m[0].length + 2);
      return !/\d{4}-\d{2}/.test(around);
    })
    .map((m) => parseNumericToken(m[1]))
    .filter((n): n is number => typeof n === "number");

  if (validNumbers.length > 0) {
    return { amount: validNumbers[0] };
  }

  // Basic English spoken numbers fallback
  const lower = text.toLowerCase();
  const wordUnits: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    fifty: 50,
  };
  const spokenMatch = lower.match(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|fifty)\s+(hundred|thousand)\b/
  );
  if (spokenMatch) {
    const base = wordUnits[spokenMatch[1]];
    const mult = spokenMatch[2] === "thousand" ? 1000 : 100;
    return { amount: base * mult };
  }

  return {};
}

function cleanCapturedPhrase(raw: string): string {
  return raw
    .replace(
      /\b(today|yesterday|tomorrow|next\s+\w+|this\s+\w+|on|via|by|using)\b.*$/i,
      ""
    )
    .replace(/[.,!?]+$/g, "")
    .trim();
}

function toTitleCase(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function inferCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/grocer|kirana|veg|milk|fruits?/.test(lower)) return "Groceries";
  if (/food|lunch|dinner|breakfast|tiffin|coffee|tea|snack|meal/.test(lower))
    return "Food";
  if (/auto|metro|cab|uber|ola|bus|train|petrol|fuel|transport|travel/.test(lower))
    return "Transport";
  if (/electric|water|bill|internet|wifi|broadband|mobile|recharge|gas/.test(lower))
    return "Utilities";
  if (/medicine|pharmacy|doctor|hospital|health/.test(lower)) return "Health";
  if (/rent|house|maintenance/.test(lower)) return "Rent & Housing";
  if (/shop|clothes|amazon|flipkart/.test(lower)) return "Shopping";
  return "General";
}

function extractPersonName(text: string, prepositions: string[]): string | undefined {
  const prepGroup = prepositions.join("|");
  const regex = new RegExp(
    `\\b(?:${prepGroup})\\s+([A-Za-z][A-Za-z\\s]{0,28})`,
    "i"
  );
  const match = text.match(regex);
  if (match) {
    const cleaned = cleanCapturedPhrase(match[1]);
    if (cleaned && !/^(my|the|a|an|for|on|of)$/i.test(cleaned)) {
      return toTitleCase(cleaned);
    }
  }

  // Fallback for "<Name> returned/repaid ..."
  const subjectMatch = text.match(
    /^([A-Za-z]{2,20})\s+(?:returned|repaid|paid back|gave back|eroju|ne)\b/i
  );
  if (subjectMatch) {
    const candidate = subjectMatch[1];
    if (!/^(i|we|my|he|she|they)$/i.test(candidate)) {
      return toTitleCase(candidate);
    }
  }
  return undefined;
}

function extractPayee(text: string): string {
  const lower = text.toLowerCase();
  if (/electric/.test(lower)) return "Electricity Bill";
  if (/rent/.test(lower)) return "House Rent";
  if (/water/.test(lower)) return "Water Bill";
  if (/internet|wifi|broadband/.test(lower)) return "Internet / Broadband";
  if (/mobile|phone|recharge/.test(lower)) return "Mobile Plan";
  if (/gas/.test(lower)) return "Gas Bill";
  const myBillMatch = text.match(
    /(?:my\s+)?([A-Za-z][A-Za-z\s]{1,28}?)\s+(?:bill|emi|fee|fees|subscription|rent)\b/i
  );
  if (myBillMatch) {
    return toTitleCase(`${myBillMatch[1].trim()} Bill`);
  }
  return "Upcoming Bill";
}

export function parseFinancialUtterance(
  rawInput: string,
  state: FinancialMemoryState
): IntentParseOutcome {
  const rawText = rawInput.trim();
  if (!rawText) {
    return {
      kind: "clarification",
      reason: "unrecognized_intent",
      question:
        "I didn't catch any words yet. Please speak again or type what happened (for example: “I spent ₹300 on groceries today”).",
    };
  }

  const lower = rawText.toLowerCase();

  // Route conversational financial intelligence questions to Level 4 Q&A Engine
  if (isFinancialQuestion(rawText)) {
    return {
      kind: "question",
      qaResult: answerFinancialQuestion(rawText, state),
    };
  }

  const { date, label: dateLabel } = extractDateFromText(
    rawText,
    state.referenceDate
  );
  const { ambiguousChoices, amount } = extractAmountsFromText(rawText);

  if (ambiguousChoices) {
    return {
      kind: "clarification",
      reason: "ambiguous_amount",
      question: `Did you say ${formatINR(ambiguousChoices[0])} or ${formatINR(ambiguousChoices[1])}?`,
      amountChoices: ambiguousChoices,
      partialDraft: {
        rawText,
        date,
        dateLabel,
      },
    };
  }

  // 1. Repayment intent ("Ravi returned ₹500 today", "I returned ₹1,000 to Priya", "Ravi paid back ₹500")
  if (
    /\b(returned|repaid|paid back|gave back|return chesadu|wapas)\b/i.test(lower)
  ) {
    const iReturnedToOther = /\b(i|we)\s+(returned|repaid|paid back|gave back)\b/i.test(
      lower
    );
    const direction: "lent" | "borrowed" = iReturnedToOther
      ? "borrowed"
      : "lent";
    const person = extractPersonName(rawText, ["to", "from"]);

    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: person
          ? `How much did ${iReturnedToOther ? `you return to ${person}` : `${person} return`}?`
          : "How much was the repayment amount?",
        partialDraft: {
          intent: "repayment",
          rawText,
          person,
          direction,
          date,
          dateLabel,
        },
      };
    }

    if (!person) {
      return {
        kind: "clarification",
        reason: "missing_person",
        question: `Who is this ${formatINR(amount)} repayment with?`,
        partialDraft: {
          intent: "repayment",
          rawText,
          amount,
          direction,
          date,
          dateLabel,
        },
      };
    }

    const candidates = findOpenExchangesForPerson(state, person, direction);
    const fallbackCandidates =
      candidates.length > 0
        ? candidates
        : findOpenExchangesForPerson(state, person);

    if (fallbackCandidates.length === 0) {
      return {
        kind: "clarification",
        reason: "missing_loan_match",
        question: `I couldn't find an open loan or borrowing with ${person}. Would you like to check the name or record a new lending/borrowing instead?`,
        partialDraft: {
          intent: "repayment",
          rawText,
          amount,
          person,
          direction,
          date,
          dateLabel,
        },
      };
    }

    if (fallbackCandidates.length > 1) {
      return {
        kind: "clarification",
        reason: "ambiguous_repayment",
        question: `${person} has ${fallbackCandidates.length} outstanding records. Which one is this ${formatINR(amount)} repayment for?`,
        exchangeChoices: fallbackCandidates,
        partialDraft: {
          intent: "repayment",
          rawText,
          amount,
          person,
          date,
          dateLabel,
        },
      };
    }

    const matched = fallbackCandidates[0];
    return {
      kind: "ready",
      draft: {
        intent: "repayment",
        rawText,
        amount,
        date,
        dateLabel,
        person: matched.person,
        direction: matched.direction,
        matchedExchange: matched,
      },
    };
  }

  // 2. Money Lent ("I lent ₹2,000 to Ravi yesterday")
  if (/\b(lent|loaned|gave loan|udhar diya)\b/i.test(lower)) {
    const person = extractPersonName(rawText, ["to"]);
    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: person
          ? `How much did you lend to ${person}?`
          : "How much money did you lend?",
        partialDraft: {
          intent: "lent",
          rawText,
          person,
          direction: "lent",
          date,
          dateLabel,
        },
      };
    }
    if (!person) {
      return {
        kind: "clarification",
        reason: "missing_person",
        question: `Who did you lend ${formatINR(amount)} to?`,
        partialDraft: {
          intent: "lent",
          rawText,
          amount,
          direction: "lent",
          date,
          dateLabel,
        },
      };
    }

    return {
      kind: "ready",
      draft: {
        intent: "lent",
        rawText,
        amount,
        date,
        dateLabel,
        person,
        direction: "lent",
      },
    };
  }

  // 3. Money Borrowed ("I borrowed ₹3,000 from Priya")
  if (/\b(borrowed|took loan|udhar liya)\b/i.test(lower)) {
    const person = extractPersonName(rawText, ["from"]);
    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: person
          ? `How much did you borrow from ${person}?`
          : "How much money did you borrow?",
        partialDraft: {
          intent: "borrowed",
          rawText,
          person,
          direction: "borrowed",
          date,
          dateLabel,
        },
      };
    }
    if (!person) {
      return {
        kind: "clarification",
        reason: "missing_person",
        question: `Who did you borrow ${formatINR(amount)} from?`,
        partialDraft: {
          intent: "borrowed",
          rawText,
          amount,
          direction: "borrowed",
          date,
          dateLabel,
        },
      };
    }

    return {
      kind: "ready",
      draft: {
        intent: "borrowed",
        rawText,
        amount,
        date,
        dateLabel,
        person,
        direction: "borrowed",
      },
    };
  }

  // 4. Upcoming Commitment ("My electricity bill of ₹1,500 is due next Friday")
  if (
    /\b(due|upcoming|bill is|is due|to pay next|payable|next month|due hai)\b/i.test(
      lower
    ) &&
    !/\b(i paid|already paid|settled)\b/i.test(lower)
  ) {
    const payee = extractPayee(rawText);
    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: `What is the amount for ${payee}?`,
        partialDraft: {
          intent: "commitment_create",
          rawText,
          payee,
          date,
          dateLabel,
        },
      };
    }

    const recurrence: "Monthly" | "Weekly" | "One-time" = /\bweekly\b/i.test(
      lower
    )
      ? "Weekly"
      : /\b(monthly|every month|rent|electricity|water|broadband|mobile)\b/i.test(
            lower
          )
        ? "Monthly"
        : "One-time";

    return {
      kind: "ready",
      draft: {
        intent: "commitment_create",
        rawText,
        amount,
        date,
        dateLabel,
        payee,
        recurrence,
      },
    };
  }

  // 5. Paying a bill / commitment ("I paid my electricity bill", "I paid my rent of ₹8,000")
  if (
    /\b(paid|settled)\b/i.test(lower) &&
    /\b(bill|rent|maintenance|water|electricity|internet|broadband|mobile|plan|emi|fee)\b/i.test(
      lower
    )
  ) {
    const matchingCommitments = findMatchingOpenCommitments(state, rawText);
    if (matchingCommitments.length === 1) {
      const target = matchingCommitments[0];
      return {
        kind: "ready",
        draft: {
          intent: "commitment_pay",
          rawText,
          amount: amount ?? target.amount,
          date,
          dateLabel,
          payee: target.payee,
          matchedCommitment: target,
        },
      };
    }

    if (matchingCommitments.length > 1) {
      return {
        kind: "clarification",
        reason: "ambiguous_commitment",
        question:
          "You have more than one open commitment matching that description. Which one did you pay?",
        commitmentChoices: matchingCommitments,
        partialDraft: {
          intent: "commitment_pay",
          rawText,
          amount,
          date,
          dateLabel,
        },
      };
    }

    // No open matching commitment — fall back to expense if amount is known, or clarify
    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: `I didn't find an open upcoming bill matching "${extractPayee(rawText)}". What amount did you pay so I can record it as a completed expense?`,
        partialDraft: {
          intent: "expense",
          rawText,
          category: inferCategory(rawText),
          description: extractPayee(rawText),
          date,
          dateLabel,
        },
      };
    }

    return {
      kind: "ready",
      draft: {
        intent: "expense",
        rawText,
        amount,
        date,
        dateLabel,
        category: inferCategory(rawText),
        description: extractPayee(rawText),
      },
    };
  }

  // 6. Savings Goal / Contribution ("I want to save ₹20,000 for a laptop", "Add ₹2,000 to laptop savings")
  if (/\b(save|saving|savings|goal|save madbeku)\b/i.test(lower)) {
    const forMatch =
      rawText.match(
        /\b(?:for|towards)\s+(?:a\s+|an\s+|my\s+)?([A-Za-z][A-Za-z\s]{1,28}?)(?:\s+savings|\s+goal|[.,!?]|$)/i
      ) ||
      rawText.match(
        /\b(?:to|into)\s+(?:my|the)\s+([A-Za-z][A-Za-z\s]{1,28}?)(?:\s+savings|\s+goal|[.,!?]|$)/i
      );
    const goalName = forMatch
      ? toTitleCase(cleanCapturedPhrase(forMatch[1]))
      : "Savings Goal";

    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: `How much would you like to save for ${goalName}?`,
        partialDraft: {
          intent: "savings_goal",
          rawText,
          goalName,
          date,
          dateLabel,
        },
      };
    }

    const existingGoal = state.savingsGoals.find(
      (g) => normalizeText(g.name) === normalizeText(goalName)
    );

    // Explicit contribution phrasing ("add/put ₹X towards/to/into ...")
    const isContributionPhrase = /\b(add|added|put|contribute|set aside|saved)\b/i.test(
      lower
    );

    if (existingGoal && isContributionPhrase) {
      return {
        kind: "ready",
        draft: {
          intent: "savings_contribution",
          rawText,
          amount,
          date,
          dateLabel,
          goalName: existingGoal.name,
          matchedGoal: existingGoal,
        },
      };
    }

    if (existingGoal) {
      return {
        kind: "clarification",
        reason: "existing_savings_goal",
        question: `You already have a "${existingGoal.name}" savings goal (Target ${formatINR(existingGoal.targetAmount)}, Saved ${formatINR(existingGoal.currentAmount)}). Would you like to add ${formatINR(amount)} as a contribution to it, or create a separate goal?`,
        goalChoice: existingGoal,
        partialDraft: {
          intent: "savings_contribution",
          rawText,
          amount,
          date,
          dateLabel,
          goalName: existingGoal.name,
          matchedGoal: existingGoal,
        },
      };
    }

    return {
      kind: "ready",
      draft: {
        intent: "savings_goal",
        rawText,
        amount,
        date,
        dateLabel,
        goalName,
        targetDate: addMonths(state.referenceDate, 4),
      },
    };
  }

  // 7. Income ("I received ₹5,000 from my part-time work", "Earned ₹2,000")
  if (
    /\b(received|earned|got paid|salary|income|credited|freelance)\b/i.test(
      lower
    )
  ) {
    const sourceMatch = rawText.match(/(?:from|for)\s+(?:my\s+)?([A-Za-z][A-Za-z\s-]{1,35})/i);
    const source = sourceMatch
      ? toTitleCase(cleanCapturedPhrase(sourceMatch[1]))
      : "Income";

    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: `How much income did you receive from ${source}?`,
        partialDraft: {
          intent: "income",
          rawText,
          source,
          description: rawText,
          date,
          dateLabel,
        },
      };
    }

    return {
      kind: "ready",
      draft: {
        intent: "income",
        rawText,
        amount,
        date,
        dateLabel,
        source,
        description: rawText,
      },
    };
  }

  // 8. Expense ("I spent ₹300 on groceries today", "Paid 250 for food", "selavu pannen")
  if (
    /\b(spent|spend|bought|paid|kharch|selavu|kharchu)\b/i.test(lower) ||
    amount !== undefined
  ) {
    const category = inferCategory(rawText);
    const onMatch = rawText.match(/(?:on|for|ku)\s+([A-Za-z][A-Za-z\s-]{1,30})/i);
    const descCandidate = onMatch
      ? cleanCapturedPhrase(onMatch[1])
      : category;
    const description = descCandidate
      ? toTitleCase(descCandidate)
      : category;

    if (!amount) {
      return {
        kind: "clarification",
        reason: "missing_amount",
        question: `How much did you spend on ${description}?`,
        partialDraft: {
          intent: "expense",
          rawText,
          category,
          description,
          date,
          dateLabel,
        },
      };
    }

    return {
      kind: "ready",
      draft: {
        intent: "expense",
        rawText,
        amount,
        date,
        dateLabel,
        category,
        description,
      },
    };
  }

  return {
    kind: "clarification",
    reason: "unrecognized_intent",
    question:
      "I couldn't clearly identify the financial event. Try something like “I spent ₹300 on groceries today”, “I lent ₹2,000 to Ravi yesterday”, or “My electricity bill of ₹1,500 is due next Friday”.",
  };
}
