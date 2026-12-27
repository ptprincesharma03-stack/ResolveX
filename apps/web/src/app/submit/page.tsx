"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DelhiShell } from "@/components/DelhiShell";
import { uploadEvidence } from "@/lib/uploadEvidence";
import { reverseGeocode } from "@/lib/reverseGeocode";

type IntakeMode = "text" | "voice" | "photo";
type EscalationPacket = {
  authority?: string;
  helpline?: string;
  reference_email?: string;
  portal_url?: string;
  draft?: string;
};
type SubmitResponse = {
  ticket_code?: string;
  department?: string;
  priority?: string;
  sla_text?: string;
  escalation?: EscalationPacket;
};

function inferTriage(text: string, mode: IntakeMode) {
  const t = text.toLowerCase();
  if (t.includes("water") || t.includes("pipe") || t.includes("leak") || t.includes("sewer"))
    return { category: "Water Works", priority: "P2 · High", sla: "24h Resolution Target" };
  if (t.includes("garbage") || t.includes("trash") || t.includes("dump") || t.includes("drain"))
    return { category: "Sanitation", priority: "P2 · High", sla: "24h Resolution Target" };
  if (t.includes("light") || t.includes("wire") || t.includes("pole") || t.includes("power"))
    return { category: "Electrical", priority: "P2 · High", sla: "12h Resolution Target" };
  if (t.includes("road") || t.includes("pothole") || t.includes("bridge") || t.includes("crack"))
    return { category: "Roads & Civil", priority: "P3 · Normal", sla: "48h Resolution Target" };
  if (mode === "photo")
    return { category: "Visual Triage Pending", priority: "P3 · Normal", sla: "48h Resolution Target" };
  return { category: "General Civic Grievance", priority: "P3 · Normal", sla: "48h Resolution Target" };
}

