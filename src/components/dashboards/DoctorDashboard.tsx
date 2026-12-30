"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  BellRing,
  Calendar,
  ClipboardList,
  FilePlus2,
  FileText,
  Lock,
  MessageCircle,
  Pill,
  Plus,
  Printer,
  Search,
  Stethoscope,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DoctorStaffPanel } from "@/components/dashboards/DoctorStaffPanel";
import { StatusBarChart } from "@/components/MiniChart";
import { VitalsTrendChart } from "@/components/VitalsTrendChart";
import { useLiveSync } from "@/hooks/useLiveSync";
import {
  printDischargeSummaryPdf,
  printPrescriptionPdf,
} from "@/lib/printDocuments";
import { buildWhatsAppVisitUrl } from "@/lib/whatsapp";
import type {
  AppointmentRecord,
  AppointmentStatus,
  DoctorRecord,
  IpdAdmissionRecord,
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
  const [ipdAdmissions, setIpdAdmissions] = useState<IpdAdmissionRecord[]>([]);
  const [ipdAdmit, setIpdAdmit] = useState({
    pet_id: "",
    cage_number: "ICU-01",
    admission_reason: "",
  });
  const [vitalsTargetId, setVitalsTargetId] = useState<number | null>(null);
  const [vitalsForm, setVitalsForm] = useState({
    temperature_f: "101.5",
    heart_rate_bpm: "110",
    iv_drip_status: "RL IV Drip @ 20 mL/hr",
    appetite_notes: "Fair",
    vitals_notes: "",
  });
  const [dischargeTargetId, setDischargeTargetId] = useState<number | null>(null);
  const [dischargeSummary, setDischargeSummary] = useState("");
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
  const [weightKg, setWeightKg] = useState("");
  const [temperatureF, setTemperatureF] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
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
  const [savingPrescription, setSavingPrescription] = useState(false);
  const [prescriptionSuccess, setPrescriptionSuccess] = useState("");
  const [callingReception, setCallingReception] = useState(false);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  };

  const handleCallReception = async () => {
    setCallingReception(true);
    try {
      const res = await fetch("/api/reception-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `${doctorProfile?.full_name || user.fullName} needs assistance at the consultation room.`,
        }),
      });
      if (res.ok) {
        showToast("Call Reception alert sent! Ringing at Reception Desk.");
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "Failed to send alert to Reception.");
      }
    } finally {
      setCallingReception(false);
    }
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [meRes, aRes, pRes, rxRes, rRes, ipdRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/pets", { cache: "no-store" }),
        fetch("/api/prescriptions", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
        fetch("/api/ipd", { cache: "no-store" }),
      ]);
      const [meData, aData, pData, rxData, rData, ipdData] = await Promise.all([
        meRes.json(),
        aRes.json(),
        pRes.json(),
        rxRes.json(),
        rRes.json(),
        ipdRes.json(),
      ]);

      setDoctorProfile(meData.profile ?? null);
      const aptList: AppointmentRecord[] = aData.appointments ?? [];
      setAppointments(aptList);
      setPets(pData.pets ?? []);
      setPrescriptions(rxData.prescriptions ?? []);
      setReports(rData.reports ?? []);
      setIpdAdmissions(ipdData.admissions ?? []);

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
    try {
      const res = await fetch(`/api/appointments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to update appointment status.");
        return;
      }
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status } : a))
      );
      setSelectedApt((prev) =>
        prev && prev.id === id ? { ...prev, status } : prev
      );
      showToast(`Appointment marked as ${status.replace("_", " ")}.`);
      await loadData(true);
    } catch {
      showToast("Network error while updating appointment status.");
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
    if (!selectedApt) {
      showToast("Please select an appointment first.");
      return;
    }

    setSavingPrescription(true);
    setPrescriptionSuccess("");
    try {
      const res = await fetch("/api/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: selectedApt.id,
          pet_id: selectedApt.pet_id,
          diagnosis,
          treatment_notes: treatmentNotes,
          client_guidance: clientGuidance,
          weight_kg: weightKg ? Number(weightKg) : null,
          temperature_f: temperatureF ? Number(temperatureF) : null,
          follow_up_date: followUpDate || null,
          is_visible_to_client: isVisibleToClient,
          mark_completed: markCompleted,
          medications,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to save prescription");
        return;
      }

      setDiagnosis("");
      setTreatmentNotes("");
      setClientGuidance("");
      setWeightKg("");
      setTemperatureF("");
      setFollowUpDate("");
      setMedications([
        {
          medication_name: "",
          dosage: "",
          frequency: "",
          duration: "",
          instructions: "",
        },
      ]);
      const okMsg = `Prescription for ${selectedApt.pet_name} saved successfully & synced with Client Dashboard!`;
      setPrescriptionSuccess(okMsg);
      showToast(okMsg);
      setTimeout(() => setPrescriptionSuccess(""), 6000);
      await loadData(true);
    } finally {
      setSavingPrescription(false);
    }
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

  const handleAdmitIpd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/ipd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ipdAdmit),
    });
    if (res.ok) {
      setIpdAdmit({ pet_id: "", cage_number: "ICU-01", admission_reason: "" });
      showToast("Patient admitted to IPD Ward.");
      await loadData(true);
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || "Failed to admit patient.");
    }
  };

  const handleAddVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vitalsTargetId) return;
    const res = await fetch("/api/ipd", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add_vitals",
        admission_id: vitalsTargetId,
        ...vitalsForm,
      }),
    });
    if (res.ok) {
      setVitalsTargetId(null);
      showToast("Daily vitals logged.");
      await loadData(true);
    }
  };

  const handleDischargeIpd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dischargeTargetId) return;
    const res = await fetch("/api/ipd", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "discharge",
        admission_id: dischargeTargetId,
        discharge_summary: dischargeSummary,
      }),
    });
    if (res.ok) {
      setDischargeTargetId(null);
      setDischargeSummary("");
      showToast("Patient discharged and summary synced to Client Dashboard.");
      await loadData(true);
    }
  };

  const navItems: NavItem[] = [
    {
      id: "appointments",
      label: "Assigned Consultations",
      icon: <Calendar className="h-4 w-4" />,
      badge: appointments.filter((a) => a.status !== "completed" && a.status !== "cancelled").length,
    },
    {
      id: "ipd",
      label: "IPD Ward Tracker",
      icon: <BedDouble className="h-4 w-4" />,
      badge: ipdAdmissions.filter((a) => a.status === "admitted").length,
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
    {
      id: "staff",
      label: "Staff Sign Up",
      icon: <UserCheck className="h-4 w-4" />,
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
        <div className="fixed right-5 top-5 z-50 max-w-md rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-lg">
          ✓ {toast}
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
              <div className="flex items-start justify-between gap-2">
                <div>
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
              </div>
              <button
                type="button"
                disabled={callingReception}
                onClick={handleCallReception}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-60"
              >
                <BellRing className={`h-4 w-4 ${callingReception ? "animate-bounce" : ""}`} />
                {callingReception ? "Calling Reception..." : "Call Reception"}
              </button>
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
                    const isEmergency =
                      a.priority === "emergency" &&
                      ["scheduled", "checked_in", "in_progress"].includes(a.status);
                    return (
                      <button
                        key={a.id}
                        onClick={() => setSelectedApt(a)}
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          isEmergency
                            ? "border-rose-400 bg-rose-50/80 ring-1 ring-rose-400"
                            : active
                            ? "border-sky-500 bg-sky-50/70 ring-1 ring-sky-500"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-slate-500">
                              {a.appointment_code}
                            </span>
                            {a.priority === "emergency" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                <AlertTriangle className="h-3 w-3" />
                                EMERGENCY
                              </span>
                            )}
                            {(a.client_registration_type === "manually" ||
                              a.created_by_role === "manually") && (
                              <span className="inline-flex items-center rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-extrabold text-violet-800 ring-1 ring-violet-300">
                                Manually
                              </span>
                            )}
                          </div>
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
                        {selectedApt.status === "completed" && (
                          <a
                            href={buildWhatsAppVisitUrl({
                              phone: selectedApt.client_phone,
                              clientName: selectedApt.client_name,
                              clientCode: selectedApt.client_code,
                              petName: selectedApt.pet_name,
                              appointmentCode: selectedApt.appointment_code,
                              doctorName:
                                selectedApt.doctor_name ||
                                doctorProfile?.full_name ||
                                user.fullName,
                            })}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Send WhatsApp Thank You
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Weight & Temperature Trend Graph */}
                    <VitalsTrendChart
                      petName={selectedApt.pet_name || "Patient"}
                      prescriptions={selectedPetPrescriptions}
                    />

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
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-bold text-slate-900">
                                    {rx.diagnosis}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => printPrescriptionPdf(rx)}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Printer className="h-3 w-3" />
                                    Print PDF
                                  </button>
                                </div>
                                <p className="mt-1 text-slate-600">
                                  {rx.medications
                                    .map((m) => `${m.medication_name} (${m.dosage})`)
                                    .join(", ")}
                                </p>
                                {(rx.weight_kg != null || rx.temperature_f != null || rx.follow_up_date) && (
                                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                                    {rx.weight_kg != null && (
                                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-700">
                                        Weight: {rx.weight_kg} kg
                                      </span>
                                    )}
                                    {rx.temperature_f != null && (
                                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-700">
                                        Temp: {rx.temperature_f}°F
                                      </span>
                                    )}
                                    {rx.follow_up_date && (
                                      <span className="rounded-md bg-sky-50 px-2 py-0.5 text-sky-700">
                                        Follow-up: {rx.follow_up_date}
                                      </span>
                                    )}
                                  </div>
                                )}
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

                <div className="sm:col-span-2 grid gap-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Dog Weight (kg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="150"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="e.g., 18.5"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Temperature (°F)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="90"
                      max="115"
                      value={temperatureF}
                      onChange={(e) => setTemperatureF(e.target.value)}
                      placeholder="Normal: 100.5 – 102.5"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Next Follow-up Date
                    </label>
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                    />
                  </div>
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

              {prescriptionSuccess && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
                  ✓ {prescriptionSuccess}
                </div>
              )}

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
                  disabled={savingPrescription}
                  className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {savingPrescription ? "Saving..." : "Save Prescription"}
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

          {/* TAB: IPD WARD TRACKER */}
          {activeTab === "ipd" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAdmitIpd}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4"
              >
                <div className="flex items-center gap-2">
                  <BedDouble className="h-5 w-5 text-sky-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Admit Dog to IPD Ward
                  </h2>
                </div>
                <select
                  required
                  value={ipdAdmit.pet_id}
                  onChange={(e) =>
                    setIpdAdmit({ ...ipdAdmit, pet_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select Dog...</option>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.breed}) — {p.client_name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Cage / Bed Number (e.g. ICU-01, WARD-A2)"
                  value={ipdAdmit.cage_number}
                  onChange={(e) =>
                    setIpdAdmit({ ...ipdAdmit, cage_number: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Admission Reason (e.g. Parvo IV fluid therapy, post-op recovery)"
                  value={ipdAdmit.admission_reason}
                  onChange={(e) =>
                    setIpdAdmit({
                      ...ipdAdmit,
                      admission_reason: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
                >
                  Admit to Ward
                </button>
              </form>

              <div className="space-y-4 lg:col-span-8">
                {ipdAdmissions.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    No IPD ward admissions recorded yet.
                  </div>
                ) : (
                  ipdAdmissions.map((adm) => (
                    <div
                      key={adm.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={adm.pet_photo || "/api/files/dogs/bruno.svg"}
                            alt={adm.pet_name || "Dog"}
                            className="h-12 w-12 rounded-xl object-cover"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-700">
                                Cage {adm.cage_number}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                  adm.status === "admitted"
                                    ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                                    : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                }`}
                              >
                                {adm.status}
                              </span>
                            </div>
                            <h3 className="mt-1 text-sm font-bold text-slate-900">
                              {adm.pet_name} ({adm.pet_breed}) • Owner:{" "}
                              {adm.client_name}
                            </h3>
                            <p className="text-xs text-slate-500">
                              Reason: {adm.admission_reason}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => printDischargeSummaryPdf(adm)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print / PDF
                          </button>
                          {adm.status === "admitted" && (
                            <>
                              <button
                                type="button"
                                onClick={() => setVitalsTargetId(adm.id)}
                                className="rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                              >
                                + Log Vitals
                              </button>
                              <button
                                type="button"
                                onClick={() => setDischargeTargetId(adm.id)}
                                className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                Discharge
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {adm.vitals.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase text-slate-400">
                            Latest Vitals
                          </p>
                          {adm.vitals.slice(0, 3).map((v) => (
                            <div
                              key={v.id}
                              className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700"
                            >
                              <strong>Temp:</strong> {v.temperature_f}°F •{" "}
                              <strong>HR:</strong> {v.heart_rate_bpm} BPM •{" "}
                              <strong>IV:</strong> {v.iv_drip_status} •{" "}
                              <strong>Appetite:</strong> {v.appetite_notes}
                              {v.vitals_notes ? ` — ${v.vitals_notes}` : ""}
                              <span className="ml-2 text-[11px] text-slate-400">
                                ({new Date(v.recorded_at).toLocaleString()})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {adm.discharge_summary && (
                        <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                          <strong>Discharge Summary:</strong>{" "}
                          {adm.discharge_summary}
                        </div>
                      )}

                      {vitalsTargetId === adm.id && (
                        <form
                          onSubmit={handleAddVitals}
                          className="mt-3 grid gap-2 rounded-xl border border-sky-200 bg-sky-50/50 p-3 sm:grid-cols-4"
                        >
                          <input
                            placeholder="Temp (°F)"
                            value={vitalsForm.temperature_f}
                            onChange={(e) =>
                              setVitalsForm({
                                ...vitalsForm,
                                temperature_f: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            placeholder="Heart Rate (BPM)"
                            value={vitalsForm.heart_rate_bpm}
                            onChange={(e) =>
                              setVitalsForm({
                                ...vitalsForm,
                                heart_rate_bpm: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            placeholder="IV Drip Status"
                            value={vitalsForm.iv_drip_status}
                            onChange={(e) =>
                              setVitalsForm({
                                ...vitalsForm,
                                iv_drip_status: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            placeholder="Appetite"
                            value={vitalsForm.appetite_notes}
                            onChange={(e) =>
                              setVitalsForm({
                                ...vitalsForm,
                                appetite_notes: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            placeholder="Clinical Vitals Notes"
                            value={vitalsForm.vitals_notes}
                            onChange={(e) =>
                              setVitalsForm({
                                ...vitalsForm,
                                vitals_notes: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="flex-1 rounded-lg bg-sky-600 py-1.5 text-xs font-bold text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setVitalsTargetId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}

                      {dischargeTargetId === adm.id && (
                        <form
                          onSubmit={handleDischargeIpd}
                          className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3"
                        >
                          <textarea
                            required
                            rows={2}
                            placeholder="Enter Discharge Summary & Home Care Instructions..."
                            value={dischargeSummary}
                            onChange={(e) =>
                              setDischargeSummary(e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white"
                            >
                              Confirm Discharge
                            </button>
                            <button
                              type="button"
                              onClick={() => setDischargeTargetId(null)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ))
                )}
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

          {activeTab === "staff" && <DoctorStaffPanel />}
        </div>
      )}
    </DashboardShell>
  );
}
