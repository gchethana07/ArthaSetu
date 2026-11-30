"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  createInitialMemoryState,
  DEMO_PREFERENCES,
} from "@/data/sampleMemory";
import {
  addSavingsContribution,
  calculateFinancialSummary,
  cancelCommitment,
  createCommitment,
  createSavingsGoal,
  EngineResult,
  IntegrityReport,
  payCommitment,
  recordExchange,
  recordExpense,
  recordIncome,
  recordRepayment,
  verifyMemoryIntegrity,
} from "@/engine/memoryEngine";
import {
  FinancialMemoryState,
  FinancialSummary,
  MemoryMutationPayload,
  PublicUser,
  TimePeriod,
  UserPreferences,
} from "@/types/financial";

const DEMO_STORAGE_KEY = "arthasetu.memory.v2";
const DEMO_PREFS_KEY = "arthasetu.demo.preferences.v1";

export type AuthMode = "loading" | "demo" | "authenticated";
export type SyncStatus = "idle" | "syncing" | "saved" | "error";

export interface AuthOperationResult {
  ok: boolean;
  message: string;
}

interface FinancialMemoryContextValue {
  state: FinancialMemoryState;
  period: TimePeriod;
  setPeriod: (period: TimePeriod) => void;
  summary: FinancialSummary;
  integrity: IntegrityReport;
  authMode: AuthMode;
  user: PublicUser | null;
  preferences: UserPreferences;
  syncStatus: SyncStatus;
  syncError: string | null;
  clearSyncError: () => void;
  updatePreferences: (next: UserPreferences) => Promise<void>;
  registerAccount: (input: {
    email: string;
    password: string;
    displayName: string;
    importDemoData?: boolean;
  }) => Promise<AuthOperationResult>;
  signIn: (input: {
    email: string;
    password: string;
  }) => Promise<AuthOperationResult>;
  signOut: () => Promise<void>;
  importDemoIntoAccount: () => Promise<AuthOperationResult>;
  clearPersonalMemory: () => Promise<AuthOperationResult>;
  addExpense: (
    input: Parameters<typeof recordExpense>[1],
    options?: Parameters<typeof recordExpense>[2]
  ) => EngineResult;
  addIncome: (
    input: Parameters<typeof recordIncome>[1],
    options?: Parameters<typeof recordIncome>[2]
  ) => EngineResult;
  addCommitment: (
    input: Parameters<typeof createCommitment>[1]
  ) => EngineResult;
  settleCommitment: (
    input: Parameters<typeof payCommitment>[1]
  ) => EngineResult;
  dismissCommitment: (commitmentId: string) => EngineResult;
  addExchange: (
    input: Parameters<typeof recordExchange>[1],
    options?: Parameters<typeof recordExchange>[2]
  ) => EngineResult;
  applyRepayment: (
    input: Parameters<typeof recordRepayment>[1]
  ) => EngineResult;
  addSavingsGoal: (
    input: Parameters<typeof createSavingsGoal>[1]
  ) => EngineResult;
  contributeToGoal: (
    input: Parameters<typeof addSavingsContribution>[1]
  ) => EngineResult;
  resetToDemo: () => void;
}

const FinancialMemoryContext =
  createContext<FinancialMemoryContextValue | null>(null);

function readDemoStateFromLocalStorage(): FinancialMemoryState {
  if (typeof window === "undefined") return createInitialMemoryState();
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FinancialMemoryState;
      if (
        parsed &&
        Array.isArray(parsed.expenses) &&
        Array.isArray(parsed.commitments) &&
        Array.isArray(parsed.exchanges) &&
        Array.isArray(parsed.savingsGoals)
      ) {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed localStorage
  }
  return createInitialMemoryState();
}

function readDemoPrefsFromLocalStorage(): UserPreferences {
  if (typeof window === "undefined") return DEMO_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(DEMO_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserPreferences;
      if (parsed && typeof parsed.preferredLanguage === "string") {
        return { ...DEMO_PREFERENCES, ...parsed, mode: "demo" };
      }
    }
  } catch {
    // Ignore malformed localStorage
  }
  return DEMO_PREFERENCES;
}

