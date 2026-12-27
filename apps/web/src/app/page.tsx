"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

const MOTION_WORDS = ["ROUTED.", "CLUSTERED.", "ESCALATED.", "VERIFIED."];

const CARDS = [
  {
    step: "01 · INTAKE",
    tag: "text-sky-400",
    title: "Multimodal Evidence",
    desc: "Drop photos, voice notes, and GPS pins into one instant filing flow.",
  },
  {
    step: "02 · TRIAGE",
    tag: "text-indigo-400",
    title: "Smart Branch Routing",
    desc: "Auto-matches duplicates and maps to Sanitation, Water Works, Electrical, or Roads.",
  },
  {
    step: "03 · ESCALATE",
    tag: "text-emerald-400",
    title: "Official Escalation Packet",
    desc: "One-click copyable drafts, 155305 / 1916 helplines, and direct portal links.",
  },
];

export default function LandingPage() {
  const [wordIdx, setWordIdx] = useState(0);
  const [tilt, setTilt] = useState<Record<number, { rx: number; ry: number }>>({});
  const glowRef = useRef<HTMLDivElement>(null);
  const targetPos = useRef({ x: 50, y: 35 });
  const currentPos = useRef({ x: 50, y: 35 });

  useEffect(() => {
    const id = setInterval(() => {
      setWordIdx((i) => (i + 1) % MOTION_WORDS.length);
    }, 1900);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      targetPos.current = {
        x: (e.clientX / window.innerWidth) * 100,
        y: (e.clientY / window.innerHeight) * 100,
      };
    };
    const tick = () => {
      currentPos.current.x += (targetPos.current.x - currentPos.current.x) * 0.12;
      currentPos.current.y += (targetPos.current.y - currentPos.current.y) * 0.12;
      if (glowRef.current) {
        glowRef.current.style.background = `radial-gradient(520px circle at ${currentPos.current.x}% ${currentPos.current.y}%, rgba(56, 189, 248, 0.24), rgba(99, 102, 241, 0.14) 38%, transparent 72%)`;
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const handleCardMove = (idx: number, e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt((prev) => ({ ...prev, [idx]: { rx: -py * 16, ry: px * 18 } }));
  };

  const resetCard = (idx: number) => {
    setTilt((prev) => ({ ...prev, [idx]: { rx: 0, ry: 0 } }));
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[#04050a] text-white flex flex-col selection:bg-sky-400/30">
      {/* Ambient blue + liquid aura */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(1000px_520px_at_50%_-8%,rgba(37,99,235,0.28),transparent_65%),radial-gradient(720px_420px_at_12%_88%,rgba(14,165,233,0.16),transparent_65%)]" />

      {/* Mouse-tip glowing spotlight */}
      <div
        ref={glowRef}
        className="pointer-events-none fixed inset-0 z-[1] transition-opacity duration-300"
      />

      {/* Crisp grid */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,rgba(125,211,252,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(125,211,252,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_20%,#000_55%,transparent_100%)]" />

      {/* Top Bar (no Officer Portal) */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.55)] group-hover:scale-105 transition">
            <span className="font-black text-xs text-slate-950">RX</span>
          </div>
          <span className="font-black tracking-tight text-base uppercase">
            Resolve<span className="text-sky-400">X</span>
          </span>
        </Link>

        <Link
          href="/track"
          className="px-4 py-2 rounded-full bg-sky-500/10 border border-sky-400/30 text-xs font-semibold tracking-wide text-sky-200 hover:bg-sky-400/20 hover:border-sky-300/60 shadow-[0_0_20px_rgba(56,189,248,0.2)] transition"
        >
          Track Status
        </Link>
      </header>

      {/* Hero */}
      <section className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 py-12">
        <div className="mb-6 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-sky-400/30 shadow-[0_0_28px_rgba(59,130,246,0.25),inset_0_1px_0_rgba(255,255,255,0.25)]">
          <span className="h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.24em] text-sky-200">
            Delhi Civic · Live Triage
          </span>
        </div>

        <h1 className="max-w-5xl text-5xl sm:text-7xl md:text-8xl font-black uppercase tracking-[-0.05em] leading-[0.94]">
          <span className="liquid-text block">Civic Issues</span>
          <span className="mt-2 inline-flex items-center justify-center gap-3 text-white drop-shadow-[0_0_32px_rgba(56,189,248,0.45)]">
            <span
              key={MOTION_WORDS[wordIdx]}
              className="route-transition text-sky-300"
            >
              {MOTION_WORDS[wordIdx]}
            </span>
          </span>
        </h1>

        <p className="mt-6 max-w-xl text-sm sm:text-base text-slate-300/90 font-medium">
          File once with photo, voice, or text. Auto-routed to the right branch
          with an instant escalation packet.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/submit"
            className="group relative overflow-hidden px-8 py-4 rounded-2xl bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500 text-slate-950 font-black uppercase tracking-wider text-xs sm:text-sm shadow-[0_0_40px_rgba(56,189,248,0.55),inset_0_1px_0_rgba(255,255,255,0.7)] hover:scale-[1.03] active:scale-[0.98] transition"
          >
            <span className="relative z-10 flex items-center gap-2">
              Register Complaint <span>&rarr;</span>
            </span>
            <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
          </Link>

          <Link
            href="/track"
            className="px-8 py-4 rounded-2xl bg-white/[0.05] border border-sky-300/25 text-sky-100 font-bold uppercase tracking-wider text-xs sm:text-sm backdrop-blur-xl hover:bg-sky-400/15 hover:border-sky-300/50 transition"
          >
            Track Live Status
          </Link>
        </div>

        {/* 3D Tilt Cards */}
        <div
          className="mt-16 w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-5"
          style={{ perspective: "1100px" }}
        >
          {CARDS.map((c, idx) => {
            const t = tilt[idx] || { rx: 0, ry: 0 };
            return (
              <div
                key={c.step}
                onMouseMove={(e) => handleCardMove(idx, e)}
                onMouseLeave={() => resetCard(idx)}
                style={{
                  transform: `rotateX(${t.rx}deg) rotateY(${t.ry}deg)`,
                }}
                className="tilt-card text-left p-6 rounded-3xl bg-gradient-to-b from-sky-500/[0.09] to-[#080b16]/95 border border-sky-400/20 shadow-[0_20px_60px_rgba(2,6,23,0.8),inset_0_1px_0_rgba(186,230,253,0.2)] hover:border-sky-300/50 hover:shadow-[0_24px_70px_rgba(14,165,233,0.25)]"
              >
                <div className={`font-mono text-[10px] tracking-[0.22em] ${c.tag} mb-2`}>
                  {c.step}
                </div>
                <div className="text-lg font-extrabold tracking-tight text-white mb-1.5">
                  {c.title}
                </div>
                <p className="text-xs text-slate-300/80 leading-relaxed">{c.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between text-[11px] font-mono text-sky-200/50 border-t border-sky-400/10">
        <span>ResolveX · Delhi Civic</span>
        <span className="flex items-center gap-1.5 text-sky-300/80">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
          Live
        </span>
      </footer>
    </main>
  );
}