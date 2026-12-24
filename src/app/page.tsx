"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Dog,
  HeartPulse,
  Home,
  KeyRound,
  LogIn,
  MapPin,
  Phone,
  PlayCircle,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { HospitalIntroVideo } from "@/components/HospitalIntroVideo";
import type { UserRole } from "@/lib/types";

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  demoId: string;
  demoPass: string;
  hint: string;
}> = [
  {
    role: "client",
    title: "Client / Pet Owner",
    subtitle: "Pet profile, appointments & prescriptions",
    icon: <HeartPulse className="h-5 w-5" />,
    demoId: "CL-1001",
    demoPass: "Client@123",
    hint: "Use your Unique Client ID (e.g. CL-1001) or Email",
  },
  {
    role: "reception",
    title: "Reception Desk",
    subtitle: "Walk-in & online clients, scheduling & doctors",
    icon: <UserCheck className="h-5 w-5" />,
    demoId: "reception@pawcare.vet",
    demoPass: "Reception@123",
    hint: "Front-desk staff email & password",
  },
  {
    role: "doctor",
    title: "Doctor Console",
    subtitle: "Dr. Dhruv Desai — Consultations & medical records",
    icon: <Stethoscope className="h-5 w-5" />,
    demoId: "dr.dhruv@pawcare.vet",
    demoPass: "Doctor@123",
    hint: "Veterinary doctor email & password",
  },
];

