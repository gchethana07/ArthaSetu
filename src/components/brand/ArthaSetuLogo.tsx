import React, { useId } from "react";

interface ArthaSetuLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export function ArthaSetuLogo({
  size = "md",
  showTagline = false,
}: ArthaSetuLogoProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `arthasetu-bg-${uid}`;
  const arcGradId = `arthasetu-arc-${uid}`;

  const iconDim = size === "sm" ? 34 : size === "lg" ? 46 : 40;
  const titleClass =
    size === "sm"
      ? "text-[17px] font-bold tracking-[-0.02em]"
      : size === "lg"
        ? "text-[26px] font-bold tracking-[-0.025em]"
        : "text-[20px] font-bold tracking-[-0.02em]";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="relative flex shrink-0 items-center justify-center rounded-xl border border-[#236551] shadow-[0_3px_10px_-3px_rgba(17,75,58,0.35)]"
        style={{ width: iconDim, height: iconDim }}
        aria-hidden="true"
      >
        <svg
          width={iconDim}
          height={iconDim}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="rounded-[11px]"
        >
          <defs>
            <linearGradient
              id={gradId}
              x1="4"
              y1="2"
              x2="36"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#175D49" />
              <stop offset="100%" stopColor="#0C392C" />
            </linearGradient>
            <linearGradient
              id={arcGradId}
              x1="8"
              y1="10"
              x2="32"
              y2="29"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FAF9F5" />
              <stop offset="100%" stopColor="#CBE5DA" />
            </linearGradient>
          </defs>

          {/* Deep forest fintech badge background */}
          <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />

          {/* Subtle top-left inner sheen */}
          <rect
            x="1"
            y="1"
            width="38"
            height="38"
            rx="10"
            stroke="#9AD0BE"
            strokeOpacity="0.18"
            strokeWidth="1"
          />

          {/* Architectural Setu Bridge Span forming a poised 'A' silhouette */}
          <path
            d="M8.5 29.5L17.4 10.8C18.45 8.6 21.55 8.6 22.6 10.8L31.5 29.5"
            stroke={`url(#${arcGradId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Curved inner bridge vault connecting past, present, and future */}
          <path
            d="M11.8 26.2C14.3 22.2 17 20.6 20 20.6C23 20.6 25.7 22.2 28.2 26.2"
            stroke="#9AD0BE"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Voice-first 3-bar acoustic cadence nestled at the heart of the bridge */}
          <path
            d="M16.5 27.2V24.6M20 27.2V22.9M23.5 27.2V24.6"
            stroke="#E5C787"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Grounded ledger horizon bar */}
          <path
            d="M7.5 31.2H32.5"
            stroke="#9AD0BE"
            strokeOpacity="0.72"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="flex flex-col leading-none">
        <div className="flex items-baseline">
          <span className={`${titleClass} text-[var(--ink-primary)]`}>
            Artha
            <span className="font-semibold text-[var(--accent-forest)]">
              Setu
            </span>
          </span>
        </div>
        {showTagline && (
          <span className="mt-1 text-xs font-medium text-[var(--ink-muted)]">
            Your Voice, Your Money, Your Financial Memory
          </span>
        )}
      </div>
    </div>
  );
}
