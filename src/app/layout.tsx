import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ArthaSetu — Your Voice, Your Money, Your Financial Memory",
  description:
    "Your financial life, remembered. Speak naturally. Understand your money. Not just what you spent. What you owe, what you are owed, and what is coming next.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#114B3A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] selection:bg-[#E9F2EE] selection:text-[#114B3A]">
        {children}
      </body>
    </html>
  );
}
