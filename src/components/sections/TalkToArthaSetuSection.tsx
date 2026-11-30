"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Send,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Pencil,
  X,
  Globe2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useFinancialMemory } from "@/context/FinancialMemoryContext";
import {
  IntentParseOutcome,
  ParsedFinancialDraft,
  ParsedIntentType,
  parseFinancialUtterance,
} from "@/engine/intentParser";
import { FinancialQAResult } from "@/engine/financialQA";
import { EngineResult } from "@/engine/memoryEngine";
import { FinancialAnswerCard } from "@/components/shared/FinancialAnswerCard";
import { formatINR, formatShortDate } from "@/lib/format";
import { NavSectionId } from "@/types/financial";

type VoiceFlowStatus =
  | "idle"
  | "requesting_permission"
  | "listening"
  | "processing"
  | "clarification"
  | "confirming"
  | "saving"
  | "saved"
  | "answered"
  | "error";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const SPEECH_LOCALES = [
  { code: "en-IN", label: "English (India)" },
  { code: "hi-IN", label: "Hindi (hi-IN)" },
  { code: "te-IN", label: "Telugu (te-IN)" },
  { code: "ta-IN", label: "Tamil (ta-IN)" },
  { code: "kn-IN", label: "Kannada (kn-IN)" },
];

const EXAMPLE_PHRASES = [
  "I lent ₹2,000 to Ravi yesterday.",
  "Ravi returned ₹500 today.",
  "My electricity bill of ₹1,500 is due next Friday.",
  "I paid my electricity bill.",
  "I want to save ₹20,000 for a laptop.",
  "I spent ₹300 on groceries today.",
  "I spent ₹300 or ₹3,000 on groceries today.",
];

const QUESTION_EXAMPLES = [
  "Give me a summary of my financial situation.",
  "How much have I spent this month?",
  "What are my biggest expenses?",
  "Which payments are coming up?",
  "What bills are overdue?",
  "How much does Ravi owe me?",
  "How much money do I still owe others?",
  "How much have I recovered from the money I lent?",
];

const INTENT_DISPLAY_LABELS: Record<ParsedIntentType, string> = {
  expense: "Expense (Completed)",
  income: "Income (Received)",
  commitment_create: "Upcoming Commitment",
  commitment_pay: "Settle Existing Commitment",
  lent: "Money Lent (Receivable)",
  borrowed: "Money Borrowed (Payable)",
  repayment: "Loan Repayment (Linked)",
  savings_goal: "New Savings Goal",
  savings_contribution: "Savings Contribution",
};

interface TalkToArthaSetuSectionProps {
  onNavigate?: (section: NavSectionId) => void;
  pendingPrompt?: { text: string; nonce: number } | null;
  onConsumePrompt?: () => void;
}

