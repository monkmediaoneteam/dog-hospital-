"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  LogOut,
  Phone,
  Pill,
  RefreshCw,
  Search,
  Store,
  User,
} from "lucide-react";
import { useLiveSync } from "@/hooks/useLiveSync";
import type { SessionUser } from "@/lib/types";

interface MedicalOrder {
  id: number;
  client_name: string;
  client_phone: string;
  report_description: string;
  medical_store_status: "pending" | "done";
  dispensed_at: string | null;
  created_at: string;
  medications: Array<{
    medication_name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions: string;
  }>;
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDayHeading(dateKey: string): string {
  const todayKey = getDateKey(new Date().toISOString());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getDateKey(yesterday.toISOString());

  const parsed = new Date(`${dateKey}T00:00:00`);
  const formatted = parsed.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  if (dateKey === todayKey) return `Today — ${formatted}`;
  if (dateKey === yesterdayKey) return `Yesterday — ${formatted}`;
  return formatted;
}

export function MedicalStoreDashboard({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [orders, setOrders] = useState<MedicalOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [viewTab, setViewTab] = useState<"pending" | "done">("pending");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const loadOrders = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/medical-store", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useLiveSync(() => loadOrders(true));

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/staff-login");
  };

  const handleMarkStatus = async (
    prescriptionId: number,
    status: "done" | "pending",
    clientName?: string
  ) => {
    setUpdatingId(prescriptionId);
    try {
      const res = await fetch("/api/medical-store", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prescriptionId, status }),
      });
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === prescriptionId
              ? {
                  ...o,
                  medical_store_status: status,
                  dispensed_at:
                    status === "done" ? new Date().toISOString() : null,
                }
              : o
          )
        );
        if (status === "done") {
          setViewTab("done");
          showToast(
            `Successfully marked ${clientName ? `${clientName}'s ` : ""}prescription as Done and moved to Done History!`,
            "success"
          );
        } else {
          setViewTab("pending");
          showToast("Moved back to Pending Queue.", "success");
        }
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "Failed to update prescription status.", "error");
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const pendingCount = orders.filter(
    (o) => o.medical_store_status !== "done"
  ).length;
  const doneCount = orders.filter(
    (o) => o.medical_store_status === "done"
  ).length;

  const q = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const status = o.medical_store_status || "pending";
      if (status !== viewTab) return false;
      if (selectedDate && getDateKey(o.created_at) !== selectedDate) {
        return false;
      }
      if (q) {
        return (
          o.client_name.toLowerCase().includes(q) ||
          o.client_phone.toLowerCase().includes(q) ||
          o.report_description.toLowerCase().includes(q) ||
          o.medications.some((m) => m.medication_name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [orders, viewTab, selectedDate, q]);

  // Group into day-to-day list
  const groupedByDay = useMemo(() => {
    const map = new Map<string, MedicalOrder[]>();
    for (const order of filtered) {
      const key = getDateKey(order.created_at);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(order);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900">
                Dhruv Medical Store
              </h1>
              <p className="text-xs text-slate-500">
                {user.fullName} • Day-to-Day Prescription &amp; Medicine List
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadOrders()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {toast && (
          <div
            className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold shadow-xs ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {toast.text}
            </span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[11px] underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Controls Bar: Pending / Done Tabs + Date Filter + Search */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewTab("pending")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                viewTab === "pending"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Pending Queue ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setViewTab("done")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                viewTab === "done"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Done History ({doneCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-700 outline-none focus:border-teal-600"
              />
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                All Days
              </button>
            )}
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, medicine..."
                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Day-to-Day List */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading prescriptions...
          </div>
        ) : groupedByDay.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            {viewTab === "pending"
              ? "All caught up! No pending prescriptions in queue."
              : "No completed prescriptions found for this filter."}
          </div>
        ) : (
          <div className="space-y-6">
            {groupedByDay.map(([dateKey, dayOrders]) => (
              <section
                key={dateKey}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                {/* Day Header */}
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-teal-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      {formatDayHeading(dateKey)}
                    </h3>
                  </div>
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700 ring-1 ring-teal-200">
                    {dayOrders.length}{" "}
                    {dayOrders.length === 1 ? "prescription" : "prescriptions"}
                  </span>
                </div>

                {/* Day-to-Day List Rows */}
                <div className="divide-y divide-slate-100">
                  {dayOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col gap-4 p-5 transition hover:bg-slate-50/70 lg:flex-row lg:items-center lg:justify-between"
                    >
                      {/* Client & Phone */}
                      <div className="min-w-[180px] space-y-1">
                        <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <User className="h-4 w-4 text-teal-600" />
                          {order.client_name}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {order.client_phone}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(order.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>

                      {/* Medications */}
                      <div className="flex-1 space-y-1.5">
                        <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                          <Pill className="h-3 w-3 text-teal-600" />
                          Medications
                        </p>
                        {order.medications.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            No medicines listed.
                          </p>
                        ) : (
                          <ul className="flex flex-wrap gap-2">
                            {order.medications.map((m, i) => (
                              <li
                                key={i}
                                className="rounded-xl border border-teal-100 bg-teal-50/60 px-3 py-1.5 text-xs"
                              >
                                <span className="font-bold text-slate-900">
                                  {m.medication_name}
                                </span>{" "}
                                <span className="text-slate-600">
                                  ({m.dosage} • {m.frequency} • {m.duration})
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {order.report_description && (
                          <p className="flex items-start gap-1.5 pt-1 text-xs text-slate-600">
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{order.report_description}</span>
                          </p>
                        )}
                      </div>

                      {/* Action Column: Done Button */}
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        {viewTab === "pending" ? (
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() =>
                              handleMarkStatus(order.id, "done", order.client_name)
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <Check className="h-4 w-4" />
                            {updatingId === order.id ? "Saving..." : "Done"}
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Dispensed
                            </span>
                            <button
                              type="button"
                              disabled={updatingId === order.id}
                              onClick={() =>
                                handleMarkStatus(order.id, "pending", order.client_name)
                              }
                              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              Undo
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
