"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  ClipboardList,
  FilePlus2,
  FileText,
  Lock,
  Pill,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StatusBarChart } from "@/components/MiniChart";
import { useLiveSync } from "@/hooks/useLiveSync";
import type {
  AppointmentRecord,
  AppointmentStatus,
  DoctorRecord,
  MedicalReportRecord,
  MedicationItem,
  PetRecord,
  PrescriptionRecord,
  SessionUser,
} from "@/lib/types";

export function DoctorDashboard({ user }: { user: SessionUser }) {
  const [activeTab, setActiveTab] = useState("appointments");
  const [doctorProfile, setDoctorProfile] = useState<DoctorRecord | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [pets, setPets] = useState<PetRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [reports, setReports] = useState<MedicalReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedApt, setSelectedApt] = useState<AppointmentRecord | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Prescription form
  const [diagnosis, setDiagnosis] = useState("");
  const [treatmentNotes, setTreatmentNotes] = useState("");
  const [clientGuidance, setClientGuidance] = useState("");
  const [isVisibleToClient, setIsVisibleToClient] = useState(true);
  const [markCompleted, setMarkCompleted] = useState(true);
  const [medications, setMedications] = useState<MedicationItem[]>([
    {
      medication_name: "",
      dosage: "",
      frequency: "",
      duration: "",
      instructions: "",
    },
  ]);

  // Medical Report upload form
  const [reportPetId, setReportPetId] = useState<number | "">("");
  const [reportAptId, setReportAptId] = useState<number | "">("");
  const [reportName, setReportName] = useState("");
  const [reportType, setReportType] = useState("Lab Report");
  const [doctorRemarks, setDoctorRemarks] = useState("");
  const [reportVisible, setReportVisible] = useState(true);
  const [uploadedFile, setUploadedFile] = useState<{
    file_url: string;
    file_name: string;
    file_size: number;
  } | null>(null);

  // Patient medical history quick edit
  const [editingHistory, setEditingHistory] = useState("");
  const [editingAllergies, setEditingAllergies] = useState("");

  const [toast, setToast] = useState("");
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [meRes, aRes, pRes, rxRes, rRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/pets", { cache: "no-store" }),
        fetch("/api/prescriptions", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
      ]);
      const [meData, aData, pData, rxData, rData] = await Promise.all([
        meRes.json(),
        aRes.json(),
        pRes.json(),
        rxRes.json(),
        rRes.json(),
      ]);

      setDoctorProfile(meData.profile ?? null);
      const aptList: AppointmentRecord[] = aData.appointments ?? [];
      setAppointments(aptList);
      setPets(pData.pets ?? []);
      setPrescriptions(rxData.prescriptions ?? []);
      setReports(rData.reports ?? []);

      if (aptList.length > 0) {
        setSelectedApt((prev) => {
          const found = prev ? aptList.find((a) => a.id === prev.id) : null;
          return found || aptList[0];
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useLiveSync(() => loadData(true));

  useEffect(() => {
    if (selectedApt) {
      setEditingHistory(selectedApt.pet_medical_history || "");
      setEditingAllergies(selectedApt.pet_allergies || "");
      setReportPetId(selectedApt.pet_id);
      setReportAptId(selectedApt.id);
    }
  }, [selectedApt]);

  const filteredAppointments = appointments.filter((a) => {
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        a.appointment_code.toLowerCase().includes(q) ||
        (a.pet_name || "").toLowerCase().includes(q) ||
        (a.client_name || "").toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selectedPetPrescriptions = selectedApt
    ? prescriptions.filter((rx) => rx.pet_id === selectedApt.pet_id)
    : [];
  const selectedPetReports = selectedApt
    ? reports.filter((r) => r.pet_id === selectedApt.pet_id)
    : [];

  const handleStatusChange = async (id: number, status: AppointmentStatus) => {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      showToast(`Appointment marked as ${status.replace("_", " ")}.`);
      await loadData(true);
    }
  };

  const handleToggleAvailability = async () => {
    if (!doctorProfile) return;
    const res = await fetch(`/api/doctors/${doctorProfile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_available: !doctorProfile.is_available }),
    });
    if (res.ok) {
      showToast("Availability updated.");
      await loadData(true);
    }
  };

  const handleSavePetHistory = async () => {
    if (!selectedApt) return;
    const res = await fetch(`/api/pets/${selectedApt.pet_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        medical_history: editingHistory,
        allergies: editingAllergies,
      }),
    });
    if (res.ok) {
      showToast("Patient medical history & allergies saved.");
      await loadData(true);
    }
  };

  const handleAddMedicationRow = () => {
    setMedications((prev) => [
      ...prev,
      {
        medication_name: "",
        dosage: "",
        frequency: "",
        duration: "",
        instructions: "",
      },
    ]);
  };

  const handleRemoveMedicationRow = (idx: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApt) return;

    const res = await fetch("/api/prescriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointment_id: selectedApt.id,
        pet_id: selectedApt.pet_id,
        diagnosis,
        treatment_notes: treatmentNotes,
        client_guidance: clientGuidance,
        is_visible_to_client: isVisibleToClient,
        mark_completed: markCompleted,
        medications,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to save prescription");
      return;
    }

    setDiagnosis("");
    setTreatmentNotes("");
    setClientGuidance("");
    setMedications([
      {
        medication_name: "",
        dosage: "",
        frequency: "",
        duration: "",
        instructions: "",
      },
    ]);
    showToast(
      "Prescription saved to database and synced with Client Dashboard."
    );
    await loadData(true);
  };

  const handleReportFileUpload = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "report");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      setUploadedFile(data);
      if (!reportName) {
        setReportName(file.name.replace(/\.[^.]+$/, ""));
      }
      showToast("Report file uploaded securely.");
    } else {
      showToast(data.error || "Upload failed");
    }
  };

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedFile || !reportPetId) {
      showToast("Please select a pet and upload a report file first.");
      return;
    }

    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pet_id: Number(reportPetId),
        appointment_id: reportAptId ? Number(reportAptId) : null,
        report_name: reportName,
        report_type: reportType,
        file_url: uploadedFile.file_url,
        file_name: uploadedFile.file_name,
        file_size: uploadedFile.file_size,
        doctor_remarks: doctorRemarks,
        is_visible_to_client: reportVisible,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to save medical report");
      return;
    }

    setReportName("");
    setDoctorRemarks("");
    setUploadedFile(null);
    showToast("Medical report saved and shared with Client Dashboard.");
    await loadData(true);
  };

  const navItems: NavItem[] = [
    {
      id: "appointments",
      label: "Assigned Consultations",
      icon: <Calendar className="h-4 w-4" />,
      badge: appointments.filter((a) => a.status !== "completed" && a.status !== "cancelled").length,
    },
    {
      id: "prescribe",
      label: "Write Prescription",
      icon: <Pill className="h-4 w-4" />,
    },
    {
      id: "reports",
      label: "Upload Medical Reports",
      icon: <FilePlus2 className="h-4 w-4" />,
      badge: reports.length,
    },
    {
      id: "profile",
      label: "Doctor Profile",
      icon: <Stethoscope className="h-4 w-4" />,
    },
  ];

  const scheduledCount = appointments.filter(
    (a) => a.status === "scheduled" || a.status === "checked_in"
  ).length;
  const inProgressCount = appointments.filter(
    (a) => a.status === "in_progress"
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;

  return (
    <DashboardShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadData()}
      isRefreshing={refreshing}
    >
      {toast && (
        <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading Doctor Console...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Doctor Header Summary */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-600 to-blue-700 p-5 text-white shadow-sm">
              <p className="text-xs font-medium text-sky-100">
                Attending Veterinarian
              </p>
              <p className="mt-1 text-lg font-bold">
                {doctorProfile?.full_name || user.fullName}
              </p>
              <p className="mt-0.5 text-xs text-sky-100">
                {doctorProfile?.specialization || "Canine Specialist"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Pending / Checked-In
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600">
                {scheduledCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">Waiting for exam</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                In Consultation
              </p>
              <p className="mt-1 text-2xl font-bold text-violet-600">
                {inProgressCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">Active sessions</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Completed Consultations
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {completedCount}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {prescriptions.length} prescriptions issued
              </p>
            </div>
          </div>

          {/* TAB 1: ASSIGNED APPOINTMENTS & PATIENT PROFILE */}
          {activeTab === "appointments" && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Appointment Queue */}
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Assigned Appointments
                  </h2>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                  >
                    <option value="all">All Status</option>
                    <option value="checked_in">Checked In</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="in_progress">In Consultation</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search dog, owner, code..."
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs"
                  />
                </div>

                <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                  {filteredAppointments.map((a) => {
                    const active = selectedApt?.id === a.id;
                    return (
                      <button
                        key={a.id}
                        onClick={() => setSelectedApt(a)}
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          active
                            ? "border-sky-500 bg-sky-50/70 ring-1 ring-sky-500"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-500">
                            {a.appointment_code}
                          </span>
                          <StatusBadge status={a.status} />
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">
                          {a.pet_name}{" "}
                          <span className="font-normal text-slate-500">
                            ({a.pet_breed})
                          </span>
                        </p>
                        <p className="text-xs text-slate-600">{a.reason}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {a.appointment_date} • {a.appointment_time} • Owner:{" "}
                          {a.client_name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Complete Patient Profile */}
              <div className="space-y-5 lg:col-span-7">
                {selectedApt ? (
                  <>
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <div className="flex flex-col gap-5 sm:flex-row">
                        <img
                          src={
                            selectedApt.pet_photo || "/api/files/dogs/bruno.svg"
                          }
                          alt={selectedApt.pet_name || "Dog"}
                          className="h-28 w-28 shrink-0 rounded-2xl border border-slate-200 object-cover"
                        />
                        <div className="flex-1 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-xl font-bold text-slate-900">
                                {selectedApt.pet_name}
                              </h3>
                              <p className="text-xs text-slate-500">
                                {selectedApt.pet_breed} •{" "}
                                {selectedApt.pet_gender} •{" "}
                                {selectedApt.pet_age_years}y{" "}
                                {selectedApt.pet_age_months}m
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <select
                                value={selectedApt.status}
                                onChange={(e) =>
                                  handleStatusChange(
                                    selectedApt.id,
                                    e.target.value as AppointmentStatus
                                  )
                                }
                                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                              >
                                <option value="scheduled">Scheduled</option>
                                <option value="checked_in">Checked In</option>
                                <option value="in_progress">
                                  In Consultation
                                </option>
                                <option value="completed">Completed</option>
                              </select>
                            </div>
                          </div>

                          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                            <p>
                              <strong>Owner:</strong> {selectedApt.client_name}{" "}
                              ({selectedApt.client_code}) •{" "}
                              {selectedApt.client_phone}
                            </p>
                            <div className="mt-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sky-950">
                              <span className="text-[11px] font-bold uppercase tracking-wide text-sky-700">
                                Patient Complaint (
                                {selectedApt.client_registration_type === "walk_in"
                                  ? "Entered at Reception — Walk-In"
                                  : "Entered Online by Client"}
                                ):
                              </span>
                              <p className="mt-0.5 text-xs font-semibold">
                                {selectedApt.reason ||
                                  selectedApt.pet_problem_complaint ||
                                  "General checkup"}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Editable Medical History & Allergies */}
                      <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Allergies
                          </label>
                          <input
                            value={editingAllergies}
                            onChange={(e) =>
                              setEditingAllergies(e.target.value)
                            }
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="flex items-end justify-end">
                          <button
                            onClick={handleSavePetHistory}
                            className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                          >
                            Update Medical History
                          </button>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-700">
                            Medical History
                          </label>
                          <textarea
                            rows={2}
                            value={editingHistory}
                            onChange={(e) => setEditingHistory(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          onClick={() => setActiveTab("prescribe")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Pill className="h-3.5 w-3.5" />
                          Write Prescription
                        </button>
                        <button
                          onClick={() => setActiveTab("reports")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <FilePlus2 className="h-3.5 w-3.5" />
                          Upload Medical Report
                        </button>
                      </div>
                    </div>

                    {/* Previous Reports & Prescriptions */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                          <ClipboardList className="h-4 w-4 text-sky-600" />
                          Previous Prescriptions ({selectedPetPrescriptions.length})
                        </h4>
                        <div className="mt-3 space-y-2.5">
                          {selectedPetPrescriptions.length === 0 ? (
                            <p className="text-xs text-slate-400">
                              No prior prescriptions.
                            </p>
                          ) : (
                            selectedPetPrescriptions.map((rx) => (
                              <div
                                key={rx.id}
                                className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                              >
                                <p className="font-bold text-slate-900">
                                  {rx.diagnosis}
                                </p>
                                <p className="mt-1 text-slate-600">
                                  {rx.medications
                                    .map((m) => `${m.medication_name} (${m.dosage})`)
                                    .join(", ")}
                                </p>
                                {rx.treatment_notes && (
                                  <p className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-800">
                                    <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                                    {rx.treatment_notes}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                          <FileText className="h-4 w-4 text-sky-600" />
                          Previous Reports ({selectedPetReports.length})
                        </h4>
                        <div className="mt-3 space-y-2.5">
                          {selectedPetReports.length === 0 ? (
                            <p className="text-xs text-slate-400">
                              No prior reports.
                            </p>
                          ) : (
                            selectedPetReports.map((rep) => (
                              <div
                                key={rep.id}
                                className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-bold text-slate-900">
                                    {rep.report_name}
                                  </p>
                                  <a
                                    href={rep.file_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-sky-600 hover:underline"
                                  >
                                    Open
                                  </a>
                                </div>
                                {rep.doctor_remarks && (
                                  <p className="mt-1 text-[11px] text-slate-500">
                                    {rep.doctor_remarks}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    Select an appointment on the left to view the patient&apos;s
                    complete profile.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: WRITE PRESCRIPTION */}
          {activeTab === "prescribe" && (
            <form
              onSubmit={handleSavePrescription}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Add Prescription & Treatment Notes
                  </h2>
                  <p className="text-xs text-slate-500">
                    Patient:{" "}
                    <strong>
                      {selectedApt
                        ? `${selectedApt.pet_name} (${selectedApt.appointment_code})`
                        : "Select an appointment first"}
                    </strong>
                  </p>
                </div>
                <select
                  value={selectedApt?.id || ""}
                  onChange={(e) => {
                    const found = appointments.find(
                      (a) => a.id === Number(e.target.value)
                    );
                    if (found) setSelectedApt(found);
                  }}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  {appointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.appointment_code} — {a.pet_name} ({a.client_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Diagnosis (Visible to Client) *
                  </label>
                  <input
                    required
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g., Acute Canine Gastroenteritis / Ear Infection"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                    <Lock className="h-3.5 w-3.5" />
                    Internal Doctor Treatment Notes (Hidden from Client)
                  </label>
                  <textarea
                    rows={3}
                    value={treatmentNotes}
                    onChange={(e) => setTreatmentNotes(e.target.value)}
                    placeholder="Clinical observations, differential diagnosis, internal follow-up notes..."
                    className="mt-1 w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Client Care Guidance (Visible to Client)
                  </label>
                  <textarea
                    rows={3}
                    value={clientGuidance}
                    onChange={(e) => setClientGuidance(e.target.value)}
                    placeholder="Feeding advice, rest instructions, when to return..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Medications List */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Medications & Dosages
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddMedicationRow}
                    className="inline-flex items-center gap-1 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Medication
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {medications.map((m, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12"
                    >
                      <input
                        required
                        placeholder="Medication Name *"
                        value={m.medication_name}
                        onChange={(e) =>
                          setMedications((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, medication_name: e.target.value }
                                : row
                            )
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                      />
                      <input
                        required
                        placeholder="Dosage (e.g. 250mg) *"
                        value={m.dosage}
                        onChange={(e) =>
                          setMedications((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, dosage: e.target.value } : row
                            )
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                      />
                      <input
                        required
                        placeholder="Frequency (e.g. Twice daily) *"
                        value={m.frequency}
                        onChange={(e) =>
                          setMedications((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, frequency: e.target.value }
                                : row
                            )
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                      />
                      <input
                        required
                        placeholder="Duration (e.g. 7 days) *"
                        value={m.duration}
                        onChange={(e) =>
                          setMedications((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, duration: e.target.value }
                                : row
                            )
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                      />
                      <input
                        placeholder="Instructions"
                        value={m.instructions}
                        onChange={(e) =>
                          setMedications((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, instructions: e.target.value }
                                : row
                            )
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
                      />
                      <div className="flex items-center justify-end sm:col-span-1">
                        {medications.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMedicationRow(idx)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isVisibleToClient}
                      onChange={(e) => setIsVisibleToClient(e.target.checked)}
                    />
                    Make prescription & medication names visible to Client
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={markCompleted}
                      onChange={(e) => setMarkCompleted(e.target.checked)}
                    />
                    Mark appointment as Completed
                  </label>
                </div>

                <button
                  type="submit"
                  className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
                >
                  Save Prescription
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: UPLOAD MEDICAL REPORTS */}
          {activeTab === "reports" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleSaveReport}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Upload Medical Report
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Patient (Dog) *
                  </label>
                  <select
                    required
                    value={reportPetId}
                    onChange={(e) => setReportPetId(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select Dog...</option>
                    {pets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.breed}) — {p.client_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Report Name (Visible to Client) *
                  </label>
                  <input
                    required
                    value={reportName}
                    onChange={(e) => setReportName(e.target.value)}
                    placeholder="e.g., Hip X-Ray / Complete Blood Count"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Report Type *
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Lab Report">Lab Report</option>
                    <option value="X-Ray / Imaging">X-Ray / Imaging</option>
                    <option value="Cytology">Cytology</option>
                    <option value="Vaccination Certificate">
                      Vaccination Certificate
                    </option>
                    <option value="Ultrasound">Ultrasound</option>
                  </select>
                </div>

                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-4 text-xs font-medium text-slate-600 hover:bg-slate-50">
                  <Upload className="h-4 w-4 text-sky-600" />
                  {uploadedFile
                    ? `Uploaded: ${uploadedFile.file_name}`
                    : "Choose Report File (PDF, PNG, JPG, TXT)"}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.doc,.docx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleReportFileUpload(f);
                    }}
                  />
                </label>

                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-amber-800">
                    <Lock className="h-3.5 w-3.5" />
                    Internal Doctor Remarks (Hidden from Client)
                  </label>
                  <textarea
                    rows={2}
                    value={doctorRemarks}
                    onChange={(e) => setDoctorRemarks(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-xs"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={reportVisible}
                    onChange={(e) => setReportVisible(e.target.checked)}
                  />
                  Share report name & file with Client Dashboard
                </label>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
                >
                  Save Medical Report
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                <h3 className="text-base font-bold text-slate-900">
                  Recent Uploaded Reports
                </h3>
                <div className="mt-4 divide-y divide-slate-100">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {rep.report_name}
                        </p>
                        <p className="text-slate-500">
                          {rep.pet_name} • {rep.report_type} •{" "}
                          {new Date(rep.uploaded_at).toLocaleDateString()}
                        </p>
                        {rep.doctor_remarks && (
                          <p className="mt-0.5 text-[11px] text-amber-800">
                            Internal: {rep.doctor_remarks}
                          </p>
                        )}
                      </div>
                      <a
                        href={rep.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-sky-700 hover:bg-sky-50"
                      >
                        View
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DOCTOR PROFILE & ANALYTICS */}
          {activeTab === "profile" && doctorProfile && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-mono text-xs font-bold text-sky-700">
                      {doctorProfile.doctor_code}
                    </span>
                    <h2 className="mt-2 text-xl font-bold text-slate-900">
                      {doctorProfile.full_name}
                    </h2>
                    <p className="text-sm font-medium text-sky-700">
                      {doctorProfile.specialization}
                    </p>
                    <p className="text-xs text-slate-500">
                      {doctorProfile.qualification} •{" "}
                      {doctorProfile.experience_years} years experience
                    </p>
                  </div>
                  <button
                    onClick={handleToggleAvailability}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      doctorProfile.is_available
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <UserCheck className="h-4 w-4" />
                    {doctorProfile.is_available ? "Available" : "Unavailable"}
                  </button>
                </div>

                <p className="mt-4 text-sm text-slate-600">
                  {doctorProfile.bio}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs">
                  <div>
                    <p className="text-slate-400">Email</p>
                    <p className="font-semibold text-slate-800">
                      {doctorProfile.email}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Phone</p>
                    <p className="font-semibold text-slate-800">
                      {doctorProfile.phone}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <StatusBarChart
                  title="Your Consultation Summary"
                  items={[
                    {
                      label: "Pending / Checked In",
                      value: scheduledCount,
                      color: "bg-amber-500",
                    },
                    {
                      label: "In Consultation",
                      value: inProgressCount,
                      color: "bg-violet-500",
                    },
                    {
                      label: "Completed",
                      value: completedCount,
                      color: "bg-emerald-500",
                    },
                    {
                      label: "Prescriptions Issued",
                      value: prescriptions.length,
                      color: "bg-sky-500",
                    },
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
