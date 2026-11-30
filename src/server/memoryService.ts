import {
  addSavingsContribution,
  cancelCommitment,
  createCommitment,
  createSavingsGoal,
  EngineResult,
  payCommitment,
  recordExchange,
  recordExpense,
  recordIncome,
  recordRepayment,
  verifyMemoryIntegrity,
} from "@/engine/memoryEngine";
import {
  createEmptyMemoryState,
  readStore,
  withStoreTransaction,
} from "@/server/storage";
import {
  FinancialMemoryState,
  MemoryMutationPayload,
} from "@/types/financial";

export function validateMemoryStateSnapshot(
  candidate: unknown
):
  | { ok: true; state: FinancialMemoryState }
  | { ok: false; message: string } {
  if (!candidate || typeof candidate !== "object") {
    return { ok: false, message: "Invalid financial memory snapshot." };
  }
  const s = candidate as Partial<FinancialMemoryState>;
  if (
    typeof s.referenceDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(s.referenceDate)
  ) {
    return { ok: false, message: "Invalid referenceDate in snapshot." };
  }
  if (
    !Array.isArray(s.expenses) ||
    !Array.isArray(s.income) ||
    !Array.isArray(s.commitments) ||
    !Array.isArray(s.exchanges) ||
    !Array.isArray(s.savingsGoals)
  ) {
    return { ok: false, message: "Incomplete financial collections in snapshot." };
  }
  const totalRecords =
    s.expenses.length +
    s.income.length +
    s.commitments.length +
    s.exchanges.length +
    s.savingsGoals.length;
  if (totalRecords > 5000) {
    return { ok: false, message: "Snapshot exceeds allowed record limit." };
  }

  for (const exp of s.expenses) {
    if (
      !exp ||
      typeof exp.amount !== "number" ||
      !Number.isFinite(exp.amount) ||
      exp.amount <= 0 ||
      typeof exp.date !== "string" ||
      typeof exp.category !== "string"
    ) {
      return { ok: false, message: "Invalid expense record in snapshot." };
    }
  }
  for (const inc of s.income) {
    if (
      !inc ||
      typeof inc.amount !== "number" ||
      !Number.isFinite(inc.amount) ||
      inc.amount <= 0 ||
      typeof inc.date !== "string" ||
      typeof inc.source !== "string"
    ) {
      return { ok: false, message: "Invalid income record in snapshot." };
    }
  }
  for (const com of s.commitments) {
    if (
      !com ||
      typeof com.amount !== "number" ||
      !Number.isFinite(com.amount) ||
      com.amount <= 0 ||
      typeof com.dueDate !== "string" ||
      typeof com.payee !== "string"
    ) {
      return { ok: false, message: "Invalid commitment record in snapshot." };
    }
  }
  for (const exc of s.exchanges) {
    if (
      !exc ||
      (exc.direction !== "lent" && exc.direction !== "borrowed") ||
      typeof exc.originalAmount !== "number" ||
      !Number.isFinite(exc.originalAmount) ||
      exc.originalAmount <= 0 ||
      typeof exc.person !== "string"
    ) {
      return { ok: false, message: "Invalid exchange record in snapshot." };
    }
  }
  for (const goal of s.savingsGoals) {
    if (
      !goal ||
      typeof goal.targetAmount !== "number" ||
      !Number.isFinite(goal.targetAmount) ||
      goal.targetAmount <= 0 ||
      typeof goal.name !== "string"
    ) {
      return { ok: false, message: "Invalid savings goal in snapshot." };
    }
  }

  const normalized: FinancialMemoryState = {
    referenceDate: s.referenceDate,
    expenses: structuredClone(s.expenses),
    income: structuredClone(s.income),
    commitments: structuredClone(s.commitments),
    exchanges: structuredClone(s.exchanges),
    savingsGoals: structuredClone(s.savingsGoals),
    timeline: Array.isArray(s.timeline) ? structuredClone(s.timeline) : [],
  };

  const integrity = verifyMemoryIntegrity(normalized);
  if (!integrity.valid) {
    return {
      ok: false,
      message: `Snapshot failed integrity verification: ${integrity.issues.join("; ")}`,
    };
  }

  return { ok: true, state: normalized };
}