export function TalkToArthaSetuSection({
  onNavigate,
  pendingPrompt,
  onConsumePrompt,
}: TalkToArthaSetuSectionProps) {
  const {
    state,
    addExpense,
    addIncome,
    addCommitment,
    settleCommitment,
    addExchange,
    applyRepayment,
    addSavingsGoal,
    contributeToGoal,
  } = useFinancialMemory();

  const [speechSupported, setSpeechSupported] = useState<boolean | null>(null);
  const [speechLocale, setSpeechLocale] = useState("en-IN");
  const [flowStatus, setFlowStatus] = useState<VoiceFlowStatus>("idle");
  const [transcriptText, setTranscriptText] = useState("");
  const [interimText, setInterimText] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [parseOutcome, setParseOutcome] = useState<IntentParseOutcome | null>(
    null
  );
  const [draft, setDraft] = useState<ParsedFinancialDraft | null>(null);
  const [isEditingPreview, setIsEditingPreview] = useState(false);
  const [clarifyInput, setClarifyInput] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [qaResult, setQaResult] = useState<FinancialQAResult | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const manualInputRef = useRef<HTMLTextAreaElement | null>(null);
  const latestTranscriptRef = useRef("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    setSpeechSupported(Boolean(ctor));

    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const analyzeUtterance = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setFlowStatus("error");
      setStatusMessage(
        "No speech or text was captured. Please tap the mic again or type your financial event below."
      );
      return;
    }

    setFlowStatus("processing");
    setStatusMessage("Understanding intent and checking your financial memory…");
    setSavedNotice(null);
    setQaResult(null);
    setClarifyInput("");

    const outcome = parseFinancialUtterance(trimmed, state);
    setParseOutcome(outcome);

    if (outcome.kind === "ready") {
      setDraft(outcome.draft);
      setIsEditingPreview(false);
      setFlowStatus("confirming");
      setStatusMessage(null);
    } else if (outcome.kind === "clarification") {
      setDraft(null);
      setFlowStatus("clarification");
      setStatusMessage(outcome.question);
    } else {
      setDraft(null);
      setQaResult(outcome.qaResult);
      setFlowStatus("answered");
      setStatusMessage(null);
    }
  };

  useEffect(() => {
    if (!pendingPrompt?.text) return;
    setTranscriptText(pendingPrompt.text);
    analyzeUtterance(pendingPrompt.text);
    onConsumePrompt?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt?.nonce]);

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error if already stopped
    }
  };

  const startListening = async () => {
    if (typeof window === "undefined") return;

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechSupported(false);
      setFlowStatus("error");
      setStatusMessage(
        "Browser speech recognition is not supported in this browser. You can edit or type directly in the text box below."
      );
      manualInputRef.current?.focus();
      return;
    }

    setSavedNotice(null);
    setQaResult(null);
    setParseOutcome(null);
    setDraft(null);
    setStatusMessage(null);
    setInterimText("");
    latestTranscriptRef.current = "";
    setFlowStatus("requesting_permission");

    // Probe microphone permission when mediaDevices is available
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        setFlowStatus("error");
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setStatusMessage(
            "Microphone permission was denied. Please enable microphone access in your browser settings, or type your event below."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setStatusMessage(
            "No microphone was found on this device. Use the text box below to type naturally."
          );
        } else {
          setStatusMessage(
            "Could not access the microphone. You can still type your financial note below."
          );
        }
        manualInputRef.current?.focus();
        return;
      }
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = speechLocale;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      let hadRecognitionError = false;

      recognition.onstart = () => {
        setFlowStatus("listening");
        setStatusMessage("Listening… Speak naturally in your own words.");
      };

      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript ?? "";
          if (event.results[i].isFinal) {
            finalChunk += piece;
          } else {
            interimChunk += piece;
          }
        }
        if (finalChunk) {
          const combined = `${latestTranscriptRef.current} ${finalChunk}`.trim();
          latestTranscriptRef.current = combined;
          setTranscriptText(combined);
        }
        setInterimText(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        hadRecognitionError = true;
        setInterimText("");
        setFlowStatus("error");
        switch (event.error) {
          case "not-allowed":
          case "service-not-allowed":
            setStatusMessage(
              "Microphone permission was blocked. Allow microphone access or type your message below."
            );
            break;
          case "no-speech":
            setStatusMessage(
              "No speech was detected. Try speaking closer to the mic, or type directly below."
            );
            break;
          case "audio-capture":
            setStatusMessage(
              "Unable to capture audio from your microphone. Please check your device or use text input."
            );
            break;
          case "network":
            setStatusMessage(
              "Speech recognition encountered a network issue. Use the manual text input below — it works offline too."
            );
            break;
          case "aborted":
            setStatusMessage("Listening stopped.");
            break;
          default:
            setStatusMessage(
              `Speech recognition error (${event.error}). Please type or edit your note below.`
            );
        }
      };

      recognition.onend = () => {
        setInterimText("");
        if (hadRecognitionError) return;
        const captured = latestTranscriptRef.current.trim();
        if (captured) {
          analyzeUtterance(captured);
        } else {
          setFlowStatus("error");
          setStatusMessage(
            "No speech was recognized. Please try again or type your event below."
          );
        }
      };

      recognition.start();
    } catch {
      setFlowStatus("error");
      setStatusMessage(
        "Could not start browser speech recognition. Use the manual text box below instead."
      );
      manualInputRef.current?.focus();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    analyzeUtterance(transcriptText);
  };

  const handleSelectExample = (phrase: string) => {
    setTranscriptText(phrase);
    analyzeUtterance(phrase);
  };

  const handleResolveAmountClarification = (chosenAmount: number) => {
    if (!parseOutcome || parseOutcome.kind !== "clarification") return;
    const partial = parseOutcome.partialDraft;
    if (partial?.intent) {
      // Re-run with clarified amount embedded
      const rebuilt = `${transcriptText.replace(/(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\s*(?:or|\/)\s*(?:₹|rs\.?|inr)?\s*\d[\d,]*)?/i, "").trim()} ₹${chosenAmount}`;
      setTranscriptText(rebuilt);
      analyzeUtterance(rebuilt);
    } else {
      const rebuilt = transcriptText.replace(
        /(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d+)?\s*(?:or|\/)\s*(?:₹|rs\.?|inr)?\s*\d[\d,]*(?:\.\d+)?/i,
        `₹${chosenAmount}`
      );
      setTranscriptText(rebuilt);
      analyzeUtterance(rebuilt);
    }
  };

  const handleResolveClarificationInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parseOutcome || parseOutcome.kind !== "clarification") return;
    const val = clarifyInput.trim();
    if (!val) return;

    const reason = parseOutcome.reason;
    const partial = parseOutcome.partialDraft;

    if (reason === "missing_amount" && partial?.intent) {
      const num = Number(val.replace(/[,₹\s]/g, ""));
      if (!Number.isFinite(num) || num <= 0) {
        setStatusMessage("Please enter a valid positive rupee amount.");
        return;
      }
      const nextDraft: ParsedFinancialDraft = {
        intent: partial.intent,
        rawText: transcriptText,
        amount: num,
        date: partial.date ?? state.referenceDate,
        dateLabel:
          partial.dateLabel ?? formatShortDate(partial.date ?? state.referenceDate),
        category: partial.category,
        description: partial.description,
        source: partial.source,
        payee: partial.payee,
        person: partial.person,
        direction: partial.direction,
        goalName: partial.goalName,
      };
      setDraft(nextDraft);
      setFlowStatus("confirming");
      setStatusMessage(null);
      return;
    }

    if (reason === "missing_person" && partial?.intent && partial.amount) {
      const nextDraft: ParsedFinancialDraft = {
        intent: partial.intent,
        rawText: transcriptText,
        amount: partial.amount,
        date: partial.date ?? state.referenceDate,
        dateLabel:
          partial.dateLabel ?? formatShortDate(partial.date ?? state.referenceDate),
        person: val,
        direction: partial.direction,
      };
      if (partial.intent === "repayment") {
        // Re-evaluate against stored loans for this person
        analyzeUtterance(`${val} returned ₹${partial.amount} on ${nextDraft.date}`);
      } else {
        setDraft(nextDraft);
        setFlowStatus("confirming");
        setStatusMessage(null);
      }
      return;
    }

    // Fallback: re-analyze combined text
    const combined = `${transcriptText} ${val}`.trim();
    setTranscriptText(combined);
    analyzeUtterance(combined);
  };

  const handleConfirmAndSave = () => {
    if (!draft) return;
    setFlowStatus("saving");

    let result: EngineResult;
    const amount = Number(draft.amount);

    switch (draft.intent) {
      case "expense":
        result = addExpense(
          {
            amount,
            category: draft.category || "General",
            date: draft.date,
            description: draft.description || draft.category || "Expense",
          },
          { allowDuplicate: false }
        );
        break;

      case "income":
        result = addIncome({
          amount,
          source: draft.source || "Income",
          date: draft.date,
          description: draft.description || draft.source || "Income",
        });
        break;

      case "commitment_create":
        result = addCommitment({
          amount,
          payee: draft.payee || "Upcoming Bill",
          dueDate: draft.date,
          dueLabel: draft.dateLabel,
          recurrence: draft.recurrence ?? "One-time",
        });
        break;

      case "commitment_pay":
        if (!draft.matchedCommitment) {
          setFlowStatus("error");
          setStatusMessage("No matching commitment selected.");
          return;
        }
        result = settleCommitment({
          commitmentId: draft.matchedCommitment.id,
          paidDate: draft.date,
          paidAmount: amount,
          scheduleNextOccurrence:
            draft.matchedCommitment.recurrence !== "One-time",
        });
        break;

      case "lent":
      case "borrowed":
        result = addExchange({
          direction: draft.intent,
          person: draft.person || "",
          amount,
          date: draft.date,
        });
        break;

      case "repayment":
        result = applyRepayment({
          exchangeId: draft.matchedExchange?.id,
          person: draft.person,
          amount,
          date: draft.date,
        });
        break;

      case "savings_goal":
        result = addSavingsGoal({
          name: draft.goalName || "Savings Goal",
          targetAmount: amount,
          targetDate: draft.targetDate || "2027-03-31",
        });
        break;

      case "savings_contribution":
        if (!draft.matchedGoal) {
          setFlowStatus("error");
          setStatusMessage("No savings goal selected.");
          return;
        }
        result = contributeToGoal({
          goalId: draft.matchedGoal.id,
          amount,
          date: draft.date,
        });
        break;
    }

    if (result.ok) {
      setFlowStatus("saved");
      setSavedNotice(result.message);
      setStatusMessage(null);
      setDraft(null);
      setParseOutcome(null);
      setIsEditingPreview(false);
    } else {
      setFlowStatus("error");
      setStatusMessage(result.message);
    }
  };

  const handleCancelDraft = () => {
    setDraft(null);
    setParseOutcome(null);
    setIsEditingPreview(false);
    setFlowStatus("idle");
    setStatusMessage("Cancelled — nothing was saved.");
  };

  return (
    <div className="space-y-6">
      {/* Voice-First Hero & Central Microphone Entry (Preserves Level 0 Identity & Design System) */}
      <section
        aria-label="Talk to ArthaSetu voice interface"
        className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8"
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#114B3A] via-[#1A6B5A] to-[#B7D3C8]"
          aria-hidden="true"
        />

        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          {/* Identity & Manual Fallback */}
          <div className="space-y-4 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-1 text-xs font-medium text-[var(--accent-forest)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Talk to ArthaSetu · Voice &amp; Text Companion</span>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-wider text-[var(--accent-teal)] uppercase">
                Your financial life, remembered.
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                Speak naturally.{" "}
                <span className="text-[var(--accent-forest)]">
                  Understand your money.
                </span>
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Not just what you spent. What you owe, what you are owed, and
                what is coming next. Every event is previewed and confirmed
                before saving.
              </p>
            </div>

            {/* Speech Locale & Honest Support Status */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)]">
                <Globe2 className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
                <span>Speech locale:</span>
                <select
                  value={speechLocale}
                  onChange={(e) => setSpeechLocale(e.target.value)}
                  className="bg-transparent font-semibold text-[var(--ink-primary)] focus:outline-none"
                >
                  {SPEECH_LOCALES.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </label>

              {speechSupported === false && (
                <span className="text-xs font-medium text-[var(--status-pending-ink)]">
                  Browser speech API unavailable — manual text fallback active
                </span>
              )}
            </div>

            {/* Editable Recognized Speech / Manual Text Fallback */}
            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div className="relative">
                <textarea
                  ref={manualInputRef}
                  rows={2}
                  value={
                    interimText
                      ? `${transcriptText} ${interimText}`.trim()
                      : transcriptText
                  }
                  onChange={(e) => {
                    setTranscriptText(e.target.value);
                    latestTranscriptRef.current = e.target.value;
                  }}
                  placeholder='Speak via mic or type here — e.g. "I lent ₹2,000 to Ravi yesterday."'
                  aria-label="Recognized speech or typed financial note"
                  className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-forest)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-forest)]" />
                  You can edit recognized text anytime before confirming.
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Understand &amp; Preview</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right: Central Microphone Control & State Display */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-8 text-center lg:col-span-5">
            <span className="text-[11px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              {flowStatus === "listening"
                ? "Listening"
                : flowStatus === "requesting_permission"
                  ? "Checking Mic Permission"
                  : flowStatus === "processing"
                    ? "Processing"
                    : flowStatus === "confirming"
                      ? "Awaiting Confirmation"
                      : flowStatus === "saving"
                        ? "Saving"
                        : "Voice Entry"}
            </span>

            <div className="relative my-5 flex items-center justify-center">
              {flowStatus === "listening" && (
                <span
                  className="voice-ring absolute h-28 w-28 rounded-full bg-[var(--accent-tint-border)]"
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                onClick={
                  flowStatus === "listening" ? stopListening : startListening
                }
                disabled={
                  flowStatus === "requesting_permission" ||
                  flowStatus === "saving"
                }
                aria-pressed={flowStatus === "listening"}
                aria-label={
                  flowStatus === "listening"
                    ? "Stop listening"
                    : "Tap to speak to ArthaSetu"
                }
                className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#C8DDD4] disabled:opacity-60 ${
                  flowStatus === "listening"
                    ? "bg-[#0C3A2C] text-white scale-[1.03]"
                    : "bg-[var(--accent-forest)] text-white hover:bg-[var(--accent-forest-hover)]"
                }`}
                style={{ boxShadow: "var(--shadow-mic)" }}
              >
                {flowStatus === "processing" ||
                flowStatus === "requesting_permission" ||
                flowStatus === "saving" ? (
                  <Loader2 className="h-9 w-9 animate-spin" />
                ) : flowStatus === "listening" ? (
                  <MicOff className="h-9 w-9" />
                ) : (
                  <Mic className="h-9 w-9" />
                )}
              </button>
            </div>

            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              {flowStatus === "listening"
                ? "Tap to stop listening"
                : speechSupported === false
                  ? "Mic speech recognition unsupported here"
                  : "Tap to speak to ArthaSetu"}
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--ink-secondary)]">
              {speechSupported === false
                ? "Type or pick an example phrase on the left — full Financial Memory Engine works identically."
                : "Browser speech recognition varies by browser/language. Edit recognized words or type anytime."}
            </p>
          </div>
        </div>
      </section>

      {/* Active Status / Error Banner */}
      {statusMessage && flowStatus !== "clarification" && (
        <div
          role="status"
          className={`flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between ${
            flowStatus === "error"
              ? "border-[#E9C5C2] bg-[var(--status-overdue-bg)] text-[var(--status-overdue-ink)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs font-medium leading-relaxed sm:text-sm">
              {statusMessage}
            </p>
          </div>
        </div>
      )}

      {/* Level 4 Financial Intelligence Q&A Response Card */}
      {flowStatus === "answered" && qaResult && (
        <FinancialAnswerCard
          result={qaResult}
          onSelectQuery={(q) => handleSelectExample(q)}
          onNavigate={onNavigate}
        />
      )}

      {/* Saved Success Banner */}
      {flowStatus === "saved" && savedNotice && (
        <section
          aria-label="Saved financial event confirmation"
          className="rounded-2xl border border-[#C8DDD4] bg-[var(--status-settled-bg)] p-5 text-[var(--status-settled-ink)]"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Saved to Financial Memory</p>
                <p className="mt-0.5 text-xs sm:text-sm">{savedNotice}</p>
              </div>
            </div>
            {onNavigate && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate("home")}
                  className="rounded-lg bg-[var(--accent-forest)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  View Overview
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("activity")}
                  className="rounded-lg border border-[#C8DDD4] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--accent-forest)] cursor-pointer"
                >
                  Timeline
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Clarification Card (Ambiguous amounts, missing names, multiple loans/bills, existing savings goal) */}
      {flowStatus === "clarification" &&
        parseOutcome?.kind === "clarification" && (
          <section
            aria-label="Clarification required"
            className="rounded-2xl border border-[#E9D7B2] bg-[var(--status-pending-bg)] p-5 shadow-[var(--shadow-card)] sm:p-6"
          >
            <p className="text-xs font-semibold tracking-wider text-[var(--status-pending-ink)] uppercase">
              Clarification Needed — Nothing Saved Yet
            </p>
            <h2 className="mt-1 text-base font-semibold text-[var(--ink-primary)]">
              {parseOutcome.question}
            </h2>

            {/* 1. Ambiguous amount choices */}
            {parseOutcome.amountChoices && (
              <div className="mt-4 flex flex-wrap gap-2.5">
                {parseOutcome.amountChoices.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleResolveAmountClarification(amt)}
                    className="tabular-currency rounded-xl border border-[var(--accent-forest)] bg-white px-4 py-2 text-sm font-semibold text-[var(--accent-forest)] hover:bg-[var(--accent-tint)] cursor-pointer"
                  >
                    {formatINR(amt)}
                  </button>
                ))}
              </div>
            )}

            {/* 2. Multiple outstanding loan/borrowing choices */}
            {parseOutcome.exchangeChoices && (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {parseOutcome.exchangeChoices.map((exc) => (
                  <button
                    key={exc.id}
                    type="button"
                    onClick={() => {
                      const partial = parseOutcome.partialDraft;
                      setDraft({
                        intent: "repayment",
                        rawText: transcriptText,
                        amount: partial?.amount,
                        date: partial?.date ?? state.referenceDate,
                        dateLabel:
                          partial?.dateLabel ??
                          formatShortDate(state.referenceDate),
                        person: exc.person,
                        direction: exc.direction,
                        matchedExchange: exc,
                      });
                      setFlowStatus("confirming");
                      setStatusMessage(null);
                    }}
                    className="rounded-xl border border-[#E9D7B2] bg-white p-3.5 text-left hover:border-[var(--accent-forest)] cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {exc.direction === "lent"
                        ? `Lent to ${exc.person}`
                        : `Borrowed from ${exc.person}`}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      Original{" "}
                      <span className="tabular-currency font-medium">
                        {formatINR(exc.originalAmount)}
                      </span>{" "}
                      ({formatShortDate(exc.date)}) · Remaining{" "}
                      <span className="tabular-currency font-semibold text-[var(--accent-forest)]">
                        {formatINR(exc.remainingAmount)}
                      </span>
                    </p>
                  </button>
                ))}
              </div>
            )}

            {/* 3. Multiple open commitment choices */}
            {parseOutcome.commitmentChoices && (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {parseOutcome.commitmentChoices.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const partial = parseOutcome.partialDraft;
                      setDraft({
                        intent: "commitment_pay",
                        rawText: transcriptText,
                        amount: partial?.amount ?? c.amount,
                        date: partial?.date ?? state.referenceDate,
                        dateLabel:
                          partial?.dateLabel ??
                          formatShortDate(state.referenceDate),
                        payee: c.payee,
                        matchedCommitment: c,
                      });
                      setFlowStatus("confirming");
                      setStatusMessage(null);
                    }}
                    className="rounded-xl border border-[#E9D7B2] bg-white p-3.5 text-left hover:border-[var(--accent-forest)] cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {c.payee}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      <span className="tabular-currency font-semibold">
                        {formatINR(c.amount)}
                      </span>{" "}
                      · Due {c.dueLabel}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {/* 4. Existing savings goal disambiguation */}
            {parseOutcome.reason === "existing_savings_goal" &&
              parseOutcome.goalChoice && (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const g = parseOutcome.goalChoice!;
                      const partial = parseOutcome.partialDraft;
                      setDraft({
                        intent: "savings_contribution",
                        rawText: transcriptText,
                        amount: partial?.amount,
                        date: partial?.date ?? state.referenceDate,
                        dateLabel:
                          partial?.dateLabel ??
                          formatShortDate(state.referenceDate),
                        goalName: g.name,
                        matchedGoal: g,
                      });
                      setFlowStatus("confirming");
                      setStatusMessage(null);
                    }}
                    className="rounded-xl bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Add {formatINR(parseOutcome.partialDraft?.amount ?? 0)} to{" "}
                    {parseOutcome.goalChoice.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const g = parseOutcome.goalChoice!;
                      const partial = parseOutcome.partialDraft;
                      setDraft({
                        intent: "savings_goal",
                        rawText: transcriptText,
                        amount: partial?.amount,
                        date: partial?.date ?? state.referenceDate,
                        dateLabel:
                          partial?.dateLabel ??
                          formatShortDate(state.referenceDate),
                        goalName: `${g.name} (New)`,
                        targetDate: "2027-06-30",
                      });
                      setIsEditingPreview(true);
                      setFlowStatus("confirming");
                      setStatusMessage(null);
                    }}
                    className="rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer"
                  >
                    Create a separate goal
                  </button>
                </div>
              )}

            {/* 5. Missing amount or person inline resolution */}
            {(parseOutcome.reason === "missing_amount" ||
              parseOutcome.reason === "missing_person") && (
              <form
                onSubmit={handleResolveClarificationInput}
                className="mt-4 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type={
                    parseOutcome.reason === "missing_amount" ? "number" : "text"
                  }
                  min={
                    parseOutcome.reason === "missing_amount" ? "1" : undefined
                  }
                  required
                  value={clarifyInput}
                  onChange={(e) => setClarifyInput(e.target.value)}
                  placeholder={
                    parseOutcome.reason === "missing_amount"
                      ? "Enter amount in ₹ (e.g. 500)"
                      : "Enter person name (e.g. Ravi)"
                  }
                  className="flex-1 rounded-xl border border-[#E9D7B2] bg-white px-3.5 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-forest)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--accent-forest)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Continue to Preview
                </button>
              </form>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={handleCancelDraft}
                className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </section>
        )}

      {/* Structured Transaction Preview & Mandatory Confirmation Card */}
      {flowStatus === "confirming" && draft && (
        <section
          aria-label="Structured transaction confirmation preview"
          className="rounded-2xl border-2 border-[var(--accent-forest)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wider text-[var(--accent-forest)] uppercase">
              Confirm Before Saving
            </span>
            <span className="rounded-full border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-0.5 text-xs font-semibold text-[var(--accent-forest)]">
              {INTENT_DISPLAY_LABELS[draft.intent]}
            </span>
          </div>

          {!isEditingPreview ? (
            <div className="mt-4 grid gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Detected event
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                  {INTENT_DISPLAY_LABELS[draft.intent]}
                </p>
              </div>

              {draft.person && (
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Person
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                    {draft.person}
                  </p>
                </div>
              )}

              {draft.category && (
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Category
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                    {draft.category}
                  </p>
                </div>
              )}

              {draft.source && (
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Source
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                    {draft.source}
                  </p>
                </div>
              )}

              {draft.payee && (
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Payee / Bill
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                    {draft.payee}
                  </p>
                </div>
              )}

              {draft.goalName && (
                <div>
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Savings Goal
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                    {draft.goalName}
                  </p>
                </div>
              )}

              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Amount
                </p>
                <p className="tabular-currency mt-0.5 text-base font-semibold text-[var(--accent-forest)]">
                  {formatINR(draft.amount ?? 0)}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {draft.intent === "commitment_create" ? "Due Date" : "Date"}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--ink-primary)]">
                  {draft.dateLabel}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  value={draft.amount ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, amount: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                  Date
                </label>
                <input
                  type="date"
                  value={draft.date}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      date: e.target.value,
                      dateLabel: formatShortDate(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                />
              </div>

              {draft.person !== undefined && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                    Person
                  </label>
                  <input
                    type="text"
                    value={draft.person}
                    onChange={(e) =>
                      setDraft({ ...draft, person: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              {draft.category !== undefined && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                    Category
                  </label>
                  <input
                    type="text"
                    value={draft.category}
                    onChange={(e) =>
                      setDraft({ ...draft, category: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              {draft.payee !== undefined && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                    Payee
                  </label>
                  <input
                    type="text"
                    value={draft.payee}
                    onChange={(e) =>
                      setDraft({ ...draft, payee: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}

              {draft.goalName !== undefined && (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--ink-muted)]">
                    Goal Name
                  </label>
                  <input
                    type="text"
                    value={draft.goalName}
                    onChange={(e) =>
                      setDraft({ ...draft, goalName: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {/* Relationship Context Preview */}
          {draft.matchedExchange && (
            <p className="mt-3 text-xs text-[var(--ink-secondary)]">
              Links to existing{" "}
              <span className="font-semibold">
                {draft.matchedExchange.direction === "lent" ? "loan to" : "borrowing from"}{" "}
                {draft.matchedExchange.person}
              </span>{" "}
              (currently {formatINR(draft.matchedExchange.remainingAmount)}{" "}
              remaining →{" "}
              <span className="font-semibold text-[var(--accent-forest)]">
                {formatINR(
                  Math.max(
                    0,
                    draft.matchedExchange.remainingAmount - (draft.amount ?? 0)
                  )
                )}{" "}
                after confirmation
              </span>
              ). Not counted as income.
            </p>
          )}

          {draft.matchedCommitment && (
            <p className="mt-3 text-xs text-[var(--ink-secondary)]">
              Updates existing commitment{" "}
              <span className="font-semibold">
                {draft.matchedCommitment.payee}
              </span>{" "}
              to <span className="font-semibold text-[var(--accent-forest)]">Paid</span>{" "}
              and links one settlement expense without double-counting.
            </p>
          )}

          {draft.intent === "commitment_create" && (
            <p className="mt-3 text-xs text-[var(--ink-secondary)]">
              Saved as an upcoming obligation — will{" "}
              <span className="font-semibold">not</span> be treated as already
              spent.
            </p>
          )}

          <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              Is this correct? Should I save it?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCancelDraft}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingPreview((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-white px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[#C8DDD4] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{isEditingPreview ? "Done Editing" : "Edit"}</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmAndSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-forest)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-forest-hover)] cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Confirm and Save</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Try Conversational Phrases */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Record financial events (with confirmation)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Tap any phrase to test intent extraction, relationship matching,
              clarification, and confirmation before saving.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLE_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => handleSelectExample(phrase)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[#C8DDD4] hover:bg-[var(--accent-tint)] hover:text-[var(--accent-forest)] cursor-pointer"
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-hairline)] pt-4">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
              Ask financial intelligence questions
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Calculated directly from your stored records — cash flow,
              commitments, receivables, payables, and savings stay distinct.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUESTION_EXAMPLES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSelectExample(q)}
                  className="rounded-lg border border-[var(--accent-tint-border)] bg-[var(--accent-tint)]/60 px-3 py-1.5 text-xs font-medium text-[var(--accent-forest)] transition-colors hover:bg-[var(--accent-tint)] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
