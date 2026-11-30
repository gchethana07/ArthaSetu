"use client";

import React, { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  FinancialMemoryProvider,
  useFinancialMemory,
} from "@/context/FinancialMemoryContext";
import { HomeOverviewSection } from "@/components/sections/HomeOverviewSection";
import { TalkToArthaSetuSection } from "@/components/sections/TalkToArthaSetuSection";
import { FinancialMemorySection } from "@/components/sections/FinancialMemorySection";
import { MoneySpentSection } from "@/components/sections/MoneySpentSection";
import { UpcomingCommitmentsSection } from "@/components/sections/UpcomingCommitmentsSection";
import { MoneyExchangedSection } from "@/components/sections/MoneyExchangedSection";
import { SavingsGoalsSection } from "@/components/sections/SavingsGoalsSection";
import { ActivityHistorySection } from "@/components/sections/ActivityHistorySection";
import { ProfilePreferencesSection } from "@/components/sections/ProfilePreferencesSection";
import { NavSectionId } from "@/types/financial";

function ArthaSetuWorkspace() {
  const [activeSection, setActiveSection] = useState<NavSectionId>("home");
  const [pendingPrompt, setPendingPrompt] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const { preferences, updatePreferences } = useFinancialMemory();

  const handleLaunchTalkPrompt = (utterance: string) => {
    setPendingPrompt({ text: utterance, nonce: Date.now() });
    setActiveSection("talk");
  };

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
    >
      {activeSection === "home" && (
        <HomeOverviewSection
          onNavigate={setActiveSection}
          onLaunchTalkPrompt={handleLaunchTalkPrompt}
        />
      )}

      {activeSection === "talk" && (
        <TalkToArthaSetuSection
          onNavigate={setActiveSection}
          pendingPrompt={pendingPrompt}
          onConsumePrompt={() => setPendingPrompt(null)}
        />
      )}

      {activeSection === "memory" && (
        <FinancialMemorySection onNavigate={setActiveSection} />
      )}

      {activeSection === "spent" && (
        <MoneySpentSection onNavigate={setActiveSection} />
      )}

      {activeSection === "commitments" && (
        <UpcomingCommitmentsSection onNavigate={setActiveSection} />
      )}

      {activeSection === "exchanged" && (
        <MoneyExchangedSection onNavigate={setActiveSection} />
      )}

      {activeSection === "savings" && (
        <SavingsGoalsSection onNavigate={setActiveSection} />
      )}

      {activeSection === "activity" && <ActivityHistorySection />}

      {activeSection === "profile" && (
        <ProfilePreferencesSection
          preferences={preferences}
          onUpdatePreferences={(next) => {
            void updatePreferences(next);
          }}
        />
      )}
    </AppShell>
  );
}

export default function ArthaSetuPage() {
  return (
    <FinancialMemoryProvider>
      <ArthaSetuWorkspace />
    </FinancialMemoryProvider>
  );
}