export function FinancialMemoryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<FinancialMemoryState>(() =>
    createInitialMemoryState()
  );
  const [period, setPeriod] = useState<TimePeriod>("this_month");
  const [authMode, setAuthMode] = useState<AuthMode>("loading");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEMO_PREFERENCES);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [demoHydrated, setDemoHydrated] = useState(false);

  const serverConfirmedRef = useRef<FinancialMemoryState | null>(null);
  const mutationQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Hydrate either authenticated server memory or local demo memory
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const sessionRes = await fetch("/api/auth/session", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (sessionRes.ok) {
          const sessionJson = (await sessionRes.json()) as {
            authenticated: boolean;
            user: PublicUser | null;
          };

          if (sessionJson.authenticated && sessionJson.user) {
            const memRes = await fetch("/api/memory", {
              credentials: "same-origin",
              cache: "no-store",
            });
            if (memRes.ok) {
              const memJson = (await memRes.json()) as {
                memory: FinancialMemoryState;
              };
              if (!active) return;
              serverConfirmedRef.current = memJson.memory;
              setUser(sessionJson.user);
              setPreferences(sessionJson.user.preferences);
              setState(memJson.memory);
              setAuthMode("authenticated");
              setSyncStatus("saved");
              return;
            }
          }
        }
      } catch {
        // Fall back safely to Demo Mode if session check fails
      }

      if (!active) return;
      setUser(null);
      setAuthMode("demo");
      setPreferences(readDemoPrefsFromLocalStorage());
      setState(readDemoStateFromLocalStorage());
      setDemoHydrated(true);
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Persist Demo Mode changes ONLY to demo localStorage (never leak authenticated state!)
  useEffect(() => {
    if (authMode !== "demo" || !demoHydrated) return;
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, authMode, demoHydrated]);

  const queueServerMutation = useCallback(
    (payload: MemoryMutationPayload) => {
      const task = mutationQueueRef.current.then(async () => {
        setSyncStatus("syncing");
        setSyncError(null);
        try {
          const res = await fetch("/api/memory/mutate", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = (await res.json()) as {
            ok?: boolean;
            memory?: FinancialMemoryState;
            error?: string;
          };
          if (!res.ok || !data.ok || !data.memory) {
            const errMsg =
              data.error ?? "Server rejected the financial memory change.";
            if (serverConfirmedRef.current) {
              setState(serverConfirmedRef.current);
            }
            setSyncStatus("error");
            setSyncError(errMsg);
            return;
          }
          serverConfirmedRef.current = data.memory;
          setState(data.memory);
          setSyncStatus("saved");
        } catch {
          if (serverConfirmedRef.current) {
            setState(serverConfirmedRef.current);
          }
          setSyncStatus("error");
          setSyncError(
            "Unable to save change to server. Reverted to last verified state."
          );
        }
      });
      mutationQueueRef.current = task.catch(() => undefined);
    },
    []
  );

  const applyEngineOp = useCallback(
    (
      runner: (current: FinancialMemoryState) => EngineResult,
      serverPayload?: MemoryMutationPayload
    ): EngineResult => {
      const result = runner(state);
      if (result.ok) {
        setState(result.state);
        if (authMode === "authenticated" && serverPayload) {
          queueServerMutation(serverPayload);
        }
      }
      return result;
    },
    [state, authMode, queueServerMutation]
  );

  const addExpense = useCallback(
    (
      input: Parameters<typeof recordExpense>[1],
      options?: Parameters<typeof recordExpense>[2]
    ) =>
      applyEngineOp((s) => recordExpense(s, input, options), {
        op: "recordExpense",
        input,
        options,
      }),
    [applyEngineOp]
  );

  const addIncome = useCallback(
    (
      input: Parameters<typeof recordIncome>[1],
      options?: Parameters<typeof recordIncome>[2]
    ) =>
      applyEngineOp((s) => recordIncome(s, input, options), {
        op: "recordIncome",
        input,
        options,
      }),
    [applyEngineOp]
  );

  const addCommitment = useCallback(
    (input: Parameters<typeof createCommitment>[1]) =>
      applyEngineOp((s) => createCommitment(s, input), {
        op: "createCommitment",
        input,
      }),
    [applyEngineOp]
  );

  const settleCommitment = useCallback(
    (input: Parameters<typeof payCommitment>[1]) =>
      applyEngineOp((s) => payCommitment(s, input), {
        op: "payCommitment",
        input,
      }),
    [applyEngineOp]
  );

  const dismissCommitment = useCallback(
    (commitmentId: string) =>
      applyEngineOp((s) => cancelCommitment(s, commitmentId), {
        op: "cancelCommitment",
        commitmentId,
      }),
    [applyEngineOp]
  );

  const addExchange = useCallback(
    (
      input: Parameters<typeof recordExchange>[1],
      options?: Parameters<typeof recordExchange>[2]
    ) =>
      applyEngineOp((s) => recordExchange(s, input, options), {
        op: "recordExchange",
        input,
        options,
      }),
    [applyEngineOp]
  );

  const applyRepayment = useCallback(
    (input: Parameters<typeof recordRepayment>[1]) =>
      applyEngineOp((s) => recordRepayment(s, input), {
        op: "recordRepayment",
        input,
      }),
    [applyEngineOp]
  );

  const addSavingsGoal = useCallback(
    (input: Parameters<typeof createSavingsGoal>[1]) =>
      applyEngineOp((s) => createSavingsGoal(s, input), {
        op: "createSavingsGoal",
        input,
      }),
    [applyEngineOp]
  );

  const contributeToGoal = useCallback(
    (input: Parameters<typeof addSavingsContribution>[1]) =>
      applyEngineOp((s) => addSavingsContribution(s, input), {
        op: "addSavingsContribution",
        input,
      }),
    [applyEngineOp]
  );

  const resetToDemo = useCallback(() => {
    if (authMode === "authenticated") return;
    const fresh = createInitialMemoryState();
    setState(fresh);
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [authMode]);

  const clearSyncError = useCallback(() => {
    setSyncError(null);
  }, []);

  const updatePreferences = useCallback(
    async (next: UserPreferences) => {
      if (authMode === "authenticated") {
        setPreferences({ ...next, mode: "personal" });
        try {
          const res = await fetch("/api/auth/preferences", {
            method: "PATCH",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(next),
          });
          if (res.ok) {
            const data = (await res.json()) as { user: PublicUser };
            setUser(data.user);
            setPreferences(data.user.preferences);
          }
        } catch {
          setSyncError("Could not save preferences to server.");
        }
      } else {
        const demoPrefs: UserPreferences = { ...next, mode: "demo" };
        setPreferences(demoPrefs);
        try {
          window.localStorage.setItem(
            DEMO_PREFS_KEY,
            JSON.stringify(demoPrefs)
          );
        } catch {
          // Ignore
        }
      }
    },
    [authMode]
  );

  const registerAccount = useCallback(
    async (input: {
      email: string;
      password: string;
      displayName: string;
      importDemoData?: boolean;
    }): Promise<AuthOperationResult> => {
      try {
        const initialDemoState = input.importDemoData
          ? readDemoStateFromLocalStorage()
          : undefined;
        const res = await fetch("/api/auth/register", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: input.email,
            password: input.password,
            displayName: input.displayName,
            initialDemoState,
          }),
        });
        const data = (await res.json()) as {
          user?: PublicUser;
          memory?: FinancialMemoryState;
          error?: string;
        };
        if (!res.ok || !data.user || !data.memory) {
          return {
            ok: false,
            message: data.error ?? "Unable to create account.",
          };
        }
        serverConfirmedRef.current = data.memory;
        setUser(data.user);
        setPreferences(data.user.preferences);
        setState(data.memory);
        setAuthMode("authenticated");
        setSyncStatus("saved");
        setSyncError(null);
        return {
          ok: true,
          message: input.importDemoData
            ? "Account created and demo entries safely copied to your private memory."
            : "Private account created with a fresh financial memory.",
        };
      } catch {
        return {
          ok: false,
          message: "Network error while creating account.",
        };
      }
    },
    []
  );

  const signIn = useCallback(
    async (input: {
      email: string;
      password: string;
    }): Promise<AuthOperationResult> => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as {
          user?: PublicUser;
          memory?: FinancialMemoryState;
          error?: string;
        };
        if (!res.ok || !data.user || !data.memory) {
          return {
            ok: false,
            message: data.error ?? "Invalid email or password.",
          };
        }
        serverConfirmedRef.current = data.memory;
        setUser(data.user);
        setPreferences(data.user.preferences);
        setState(data.memory);
        setAuthMode("authenticated");
        setSyncStatus("saved");
        setSyncError(null);
        return {
          ok: true,
          message: `Signed in as ${data.user.displayName}.`,
        };
      } catch {
        return {
          ok: false,
          message: "Network error while signing in.",
        };
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Proceed to switch UI back to isolated demo session
    }
    serverConfirmedRef.current = null;
    setUser(null);
    setAuthMode("demo");
    setSyncStatus("idle");
    setSyncError(null);
    setPreferences(readDemoPrefsFromLocalStorage());
    setState(readDemoStateFromLocalStorage());
    setDemoHydrated(true);
  }, []);

  const importDemoIntoAccount =
    useCallback(async (): Promise<AuthOperationResult> => {
      if (authMode !== "authenticated") {
        return { ok: false, message: "Sign in first to import demo records." };
      }
      const demoSnapshot = readDemoStateFromLocalStorage();
      setSyncStatus("syncing");
      try {
        const res = await fetch("/api/memory/mutate", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "importDemoState",
            state: demoSnapshot,
          } satisfies MemoryMutationPayload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          memory?: FinancialMemoryState;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.memory) {
          setSyncStatus("error");
          return {
            ok: false,
            message: data.error ?? "Unable to import demo snapshot.",
          };
        }
        serverConfirmedRef.current = data.memory;
        setState(data.memory);
        setSyncStatus("saved");
        return {
          ok: true,
          message: "Imported sample/demo records into your private account.",
        };
      } catch {
        setSyncStatus("error");
        return { ok: false, message: "Network error during import." };
      }
    }, [authMode]);

  const clearPersonalMemory =
    useCallback(async (): Promise<AuthOperationResult> => {
      if (authMode !== "authenticated") {
        return { ok: false, message: "Only available in signed-in accounts." };
      }
      setSyncStatus("syncing");
      try {
        const res = await fetch("/api/memory/mutate", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            op: "clearAllMemory",
          } satisfies MemoryMutationPayload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          memory?: FinancialMemoryState;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.memory) {
          setSyncStatus("error");
          return {
            ok: false,
            message: data.error ?? "Unable to clear account memory.",
          };
        }
        serverConfirmedRef.current = data.memory;
        setState(data.memory);
        setSyncStatus("saved");
        return {
          ok: true,
          message: "Your personal financial memory has been cleared.",
        };
      } catch {
        setSyncStatus("error");
        return { ok: false, message: "Network error while clearing memory." };
      }
    }, [authMode]);

  const summary = useMemo(
    () => calculateFinancialSummary(state, period),
    [state, period]
  );

  const integrity = useMemo(() => verifyMemoryIntegrity(state), [state]);

  const value = useMemo<FinancialMemoryContextValue>(
    () => ({
      state,
      period,
      setPeriod,
      summary,
      integrity,
      authMode,
      user,
      preferences,
      syncStatus,
      syncError,
      clearSyncError,
      updatePreferences,
      registerAccount,
      signIn,
      signOut,
      importDemoIntoAccount,
      clearPersonalMemory,
      addExpense,
      addIncome,
      addCommitment,
      settleCommitment,
      dismissCommitment,
      addExchange,
      applyRepayment,
      addSavingsGoal,
      contributeToGoal,
      resetToDemo,
    }),
    [
      state,
      period,
      summary,
      integrity,
      authMode,
      user,
      preferences,
      syncStatus,
      syncError,
      clearSyncError,
      updatePreferences,
      registerAccount,
      signIn,
      signOut,
      importDemoIntoAccount,
      clearPersonalMemory,
      addExpense,
      addIncome,
      addCommitment,
      settleCommitment,
      dismissCommitment,
      addExchange,
      applyRepayment,
      addSavingsGoal,
      contributeToGoal,
      resetToDemo,
    ]
  );

  return (
    <FinancialMemoryContext.Provider value={value}>
      {children}
    </FinancialMemoryContext.Provider>
  );
}

export function useFinancialMemory(): FinancialMemoryContextValue {
  const ctx = useContext(FinancialMemoryContext);
  if (!ctx) {
    throw new Error(
      "useFinancialMemory must be used inside FinancialMemoryProvider"
    );
  }
  return ctx;
}
