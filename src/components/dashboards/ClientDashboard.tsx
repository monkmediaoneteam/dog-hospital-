"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  Dog,
  FileText,
  History,
  MapPin,
  Phone,
  Pill,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useLiveSync } from "@/hooks/useLiveSync";
import type {
  AppointmentRecord,
  ClientRecord,
  DoctorRecord,
  MedicalReportRecord,
  PetRecord,
  PrescriptionRecord,
  SessionUser,
} from "@/lib/types";

const TIME_SLOTS = [
  "09:30 AM",
  "10:30 AM",
  "11:30 AM",
  "12:30 PM",
  "04:00 PM",
  "05:00 PM",
  "06:00 PM",
];

export function ClientDashboard({ user }: { user: SessionUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [client, setClient] = useState<ClientRecord | null>(null);
  const [pets, setPets] = useState<PetRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [reports, setReports] = useState<MedicalReportRecord[]>([]);
  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Booking form state
  const [petId, setPetId] = useState<number | "">("");
  const [doctorId, setDoctorId] = useState<number | "">("");
  const [aptDate, setAptDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [aptTime, setAptTime] = useState("10:30 AM");
  const [reason, setReason] = useState("");
  const [bookingMsg, setBookingMsg] = useState("");
  const [bookingErr, setBookingErr] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [cRes, aRes, pRes, rRes, dRes] = await Promise.all([
        fetch("/api/clients", { cache: "no-store" }),
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/prescriptions", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
        fetch("/api/doctors", { cache: "no-store" }),
      ]);
      const [cData, aData, pData, rData, dData] = await Promise.all([
        cRes.json(),
        aRes.json(),
        pRes.json(),
        rRes.json(),
        dRes.json(),
      ]);

      const cRow = cData.clients?.[0] ?? null;
      setClient(cRow);
      const petList: PetRecord[] = cRow?.pets ?? [];
      setPets(petList);
      if (petList.length > 0) {
        setPetId((prev) => prev || petList[0].id);
      }
      setAppointments(aData.appointments ?? []);
      setPrescriptions(pData.prescriptions ?? []);
      setReports(rData.reports ?? []);
      setDoctors(dData.doctors ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useLiveSync(() => loadData(true));

  const upcomingAppointments = appointments.filter((a) =>
    ["scheduled", "checked_in", "in_progress"].includes(a.status)
  );
  const pastAppointments = appointments.filter((a) =>
    ["completed", "cancelled"].includes(a.status)
  );

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingMsg("");
    setBookingErr("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pet_id: petId,
          doctor_id: doctorId || null,
          appointment_date: aptDate,
          appointment_time: aptTime,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingErr(data.error || "Could not book appointment");
      } else {
        setBookingMsg(
          `Appointment ${data.appointment.appointment_code} booked successfully!`
        );
        setReason("");
        await loadData(true);
      }
    } catch {
      setBookingErr("Network error while booking");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAppointment = async (id: number) => {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "cancelled" }),
    });
    if (res.ok) {
      await loadData(true);
    }
  };

  const navItems: NavItem[] = [
    { id: "overview", label: "Pet Profile", icon: <Dog className="h-4 w-4" /> },
    {
      id: "appointments",
      label: "Book & Appointments",
      icon: <Calendar className="h-4 w-4" />,
      badge: upcomingAppointments.length,
    },
    {
      id: "prescriptions",
      label: "Prescriptions & Meds",
      icon: <Pill className="h-4 w-4" />,
      badge: prescriptions.length,
    },
    {
      id: "reports",
      label: "Medical Reports",
      icon: <FileText className="h-4 w-4" />,
      badge: reports.length,
    },
    {
      id: "history",
      label: "History & Guidance",
      icon: <History className="h-4 w-4" />,
    },
  ];

  return (
    <DashboardShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadData()}
      isRefreshing={refreshing}
    >
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading your pet care dashboard...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Client ID & Summary Banner */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm">
              <p className="text-xs font-medium text-emerald-100">
                Unique Client ID
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight">
                {client?.client_code || user.clientCode}
              </p>
              <p className="mt-1 text-xs text-emerald-100">
                {client?.full_name}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Registered Dogs</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {pets.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {pets.map((p) => p.name).join(", ") || "None"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Upcoming Visits
              </p>
              <p className="mt-1 text-2xl font-bold text-sky-600">
                {upcomingAppointments.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Scheduled & active queue
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Prescriptions & Reports
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {prescriptions.length + reports.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {prescriptions.length} Rx • {reports.length} Reports
              </p>
            </div>
          </div>

          {/* TAB 1: PET PROFILE */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-2">
                {pets.map((pet) => (
                  <div
                    key={pet.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-col gap-5 p-6 sm:flex-row">
                      <img
                        src={pet.photo_url || "/api/files/dogs/bruno.svg"}
                        alt={pet.name}
                        className="h-32 w-32 shrink-0 rounded-2xl border border-slate-200 object-cover bg-slate-50"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="text-xl font-bold text-slate-900">
                            {pet.name}
                          </h2>
                          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            {pet.gender}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-slate-600">
                          {pet.breed}
                        </p>
                        <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-slate-600">
                          <div>
                            <span className="text-slate-400">Age:</span>{" "}
                            <strong className="text-slate-800">
                              {pet.age_years}y {pet.age_months}m
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400">Weight:</span>{" "}
                            <strong className="text-slate-800">
                              {pet.weight_kg} kg
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400">Allergies:</span>{" "}
                            <strong className="text-rose-600">
                              {pet.allergies || "None"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400">Microchip:</span>{" "}
                            <strong className="text-slate-800">
                              {pet.microchip_id || "—"}
                            </strong>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 space-y-2 text-xs">
                      <div className="flex items-start gap-2 text-slate-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                          <strong>Address:</strong> {client?.address}
                        </span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-600">
                        <HeartIcon />
                        <span>
                          <strong>Medical History:</strong>{" "}
                          {pet.medical_history || "No recorded medical history yet."}
                        </span>
                      </div>
                      {pet.problem_complaint && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-900">
                          <strong>Reported Problem / Complaint:</strong>{" "}
                          {pet.problem_complaint}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Owner Contact Card */}
              {client && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">
                    Owner Contact Details
                  </h3>
                  <div className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-slate-400">Owner Name</p>
                      <p className="font-semibold text-slate-800">
                        {client.full_name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Phone</p>
                      <p className="font-semibold text-slate-800">
                        {client.phone}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Emergency Contact</p>
                      <p className="font-semibold text-slate-800">
                        {client.emergency_contact || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BOOK & VIEW APPOINTMENTS */}
          {activeTab === "appointments" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
                <div className="flex items-center gap-2">
                  <CalendarPlus className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Book an Appointment
                  </h2>
                </div>
                <form onSubmit={handleBookAppointment} className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Select Pet
                    </label>
                    <select
                      value={petId}
                      onChange={(e) => setPetId(Number(e.target.value))}
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      {pets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.breed})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Preferred Doctor (Optional)
                    </label>
                    <select
                      value={doctorId}
                      onChange={(e) =>
                        setDoctorId(e.target.value ? Number(e.target.value) : "")
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Auto-assign Available Doctor</option>
                      {doctors
                        .filter((d) => d.is_available)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.full_name} — {d.specialization}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Date
                      </label>
                      <input
                        type="date"
                        value={aptDate}
                        onChange={(e) => setAptDate(e.target.value)}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Time Slot
                      </label>
                      <select
                        value={aptTime}
                        onChange={(e) => setAptTime(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        {TIME_SLOTS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Reason for Visit / Symptoms
                    </label>
                    <textarea
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g., Vaccination due, ear scratching, routine checkup..."
                      required
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  {bookingErr && (
                    <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                      {bookingErr}
                    </p>
                  )}
                  {bookingMsg && (
                    <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                      {bookingMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {submitting ? "Booking..." : "Confirm Appointment"}
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                <h2 className="text-base font-bold text-slate-900">
                  Your Active & Upcoming Appointments
                </h2>
                <div className="mt-4 space-y-3">
                  {upcomingAppointments.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No upcoming appointments scheduled.
                    </p>
                  ) : (
                    upcomingAppointments.map((apt) => (
                      <div
                        key={apt.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-500">
                              {apt.appointment_code}
                            </span>
                            <StatusBadge status={apt.status} />
                          </div>
                          <p className="text-sm font-bold text-slate-900">
                            {apt.pet_name} • {apt.reason}
                          </p>
                          <p className="text-xs text-slate-500">
                            {apt.appointment_date} at {apt.appointment_time} •{" "}
                            {apt.doctor_name || "Doctor assignment pending"}
                          </p>
                        </div>
                        {apt.status === "scheduled" && (
                          <button
                            onClick={() => handleCancelAppointment(apt.id)}
                            className="self-start rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 sm:self-center"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRESCRIPTIONS & MEDICATIONS (NO INTERNAL DOCTOR NOTES) */}
          {activeTab === "prescriptions" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-800">
                Showing your pet&apos;s prescribed medications and home care guidance.
              </div>
              {prescriptions.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  No prescriptions recorded yet.
                </div>
              ) : (
                prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wide text-emerald-600">
                          {rx.pet_name} • {rx.appointment_code || "Visit"}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {rx.diagnosis}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Prescribed by {rx.doctor_name} •{" "}
                          {new Date(rx.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <p className="text-xs font-semibold uppercase text-slate-400">
                        Medications
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {rx.medications.map((m, idx) => (
                          <div
                            key={m.id || idx}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                          >
                            <p className="text-sm font-bold text-slate-900">
                              {m.medication_name}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {m.dosage} • {m.frequency} • {m.duration}
                            </p>
                            {m.instructions && (
                              <p className="mt-1 text-[11px] text-slate-500">
                                {m.instructions}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {rx.client_guidance && (
                      <div className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-xs text-sky-900">
                        <strong>Care Guidance:</strong> {rx.client_guidance}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: MEDICAL REPORTS (NAMES & DOWNLOAD ONLY) */}
          {activeTab === "reports" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Medical Reports
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                View and download diagnostic & lab reports shared for your dog.
              </p>

              <div className="mt-4 divide-y divide-slate-100">
                {reports.length === 0 ? (
                  <p className="py-6 text-sm text-slate-500">
                    No medical reports available yet.
                  </p>
                ) : (
                  reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {rep.report_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Pet: {rep.pet_name} • Type: {rep.report_type} •{" "}
                          {rep.doctor_name} •{" "}
                          {new Date(rep.uploaded_at).toLocaleDateString()}
                        </p>
                      </div>
                      <a
                        href={rep.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 self-start rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 sm:self-center"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View Report
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 5: HISTORY & HOSPITAL GUIDANCE */}
          {activeTab === "history" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                <h2 className="text-base font-bold text-slate-900">
                  Appointment History
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400">
                        <th className="pb-2 font-semibold">Code</th>
                        <th className="pb-2 font-semibold">Pet</th>
                        <th className="pb-2 font-semibold">Date</th>
                        <th className="pb-2 font-semibold">Doctor</th>
                        <th className="pb-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pastAppointments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-slate-500">
                            No completed or cancelled visits yet.
                          </td>
                        </tr>
                      ) : (
                        pastAppointments.map((a) => (
                          <tr key={a.id}>
                            <td className="py-3 font-mono font-semibold text-slate-700">
                              {a.appointment_code}
                            </td>
                            <td className="py-3 font-medium text-slate-900">
                              {a.pet_name}
                            </td>
                            <td className="py-3 text-slate-600">
                              {a.appointment_date}
                            </td>
                            <td className="py-3 text-slate-600">
                              {a.doctor_name || "—"}
                            </td>
                            <td className="py-3">
                              <StatusBadge status={a.status} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Hospital Guidance & Care
                  </h2>
                </div>
                <div className="space-y-3 text-xs text-slate-600">
                  <div className="rounded-xl bg-amber-50 p-3.5 text-amber-900">
                    <p className="flex items-center gap-1.5 font-bold">
                      <ShieldAlert className="h-4 w-4" />
                      Pre-Visit Preparation
                    </p>
                    <p className="mt-1">
                      Arrive 10 minutes before your slot. Keep dogs on a short
                      leash in the waiting area and bring previous vaccination
                      booklets.
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3.5 text-emerald-900">
                    <p className="flex items-center gap-1.5 font-bold">
                      <Sparkles className="h-4 w-4" />
                      Vaccination & Wellness
                    </p>
                    <p className="mt-1">
                      Annual DHPPi + Rabies boosters and quarterly deworming
                      keep your dog protected year-round.
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <p className="flex items-center gap-1.5 font-bold text-slate-800">
                      <Phone className="h-4 w-4 text-emerald-600" />
                      24/7 Canine Emergency Desk
                    </p>
                    <p className="mt-1">
                      OPD Hours: 9:00 AM – 8:00 PM • Emergency Hotline:{" "}
                      <strong>+91 79 4000 9111</strong>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

function HeartIcon() {
  return (
    <svg
      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}
