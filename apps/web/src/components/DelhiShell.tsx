"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function DelhiShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!spotlightRef.current) return;
      spotlightRef.current.style.background = `radial-gradient(460px circle at ${e.clientX}px ${e.clientY}px, rgba(99, 102, 241, 0.14), transparent 70%)`;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  return (
    <div className="relative min-h-[100dvh] w-full max-w-full overflow-x-clip bg-[#06080c] text-[#f3f2ee] flex flex-col">
      <div className="pointer-events-none fixed inset-0 delhi-mesh" />
      <div className="pointer-events-none fixed inset-y-0 w-1/2 sm:w-1/3 motion-blur-bar" />
      <div ref={spotlightRef} className="pointer-events-none fixed inset-0 z-[1] hidden md:block" />

      <header className="relative z-10 w-full border-b border-white/[0.07] bg-[#06080c]/80 backdrop-blur-xl">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-0 sm:h-16 flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.85)]" />
            <span className="font-semibold tracking-tight text-sm text-white">
              ResolveX
            </span>
            <span className="hidden sm:inline text-[11px] font-mono uppercase tracking-[0.18em] text-sky-300/80 border-l border-white/15 pl-3">
              Civic Grievance Portal
            </span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2 text-xs font-medium">
            <Link
              href="/"
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                pathname === "/" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              Overview
            </Link>
            <Link
              href="/submit"
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                pathname === "/submit"
                  ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/35"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              File Report
            </Link>
            <Link
              href="/track"
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                pathname === "/track"
                  ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/35"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Track
            </Link>
          </nav>
        </div>
      </header>

      <div key={pathname} className="relative z-10 flex-1 flex flex-col w-full route-reveal">
        {children}
      </div>

      <footer className="relative z-10 w-full border-t border-white/[0.07] bg-[#06080c]/85">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left text-[11px] font-mono text-zinc-400">
          <span>ResolveX · Automated Civic Intake & Routing</span>
          <span>Live SLA Tracking & Escalation</span>
        </div>
      </footer>
    </div>
  );
}