"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { DelhiShell } from "@/components/DelhiShell";

type TicketRecord = {
  ticket_code?: string;
  title?: string;
  description?: string;
  department?: string;
  category?: string;
  priority?: string;
  status?: string;
  location_text?: string;
  sla_text?: string;
  intake_mode?: string;
  image_url?: string | null;
  audio_url?: string | null;
  created_at?: string;
};

export default function TrackPage() {
  const [ticketCode, setTicketCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketRecord | null>(null);

  async function lookupTicket(rawCode: string) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;

    setTicketCode(clean);
    setLoading(true);
    setError(null);

    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000")
        .replace(/\/+$/, "")
        .replace(/\/api\/v1$/, "");
      const res = await fetch(`${apiBase}/api/v1/tickets/${encodeURIComponent(clean)}`);

      if (!res.ok) {
        throw new Error(`Ticket ${clean} not found (${res.status})`);
      }

      const data = await res.json();
      setTicket(data.ticket || data);

      // Keep the browser URL synced with the tracked ticket ID
      const nextUrl = `/track?ticket=${encodeURIComponent(clean)}`;
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    } catch (err) {
      setTicket(null);
      setError(err instanceof Error ? err.message : "Failed to load ticket.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get("ticket") || params.get("code");
    if (codeFromUrl) {
      void lookupTicket(codeFromUrl);
    }
  }, []);

  return (
    <DelhiShell>
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0d13]/85 px-4 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:border-indigo-400/40 hover:text-white transition"
            >
              &larr; Back to Portal
            </Link>
            <span className="h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_12px_rgba(56,189,248,0.9)]" />
            <span className="text-sm font-semibold text-white">Live Ticket Tracker</span>
          </div>
          <Link
            href="/submit"
            className="rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
          >
            + File New Complaint
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupTicket(ticketCode);
          }}
          className="delhi-card rounded-2xl p-4 flex flex-wrap gap-3"
        >
          <input
            value={ticketCode}
            onChange={(e) => setTicketCode(e.target.value)}
            placeholder="Enter Ticket ID (e.g. RX-2026-3941)"
            className="flex-1 min-w-[220px] rounded-xl border border-white/12 bg-black/55 px-4 py-3 text-sm font-mono text-white placeholder:text-zinc-500 focus:border-indigo-400/70 outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-gradient-to-r from-indigo-500 via-sky-300 to-sky-400 px-6 py-3 text-sm font-bold text-zinc-950 hover:brightness-105 disabled:opacity-50 transition"
          >
            {loading ? "Searching..." : "Track Ticket →"}
          </button>
        </form>

        {loading && (
          <div className="delhi-card rounded-2xl p-6 font-mono text-xs text-sky-300">
            Fetching live status for {ticketCode}...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/45 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {ticket && !loading && (
          <div className="delhi-card rounded-3xl p-6 sm:p-7 space-y-5 border border-indigo-400/35 route-reveal">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="font-mono text-xs uppercase tracking-[0.2em] text-sky-300">
                  {ticket.ticket_code || ticketCode}
                </span>
                <h1 className="text-xl font-semibold text-white">
                  {ticket.title || "Civic Complaint"}
                </h1>
              </div>
              <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase text-indigo-200">
                {ticket.status || "Open"}
              </span>
            </div>

            {ticket.description && (
              <p className="text-sm text-zinc-300 leading-relaxed">{ticket.description}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
                <div className="text-[11px] text-zinc-400">Department</div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {ticket.department || ticket.category || "Assigned"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
                <div className="text-[11px] text-zinc-400">Priority</div>
                <div className="mt-1 font-mono text-sm font-semibold text-sky-300">
                  {ticket.priority || "P2 · High"}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/45 px-4 py-3">
                <div className="text-[11px] text-zinc-400">Location</div>
                <div className="mt-1 text-sm text-zinc-200">
                  {ticket.location_text || "Not provided"}
                </div>
              </div>
            </div>

            {(ticket.image_url || ticket.audio_url) && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                {ticket.image_url && (
                  <img
                    src={ticket.image_url}
                    alt="Ticket evidence"
                    className="max-h-64 w-full rounded-2xl object-cover border border-white/10"
                  />
                )}
                {ticket.audio_url && (
                  <audio controls src={ticket.audio_url} className="w-full h-10" />
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </DelhiShell>
  );
}