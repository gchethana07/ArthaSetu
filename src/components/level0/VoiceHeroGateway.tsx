"use client";

import React, { useState } from "react";
import { Mic, MicOff, MessageSquareText, Globe2, Sparkles } from "lucide-react";

interface SamplePhrase {
  id: string;
  language: string;
  utterance: string;
  meaning: string;
  memoryType: string;
  statusLabel: string;
  statusTone: "settled" | "upcoming" | "pending";
}

const MULTILINGUAL_SAMPLES: SamplePhrase[] = [
  {
    id: "en-lent",
    language: "English",
    utterance: "“I lent ₹2,000 to Ravi yesterday.”",
    meaning: "Remembered as Money Lent to Ravi · ₹2,000 outstanding",
    memoryType: "Money Exchanged · Receivable",
    statusLabel: "Pending",
    statusTone: "pending",
  },
  {
    id: "hinglish-bill",
    language: "Hinglish",
    utterance: "“Mera ₹1,500 ka electricity bill next Friday due hai.”",
    meaning: "Remembered as an Upcoming Commitment · Not counted as spent yet",
    memoryType: "Money Committed · Bill",
    statusLabel: "Upcoming",
    statusTone: "upcoming",
  },
  {
    id: "tenglish-repay",
    language: "Telugu-English",
    utterance: "“Ravi eroju ₹500 return chesadu.”",
    meaning: "Updates Ravi’s existing loan balance from ₹2,000 to ₹1,500",
    memoryType: "Connected Repayment",
    statusLabel: "Linked",
    statusTone: "settled",
  },
  {
    id: "tamil-expense",
    language: "தமிழ் / Tamil",
    utterance: "“Innaiku groceries ku ₹300 selavu pannen.”",
    meaning: "Remembered as Money Spent on Groceries · ₹300 today",
    memoryType: "Money Spent · Expense",
    statusLabel: "Completed",
    statusTone: "settled",
  },
  {
    id: "kannada-goal",
    language: "ಕನ್ನಡ / Kannada",
    utterance: "“Laptop ge ₹20,000 save madbeku.”",
    meaning: "Remembered as Savings Intention · Target ₹20,000",
    memoryType: "Savings Goal",
    statusLabel: "Active Goal",
    statusTone: "upcoming",
  },
];

const STATUS_BADGE_CLASS: Record<SamplePhrase["statusTone"], string> = {
  settled:
    "bg-[var(--status-settled-bg)] text-[var(--status-settled-ink)] border-[#C8DDD4]",
  upcoming:
    "bg-[var(--status-upcoming-bg)] text-[var(--status-upcoming-ink)] border-[#C5DCE2]",
  pending:
    "bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)] border-[#E9D7B2]",
};

export function VoiceHeroGateway() {
  const [isListeningPreview, setIsListeningPreview] = useState(false);
  const [activeSample, setActiveSample] = useState<SamplePhrase>(
    MULTILINGUAL_SAMPLES[0]
  );

  return (
    <section
      aria-label="ArthaSetu Voice-First Companion Identity"
      className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8 lg:p-10"
    >
      {/* Subtle warm top accent bar — restrained, never loud */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#114B3A] via-[#1A6B5A] to-[#B7D3C8]"
        aria-hidden="true"
      />

      <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
        {/* Left: Core Product Identity & Voice Language */}
        <div className="space-y-5 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-tint-border)] bg-[var(--accent-tint)] px-3 py-1 text-xs font-medium text-[var(--accent-forest)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Everyday Access for All · Personal Financial Companion</span>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold tracking-wide text-[var(--accent-teal)] uppercase">
              Your financial life, remembered.
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-[2.5rem] lg:leading-[1.15]">
              Speak naturally.{" "}
              <span className="text-[var(--accent-forest)]">
                Understand your money.
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-[17px]">
              Not just what you spent. What you owe, what you are owed, and what
              is coming next.
            </p>
          </div>

          {/* Multilingual Everyday Access Pills */}
          <div className="pt-1">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <Globe2 className="h-3.5 w-3.5 text-[var(--accent-teal)]" />
              <span>
                Designed for natural speech &amp; everyday code-switching:
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {MULTILINGUAL_SAMPLES.map((sample) => {
                const selected = sample.id === activeSample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setActiveSample(sample);
                      setIsListeningPreview(false);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "border-[var(--accent-forest)] bg-[var(--accent-forest)] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--ink-secondary)] hover:border-[var(--accent-tint-border)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent-forest)]"
                    }`}
                  >
                    {sample.language}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sample Conversational Preview Card */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
                <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent-forest)]" />
                {activeSample.memoryType}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  STATUS_BADGE_CLASS[activeSample.statusTone]
                }`}
              >
                {activeSample.statusLabel}
              </span>
            </div>
            <p className="mt-2 text-base font-medium text-[var(--ink-primary)]">
              {activeSample.utterance}
            </p>
            <p className="mt-1 text-sm text-[var(--ink-secondary)]">
              {activeSample.meaning}
            </p>
          </div>
        </div>

        {/* Right: Central Voice Entry Point */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-6 py-8 text-center lg:col-span-5">
          <span className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            Central Voice Entry
          </span>

          <div className="relative my-6 flex items-center justify-center">
            {isListeningPreview && (
              <span
                className="voice-ring absolute h-28 w-28 rounded-full bg-[var(--accent-tint-border)]"
                aria-hidden="true"
              />
            )}
            <button
              type="button"
              onClick={() => setIsListeningPreview((prev) => !prev)}
              aria-pressed={isListeningPreview}
              aria-label={
                isListeningPreview
                  ? "Stop voice preview"
                  : "Tap to speak to ArthaSetu"
              }
              className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#C8DDD4] ${
                isListeningPreview
                  ? "bg-[#0C3A2C] text-white scale-[1.03]"
                  : "bg-[var(--accent-forest)] text-white hover:bg-[var(--accent-forest-hover)]"
              }`}
              style={{ boxShadow: "var(--shadow-mic)" }}
            >
              {isListeningPreview ? (
                <MicOff className="h-9 w-9" />
              ) : (
                <Mic className="h-9 w-9" />
              )}
            </button>
          </div>

          <h2 className="text-base font-semibold text-[var(--ink-primary)]">
            {isListeningPreview
              ? "Listening state preview…"
              : "Tap to speak to ArthaSetu"}
          </h2>

          <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--ink-secondary)]">
            {isListeningPreview
              ? "Calm, clear listening feedback with confirmation before anything is ever saved."
              : "No complicated forms or accounting jargon. Speak in your own words — or type whenever you prefer."}
          </p>

          <div className="mt-5 flex w-full max-w-xs items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--ink-muted)]">
            <span>Confirmation required</span>
            <span className="font-semibold text-[var(--accent-forest)]">
              Always before saving
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
