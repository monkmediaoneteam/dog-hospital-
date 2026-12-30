"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BellRing,
  CalendarCheck,
  CalendarPlus,
  Dog,
  Edit3,
  LayoutDashboard,
  MessageCircle,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Volume2,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StatusBarChart } from "@/components/MiniChart";
import { useLiveSync } from "@/hooks/useLiveSync";
import {
  isAlertAudioUnlocked,
  startRingtoneLoop,
  stopRingtoneLoop,
  unlockAlertAudio,
} from "@/lib/ringtone";
import { buildWhatsAppVisitUrl } from "@/lib/whatsapp";
import type {
  AppointmentRecord,
  AppointmentStatus,
  ClientRecord,
  DoctorRecord,
  PetRecord,
  SessionUser,
} from "@/lib/types";

type AptFilter = "today" | "upcoming" | "completed" | "cancelled" | "all";

export function ReceptionDashboard({ user }: { user: SessionUser }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [pets, setPets] = useState<PetRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [doctors, setDoctors] = useState<DoctorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & search
  const [aptFilter, setAptFilter] = useState<AptFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [clientSearch, setClientSearch] = useState("");

  // New Client + Pet modal/form
  const [showRegisterClient, setShowRegisterClient] = useState(false);
  const [newClient, setNewClient] = useState({
    full_name: "",
    phone: "",
    email: "",
    address: "",
    emergency_contact: "",
    registration_type: "walk_in" as "walk_in" | "online",
    password: "Client@123",
    pet_name: "",
    pet_breed: "",
    pet_age_years: 2,
    pet_age_months: 0,
    pet_gender: "Male" as "Male" | "Female",
    pet_weight_kg: 15,
    pet_photo_url: "",
    pet_allergies: "None known",
    pet_history: "",
    pet_problem_complaint: "",
  });

  // Edit Client state
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  // Edit Pet state
  const [editingPet, setEditingPet] = useState<PetRecord | null>(null);
  // Add Pet to Client state
  const [addingPetForClient, setAddingPetForClient] =
    useState<ClientRecord | null>(null);
  const [extraPet, setExtraPet] = useState({
    name: "",
    breed: "",
    age_years: 1,
    age_months: 0,
    gender: "Male" as "Male" | "Female",
    weight_kg: 12,
    photo_url: "",
    allergies: "None known",
    medical_history: "",
  });

  // New Appointment form
  const [newApt, setNewApt] = useState({
    client_id: "",
    pet_id: "",
    doctor_id: "",
    appointment_date: new Date().toISOString().slice(0, 10),
    appointment_time: "10:30 AM",
    reason: "",
    priority: "normal" as "normal" | "emergency",
    reception_notes: "",
  });

  // New/Edit Doctor
  const [showAddDoctor, setShowAddDoctor] = useState(false);
  const [newDoctor, setNewDoctor] = useState({
    full_name: "",
    specialization: "",
    qualification: "BVSc & AH",
    phone: "",
    email: "",
    consultation_fee: 600,
    experience_years: 4,
    bio: "",
  });
  const [editingDoctor, setEditingDoctor] = useState<DoctorRecord | null>(null);

  const [toast, setToast] = useState("");
  const [activeAlert, setActiveAlert] = useState<{
    id: number;
    doctor_name: string;
    message: string;
    created_at: string;
  } | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const acknowledgedIdsRef = useRef<Set<number>>(new Set());
  const isAckingRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  // Unlock browser audio on first user interaction or explicit Enable button
  useEffect(() => {
    const tryUnlock = async () => {
      const ok = await unlockAlertAudio();
      if (ok) {
        setAudioUnlocked(true);
      }
    };
    window.addEventListener("pointerdown", tryUnlock, { once: true });
    window.addEventListener("keydown", tryUnlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", tryUnlock);
      window.removeEventListener("keydown", tryUnlock);
      stopRingtoneLoop();
    };
  }, []);

  // Listen for real-time Doctor -> Reception alerts via SSE + fallback polling
  useEffect(() => {
    const es = new EventSource("/api/reception-alerts/stream");
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "alert" && data.alert) {
          if (acknowledgedIdsRef.current.has(data.alert.id) || isAckingRef.current) {
            return;
          }
          setActiveAlert(data.alert);
          startRingtoneLoop().then((ok) => {
            if (ok) setAudioUnlocked(true);
          });
        } else if (data.type === "acknowledged") {
          stopRingtoneLoop();
          setActiveAlert(null);
        }
      } catch {
        // ignore malformed keepalive
      }
    };

    const pollInterval = setInterval(async () => {
      if (isAckingRef.current) return;
      try {
        const res = await fetch(`/api/reception-alerts?t=${Date.now()}`, {
          cache: "no-store",
        });
        if (!res.ok || isAckingRef.current) return;
        const data = await res.json();
        const latest = data.alerts?.[0];
        if (latest && !acknowledgedIdsRef.current.has(latest.id)) {
          setActiveAlert((prev) => {
            if (!prev || prev.id !== latest.id) {
              startRingtoneLoop().then((ok) => {
                if (ok) setAudioUnlocked(true);
              });
            }
            return latest;
          });
        } else if (!latest) {
          stopRingtoneLoop();
          setActiveAlert(null);
        }
      } catch {
        // ignore transient poll error
      }
    }, 2000);

    return () => {
      es.close();
      clearInterval(pollInterval);
    };
  }, []);

  const handleAcknowledgeAlert = async () => {
    stopRingtoneLoop();
    const alertId = activeAlert?.id;
    if (alertId) {
      acknowledgedIdsRef.current.add(alertId);
    }
    isAckingRef.current = true;
    setActiveAlert(null);
    try {
      await fetch("/api/reception-alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertId }),
      });
    } finally {
      isAckingRef.current = false;
    }
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [cRes, pRes, aRes, dRes] = await Promise.all([
        fetch("/api/clients", { cache: "no-store" }),
        fetch("/api/pets", { cache: "no-store" }),
        fetch("/api/appointments", { cache: "no-store" }),
        fetch("/api/doctors", { cache: "no-store" }),
      ]);
      const [cData, pData, aData, dData] = await Promise.all([
        cRes.json(),
        pRes.json(),
        aRes.json(),
        dRes.json(),
      ]);
      setClients(cData.clients ?? []);
      setPets(pData.pets ?? []);
      setAppointments(aData.appointments ?? []);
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

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayApts = appointments.filter((a) => a.appointment_date === todayStr);
  const upcomingApts = appointments.filter(
    (a) =>
      a.appointment_date >= todayStr &&
      ["scheduled", "checked_in", "in_progress"].includes(a.status)
  );
  const completedApts = appointments.filter((a) => a.status === "completed");
  const cancelledApts = appointments.filter((a) => a.status === "cancelled");

  const filteredApts = appointments.filter((a) => {
    if (aptFilter === "today" && a.appointment_date !== todayStr) return false;
    if (
      aptFilter === "upcoming" &&
      !(
        a.appointment_date >= todayStr &&
        ["scheduled", "checked_in", "in_progress"].includes(a.status)
      )
    )
      return false;
    if (aptFilter === "completed" && a.status !== "completed") return false;
    if (aptFilter === "cancelled" && a.status !== "cancelled") return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        a.appointment_code.toLowerCase().includes(q) ||
        (a.client_name || "").toLowerCase().includes(q) ||
        (a.client_code || "").toLowerCase().includes(q) ||
        (a.pet_name || "").toLowerCase().includes(q) ||
        (a.doctor_name || "").toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredClients = clients.filter((c) => {
    if (!clientSearch.trim()) return true;
    const q = clientSearch.toLowerCase();
    return (
      c.full_name.toLowerCase().includes(q) ||
      c.client_code.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.pets || []).some(
        (p) =>
          p.name.toLowerCase().includes(q) || p.breed.toLowerCase().includes(q)
      )
    );
  });

  const handlePhotoUpload = async (
    file: File,
    onDone: (url: string) => void
  ) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", "dog");
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.file_url) {
      onDone(data.file_url);
      showToast("Dog photo uploaded securely.");
    } else {
      showToast(data.error || "Upload failed");
    }
  };

  const handleRegisterClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: newClient.full_name,
        phone: newClient.phone,
        email: newClient.email,
        address: newClient.address,
        emergency_contact: newClient.emergency_contact,
        registration_type: newClient.registration_type,
        password: newClient.password,
        pet: newClient.pet_name
          ? {
              name: newClient.pet_name,
              breed: newClient.pet_breed,
              age_years: newClient.pet_age_years,
              age_months: newClient.pet_age_months,
              gender: newClient.pet_gender,
              weight_kg: newClient.pet_weight_kg,
              photo_url: newClient.pet_photo_url,
              allergies: newClient.pet_allergies,
              medical_history: newClient.pet_history,
              problem_complaint: newClient.pet_problem_complaint,
            }
          : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to register client");
      return;
    }
    setShowRegisterClient(false);
    setNewClient({
      full_name: "",
      phone: "",
      email: "",
      address: "",
      emergency_contact: "",
      registration_type: "walk_in",
      password: "Client@123",
      pet_name: "",
      pet_breed: "",
      pet_age_years: 2,
      pet_age_months: 0,
      pet_gender: "Male",
      pet_weight_kg: 15,
      pet_photo_url: "",
      pet_allergies: "None known",
      pet_history: "",
      pet_problem_complaint: "",
    });
    showToast(`Registered ${data.client.full_name} (${data.client.client_code})`);
    await loadData(true);
  };

  const handleDeleteClient = async (c: ClientRecord) => {
    if (!window.confirm(`Delete client "${c.full_name}" (${c.client_code}) and all their pet records?`)) {
      return;
    }
    const res = await fetch(`/api/clients/${c.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`Deleted client ${c.full_name}.`);
      await loadData(true);
    }
  };

  const handleDeletePet = async (p: PetRecord) => {
    if (!window.confirm(`Delete dog "${p.name}"?`)) return;
    const res = await fetch(`/api/pets/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`Deleted pet ${p.name}.`);
      await loadData(true);
    }
  };

  const handleTogglePetActive = async (p: PetRecord) => {
    const nextActive = !(p.is_active ?? true);
    const res = await fetch(`/api/pets/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: nextActive }),
    });
    if (res.ok) {
      showToast(`${p.name} marked ${nextActive ? "Active" : "Non-Active"}.`);
      await loadData(true);
    }
  };

  const handleUpdateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    const res = await fetch(`/api/clients/${editingClient.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: editingClient.full_name,
        phone: editingClient.phone,
        email: editingClient.email,
        address: editingClient.address,
        emergency_contact: editingClient.emergency_contact,
      }),
    });
    if (res.ok) {
      setEditingClient(null);
      showToast("Client details updated.");
      await loadData(true);
    }
  };

  const handleUpdatePet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPet) return;
    const res = await fetch(`/api/pets/${editingPet.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingPet),
    });
    if (res.ok) {
      setEditingPet(null);
      showToast("Pet profile updated.");
      await loadData(true);
    }
  };

  const handleAddPet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingPetForClient) return;
    const res = await fetch("/api/pets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: addingPetForClient.id,
        ...extraPet,
      }),
    });
    if (res.ok) {
      setAddingPetForClient(null);
      setExtraPet({
        name: "",
        breed: "",
        age_years: 1,
        age_months: 0,
        gender: "Male",
        weight_kg: 12,
        photo_url: "",
        allergies: "None known",
        medical_history: "",
      });
      showToast("New dog added to client profile.");
      await loadData(true);
    }
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: Number(newApt.client_id),
        pet_id: Number(newApt.pet_id),
        doctor_id: newApt.doctor_id ? Number(newApt.doctor_id) : null,
        appointment_date: newApt.appointment_date,
        appointment_time: newApt.appointment_time,
        reason: newApt.reason,
        priority: newApt.priority,
        reception_notes: newApt.reception_notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to register appointment");
      return;
    }
    setNewApt({
      client_id: "",
      pet_id: "",
      doctor_id: "",
      appointment_date: todayStr,
      appointment_time: "10:30 AM",
      reason: "",
      priority: "normal",
      reception_notes: "",
    });
    showToast(`Appointment ${data.appointment.appointment_code} registered.`);
    await loadData(true);
  };

  const handleUpdateAppointment = async (
    id: number,
    patch: { status?: AppointmentStatus; doctor_id?: number | null }
  ) => {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      showToast("Appointment updated.");
      await loadData(true);
    }
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/doctors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newDoctor),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Failed to add doctor");
      return;
    }
    setShowAddDoctor(false);
    setNewDoctor({
      full_name: "",
      specialization: "",
      qualification: "BVSc & AH",
      phone: "",
      email: "",
      consultation_fee: 600,
      experience_years: 4,
      bio: "",
    });
    showToast(`Added ${data.doctor.full_name}`);
    await loadData(true);
  };

  const handleUpdateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoctor) return;
    const res = await fetch(`/api/doctors/${editingDoctor.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingDoctor),
    });
    if (res.ok) {
      setEditingDoctor(null);
      showToast("Doctor details updated.");
      await loadData(true);
    }
  };

  const navItems: NavItem[] = [
    {
      id: "overview",
      label: "Reception Overview",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: "appointments",
      label: "Appointments & Queue",
      icon: <CalendarCheck className="h-4 w-4" />,
      badge: todayApts.length,
    },
    {
      id: "clients",
      label: "Clients & Pet Records",
      icon: <Users className="h-4 w-4" />,
      badge: clients.length,
    },
    {
      id: "doctors",
      label: "Doctor Management",
      icon: <Stethoscope className="h-4 w-4" />,
      badge: doctors.length,
    },
  ];

  const selectedClientPets = pets.filter(
    (p) => String(p.client_id) === String(newApt.client_id)
  );

  return (
    <DashboardShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadData()}
      isRefreshing={refreshing}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <BellRing className="h-4 w-4 text-indigo-600" />
          <span>
            Doctor Call Alert System:{" "}
            <strong className={audioUnlocked || isAlertAudioUnlocked() ? "text-emerald-700" : "text-amber-700"}>
              {audioUnlocked || isAlertAudioUnlocked()
                ? "Alert Sound Active ✓"
                : "Click to Enable Alert Sound"}
            </strong>
          </span>
        </div>
        {!(audioUnlocked || isAlertAudioUnlocked()) && (
          <button
            type="button"
            onClick={async () => {
              const ok = await unlockAlertAudio();
              setAudioUnlocked(ok);
              if (ok) showToast("Reception alert ringtone enabled!");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Enable Alert Sound
          </button>
        )}
      </div>

      {toast && (
        <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-800">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading Reception Desk...
        </div>
      ) : (
        <div className="space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  title="Today's Appointments"
                  value={todayApts.length}
                  sub="Scheduled for today"
                  accent="text-indigo-600"
                />
                <StatCard
                  title="Upcoming Queue"
                  value={upcomingApts.length}
                  sub="Active & scheduled"
                  accent="text-sky-600"
                />
                <StatCard
                  title="Completed Visits"
                  value={completedApts.length}
                  sub="Total completed"
                  accent="text-emerald-600"
                />
                <StatCard
                  title="Registered Clients / Dogs"
                  value={`${clients.length} / ${pets.length}`}
                  sub="Active hospital records"
                  accent="text-slate-900"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <StatusBarChart
                    title="Appointments Breakdown"
                    items={[
                      {
                        label: "Today",
                        value: todayApts.length,
                        color: "bg-indigo-500",
                      },
                      {
                        label: "Upcoming",
                        value: upcomingApts.length,
                        color: "bg-sky-500",
                      },
                      {
                        label: "Completed",
                        value: completedApts.length,
                        color: "bg-emerald-500",
                      },
                      {
                        label: "Cancelled",
                        value: cancelledApts.length,
                        color: "bg-rose-500",
                      },
                    ]}
                  />
                </div>

                {/* Quick Appointment Registration */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarPlus className="h-5 w-5 text-indigo-600" />
                      <h2 className="text-base font-bold text-slate-900">
                        Quick Register Appointment
                      </h2>
                    </div>
                    <button
                      onClick={() => {
                        setActiveTab("clients");
                        setShowRegisterClient(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      New Client
                    </button>
                  </div>

                  <form
                    onSubmit={handleCreateAppointment}
                    className="mt-4 grid gap-3 sm:grid-cols-2"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Client
                      </label>
                      <select
                        value={newApt.client_id}
                        onChange={(e) =>
                          setNewApt({
                            ...newApt,
                            client_id: e.target.value,
                            pet_id: "",
                          })
                        }
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Select Client...</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.client_code} — {c.full_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Dog / Pet
                      </label>
                      <select
                        value={newApt.pet_id}
                        onChange={(e) => {
                          const pid = e.target.value;
                          const petObj = selectedClientPets.find(
                            (p) => String(p.id) === pid
                          );
                          setNewApt({
                            ...newApt,
                            pet_id: pid,
                            reason:
                              petObj?.problem_complaint || newApt.reason || "",
                          });
                        }}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Select Pet...</option>
                        {selectedClientPets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.breed}){p.is_active === false ? " — Non-Active" : ""}
                          </option>
                        ))}
                      </select>
                      {selectedClientPets.find((p) => String(p.id) === String(newApt.pet_id))
                        ?.is_active === false && (
                        <p className="mt-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                          This dog is Non-Active. Activate the dog profile first to register an appointment.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600">
                        Assign Doctor
                      </label>
                      <select
                        value={newApt.doctor_id}
                        onChange={(e) =>
                          setNewApt({ ...newApt, doctor_id: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Unassigned</option>
                        {doctors.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.full_name} ({d.specialization})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600">
                          Date
                        </label>
                        <input
                          type="date"
                          value={newApt.appointment_date}
                          onChange={(e) =>
                            setNewApt({
                              ...newApt,
                              appointment_date: e.target.value,
                            })
                          }
                          required
                          className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600">
                          Time
                        </label>
                        <input
                          type="text"
                          value={newApt.appointment_time}
                          onChange={(e) =>
                            setNewApt({
                              ...newApt,
                              appointment_time: e.target.value,
                            })
                          }
                          required
                          className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-600">
                          Reason for Visit
                        </label>
                        <input
                          type="text"
                          value={newApt.reason}
                          onChange={(e) =>
                            setNewApt({ ...newApt, reason: e.target.value })
                          }
                          placeholder="Consultation, vaccination, skin check..."
                          required
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600">
                          Triage Priority
                        </label>
                        <select
                          value={newApt.priority}
                          onChange={(e) =>
                            setNewApt({
                              ...newApt,
                              priority: e.target.value as "normal" | "emergency",
                            })
                          }
                          className={`mt-1 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${
                            newApt.priority === "emergency"
                              ? "border-rose-400 bg-rose-50 text-rose-700"
                              : "border-slate-300"
                          }`}
                        >
                          <option value="normal">Normal</option>
                          <option value="emergency">🚨 Emergency</option>
                        </select>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                      >
                        Register Appointment
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </>
          )}

          {/* APPOINTMENTS TAB */}
          {activeTab === "appointments" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["all", `All (${appointments.length})`],
                      ["today", `Today (${todayApts.length})`],
                      ["upcoming", `Upcoming (${upcomingApts.length})`],
                      ["completed", `Completed (${completedApts.length})`],
                      ["cancelled", `Cancelled (${cancelledApts.length})`],
                    ] as Array<[AptFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setAptFilter(key)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        aptFilter === key
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search code, client, dog..."
                    className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs"
                  />
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400">
                      <th className="pb-3 font-semibold">Code</th>
                      <th className="pb-3 font-semibold">Client & Dog</th>
                      <th className="pb-3 font-semibold">Date & Time</th>
                      <th className="pb-3 font-semibold">Reason</th>
                      <th className="pb-3 font-semibold">Assigned Doctor</th>
                      <th className="pb-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredApts.map((a) => (
                      <tr
                        key={a.id}
                        className={
                          a.priority === "emergency"
                            ? "bg-rose-50/70 hover:bg-rose-50"
                            : "hover:bg-slate-50/70"
                        }
                      >
                        <td className="py-3 font-mono font-bold text-slate-700">
                          <div>{a.appointment_code}</div>
                          {a.priority === "emergency" && (
                            <span className="mt-1 inline-block rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                              EMERGENCY
                            </span>
                          )}
                          {(a.client_registration_type === "manually" ||
                            a.created_by_role === "manually") && (
                            <span className="mt-1 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-extrabold text-violet-800 ring-1 ring-violet-300">
                              Manually
                            </span>
                          )}
                        </td>
                        <td className="py-3">
                          <p className="font-semibold text-slate-900">
                            {a.pet_name}{" "}
                            <span className="font-normal text-slate-500">
                              ({a.pet_breed})
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {a.client_code} • {a.client_name}
                          </p>
                        </td>
                        <td className="py-3 text-slate-700">
                          <p className="font-medium">{a.appointment_date}</p>
                          <p className="text-[11px] text-slate-500">
                            {a.appointment_time}
                          </p>
                        </td>
                        <td className="max-w-xs py-3 text-slate-600">
                          {a.reason}
                        </td>
                        <td className="py-3">
                          <select
                            value={a.doctor_id ?? ""}
                            onChange={(e) =>
                              handleUpdateAppointment(a.id, {
                                doctor_id: e.target.value
                                  ? Number(e.target.value)
                                  : null,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            <option value="">Unassigned</option>
                            {doctors.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.full_name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={a.status} />
                            <select
                              value={a.status}
                              onChange={(e) =>
                                handleUpdateAppointment(a.id, {
                                  status: e.target.value as AppointmentStatus,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                            >
                              <option value="scheduled">Scheduled</option>
                              <option value="checked_in">Checked In</option>
                              <option value="in_progress">In Consultation</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                            {a.status === "completed" && (
                              <a
                                href={buildWhatsAppVisitUrl({
                                  phone: a.client_phone,
                                  clientName: a.client_name,
                                  clientCode: a.client_code,
                                  petName: a.pet_name,
                                  appointmentCode: a.appointment_code,
                                  doctorName: a.doctor_name,
                                })}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-emerald-700"
                                title="Send Thank You & Prescription Link on WhatsApp"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                WhatsApp
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CLIENTS & PETS TAB */}
          {activeTab === "clients" && (
            <div className="space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-80">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Search client ID, name, phone, dog..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
                  />
                </div>
                <button
                  onClick={() => setShowRegisterClient(!showRegisterClient)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <UserPlus className="h-4 w-4" />
                  {showRegisterClient ? "Close Form" : "Register New Client"}
                </button>
              </div>

              {showRegisterClient && (
                <form
                  onSubmit={handleRegisterClient}
                  className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm"
                >
                  <h3 className="text-base font-bold text-slate-900">
                    Register Client & Generate Unique Client ID
                  </h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <input
                      required
                      placeholder="Client Full Name *"
                      value={newClient.full_name}
                      onChange={(e) =>
                        setNewClient({ ...newClient, full_name: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      required
                      placeholder="Phone Number *"
                      value={newClient.phone}
                      onChange={(e) =>
                        setNewClient({ ...newClient, phone: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      required
                      type="email"
                      placeholder="Email *"
                      value={newClient.email}
                      onChange={(e) =>
                        setNewClient({ ...newClient, email: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      required
                      placeholder="Full Address *"
                      value={newClient.address}
                      onChange={(e) =>
                        setNewClient({ ...newClient, address: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                    />
                    <input
                      placeholder="Initial Password (default Client@123)"
                      value={newClient.password}
                      onChange={(e) =>
                        setNewClient({ ...newClient, password: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <select
                      value={newClient.registration_type}
                      onChange={(e) =>
                        setNewClient({
                          ...newClient,
                          registration_type: e.target.value as
                            | "walk_in"
                            | "online",
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="walk_in">Walk-In Client</option>
                      <option value="online">Online Client</option>
                    </select>
                  </div>

                  <h4 className="mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Dog / Pet Details (Optional)
                  </h4>
                  <div className="mt-2 grid gap-3 sm:grid-cols-4">
                    <input
                      placeholder="Dog Name"
                      value={newClient.pet_name}
                      onChange={(e) =>
                        setNewClient({ ...newClient, pet_name: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Breed"
                      value={newClient.pet_breed}
                      onChange={(e) =>
                        setNewClient({ ...newClient, pet_breed: e.target.value })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <select
                      value={newClient.pet_gender}
                      onChange={(e) =>
                        setNewClient({
                          ...newClient,
                          pet_gender: e.target.value as "Male" | "Female",
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      placeholder="Age (years)"
                      value={newClient.pet_age_years}
                      onChange={(e) =>
                        setNewClient({
                          ...newClient,
                          pet_age_years: Number(e.target.value),
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 sm:col-span-2">
                      <Upload className="h-4 w-4 text-indigo-600" />
                      {newClient.pet_photo_url
                        ? "Photo uploaded ✓"
                        : "Upload Dog Photo (PNG/JPG/SVG)"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handlePhotoUpload(file, (url) =>
                              setNewClient((p) => ({ ...p, pet_photo_url: url }))
                            );
                          }
                        }}
                      />
                    </label>
                    <input
                      placeholder="Medical History"
                      value={newClient.pet_history}
                      onChange={(e) =>
                        setNewClient({
                          ...newClient,
                          pet_history: e.target.value,
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                    />
                    <textarea
                      rows={2}
                      placeholder="Pet Problem / Complaint (synced to Doctor Console)"
                      value={newClient.pet_problem_complaint}
                      onChange={(e) =>
                        setNewClient({
                          ...newClient,
                          pet_problem_complaint: e.target.value,
                        })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-4"
                    />
                  </div>

                  <button
                    type="submit"
                    className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Create Client & Generate ID
                  </button>
                </form>
              )}

              {/* Client List */}
              <div className="grid gap-4">
                {filteredClients.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700">
                            {c.client_code}
                          </span>
                          <h3 className="text-base font-bold text-slate-900">
                            {c.full_name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              c.registration_type === "manually"
                                ? "bg-violet-100 text-violet-800 ring-1 ring-violet-300"
                                : c.registration_type === "walk_in"
                                ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                                : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                            }`}
                          >
                            {c.registration_type === "manually"
                              ? "Manually"
                              : c.registration_type === "walk_in"
                              ? "Walk-In"
                              : "Online"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {c.phone} • {c.email} • {c.address}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditingClient(c)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Client
                        </button>
                        <button
                          onClick={() => setAddingPetForClient(c)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Dog
                        </button>
                        <button
                          onClick={() => handleDeleteClient(c)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          title="Delete Client"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {(c.pets || []).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={p.photo_url || "/api/files/dogs/bruno.svg"}
                              alt={p.name}
                              className="h-12 w-12 rounded-xl object-cover"
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="text-sm font-bold text-slate-900">
                                  {p.name}
                                </p>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    p.is_active === false
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-emerald-100 text-emerald-700"
                                  }`}
                                >
                                  {p.is_active === false ? "Non-Active" : "Active"}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                {p.breed} • {p.gender} • {p.age_years}y
                              </p>
                              {p.problem_complaint && (
                                <p className="mt-1 line-clamp-1 text-[11px] font-medium text-indigo-700">
                                  Complaint: {p.problem_complaint}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleTogglePetActive(p)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                              title="Toggle Active / Non-Active"
                            >
                              {p.is_active === false ? "Activate" : "Inactive"}
                            </button>
                            <button
                              onClick={() =>
                                setEditingPet({
                                  ...p,
                                  registration_type: c.registration_type,
                                })
                              }
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Edit Pet"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeletePet(p)}
                              className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                              title="Delete Pet"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DOCTORS TAB */}
          {activeTab === "doctors" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setShowAddDoctor(!showAddDoctor)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  {showAddDoctor ? "Close" : "Add Doctor"}
                </button>
              </div>

              {showAddDoctor && (
                <form
                  onSubmit={handleAddDoctor}
                  className="grid gap-3 rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm sm:grid-cols-3"
                >
                  <input
                    required
                    placeholder="Doctor Full Name *"
                    value={newDoctor.full_name}
                    onChange={(e) =>
                      setNewDoctor({ ...newDoctor, full_name: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Specialization *"
                    value={newDoctor.specialization}
                    onChange={(e) =>
                      setNewDoctor({
                        ...newDoctor,
                        specialization: e.target.value,
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Qualification *"
                    value={newDoctor.qualification}
                    onChange={(e) =>
                      setNewDoctor({
                        ...newDoctor,
                        qualification: e.target.value,
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Phone *"
                    value={newDoctor.phone}
                    onChange={(e) =>
                      setNewDoctor({ ...newDoctor, phone: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email *"
                    value={newDoctor.email}
                    onChange={(e) =>
                      setNewDoctor({ ...newDoctor, email: e.target.value })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Fee"
                    value={newDoctor.consultation_fee}
                    onChange={(e) =>
                      setNewDoctor({
                        ...newDoctor,
                        consultation_fee: Number(e.target.value),
                      })
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white sm:col-span-3"
                  >
                    Save Doctor
                  </button>
                </form>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {doctors.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono text-xs font-bold text-indigo-600">
                          {d.doctor_code}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">
                          {d.full_name}
                        </h3>
                        <p className="text-xs font-medium text-slate-600">
                          {d.specialization} • {d.qualification}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          d.is_available
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {d.is_available ? "Available" : "Unavailable"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{d.bio}</p>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <span>
                        {d.phone} • Fee: ₹{d.consultation_fee}
                      </span>
                      <button
                        onClick={() => setEditingDoctor(d)}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        Edit Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* DOCTOR CALL ALERT POPUP MODAL */}
      {activeAlert && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md animate-pulse-once rounded-3xl border-2 border-amber-400 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <BellRing className="h-8 w-8 animate-bounce" />
            </div>
            <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-amber-600">
              Incoming Doctor Alert
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-slate-900">
              Doctor Needs Assistance
            </h3>
            <p className="mt-2 text-sm font-medium text-slate-700">
              {activeAlert.message}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Called by {activeAlert.doctor_name} •{" "}
              {new Date(activeAlert.created_at).toLocaleTimeString()}
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={handleAcknowledgeAlert}
                className="w-full rounded-xl bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-700 sm:w-auto sm:min-w-[160px]"
              >
                OK
              </button>
              {!audioUnlocked && (
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await startRingtoneLoop();
                    if (ok) setAudioUnlocked(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <Volume2 className="h-4 w-4" />
                  Play Ring Sound
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT CLIENT MODAL */}
      {editingClient && (
        <Modal
          title={`Edit Client ${editingClient.client_code}`}
          onClose={() => setEditingClient(null)}
        >
          <form onSubmit={handleUpdateClient} className="space-y-3">
            <input
              required
              value={editingClient.full_name}
              onChange={(e) =>
                setEditingClient({ ...editingClient, full_name: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={editingClient.phone}
              onChange={(e) =>
                setEditingClient({ ...editingClient, phone: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="email"
              value={editingClient.email}
              onChange={(e) =>
                setEditingClient({ ...editingClient, email: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              value={editingClient.address}
              onChange={(e) =>
                setEditingClient({ ...editingClient, address: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
            >
              Save Client Changes
            </button>
          </form>
        </Modal>
      )}

      {/* EDIT PET MODAL */}
      {editingPet && (
        <Modal
          title={`Edit Dog: ${editingPet.name}`}
          onClose={() => setEditingPet(null)}
        >
          <form onSubmit={handleUpdatePet} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={editingPet.name}
                onChange={(e) =>
                  setEditingPet({ ...editingPet, name: e.target.value })
                }
                placeholder="Name"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={editingPet.breed}
                onChange={(e) =>
                  setEditingPet({ ...editingPet, breed: e.target.value })
                }
                placeholder="Breed"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={editingPet.age_years}
                onChange={(e) =>
                  setEditingPet({
                    ...editingPet,
                    age_years: Number(e.target.value),
                  })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={editingPet.gender}
                onChange={(e) =>
                  setEditingPet({
                    ...editingPet,
                    gender: e.target.value as "Male" | "Female",
                  })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
              <input
                type="number"
                step="0.1"
                value={editingPet.weight_kg}
                onChange={(e) =>
                  setEditingPet({
                    ...editingPet,
                    weight_kg: Number(e.target.value),
                  })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600">
              <Dog className="h-4 w-4 text-indigo-600" />
              Replace Dog Photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handlePhotoUpload(file, (url) =>
                      setEditingPet((p) => (p ? { ...p, photo_url: url } : null))
                    );
                  }
                }}
              />
            </label>
            <textarea
              rows={2}
              value={editingPet.medical_history}
              onChange={(e) =>
                setEditingPet({ ...editingPet, medical_history: e.target.value })
              }
              placeholder="Medical history"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            {editingPet.registration_type === "online" &&
            editingPet.problem_complaint ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="font-bold">
                  Online Complaint (Synced — No Re-entry Required)
                </p>
                <p className="mt-1">{editingPet.problem_complaint}</p>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600">
                  Walk-In Pet Problem / Complaint
                </label>
                <textarea
                  rows={2}
                  value={editingPet.problem_complaint || ""}
                  onChange={(e) =>
                    setEditingPet({
                      ...editingPet,
                      problem_complaint: e.target.value,
                    })
                  }
                  placeholder="Enter or update walk-in complaint..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
            >
              Save Pet Profile
            </button>
          </form>
        </Modal>
      )}

      {/* ADD PET MODAL */}
      {addingPetForClient && (
        <Modal
          title={`Add Dog for ${addingPetForClient.full_name}`}
          onClose={() => setAddingPetForClient(null)}
        >
          <form onSubmit={handleAddPet} className="space-y-3">
            <input
              required
              placeholder="Dog Name *"
              value={extraPet.name}
              onChange={(e) => setExtraPet({ ...extraPet, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Breed *"
              value={extraPet.breed}
              onChange={(e) =>
                setExtraPet({ ...extraPet, breed: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={extraPet.gender}
                onChange={(e) =>
                  setExtraPet({
                    ...extraPet,
                    gender: e.target.value as "Male" | "Female",
                  })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
              <input
                type="number"
                placeholder="Age (years)"
                value={extraPet.age_years}
                onChange={(e) =>
                  setExtraPet({
                    ...extraPet,
                    age_years: Number(e.target.value),
                  })
                }
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white"
            >
              Add Dog
            </button>
          </form>
        </Modal>
      )}

      {/* EDIT DOCTOR MODAL */}
      {editingDoctor && (
        <Modal
          title={`Edit Doctor: ${editingDoctor.full_name}`}
          onClose={() => setEditingDoctor(null)}
        >
          <form onSubmit={handleUpdateDoctor} className="space-y-3">
            <input
              required
              value={editingDoctor.full_name}
              onChange={(e) =>
                setEditingDoctor({ ...editingDoctor, full_name: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={editingDoctor.specialization}
              onChange={(e) =>
                setEditingDoctor({
                  ...editingDoctor,
                  specialization: e.target.value,
                })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editingDoctor.is_available}
                onChange={(e) =>
                  setEditingDoctor({
                    ...editingDoctor,
                    is_available: e.target.checked,
                  })
                }
              />
              Available for appointments
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
            >
              Save Doctor Changes
            </button>
          </form>
        </Modal>
      )}
    </DashboardShell>
  );
}

function StatCard({
  title,
  value,
  sub,
  accent,
}: {
  title: string;
  value: number | string;
  sub: string;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium text-slate-500">{title}</p>
      <p className={`mt-1 text-2xl font-bold ${accent}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-400">{sub}</p>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