export default function HomePage() {
  const router = useRouter();

  // Login state
  const [selectedRole, setSelectedRole] = useState<UserRole>("client");
  const [identifier, setIdentifier] = useState("CL-1001");
  const [password, setPassword] = useState("Client@123");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Online Patient Registration state
  const [regForm, setRegForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    address: "",
    password: "",
    pet_name: "",
    pet_breed: "",
    pet_age_years: 2,
    pet_gender: "Male" as "Male" | "Female",
    pet_weight_kg: 15,
    problem_complaint: "",
    appointment_date: new Date().toISOString().slice(0, 10),
    appointment_time: "10:30 AM",
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState("");
  const [regSuccess, setRegSuccess] = useState<{
    clientCode: string;
    appointmentCode: string;
  } | null>(null);

  const activeCard =
    ROLE_CARDS.find((r) => r.role === selectedRole) ?? ROLE_CARDS[0];

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setLoginError("");
    const card = ROLE_CARDS.find((r) => r.role === role);
    if (card) {
      setIdentifier(card.demoId);
      setPassword(card.demoPass);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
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
        setLoginError(data.error || "Sign in failed");
        setLoginLoading(false);
        return;
      }
      router.push(data.redirectTo || `/${selectedRole}`);
      router.refresh();
    } catch {
      setLoginError("Network error while signing in");
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError("");
    setRegLoading(true);
    try {
      const res = await fetch("/api/public/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setRegError(data.error || "Registration failed");
      } else {
        setRegSuccess({
          clientCode: data.clientCode,
          appointmentCode: data.appointmentCode,
        });
      }
    } catch {
      setRegError("Network error while registering");
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-28 text-slate-900">
      {/* 1. HERO SECTION */}
      <section
        id="hero"
        className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-4 py-14 text-white sm:px-6 lg:py-20"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              PawCare Veterinary Hospital • Dedicated Canine Care
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Compassionate, Modern Care for Your Dog.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-300">
              Led by <strong className="text-white">Dr. Dhruv Desai</strong>,
              PawCare combines surgical expertise, digital diagnostics, and a
              unified real-time patient record across Client, Reception, and
              Doctor dashboards.
            </p>

            {/* Doctor & Hospital Highlights */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-300">
                  <Award className="h-4 w-4" />
                  Chief Veterinarian
                </div>
                <p className="mt-1.5 text-base font-bold text-white">
                  Dr. Dhruv Desai
                </p>
                <p className="text-xs text-slate-300">
                  BVSc & AH, MVSc (Surgery) • 9+ Years Experience
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-sky-300">
                  <MapPin className="h-4 w-4" />
                  Hospital Details
                </div>
                <p className="mt-1.5 text-sm font-bold text-white">
                  Navrangpura, Ahmedabad
                </p>
                <p className="flex items-center gap-1.5 text-xs text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-emerald-400" />
                  OPD: 9 AM – 8 PM • 24/7 Emergency
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                <UserPlus className="h-4 w-4" />
                Register Patient Online
              </a>
              <a
                href="#login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <LogIn className="h-4 w-4" />
                Portal Login
              </a>
              <a
                href="#video"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-white/10"
              >
                <PlayCircle className="h-4 w-4 text-emerald-400" />
                Watch Hospital Tour
              </a>
            </div>
          </div>

          {/* Doctor Photo Card */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-slate-800 to-slate-900 p-3 shadow-2xl">
              <img
                src="/images/dr-dhruv-desai.jpg"
                alt="Dr. Dhruv Desai - Chief Veterinary Surgeon"
                className="aspect-[4/4.3] w-full rounded-2xl object-cover"
              />
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-md">
                <div>
                  <p className="text-sm font-bold text-white">
                    Dr. Dhruv Desai
                  </p>
                  <p className="text-xs text-emerald-300">
                    Canine Internal Medicine & Surgery
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <Phone className="h-3 w-3" />
                  +91 79 4000 9111
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTRODUCTORY HOSPITAL VIDEO SECTION */}
      <section id="video" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
              Inside PawCare
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Introductory Hospital Tour
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-500">
            Explore our canine triage desk, Dr. Dhruv Desai&apos;s consultation
            suite, digital diagnostics lab, and recovery ward.
          </p>
        </div>
        <HospitalIntroVideo />
      </section>

      {/* 3. ONLINE PATIENT REGISTRATION SECTION */}
      <section
        id="register"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
      >
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="mb-6 flex flex-col justify-between gap-3 border-b border-slate-100 pb-6 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <Dog className="h-3.5 w-3.5" />
                One Shared Patient Record
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
                Online Patient Registration
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your details and your dog&apos;s problem once. Reception
                and Dr. Dhruv Desai receive it automatically — no duplicate
                forms.
              </p>
            </div>
          </div>

          {regSuccess ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div className="space-y-2">
                  <h3 className="text-lg font-bold">
                    Registration & Appointment Confirmed!
                  </h3>
                  <p className="text-sm">
                    Your Unique Client ID is{" "}
                    <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-extrabold text-emerald-700">
                      {regSuccess.clientCode}
                    </span>{" "}
                    and your appointment code is{" "}
                    <span className="font-mono font-bold">
                      {regSuccess.appointmentCode}
                    </span>
                    . Your pet&apos;s complaint has been synced to Reception and
                    the Doctor Console.
                  </p>
                  <div className="pt-2">
                    <button
                      onClick={() => router.push("/client")}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      Open Client Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="grid gap-5 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Owner Information
                </h3>
              </div>
              <input
                required
                placeholder="Owner Full Name *"
                value={regForm.full_name}
                onChange={(e) =>
                  setRegForm({ ...regForm, full_name: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Phone Number *"
                value={regForm.phone}
                onChange={(e) =>
                  setRegForm({ ...regForm, phone: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email Address *"
                value={regForm.email}
                onChange={(e) =>
                  setRegForm({ ...regForm, email: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Home Address *"
                value={regForm.address}
                onChange={(e) =>
                  setRegForm({ ...regForm, address: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
              />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Create Portal Password (min 6 chars) *"
                value={regForm.password}
                onChange={(e) =>
                  setRegForm({ ...regForm, password: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />

              <div className="pt-2 sm:col-span-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Dog Details & Problem / Complaint
                </h3>
              </div>
              <input
                required
                placeholder="Dog Name *"
                value={regForm.pet_name}
                onChange={(e) =>
                  setRegForm({ ...regForm, pet_name: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Breed (e.g. Golden Retriever) *"
                value={regForm.pet_breed}
                onChange={(e) =>
                  setRegForm({ ...regForm, pet_breed: e.target.value })
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={regForm.pet_gender}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      pet_gender: e.target.value as "Male" | "Female",
                    })
                  }
                  className="rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={30}
                  placeholder="Age (yrs)"
                  value={regForm.pet_age_years}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      pet_age_years: Number(e.target.value),
                    })
                  }
                  className="rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Kg"
                  value={regForm.pet_weight_kg}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      pet_weight_kg: Number(e.target.value),
                    })
                  }
                  className="rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <textarea
                  required
                  rows={2}
                  placeholder="Describe your pet's problem / complaint (automatically synced to Reception & Doctor) *"
                  value={regForm.problem_complaint}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      problem_complaint: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={regForm.appointment_date}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      appointment_date: e.target.value,
                    })
                  }
                  className="rounded-xl border border-slate-300 px-2.5 py-2.5 text-xs"
                />
                <select
                  value={regForm.appointment_time}
                  onChange={(e) =>
                    setRegForm({
                      ...regForm,
                      appointment_time: e.target.value,
                    })
                  }
                  className="rounded-xl border border-slate-300 px-2.5 py-2.5 text-xs"
                >
                  <option>10:30 AM</option>
                  <option>11:30 AM</option>
                  <option>04:00 PM</option>
                  <option>05:30 PM</option>
                </select>
              </div>

              {regError && (
                <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 sm:col-span-3">
                  {regError}
                </div>
              )}

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={regLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {regLoading
                    ? "Generating Client ID..."
                    : "Register & Book Appointment"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* 4. ROLE-BASED PORTAL LOGIN SECTION */}
      <section id="login" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-5">
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Role-Based Access
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Sign In to Your Dashboard
              </h2>
              <p className="text-sm text-slate-500">
                Choose your portal below. Demo credentials are pre-filled so you
                can test Client, Reception, and Doctor workflows immediately.
              </p>
              <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-xs text-slate-600">
                <p className="font-bold text-slate-800">Demo Accounts:</p>
                <p>
                  <strong>Client:</strong> <code>CL-1001</code> /{" "}
                  <code>Client@123</code>
                </p>
                <p>
                  <strong>Reception:</strong> <code>reception@pawcare.vet</code>{" "}
                  / <code>Reception@123</code>
                </p>
                <p>
                  <strong>Doctor:</strong> <code>dr.dhruv@pawcare.vet</code> /{" "}
                  <code>Doctor@123</code>
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-3 gap-2">
                {ROLE_CARDS.map((card) => {
                  const active = card.role === selectedRole;
                  return (
                    <button
                      key={card.role}
                      type="button"
                      onClick={() => handleSelectRole(card.role)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {card.icon}
                      <span className="text-xs font-semibold leading-tight">
                        {card.title.split(" ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleLogin} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {selectedRole === "client"
                      ? "Unique Client ID or Email"
                      : "Staff Email"}
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    {activeCard.hint}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm"
                    />
                    <KeyRound className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                  </div>
                </div>

                {loginError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {loginLoading
                    ? "Signing in..."
                    : `Sign In to ${activeCard.title}`}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* 5. HOSPITAL & DOCTOR FOOTER */}
      <footer className="mt-10 border-t border-slate-800 bg-slate-950 px-4 py-12 text-slate-300 sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Doctor Details */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <Stethoscope className="h-5 w-5 text-emerald-400" />
              <h3 className="text-base font-bold">Dr. Dhruv Desai</h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Lead Veterinary Surgeon &amp; Canine Internal Medicine Specialist
              with 9+ years of clinical and surgical experience.
            </p>
            <div className="space-y-1 text-xs text-slate-300">
              <p>
                <strong>Email:</strong> dr.dhruv@pawcare.vet
              </p>
              <p>
                <strong>Hotline:</strong> +91 79 4000 9111
              </p>
            </div>
          </div>

          {/* Hospital / Doctor Address */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <MapPin className="h-5 w-5 text-sky-400" />
              <h3 className="text-base font-bold">Hospital Address</h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              PawCare Veterinary Hospital
              <br />
              14 Commerce Six Road, Navrangpura,
              <br />
              Ahmedabad, Gujarat 380009
            </p>
            <p className="flex items-center gap-1.5 text-xs text-emerald-400">
              <Clock className="h-3.5 w-3.5" />
              OPD: 9:00 AM – 8:00 PM • 24/7 Emergency
            </p>
          </div>

          {/* Certificates & Qualifications */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <Award className="h-5 w-5 text-amber-400" />
              <h3 className="text-base font-bold">Certificates &amp; License</h3>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li>• BVSc &amp; AH, MVSc (Veterinary Surgery &amp; Radiology)</li>
              <li>• GVC Reg. Certificate: <span className="font-mono text-slate-200">GJ-4821/2017</span></li>
              <li>• Certified Canine Orthopedic &amp; Critical Care Specialist</li>
            </ul>
          </div>

          {/* Date & Quick Links */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <h3 className="text-base font-bold">Hospital Info &amp; Date</h3>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs">
              <p className="text-slate-400">Current Date</p>
              <p className="mt-0.5 font-semibold text-white">
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              © 2026 PawCare Dog Hospital. All medical records synced securely.
            </p>
          </div>
        </div>
      </footer>

      {/* 6. BOTTOM NAVBAR WITH SMOOTH NAVIGATION */}
      <nav
        aria-label="Bottom Navigation"
        className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 px-2.5 py-2 shadow-2xl backdrop-blur-md"
      >
        <a
          href="#hero"
          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-900 hover:text-white"
        >
          <Home className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Dr. Dhruv</span>
        </a>
        <a
          href="#video"
          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-900 hover:text-white"
        >
          <PlayCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Hospital Video</span>
        </a>
        <a
          href="#register"
          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-emerald-600 hover:text-white"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Register</span>
        </a>
        <a
          href="#login"
          className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Portal Login</span>
        </a>
      </nav>
    </div>
  );
}
