"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BedDouble,
  BookOpen,
  Calendar,
  CalendarClock,
  CalendarPlus,
  Camera,
  Crown,
  Dog,
  FileText,
  History,
  MapPin,
  Pencil,
  Phone,
  Pill,
  Plus,
  Printer,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { VitalsTrendChart } from "@/components/VitalsTrendChart";
import { useLiveSync } from "@/hooks/useLiveSync";
import {
  printDischargeSummaryPdf,
  printPrescriptionPdf,
} from "@/lib/printDocuments";
import type {
  AppointmentRecord,
  ClientRecord,
  DoctorRecord,
  IpdAdmissionRecord,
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
  const [ipdAdmissions, setIpdAdmissions] = useState<IpdAdmissionRecord[]>([]);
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

  // Add pet form state
  const [showAddPet, setShowAddPet] = useState(false);
  const [newPet, setNewPet] = useState({
    name: "",
    breed: "",
    age_years: 1,
    gender: "Male" as "Male" | "Female",
    weight_kg: 10,
    allergies: "None known",
  });
  const [addPetMsg, setAddPetMsg] = useState("");
  const [addPetErr, setAddPetErr] = useState("");
  const [addingPet, setAddingPet] = useState(false);
  const [uploadingPetId, setUploadingPetId] = useState<number | null>(null);
  const [editingPetId, setEditingPetId] = useState<number | null>(null);
  const [editPetForm, setEditPetForm] = useState({
    name: "",
    breed: "",
    age_years: 1,
    gender: "Male" as "Male" | "Female",
    weight_kg: 10,
    allergies: "None known",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [togglingPetId, setTogglingPetId] = useState<number | null>(null);

  const startEditPet = (pet: PetRecord) => {
    setEditingPetId(pet.id);
    setEditPetForm({
      name: pet.name,
      breed: pet.breed,
      age_years: pet.age_years,
      gender: pet.gender,
      weight_kg: Number(pet.weight_kg) || 0,
      allergies: pet.allergies || "None known",
    });
    setAddPetErr("");
    setAddPetMsg("");
  };

  const handleSaveEditPet = async (e: React.FormEvent, id: number) => {
    e.preventDefault();
    setSavingEdit(true);
    setAddPetErr("");
    setAddPetMsg("");
    try {
      const res = await fetch(`/api/pets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editPetForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddPetErr(data.error || "Could not update pet");
        return;
      }
      setEditingPetId(null);
      setAddPetMsg(`${data.pet?.name || "Pet"} profile updated.`);
      await loadData(true);
    } catch {
      setAddPetErr("Network error while updating pet.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTogglePetActive = async (pet: PetRecord) => {
    const nextActive = !(pet.is_active ?? true);
    setTogglingPetId(pet.id);
    setAddPetErr("");
    setAddPetMsg("");
    try {
      const res = await fetch(`/api/pets/${pet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddPetErr(data.error || "Could not update pet status");
        return;
      }
      setAddPetMsg(
        `${pet.name} is now marked ${nextActive ? "Active" : "Non-Active"}.`
      );
      await loadData(true);
    } catch {
      setAddPetErr("Network error while updating pet status.");
    } finally {
      setTogglingPetId(null);
    }
  };

  const handleUploadPetPhoto = async (petIdToUpdate: number, file: File) => {
    setAddPetErr("");
    setAddPetMsg("");
    setUploadingPetId(petIdToUpdate);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "dog");
      const upRes = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const upData = await upRes.json();
      if (!upRes.ok) {
        setAddPetErr(upData.error || "Image upload failed");
        return;
      }
      const patchRes = await fetch(`/api/pets/${petIdToUpdate}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo_url: upData.file_url }),
      });
      const patchData = await patchRes.json();
      if (!patchRes.ok) {
        setAddPetErr(patchData.error || "Could not save pet photo");
        return;
      }
      setAddPetMsg("Pet photo updated successfully!");
      await loadData(true);
    } catch {
      setAddPetErr("Network error while uploading photo.");
    } finally {
      setUploadingPetId(null);
    }
  };

  const handleAddPet = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddPetErr("");
    setAddPetMsg("");
    setAddingPet(true);
    try {
      const res = await fetch("/api/pets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPet),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddPetErr(data.error || "Could not add pet");
        return;
      }
      setAddPetMsg(`${data.pet?.name || "Pet"} added to your membership profile.`);
      setNewPet({
        name: "",
        breed: "",
        age_years: 1,
        gender: "Male",
        weight_kg: 10,
        allergies: "None known",
      });
      setShowAddPet(false);
      await loadData(true);
    } catch {
      setAddPetErr("Network error while adding pet.");
    } finally {
      setAddingPet(false);
    }
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [cRes, aRes, pRes, rRes, dRes, ipdRes] = await Promise.all([
        fetch("/api/clients", { cache: "no-store" }),
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/prescriptions", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
        fetch("/api/doctors", { cache: "no-store" }),
        fetch("/api/ipd", { cache: "no-store" }),
      ]);
      const [cData, aData, pData, rData, dData, ipdData] = await Promise.all([
        cRes.json(),
        aRes.json(),
        pRes.json(),
        rRes.json(),
        dRes.json(),
        ipdRes.json(),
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
      setIpdAdmissions(ipdData.admissions ?? []);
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
          {/* Client ID & Interactive Summary Cards */}
          <div className="animate-fade-up grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className="hover-card-lift rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-left text-white shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-emerald-100">
                  Unique Client ID
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <Crown className="h-3 w-3" />
                  {client?.membership_tier || "Standard Care"}
                </span>
              </div>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight">
                {client?.client_code || user.clientCode}
              </p>
              <p className="mt-1 text-xs text-emerald-100">
                {client?.full_name} • {client?.membership_status || "Active"}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`hover-card-lift rounded-2xl border bg-white p-5 text-left shadow-sm ${
                activeTab === "overview"
                  ? "border-emerald-400 ring-1 ring-emerald-200"
                  : "border-slate-200 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Registered Dogs</p>
                <Dog className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {pets.length}
              </p>
              <p className="mt-1 truncate text-xs text-slate-500">
                {pets.map((p) => p.name).join(", ") || "Add your dog"} →
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("appointments")}
              className={`hover-card-lift rounded-2xl border bg-white p-5 text-left shadow-sm ${
                activeTab === "appointments"
                  ? "border-sky-400 ring-1 ring-sky-200"
                  : "border-slate-200 hover:border-sky-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Upcoming Visits
                </p>
                <Calendar className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-1 text-2xl font-bold text-sky-600">
                {upcomingAppointments.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Book or manage visits →
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("prescriptions")}
              className={`hover-card-lift rounded-2xl border bg-white p-5 text-left shadow-sm ${
                activeTab === "prescriptions" || activeTab === "reports"
                  ? "border-emerald-400 ring-1 ring-emerald-200"
                  : "border-slate-200 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Prescriptions & Reports
                </p>
                <Pill className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {prescriptions.length + reports.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {prescriptions.length} Rx • {reports.length} Reports →
              </p>
            </button>
          </div>

          {/* Quick Action Strip for Easy Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
            <p className="text-xs text-slate-600">
              <strong className="text-slate-900">Quick Tip:</strong> Click any
              card above or use the menu on the left to manage your dog&apos;s
              profile, book a visit with Dr. Dhruv Desai, or download PDFs.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("appointments")}
                className="hover-btn-glow inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                Book Appointment
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("prescriptions")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Pill className="h-3.5 w-3.5 text-emerald-600" />
                View Meds
              </button>
            </div>
          </div>

          {/* TAB 1: PET PROFILE */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Saved Pet Profiles
                  </h2>
                  <p className="text-xs text-slate-500">
                    Synced across Reception &amp; Dr. Dhruv Desai&apos;s Console
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddPet((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  {showAddPet ? "Close Form" : "Add Another Dog"}
                </button>
              </div>

              {addPetMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                  {addPetMsg}
                </div>
              )}

              {pets.map((pet) => (
                <VitalsTrendChart
                  key={`vitals-${pet.id}`}
                  petName={pet.name}
                  prescriptions={prescriptions.filter((rx) => rx.pet_id === pet.id)}
                />
              ))}

              {showAddPet && (
                <form
                  onSubmit={handleAddPet}
                  className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-4"
                >
                  <h3 className="text-sm font-bold text-slate-900">
                    Register Additional Dog to Membership
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      required
                      placeholder="Dog Name *"
                      value={newPet.name}
                      onChange={(e) => setNewPet({ ...newPet, name: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                    <input
                      required
                      placeholder="Breed *"
                      value={newPet.breed}
                      onChange={(e) => setNewPet({ ...newPet, breed: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                    <select
                      value={newPet.gender}
                      onChange={(e) =>
                        setNewPet({ ...newPet, gender: e.target.value as "Male" | "Female" })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      placeholder="Age (Years)"
                      value={newPet.age_years}
                      onChange={(e) =>
                        setNewPet({ ...newPet, age_years: Number(e.target.value) })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                    <input
                      type="number"
                      min={1}
                      max={120}
                      placeholder="Weight (kg)"
                      value={newPet.weight_kg}
                      onChange={(e) =>
                        setNewPet({ ...newPet, weight_kg: Number(e.target.value) })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                    <input
                      placeholder="Allergies"
                      value={newPet.allergies}
                      onChange={(e) =>
                        setNewPet({ ...newPet, allergies: e.target.value })
                      }
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
                    />
                  </div>
                  {addPetErr && (
                    <p className="text-xs font-medium text-rose-600">{addPetErr}</p>
                  )}
                  <button
                    type="submit"
                    disabled={addingPet}
                    className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {addingPet ? "Saving..." : "Save Pet Profile"}
                  </button>
                </form>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                {pets.map((pet) => (
                  <div
                    key={pet.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-col gap-5 p-6 sm:flex-row">
                      <div className="flex shrink-0 flex-col items-center gap-2">
                        <img
                          src={pet.photo_url || "/api/files/dogs/bruno.svg"}
                          alt={pet.name}
                          className="h-32 w-32 rounded-2xl border border-slate-200 object-cover bg-slate-50"
                        />
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700">
                          <Camera className="h-3.5 w-3.5" />
                          {uploadingPetId === pet.id ? "Uploading..." : "Add / Change Photo"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            disabled={uploadingPetId === pet.id}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadPetPhoto(pet.id, file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        {editingPetId === pet.id ? (
                          <form
                            onSubmit={(e) => handleSaveEditPet(e, pet.id)}
                            className="space-y-2.5"
                          >
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                required
                                value={editPetForm.name}
                                onChange={(e) =>
                                  setEditPetForm({ ...editPetForm, name: e.target.value })
                                }
                                placeholder="Dog Name"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600"
                              />
                              <input
                                required
                                value={editPetForm.breed}
                                onChange={(e) =>
                                  setEditPetForm({ ...editPetForm, breed: e.target.value })
                                }
                                placeholder="Breed"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600"
                              />
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={editPetForm.age_years}
                                onChange={(e) =>
                                  setEditPetForm({
                                    ...editPetForm,
                                    age_years: Number(e.target.value),
                                  })
                                }
                                placeholder="Age (yrs)"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600"
                              />
                              <input
                                type="number"
                                min={0}
                                max={150}
                                step="0.1"
                                value={editPetForm.weight_kg}
                                onChange={(e) =>
                                  setEditPetForm({
                                    ...editPetForm,
                                    weight_kg: Number(e.target.value),
                                  })
                                }
                                placeholder="Weight (kg)"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600"
                              />
                              <select
                                value={editPetForm.gender}
                                onChange={(e) =>
                                  setEditPetForm({
                                    ...editPetForm,
                                    gender: e.target.value as "Male" | "Female",
                                  })
                                }
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600"
                              >
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                              </select>
                              <input
                                value={editPetForm.allergies}
                                onChange={(e) =>
                                  setEditPetForm({
                                    ...editPetForm,
                                    allergies: e.target.value,
                                  })
                                }
                                placeholder="Allergies"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-emerald-600"
                              />
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="submit"
                                disabled={savingEdit}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                              >
                                {savingEdit ? "Saving..." : "Save"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPetId(null)}
                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h2 className="text-xl font-bold text-slate-900">
                                {pet.name}
                              </h2>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                  {pet.gender}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                    pet.is_active === false
                                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                      : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  }`}
                                >
                                  {pet.is_active === false ? "Non-Active" : "Active"}
                                </span>
                                <button
                                  type="button"
                                  disabled={togglingPetId === pet.id}
                                  onClick={() => handleTogglePetActive(pet)}
                                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-60 ${
                                    pet.is_active === false
                                      ? "border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700"
                                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  {togglingPetId === pet.id
                                    ? "..."
                                    : pet.is_active === false
                                    ? "Activate"
                                    : "Mark Non-Active"}
                                </button>
                              </div>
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
                            </div>
                          </>
                        )}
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
                          {p.name} ({p.breed}){p.is_active === false ? " — Non-Active" : ""}
                        </option>
                      ))}
                    </select>
                    {pets.find((p) => p.id === petId)?.is_active === false && (
                      <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                        This dog profile is marked Non-Active. Please activate
                        the dog profile in Pet Profile first to book an
                        appointment.
                      </p>
                    )}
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
                    disabled={
                      submitting ||
                      pets.find((p) => p.id === petId)?.is_active === false
                    }
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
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
              {pets.map((pet) => (
                <VitalsTrendChart
                  key={`rx-vitals-${pet.id}`}
                  petName={pet.name}
                  prescriptions={prescriptions.filter((rx) => rx.pet_id === pet.id)}
                />
              ))}
              {prescriptions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <Pill className="mx-auto h-9 w-9 text-emerald-500" />
                  <p className="mt-3 text-sm font-bold text-slate-800">
                    No prescriptions recorded yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Once Dr. Dhruv Desai issues a prescription, your dog&apos;s
                    medications, Medical Store status, and Printable PDF will
                    appear here automatically.
                  </p>
                </div>
              ) : (
                prescriptions.map((rx) => (
                  <div
                    key={rx.id}
                    className="hover-card-lift rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-emerald-300"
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
                        {(rx.weight_kg != null || rx.temperature_f != null || rx.follow_up_date) && (
                          <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                            {rx.weight_kg != null && (
                              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                                Weight: {rx.weight_kg} kg
                              </span>
                            )}
                            {rx.temperature_f != null && (
                              <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700">
                                Temp: {rx.temperature_f}°F
                              </span>
                            )}
                            {rx.follow_up_date && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-sky-700">
                                <CalendarClock className="h-3.5 w-3.5" />
                                Next Follow-up: {rx.follow_up_date}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                            rx.medical_store_status === "done"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                          }`}
                        >
                          {rx.medical_store_status === "done"
                            ? `Dispensed by Dhruv Medical Store ✓${
                                rx.dispensed_at
                                  ? ` (${new Date(rx.dispensed_at).toLocaleDateString()})`
                                  : ""
                              }`
                            : "Ready at Dhruv Medical Store (Pending)"}
                        </span>
                        <button
                          type="button"
                          onClick={() => printPrescriptionPdf(rx)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print / PDF
                        </button>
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
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-10 text-center">
                    <FileText className="mx-auto h-9 w-9 text-emerald-500" />
                    <p className="mt-3 text-sm font-bold text-slate-800">
                      No medical reports available yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Lab reports, X-rays, and cytology results uploaded by your
                      doctor will appear here for instant download.
                    </p>
                  </div>
                ) : (
                  reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex flex-col justify-between gap-3 rounded-xl px-3 py-4 transition hover:bg-emerald-50/40 sm:flex-row sm:items-center"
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
            <div className="space-y-6">
              {ipdAdmissions.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-2">
                    <BedDouble className="h-5 w-5 text-emerald-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      In-Patient (IPD Ward) &amp; Discharge Summaries
                    </h2>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {ipdAdmissions.map((adm) => (
                      <div
                        key={adm.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-lg bg-sky-100 px-2.5 py-0.5 font-mono font-bold text-sky-800">
                            Cage {adm.cage_number}
                          </span>
                          <button
                            type="button"
                            onClick={() => printDischargeSummaryPdf(adm)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Print / PDF
                          </button>
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900">
                          {adm.pet_name} • {adm.status.toUpperCase()}
                        </p>
                        <p className="mt-1 text-slate-600">
                          <strong>Reason:</strong> {adm.admission_reason}
                        </p>
                        {adm.vitals[0] && (
                          <p className="mt-1.5 text-slate-600">
                            <strong>Latest Vitals:</strong> Temp{" "}
                            {adm.vitals[0].temperature_f}°F • HR{" "}
                            {adm.vitals[0].heart_rate_bpm} BPM •{" "}
                            {adm.vitals[0].iv_drip_status}
                          </p>
                        )}
                        {adm.discharge_summary && (
                          <div className="mt-2 rounded-lg bg-emerald-50 p-2.5 text-emerald-900">
                            <strong>Discharge Summary:</strong>{" "}
                            {adm.discharge_summary}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
