"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Dog,
  LogIn,
  QrCode,
  Stethoscope,
} from "lucide-react";

const TIME_SLOTS = [
  "🚨 Immediate (Emergency)",
  "09:30 AM",
  "10:30 AM",
  "11:30 AM",
  "12:30 PM",
  "04:00 PM",
  "05:00 PM",
  "06:00 PM",
];

export default function QrLandingPage() {
  const [mode, setMode] = useState<"choose" | "direct">("choose");
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    address: "",
    email: "",
    pet_name: "",
    pet_breed: "",
    pet_gender: "Male" as "Male" | "Female",
    pet_age_years: 2,
    pet_weight_kg: 12,
    pet_allergies: "None known",
    reason: "",
    appointment_date: new Date().toISOString().slice(0, 10),
    appointment_time: "10:30 AM",
    priority: "normal" as "normal" | "emergency",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{
    appointmentCode: string;
    clientCode: string;
    isExistingClient: boolean;
    petName: string;
    doctorName: string;
    appointmentDate: string;
    appointmentTime: string;
    priority?: "normal" | "emergency";
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("emergency") === "1") {
        setMode("direct");
        setForm((prev) => ({
          ...prev,
          priority: "emergency",
          appointment_time: "🚨 Immediate (Emergency)",
        }));
      }
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/public/direct-appointment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not book appointment");
        return;
      }
      setSuccess(data);
    } catch {
      setError("Network error while booking appointment. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between text-white">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <QrCode className="h-3.5 w-3.5" />
            PawCare Quick Check-In
          </span>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
              <Dog className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                PawCare Veterinary Hospital
              </h1>
              <p className="text-xs text-slate-500">
                Dr. Dhruv Desai • Quick QR Check-In &amp; Appointment Desk
              </p>
            </div>
          </div>

          {success ? (
            <div
              className={`mt-6 rounded-2xl border p-6 text-center ${
                success.priority === "emergency"
                  ? "border-rose-300 bg-rose-50"
                  : "border-emerald-200 bg-emerald-50"
              }`}
            >
              {success.priority === "emergency" ? (
                <AlertTriangle className="mx-auto h-12 w-12 text-rose-600" />
              ) : (
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              )}
              <h2
                className={`mt-3 text-xl font-extrabold ${
                  success.priority === "emergency"
                    ? "text-rose-950"
                    : "text-emerald-950"
                }`}
              >
                {success.priority === "emergency"
                  ? "🚨 Emergency Visit Registered!"
                  : "Direct Appointment Confirmed!"}
              </h2>
              <p
                className={`mt-1 text-sm ${
                  success.priority === "emergency"
                    ? "text-rose-800"
                    : "text-emerald-800"
                }`}
              >
                {success.priority === "emergency"
                  ? "Marked as EMERGENCY at the top of Reception & "
                  : "Your appointment has been saved and synced with Reception and "}
                <strong>{success.doctorName}</strong>
                {success.priority === "emergency" ? "'s queue!" : "."}
              </p>
              {success.isExistingClient && (
                <p className="mt-2 inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-700 shadow-xs">
                  Matched your existing phone record ({success.clientCode})
                </p>
              )}

              <div className="mt-5 grid gap-3 text-left sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Appointment Code
                  </p>
                  <p className="mt-0.5 font-mono text-lg font-extrabold text-emerald-700">
                    {success.appointmentCode}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Client ID (Manually)
                  </p>
                  <p className="mt-0.5 font-mono text-lg font-extrabold text-slate-900">
                    {success.clientCode}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Patient (Dog)
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {success.petName}
                  </p>
                </div>
                <div className="rounded-xl bg-white p-3.5 shadow-xs">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    Schedule
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {success.appointmentDate} • {success.appointmentTime}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSuccess(null);
                    setMode("choose");
                    setForm((prev) => ({
                      ...prev,
                      full_name: "",
                      phone: "",
                      address: "",
                      email: "",
                      pet_name: "",
                      pet_breed: "",
                      reason: "",
                    }));
                  }}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Done
                </button>
                <Link
                  href="/?auth=signup"
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Go to Sign In / Sign Up
                </Link>
              </div>
            </div>
          ) : mode === "choose" ? (
            <div className="mt-6 space-y-5">
              <div className="text-center">
                <h2 className="text-lg font-bold text-slate-900">
                  How would you like to proceed?
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Existing members can Sign In, or book a Direct Appointment without creating a password.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Link
                  href="/?auth=signup"
                  className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-slate-50 p-6 text-center transition hover:-translate-y-0.5 hover:border-slate-900 hover:bg-white hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white">
                    <LogIn className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-slate-900">
                      Sign In
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Already have a Client ID (e.g. CL-1001) &amp; password
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => setMode("direct")}
                  className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-emerald-500 bg-emerald-50/70 p-6 text-center transition hover:-translate-y-0.5 hover:bg-emerald-50 hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                    <CalendarCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-base font-extrabold text-emerald-950">
                      Direct Appointment
                    </p>
                    <p className="mt-1 text-xs text-emerald-700">
                      Quick booking — no password or account required
                    </p>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {form.priority === "emergency" && (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-rose-900">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  <div className="text-xs">
                    <p className="text-sm font-extrabold text-rose-950">
                      🚨 24/7 Emergency Priority Visit
                    </p>
                    <p className="mt-0.5 text-rose-800">
                      This patient will be flagged as <strong>EMERGENCY</strong> at the top of both Reception &amp; Doctor queues immediately.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    {form.priority === "emergency"
                      ? "Emergency Visit Registration"
                      : "Direct Appointment Booking"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    No password required • Syncs directly to Reception &amp; Dr. Dhruv Desai
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMode("choose")}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  ← Back
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Visit Urgency
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        priority: "normal",
                        appointment_time:
                          prev.appointment_time === "🚨 Immediate (Emergency)"
                            ? "10:30 AM"
                            : prev.appointment_time,
                      }))
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      form.priority === "normal"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    Normal Visit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        priority: "emergency",
                        appointment_time: "🚨 Immediate (Emergency)",
                      }))
                    }
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      form.priority === "emergency"
                        ? "border-rose-600 bg-rose-600 text-white shadow-xs"
                        : "border-rose-200 bg-rose-50/50 text-rose-700 hover:bg-rose-50"
                    }`}
                  >
                    🚨 Emergency Visit
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Owner Full Name *
                  </label>
                  <input
                    required
                    value={form.full_name}
                    onChange={(e) =>
                      setForm({ ...form, full_name: e.target.value })
                    }
                    placeholder="e.g. Priya Mehta"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone Number *
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Home Address *
                  </label>
                  <input
                    required
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    placeholder="Navrangpura, Ahmedabad"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    placeholder="optional@email.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Stethoscope className="h-4 w-4 text-emerald-600" />
                  Dog &amp; Appointment Details
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Dog Name *
                    </label>
                    <input
                      required
                      value={form.pet_name}
                      onChange={(e) =>
                        setForm({ ...form, pet_name: e.target.value })
                      }
                      placeholder="e.g. Bruno"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Breed *
                    </label>
                    <input
                      required
                      value={form.pet_breed}
                      onChange={(e) =>
                        setForm({ ...form, pet_breed: e.target.value })
                      }
                      placeholder="e.g. Labrador"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Gender *
                    </label>
                    <select
                      value={form.pet_gender}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          pet_gender: e.target.value as "Male" | "Female",
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Age (Years)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={form.pet_age_years}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          pet_age_years: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={form.pet_weight_kg}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          pet_weight_kg: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Known Allergies
                    </label>
                    <input
                      value={form.pet_allergies}
                      onChange={(e) =>
                        setForm({ ...form, pet_allergies: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Reason / Symptoms / Pet Problem *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={form.reason}
                      onChange={(e) =>
                        setForm({ ...form, reason: e.target.value })
                      }
                      placeholder="Describe symptoms, fever, vaccination, injury..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Preferred Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={form.appointment_date}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            appointment_date: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Preferred Time Slot *
                      </label>
                      <select
                        value={form.appointment_time}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            appointment_time: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                      >
                        {TIME_SLOTS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <CalendarCheck className="h-4 w-4" />
                {loading
                  ? "Booking Appointment..."
                  : "Confirm Direct Appointment"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
