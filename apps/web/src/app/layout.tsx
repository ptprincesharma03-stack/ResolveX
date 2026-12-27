import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResolveX — Civic Grievance Portal",
  description: "Automated civic intake, triage, and live SLA tracking.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#06080c] text-[#f3f2ee] antialiased">
        {children}
      </body>
    </html>
  );
}