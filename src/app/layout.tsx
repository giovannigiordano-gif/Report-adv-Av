import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Performance Hub · Abbigliamento Vincente", template: "%s · Performance Hub" },
  description: "KPI Meta Ads e Instagram dei clienti Abbigliamento Vincente, con analisi AI e report PDF.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#013570", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-dvh bg-cream">{children}</body>
    </html>
  );
}