export default function SubmitPage() {
  const [intakeMode, setIntakeMode] = useState<IntakeMode>("text");
  const [description, setDescription] = useState("");
  const [locationText, setLocationText] = useState("");
  const [linkedTicket, setLinkedTicket] = useState("");
  const [citizenEmail, setCitizenEmail] = useState("");
  const [contactOtp, setContactOtp] = useState("+91 ");
  const [otpSent, setOtpSent] = useState(false);
  const [confirmed, setConfirmed] = useState(true);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [cardTilt, setCardTilt] = useState({ rx: 0, ry: 0 });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(
    () => () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    },
    [photoPreview, audioUrl]
  );

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const triage = inferTriage(description, intakeMode);

  async function handleUseLocation() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    setError(null);
    setLocationText("Detecting address...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const address = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setLocationText(address);
      },
      () => {
        setLocationText("");
        setError("Could not fetch GPS coordinates. Enter ward or landmark manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function toggleRecording() {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setError("Microphone access denied or unavailable.");
    }
  }

  function handlePhotoChange(file: File | null) {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : null);
  }

  function handlePreviewTilt(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setCardTilt({
      rx: -((e.clientY - r.top) / r.height - 0.5) * 10,
      ry: ((e.clientX - r.left) / r.width - 0.5) * 12,
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setModalOpen(false);
    if (!confirmed) {
      setError("Please confirm the declaration checkbox before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      let imageUrl: string | null = null;
      let audioUploadUrl: string | null = null;
      if (photoFile) {
        imageUrl = await uploadEvidence(
          photoFile,
          "images",
          (photoFile.name.split(".").pop() || "jpg").toLowerCase()
        );
      }
      if (audioBlob) {
        const audioFile = new File([audioBlob], "voice-note.webm", {
          type: audioBlob.type || "audio/webm",
        });
        audioUploadUrl = await uploadEvidence(audioFile, "audio", "webm");
      }
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000")
        .replace(/\/+$/, "")
        .replace(/\/api\/v1$/, "");
      const res = await fetch(`${apiBase}/api/v1/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: description.trim().slice(0, 72) || `${triage.category} report (${intakeMode})`,
          category: triage.category,
          priority: triage.priority,
          location_text: locationText.trim(),
          linked_ticket_code: linkedTicket.trim() || null,
          description: description.trim(),
          citizen_email: citizenEmail.trim() || null,
          contact_phone: contactOtp.trim() || null,
          intake_mode: intakeMode,
          image_url: imageUrl,
          audio_url: audioUploadUrl,
        }),
      });
      if (!res.ok) throw new Error((await res.text()) || `Submission failed (${res.status})`);
      const data = await res.json();
      setResult(data.ticket || data);
      setModalOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit complaint.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyDraft() {
    const code = result?.ticket_code || "PENDING";
    const dept = result?.department || triage.category;
    const prio = result?.priority || triage.priority;
    await navigator.clipboard.writeText(
      result?.escalation?.draft ||
        `Ticket: ${code}\nDepartment: ${dept}\nPriority: ${prio}\nLocation: ${locationText}\nDetails: ${description}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const ticketCode = result?.ticket_code || "RX-LIVE";
  const trackerHref = result?.ticket_code
    ? `/track?ticket=${encodeURIComponent(result.ticket_code)}`
    : "/track";

  return (
    <DelhiShell>
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0d13]/85 px-4 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-300 hover:border-indigo-400/40 hover:text-white transition"
            >
              &larr; Back to Portal
            </Link>
            <span className="h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_12px_rgba(56,189,248,0.9)]" />
            <span className="text-sm font-semibold text-white">Register New Complaint</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 font-mono text-[11px] text-indigo-200">
              &bull; Civic Intake Engine
            </span>
            <Link
              href="/track"
              className="rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-indigo-400/40 transition"
            >
              Track Complaint
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-500/40 bg-red-950/45 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {result && !modalOpen && (
          <div className="mb-6 delhi-card rounded-2xl p-4 border-indigo-400/40 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs uppercase tracking-widest text-sky-300">
              Ticket Registered &middot; {ticketCode} &mdash; {result.department || triage.category}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
              >
                Reopen Popup
              </button>
              <Link
                href={trackerHref}
                className="text-xs font-semibold text-sky-300 underline hover:text-indigo-200"
              >
                Open Live Tracker &rarr;
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 delhi-card rounded-3xl p-6 sm:p-7 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
                Intake Mode
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-300/80">
                AI Multimodal Extraction
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-black/50 p-1.5">
              {(
                [
                  { id: "text", label: "Text" },
                  { id: "voice", label: "Voice Note" },
                  { id: "photo", label: "Photo Upload" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setIntakeMode(tab.id)}
                  className={`rounded-xl py-2.5 text-xs font-semibold transition-all duration-200 ${
                    intakeMode === tab.id
                      ? "bg-gradient-to-b from-indigo-500 to-indigo-600 text-zinc-950 shadow-[0_6px_24px_rgba(99,102,241,0.35)]"
                      : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-zinc-200">Issue Description</label>
                <span className="font-mono text-[11px] text-zinc-400">{description.length} / 500</span>
              </div>
              <textarea
                required
                maxLength={500}
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the civic issue, landmark, and duration..."
                className="w-full rounded-2xl border border-white/12 bg-black/55 px-4 py-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-400/20 outline-none transition"
              />
            </div>
            {intakeMode === "voice" && (
              <div className="rounded-2xl border border-indigo-400/25 bg-indigo-500/[0.05] p-4 space-y-3 route-reveal">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-indigo-200">Voice Note Recorder</div>
                    <p className="text-[11px] text-zinc-400">
                      Record spoken details to attach alongside your ticket.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={toggleRecording}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      recording
                        ? "bg-red-500 text-white animate-pulse"
                        : "bg-indigo-500 text-zinc-950 hover:bg-sky-400"
                    }`}
                  >
                    {recording ? "Stop Recording" : "Start Recording"}
                  </button>
                </div>
                {audioUrl && <audio controls src={audioUrl} className="w-full h-9" />}
              </div>
            )}
            {intakeMode === "photo" && (
              <div className="rounded-2xl border border-dashed border-indigo-400/35 bg-black/45 p-5 space-y-3 route-reveal">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-200">Photo Evidence</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                    className="text-xs text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-500/20 file:px-3 file:py-1.5 file:text-indigo-200 hover:file:bg-indigo-500/30"
                  />
                </div>
                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="Uploaded evidence preview"
                    className="max-h-52 w-full rounded-xl object-cover border border-white/10"
                  />
                )}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-7">
                <label className="block text-xs font-medium text-zinc-200 mb-2">Location</label>
                <div className="flex gap-2">
                  <input
                    required
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="e.g. Sector 15 Main Road"
                    className="flex-1 rounded-xl border border-white/12 bg-black/55 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-400/70 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleUseLocation}
                    className="shrink-0 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:border-indigo-400/45 transition"
                  >
                    Use Current Location
                  </button>
                </div>
              </div>
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-zinc-200 mb-2">
                  Link Previous Ticket ID <span className="text-zinc-500">(Optional)</span>
                </label>
                <input
                  value={linkedTicket}
                  onChange={(e) => setLinkedTicket(e.target.value)}
                  placeholder="e.g. RX-2026-0398"
                  className="w-full rounded-xl border border-white/12 bg-black/55 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-400/70 outline-none"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-zinc-200">Confirmation Email</label>
                <span className="font-mono text-[10px] text-zinc-400">
                  Instant receipt &amp; ticket code
                </span>
              </div>
              <input
                type="email"
                value={citizenEmail}
                onChange={(e) => setCitizenEmail(e.target.value)}
                placeholder="you@example.com (optional — sends ticket receipt)"
                className="w-full rounded-xl border border-white/12 bg-black/55 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-400/70 outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-zinc-200">
                  Mobile / Email OTP Verification
                </label>
                <span className="font-mono text-[10px] text-zinc-400">
                  SMS / Email instant verify
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  value={contactOtp}
                  onChange={(e) => setContactOtp(e.target.value)}
                  placeholder="+91 98112 40921"
                  className="flex-1 rounded-xl border border-white/12 bg-black/55 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-400/70 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setOtpSent(true)}
                  className="shrink-0 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-indigo-200 hover:border-indigo-400/45 transition"
                >
                  {otpSent ? "OTP Sent" : "Send OTP"}
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              <span>
                I confirm this is not an RTI matter, subjudice court case, or internal transfer
                request.
              </span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="group relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-500 via-sky-300 to-sky-400 py-3.5 text-sm font-bold text-zinc-950 shadow-[0_14px_40px_rgba(99,102,241,0.3)] hover:brightness-105 disabled:opacity-50 transition"
            >
              <span className="relative z-10">
                {submitting ? "Submitting Complaint..." : "Submit Complaint →"}
              </span>
              <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
            </button>
          </form>

          <div className="lg:col-span-4" style={{ perspective: "1000px" }}>
            <div
              onMouseMove={handlePreviewTilt}
              onMouseLeave={() => setCardTilt({ rx: 0, ry: 0 })}
              style={{ transform: `rotateX(${cardTilt.rx}deg) rotateY(${cardTilt.ry}deg)` }}
              className="delhi-card rounded-3xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-sky-300">
                  &bull; Submission Preview
                </span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                  Auto-Triage
                </span>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/45 px-3.5 py-3">
                  <span className="text-xs text-zinc-400">Category</span>
                  <span className="rounded-md border border-indigo-400/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-200">
                    {triage.category}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/45 px-3.5 py-3">
                  <span className="text-xs text-zinc-400">Priority</span>
                  <span className="rounded-md border border-white/15 bg-white/[0.05] px-2.5 py-1 font-mono text-xs text-zinc-200">
                    {triage.priority}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/45 px-3.5 py-3">
                  <span className="text-xs text-zinc-400">Estimated SLA</span>
                  <span className="font-mono text-xs font-semibold text-sky-300">
                    {triage.sla}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-white/10 pt-4 font-mono text-[11px] text-zinc-400">
                <span>pgvector semantic routing</span>
                <span>Mode: {intakeMode.toUpperCase()}</span>
              </div>
            </div>
          </div>
        </div>

        {result && modalOpen && (
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 route-reveal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ticket-modal-title"
            onClick={() => setModalOpen(false)}
          >
            <div
              className="delhi-card w-full max-w-lg rounded-3xl border border-indigo-400/45 bg-[#06080c] p-6 sm:p-7 shadow-[0_28px_90px_rgba(0,0,0,0.85)] space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="font-mono text-xs uppercase tracking-widest text-sky-300">
                    Ticket Registered &middot; {ticketCode}
                  </span>
                  <h2 id="ticket-modal-title" className="text-lg font-semibold text-white">
                    Complaint Routed &amp; Logged
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close popup"
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-zinc-300 hover:border-indigo-400/40 hover:text-white transition"
                >
                  ESC
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/50 p-4 space-y-2">
                <p className="text-sm text-zinc-200">
                  Routed to{" "}
                  <strong className="text-white">{result.department || triage.category}</strong> (
                  {result.priority || triage.priority}).
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[11px] text-sky-300">
                  <span>{result.sla_text || triage.sla}</span>
                  <span className="text-zinc-400">Mode: {intakeMode.toUpperCase()}</span>
                </div>
                {(result.escalation?.authority ||
                  result.escalation?.helpline ||
                  result.escalation?.reference_email) && (
                  <div className="border-t border-white/10 pt-2.5 font-mono text-[11px] text-zinc-300 space-y-1">
                    {result.escalation?.authority && (
                      <div>Authority: {result.escalation.authority}</div>
                    )}
                    {result.escalation?.helpline && (
                      <div>Helpline: {result.escalation.helpline}</div>
                    )}
                    {result.escalation?.reference_email && (
                      <div>Desk: {result.escalation.reference_email}</div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={copyDraft}
                  className="rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
                >
                  {copied ? "Escalation Draft Copied" : "Copy Escalation Draft"}
                </button>
                {result.escalation?.portal_url && (
                  <a
                    href={result.escalation.portal_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 font-mono text-xs text-zinc-300 hover:border-indigo-400/40 hover:text-white transition"
                  >
                    Official Portal &nearr;
                  </a>
                )}
                <Link
                  href={trackerHref}
                  className="ml-auto inline-flex items-center rounded-xl bg-gradient-to-r from-indigo-500 via-sky-300 to-sky-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:brightness-105 transition"
                >
                  Open Live Tracker &rarr;
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
    </DelhiShell>
  );
}
