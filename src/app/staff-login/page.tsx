"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Dog,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  Stethoscope,
  Store,
  UserCheck,
} from "lucide-react";
import type { UserRole } from "@/lib/types";

type StaffRole = Extract<UserRole, "doctor" | "reception" | "medical_store">;

const STAFF_ROLES: Array<{
  role: StaffRole;
  heading: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  demoId: string;
  demoPass: string;
}> = [
  {
    role: "doctor",
    heading: "Doctor Login",
    title: "Doctor Console",
    subtitle: "Dr. Dhruv Desai — Consultations, Rx & Reports",
    icon: <Stethoscope className="h-5 w-5" />,
    demoId: "dr.dhruv@pawcare.vet",
    demoPass: "Doctor@123",
  },
  {
    role: "reception",
    heading: "Reception Login",
    title: "Reception Desk",
    subtitle: "Front-desk scheduling, walk-ins & queue",
    icon: <UserCheck className="h-5 w-5" />,
    demoId: "reception@pawcare.vet",
    demoPass: "Reception@123",
  },
  {
    role: "medical_store",
    heading: "Medical Store Login",
    title: "Medical Store",
    subtitle: "Dhruv Medical Store — Prescriptions & medicines",
    icon: <Store className="h-5 w-5" />,
    demoId: "medical@pawcare.vet",
    demoPass: "Medical@123",
  },
];

function StaffLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleParam = searchParams.get("role");
  const lockedRole: StaffRole | null =
    roleParam === "doctor" ||
    roleParam === "reception" ||
    roleParam === "medical_store"
      ? roleParam
      : null;

  const initialRole: StaffRole = lockedRole ?? "doctor";
  const initialCard =
    STAFF_ROLES.find((r) => r.role === initialRole) ?? STAFF_ROLES[0];

  const [selectedRole, setSelectedRole] = useState<StaffRole>(initialRole);
  const [identifier, setIdentifier] = useState(initialCard.demoId);
  const [password, setPassword] = useState(initialCard.demoPass);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (lockedRole) {
      const card = STAFF_ROLES.find((r) => r.role === lockedRole);
      if (card) {
        setSelectedRole(lockedRole);
        setIdentifier(card.demoId);
        setPassword(card.demoPass);
        setError("");
      }
    }
  }, [lockedRole]);

  const activeCard =
    STAFF_ROLES.find((r) => r.role === selectedRole) ?? STAFF_ROLES[0];

  const handleSelectRole = (role: StaffRole) => {
    setSelectedRole(role);
    const card = STAFF_ROLES.find((r) => r.role === role);
    if (card) {
      setIdentifier(card.demoId);
      setPassword(card.demoPass);
      setError("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          expectedRole: selectedRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      router.push(data.redirectTo || `/${selectedRole}`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white p-7 shadow-2xl">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Website
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            {lockedRole ? activeCard.title : "Staff Only"}
          </span>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
            {lockedRole ? activeCard.icon : <Dog className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {lockedRole ? activeCard.heading : "Staff Portal Login"}
            </h1>
            <p className="text-xs text-slate-500">
              {lockedRole
                ? activeCard.subtitle
                : "PawCare Hospital Internal Portal"}
            </p>
          </div>
        </div>

        {!lockedRole && (
          <div className="mt-6 grid grid-cols-3 gap-2">
            {STAFF_ROLES.map((card) => (
              <button
                key={card.role}
                type="button"
                onClick={() => handleSelectRole(card.role)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                  selectedRole === card.role
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {card.icon}
                <span className="text-xs font-bold">{card.title}</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              {selectedRole === "doctor"
                ? "Doctor Email"
                : selectedRole === "medical_store"
                ? "Medical Store Email"
                : "Reception Email"}
            </label>
            <input
              type="email"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading
              ? "Signing In..."
              : `Sign In as ${
                  selectedRole === "doctor"
                    ? "Doctor"
                    : selectedRole === "medical_store"
                    ? "Medical Store"
                    : "Reception"
                }`}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function StaffLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
          Loading login portal...
        </div>
      }
    >
      <StaffLoginInner />
    </Suspense>
  );
}