export async function getUserMemoryState(
  userId: string
): Promise<FinancialMemoryState | null> {
  const db = await readStore();
  if (!db.users[userId]) return null;
  return db.memories[userId] ?? createEmptyMemoryState();
}

export type ServerMutationResponse =
  | {
      ok: true;
      status: number;
      state: FinancialMemoryState;
      message: string;
    }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
    };

export async function executeUserMemoryMutation(
  userId: string,
  payload: MemoryMutationPayload
): Promise<ServerMutationResponse> {
  if (!payload || typeof payload !== "object" || typeof payload.op !== "string") {
    return {
      ok: false,
      status: 400,
      code: "INVALID_PAYLOAD",
      message: "Invalid mutation payload.",
    };
  }

  return withStoreTransaction((db) => {
    if (!db.users[userId]) {
      return {
        ok: false as const,
        status: 401,
        code: "UNAUTHORIZED",
        message: "Authenticated user record not found.",
      };
    }

    const current = db.memories[userId] ?? createEmptyMemoryState();
    let result: EngineResult;

    switch (payload.op) {
      case "recordExpense": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Expense input is required.",
          };
        }
        result = recordExpense(current, payload.input, payload.options);
        break;
      }
      case "recordIncome": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Income input is required.",
          };
        }
        result = recordIncome(current, payload.input, payload.options);
        break;
      }
      case "createCommitment": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Commitment input is required.",
          };
        }
        result = createCommitment(current, payload.input);
        break;
      }
      case "payCommitment": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Settlement input is required.",
          };
        }
        result = payCommitment(current, payload.input);
        break;
      }
      case "cancelCommitment": {
        if (typeof payload.commitmentId !== "string" || !payload.commitmentId) {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "commitmentId is required.",
          };
        }
        result = cancelCommitment(current, payload.commitmentId);
        break;
      }
      case "recordExchange": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Exchange input is required.",
          };
        }
        result = recordExchange(current, payload.input, payload.options);
        break;
      }
      case "recordRepayment": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Repayment input is required.",
          };
        }
        result = recordRepayment(current, payload.input);
        break;
      }
      case "createSavingsGoal": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Savings goal input is required.",
          };
        }
        result = createSavingsGoal(current, payload.input);
        break;
      }
      case "addSavingsContribution": {
        if (!payload.input || typeof payload.input !== "object") {
          return {
            ok: false as const,
            status: 400,
            code: "INVALID_INPUT",
            message: "Savings contribution input is required.",
          };
        }
        result = addSavingsContribution(current, payload.input);
        break;
      }
      case "importDemoState": {
        const validation = validateMemoryStateSnapshot(payload.state);
        if (!validation.ok) {
          return {
            ok: false as const,
            status: 400,
            code: "VALIDATION_ERROR",
            message: validation.message,
          };
        }
        db.memories[userId] = validation.state;
        return {
          ok: true as const,
          status: 200,
          state: validation.state,
          message: "Imported financial memory records into your account.",
        };
      }
      case "clearAllMemory": {
        const cleared = createEmptyMemoryState(current.referenceDate);
        db.memories[userId] = cleared;
        return {
          ok: true as const,
          status: 200,
          state: cleared,
          message: "Cleared your personal financial memory.",
        };
      }
      default: {
        return {
          ok: false as const,
          status: 400,
          code: "UNKNOWN_OPERATION",
          message: "Unsupported financial operation.",
        };
      }
    }

    if (!result.ok) {
      const status =
        result.code === "DUPLICATE_RECORD" ||
        result.code === "ALREADY_PAID" ||
        result.code === "MATCHING_COMMITMENT" ||
        result.code === "AMBIGUOUS_RECORD"
          ? 409
          : result.code === "NOT_FOUND" || result.code === "NO_MATCHING_RECORD"
            ? 404
            : 400;
      return {
        ok: false as const,
        status,
        code: result.code,
        message: result.message,
      };
    }

    db.memories[userId] = result.state;
    return {
      ok: true as const,
      status: 200,
      state: result.state,
      message: result.message,
    };
  });
}
