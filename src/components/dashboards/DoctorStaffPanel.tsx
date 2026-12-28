"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Store, UserCheck, UserPlus } from "lucide-react";

interface StaffAccount {
  id: number;
  full_name: string;
  email: string;
  role: "reception" | "medical_store";
  is_active: boolean;
  created_at: string;
}

export function DoctorStaffPanel() {
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "medical_store" as "reception" | "medical_store",
  });
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch("/api/staff/register", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStaff(data.staff ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/staff/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not create account");
        return;
      }
      setMsg(
        `${data.account.role === "medical_store" ? "Medical Store" : "Reception"} account created for ${data.account.email}`
      );
      setForm({
        full_name: "",
        email: "",
        password: "",
        role: form.role,
      });
      await loadStaff();
    } catch {
      setErr("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <UserPlus className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Reception &amp; Medical Store Sign Up
            </h3>
            <p className="text-xs text-slate-500">
              Only Doctor can create staff login accounts.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Account Role
            </label>
            <select
              value={form.role}
              onChange={(e) =>
                setForm({
                  ...form,
                  role: e.target.value as "reception" | "medical_store",
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
            >
              <option value="medical_store">Dhruv Medical Store</option>
              <option value="reception">Reception Desk</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Full Name / Store Name *
            </label>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder={
                form.role === "medical_store"
                  ? "Dhruv Medical Store"
                  : "Reception Staff Name"
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Login Email *
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="staff@pawcare.vet"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Min 6 characters"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-600"
            />
          </div>

          {err && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {err}
            </div>
          )}
          {msg && (
            <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {msg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting ? "Creating..." : "Create Staff Login"}
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
        <h3 className="mb-4 text-base font-bold text-slate-900">
          Existing Staff &amp; Medical Store Accounts ({staff.length})
        </h3>
        {loading ? (
          <p className="text-xs text-slate-500">Loading accounts...</p>
        ) : (
          <div className="space-y-2.5">
            {staff.map((acc) => (
              <div
                key={acc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${
                      acc.role === "medical_store" ? "bg-teal-600" : "bg-sky-600"
                    }`}
                  >
                    {acc.role === "medical_store" ? (
                      <Store className="h-4 w-4" />
                    ) : (
                      <UserCheck className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {acc.full_name}
                    </p>
                    <p className="text-xs text-slate-500">{acc.email}</p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    acc.role === "medical_store"
                      ? "bg-teal-50 text-teal-700"
                      : "bg-sky-50 text-sky-700"
                  }`}
                >
                  {acc.role === "medical_store"
                    ? "Medical Store"
                    : "Reception"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
