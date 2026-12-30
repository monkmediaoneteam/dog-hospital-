"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crown,
  Dog,
  Eye,
  EyeOff,
  HeartPulse,
  HelpCircle,
  KeyRound,
  LogIn,
  MapPin,
  Menu,
  Microscope,
  Phone,
  PlayCircle,
  Printer,
  QrCode,
  Scissors,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Syringe,
  Thermometer,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { HospitalIntroVideo } from "@/components/HospitalIntroVideo";
import type { SessionUser, UserRole } from "@/lib/types";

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
    title: "Client / Pet Member",
    subtitle: "Pet profiles, appointments, prescriptions & reports",
    icon: <HeartPulse className="h-4 w-4" />,
    demoId: "CL-1001",
    demoPass: "Client@123",
    hint: "Sign in with your Unique Client ID (e.g. CL-1001) or Email",
  },
  {
    role: "reception",
    title: "Reception Desk",
    subtitle: "Walk-in & online clients, scheduling & doctors",
    icon: <UserCheck className="h-4 w-4" />,
    demoId: "reception@pawcare.vet",
    demoPass: "Reception@123",
    hint: "Front-desk staff email & password",
  },
  {
    role: "doctor",
    title: "Doctor Console",
    subtitle: "Dr. Dhruv Desai — Consultations & medical records",
    icon: <Stethoscope className="h-4 w-4" />,
    demoId: "dr.dhruv@pawcare.vet",
    demoPass: "Doctor@123",
    hint: "Veterinary doctor email & password",
  },
];

const SERVICES = [
  {
    title: "Preventive Care & Vaccinations",
    description:
      "Tailored canine immunization schedules, annual wellness exams, deworming, and microchipping.",
    icon: <Syringe className="h-6 w-6 text-emerald-600" />,
    tag: "Core Wellness",
  },
  {
    title: "Soft-Tissue & Orthopedic Surgery",
    description:
      "Modern sterile operating theater led by Dr. Dhruv Desai with multiparameter anesthesia monitoring.",
    icon: <Scissors className="h-6 w-6 text-sky-600" />,
    tag: "Surgical Suite",
  },
  {
    title: "In-House Lab & Digital X-Ray",
    description:
      "Same-hour CBC, biochemistry, ultrasound, and digital radiography synced directly to your dashboard.",
    icon: <Microscope className="h-6 w-6 text-indigo-600" />,
    tag: "Fast Diagnostics",
  },
  {
    title: "Dermatology & Allergy Clinic",
    description:
      "Skin cytology, ear canal endoscopy, and targeted therapy for seasonal or food-related allergies.",
    icon: <Sparkles className="h-6 w-6 text-amber-600" />,
    tag: "Skin & Coat",
  },
  {
    title: "Dental Scaling & Oral Health",
    description:
      "Ultrasonic dental cleaning, polishing, and periodontal care to keep your dog pain-free and healthy.",
    icon: <ShieldCheck className="h-6 w-6 text-teal-600" />,
    tag: "Dental Care",
  },
  {
    title: "24/7 Emergency & Canine ICU",
    description:
      "Round-the-clock triage, oxygen therapy, IV fluid management, and temperature-controlled recovery wards.",
    icon: <Activity className="h-6 w-6 text-rose-600" />,
    tag: "24/7 Critical Care",
  },
];

const VACCINATION_SCHEDULE = [
  {
    step: "01",
    age: "6 Weeks",
    title: "First Puppy Shield",
    vaccines: "DHPPi (1st Dose) + Oral Deworming",
    protects: "Distemper, Hepatitis, Parvovirus, Parainfluenza",
    detail:
      "First core immunity shot as maternal antibodies fade, paired with gentle puppy deworming syrup.",
    badge: "Core Start",
  },
  {
    step: "02",
    age: "9 Weeks",
    title: "Booster + Kennel Cough",
    vaccines: "DHPPi-L (2nd Dose) + Kennel Cough",
    protects: "Parvo, Leptospirosis & Bordetella (Respiratory)",
    detail:
      "Strengthens antibody levels and adds Leptospirosis & kennel cough protection before outdoor walks.",
    badge: "Booster 1",
  },
  {
    step: "03",
    age: "12 Weeks",
    title: "Core + Anti-Rabies",
    vaccines: "DHPPi-L (3rd Dose) + Anti-Rabies (1st)",
    protects: "Rabies & Complete 7-in-1 Viral Protection",
    detail:
      "Mandatory Anti-Rabies shot along with final core viral booster for strong puppy immunity.",
    badge: "Rabies Shot",
  },
  {
    step: "04",
    age: "16 Weeks",
    title: "Final Puppy Clearance",
    vaccines: "Canine Corona / Rabies Booster + Deworming",
    protects: "Canine Coronavirus & Long-Term Immunity",
    detail:
      "Completes the primary puppy series and unlocks your official signed PawCare Vaccination Booklet.",
    badge: "Series Done",
  },
  {
    step: "05",
    age: "Annual Booster",
    title: "Yearly Protection",
    vaccines: "DHPPi-L + Anti-Rabies + Quarterly Deworming",
    protects: "Year-Round Adult & Senior Dog Immunity",
    detail:
      "Once-a-year booster with full nose-to-tail checkup, weight check, and updated health certificate.",
    badge: "Every Year",
  },
];

const EMERGENCY_SIGNS = [
  {
    title: "Poison, Chocolate, Grapes or Human Meds",
    desc: "Sudden drooling, tremors, or ingestion of toxic food/chemicals — every minute matters.",
    tag: "Immediate Toxic Care",
  },
  {
    title: "High Fever (> 103°F) or Severe Lethargy",
    desc: "Hot ears/nose, shivering, refusing water, or extreme weakness for more than a few hours.",
    tag: "Critical Triage",
  },
  {
    title: "Parvo Signs: Repeated Vomiting & Bloody Stool",
    desc: "Foul-smelling diarrhea, rapid dehydration, or continuous vomiting — especially in puppies.",
    tag: "ICU Isolation",
  },
  {
    title: "Road Accident, Bleeding or Breathing Trouble",
    desc: "Limping, deep wounds, pale gums, choking, or labored open-mouth breathing.",
    tag: "24/7 Trauma & O2",
  },
];

const HOSPITAL_FAQS = [
  {
    q: "How does QR Direct Appointment work?",
    a: "Simply scan the Quick QR code (or click 'Open QR Page') and choose 'Direct Appointment'. Fill in your dog's details and symptoms without creating a password — your booking syncs instantly to Reception and Dr. Dhruv Desai's console.",
  },
  {
    q: "When will lab reports and prescriptions appear online?",
    a: "In-house CBC, biochemistry, and X-ray results are uploaded directly by Dr. Dhruv Desai as soon as testing finishes (usually same-hour). Prescriptions appear in your Client Dashboard the moment your consultation is saved.",
  },
  {
    q: "Do I need a prior appointment for a 24/7 emergency?",
    a: "No! Our Canine Emergency & ICU desk is open 24/7. Walk straight in or call +91 98250 11223 while on the way so our trauma team and oxygen bay are ready for your dog.",
  },
  {
    q: "How do I get my Unique Client ID (CL-XXXX)?",
    a: "When you sign up online or register at Reception, the system automatically generates your Unique Client ID (e.g., CL-1001). You can use it anytime to log in and view your dog's weight/temp graphs, prescriptions, and reports.",
  },
  {
    q: "Is there an in-house Medical Store for prescribed medicines?",
    a: "Yes! Dhruv Medical Store is integrated directly with Dr. Dhruv Desai's console. As soon as your prescription is saved, the pharmacy prepares your medicines and updates the status to 'Dispensed' in your portal.",
  },
];

const MEMBERSHIP_TIERS = [
  {
    name: "Standard Care" as const,
    price: "Free",
    subtitle: "Essential digital pet health & booking",
    perks: [
      "Unique Client ID (CL-XXXX)",
      "Saved Pet Profiles & Medical History",
      "Online Appointment Booking",
      "Digital Prescriptions & Lab Reports",
    ],
  },
  {
    name: "Gold Paw" as const,
    price: "₹1,499 / yr",
    subtitle: "Priority OPD & annual preventive check",
    perks: [
      "All Standard Care benefits",
      "2 Free Annual Wellness Consultations",
      "10% Off Diagnostics & Vaccinations",
      "Priority Morning & Evening Slots",
    ],
    featured: true,
  },
  {
    name: "Platinum Shield" as const,
    price: "₹2,999 / yr",
    subtitle: "Complete protection for active & senior dogs",
    perks: [
      "All Gold Paw benefits",
      "Annual CBC + Organ Panel Included",
      "24/7 Emergency Triage Priority",
      "15% Off Surgical & Dental Care",
    ],
  },
];

const TESTIMONIALS = [
  {
    owner: "Aarav Patel",
    pet: "Bruno • Golden Retriever (3 yrs)",
    quote:
      "Dr. Dhruv Desai diagnosed Bruno's seasonal allergy in minutes. Having our Unique Client ID and all lab reports synced in the dashboard made follow-ups effortless.",
    treatment: "Wellness & Dermatology",
  },
  {
    owner: "Meera Nair",
    pet: "Bella • Beagle (2 yrs)",
    quote:
      "The hospital feels calm and spotless—nothing like a stressful clinic. Reception checked us in immediately and Bella's ear infection cleared up in five days.",
    treatment: "Otitis Treatment",
  },
  {
    owner: "Rohan Verma",
    pet: "Rocky • German Shepherd (5 yrs)",
    quote:
      "When Rocky needed emergency orthopedic care, Dr. Dhruv and the ICU team kept us updated at every step. Truly the most trustworthy canine hospital in Ahmedabad.",
    treatment: "Orthopedic & ICU Care",
  },
];

export default function HomePage() {
  const router = useRouter();

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModal, setAuthModal] = useState<"login" | "signup" | null>(null);
  const [qrOrigin, setQrOrigin] = useState("https://dog-hospital.forkrail.app");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setQrOrigin(window.location.origin);
      const authParam = new URLSearchParams(window.location.search).get("auth");
      if (authParam === "signup") {
        setAuthModal("signup");
      } else if (authParam === "login") {
        setAuthModal("login");
      }
    }
  }, []);

  // Login state
  const [selectedRole, setSelectedRole] = useState<UserRole>("client");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Membership & Pet Registration state
  const [regForm, setRegForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    address: "",
    emergency_contact: "",
    password: "",
    membership_tier: "Standard Care" as
      | "Standard Care"
      | "Gold Paw"
      | "Platinum Shield",
    pet_name: "",
    pet_breed: "",
    pet_age_years: 2,
    pet_gender: "Male" as "Male" | "Female",
    pet_weight_kg: 15,
    pet_allergies: "None known",
    book_appointment: false,
    problem_complaint: "",
    appointment_date: new Date().toISOString().slice(0, 10),
    appointment_time: "10:30 AM",
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState("");
  const [regSuccess, setRegSuccess] = useState<{
    clientCode: string;
    membershipTier: string;
    appointmentCode: string | null;
  } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setSessionUser(data.user);
      })
      .catch(() => {});
  }, []);

  const activeCard =
    ROLE_CARDS.find((r) => r.role === selectedRole) ?? ROLE_CARDS[0];

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setIdentifier("");
    setPassword("");
    setLoginError("");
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
          expectedRole: "client",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Sign in failed");
        return;
      }
      setAuthModal(null);
      router.push(data.redirectTo || "/client");
    } catch {
      setLoginError("Network error. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError("");
    setRegSuccess(null);

    if (regForm.book_appointment && regForm.problem_complaint.trim().length < 3) {
      setRegError("Please describe your dog's complaint or uncheck appointment booking.");
      return;
    }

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
        return;
      }
      setRegSuccess({
        clientCode: data.clientCode,
        membershipTier: data.membershipTier || regForm.membership_tier,
        appointmentCode: data.appointmentCode || null,
      });
      if (data.user) {
        setSessionUser(data.user);
      }
    } catch {
      setRegError("Network error. Please try again.");
    } finally {
      setRegLoading(false);
    }
  };

  const renderLoginForm = (inModal = false) => (
    <form onSubmit={handleLogin} className="space-y-4">
      <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">
        <p className="font-semibold">Client / Pet Member Login</p>
        <p className="mt-0.5 text-emerald-700">
          Sign in with your Unique Client ID (e.g. CL-1001) or Email
        </p>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
          Client ID or Email
        </label>
        <input
          type="text"
          required
          autoComplete="off"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="Enter Client ID or Email"
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
          Password
        </label>
        <div className="relative">
          <input
            type={showLoginPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
          <button
            type="button"
            onClick={() => setShowLoginPassword((prev) => !prev)}
            className="absolute right-3 top-2.5 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={showLoginPassword ? "Hide password" : "Show password"}
          >
            {showLoginPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {loginError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {loginError}
        </div>
      )}

      <button
        type="submit"
        disabled={loginLoading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
      >
        <LogIn className="h-4 w-4" />
        {loginLoading ? "Signing In..." : "Sign In as Client"}
      </button>

      {inModal && (
        <p className="text-center text-xs text-slate-500">
          New pet parent?{" "}
          <button
            type="button"
            onClick={() => setAuthModal("signup")}
            className="font-semibold text-emerald-700 hover:underline"
          >
            Create a Membership Account
          </button>
        </p>
      )}
    </form>
  );

  const renderSignUpForm = () =>
    regSuccess ? (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h3 className="mt-3 text-xl font-bold text-emerald-950">
          Welcome to PawCare Membership!
        </h3>
        <p className="mt-1 text-sm text-emerald-800">
          Your client profile, pet record, and membership are saved in PostgreSQL.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-white p-3.5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Unique Client ID</p>
            <p className="mt-0.5 text-2xl font-extrabold text-emerald-700">
              {regSuccess.clientCode}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3.5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Membership Tier</p>
            <p className="mt-0.5 text-lg font-bold text-slate-900">
              {regSuccess.membershipTier}
            </p>
          </div>
        </div>
        {regSuccess.appointmentCode && (
          <p className="mt-3 text-xs font-semibold text-emerald-900">
            Initial Appointment Booked: {regSuccess.appointmentCode}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setAuthModal(null);
              router.push("/client");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
          >
            Open My Client Dashboard
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRegSuccess(null);
              setRegForm((prev) => ({
                ...prev,
                full_name: "",
                phone: "",
                email: "",
                address: "",
                password: "",
                pet_name: "",
                pet_breed: "",
                problem_complaint: "",
              }));
            }}
            className="rounded-xl border border-emerald-300 bg-white px-4 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Register Another Member
          </button>
        </div>
      </div>
    ) : (
      <form onSubmit={handleRegister} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Full Name *
            </label>
            <input
              required
              value={regForm.full_name}
              onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
              placeholder="e.g. Priya Mehta"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Phone Number *
            </label>
            <input
              required
              value={regForm.phone}
              onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={regForm.email}
              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
              placeholder="priya@example.com"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Create Password *
            </label>
            <div className="relative">
              <input
                type={showRegPassword ? "text" : "password"}
                required
                minLength={6}
                value={regForm.password}
                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                placeholder="Min 6 characters"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-11 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={() => setShowRegPassword((prev) => !prev)}
                className="absolute right-3 top-2.5 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={showRegPassword ? "Hide password" : "Show password"}
              >
                {showRegPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Home Address *
            </label>
            <input
              required
              value={regForm.address}
              onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
              placeholder="Navrangpura, Ahmedabad"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Membership Plan
            </label>
            <select
              value={regForm.membership_tier}
              onChange={(e) =>
                setRegForm({
                  ...regForm,
                  membership_tier: e.target.value as
                    | "Standard Care"
                    | "Gold Paw"
                    | "Platinum Shield",
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
            >
              <option value="Standard Care">Standard Care (Free)</option>
              <option value="Gold Paw">Gold Paw (₹1,499/yr)</option>
              <option value="Platinum Shield">Platinum Shield (₹2,999/yr)</option>
            </select>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Dog className="h-4 w-4 text-emerald-600" />
            Pet Profile Details
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Dog Name *
              </label>
              <input
                required
                value={regForm.pet_name}
                onChange={(e) => setRegForm({ ...regForm, pet_name: e.target.value })}
                placeholder="e.g. Coco"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Breed *
              </label>
              <input
                required
                value={regForm.pet_breed}
                onChange={(e) => setRegForm({ ...regForm, pet_breed: e.target.value })}
                placeholder="e.g. Labrador"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Gender *
              </label>
              <select
                value={regForm.pet_gender}
                onChange={(e) =>
                  setRegForm({
                    ...regForm,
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
                value={regForm.pet_age_years}
                onChange={(e) =>
                  setRegForm({ ...regForm, pet_age_years: Number(e.target.value) })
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
                value={regForm.pet_weight_kg}
                onChange={(e) =>
                  setRegForm({ ...regForm, pet_weight_kg: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Known Allergies
              </label>
              <input
                value={regForm.pet_allergies}
                onChange={(e) =>
                  setRegForm({ ...regForm, pet_allergies: e.target.value })
                }
                placeholder="None known"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        </div>

        {regError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {regError}
          </div>
        )}

        <button
          type="submit"
          disabled={regLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60"
        >
          <UserPlus className="h-4 w-4" />
          {regLoading
            ? "Creating Membership..."
            : "Complete Sign Up & Generate Client ID"}
        </button>
      </form>
    );

  const googleReviewUrl =
    process.env.NEXT_PUBLIC_GOOGLE_REVIEW_URL ||
    "https://www.google.com/maps/search/?api=1&query=PawCare+Veterinary+Hospital+Navrangpura+Ahmedabad";

  const printOnlyQr = (
    title: string,
    subtitle: string,
    qrImageUrl: string,
    linkUrl: string
  ) => {
    const win = window.open("", "_blank", "width=520,height=640");
    if (!win) {
      alert("Please allow pop-ups to print or download the QR code.");
      return;
    }
    win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #ffffff;
      color: #0f172a;
      padding: 24px;
    }
    .card {
      border: 2px solid #cbd5e1;
      border-radius: 20px;
      padding: 32px 28px;
      text-align: center;
      max-width: 380px;
      width: 100%;
    }
    h1 { font-size: 20px; margin: 0 0 6px; color: #064e3b; }
    p { font-size: 12px; color: #475569; margin: 0 0 20px; }
    img { width: 240px; height: 240px; border-radius: 12px; border: 1px solid #e2e8f0; padding: 8px; }
    .url { margin-top: 14px; font-size: 11px; color: #047857; word-break: break-all; font-weight: 700; }
    @media print {
      body { padding: 0; }
      .card { border: 2px solid #0f172a; }
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${subtitle}</p>
    <img src="${qrImageUrl}" alt="${title}" onload="setTimeout(() => window.print(), 200)" />
    <div class="url">${linkUrl}</div>
  </div>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Emergency & Info Strip */}
      <div className="bg-slate-950 px-4 py-2 text-xs text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <HeartPulse className="h-3.5 w-3.5" />
              24/7 Canine Emergency & ICU
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              Navrangpura, Ahmedabad
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <Phone className="h-3.5 w-3.5 text-emerald-400" />
              +91 98250 11223
            </span>
            <span className="hidden md:inline text-slate-400">
              OPD: 9:00 AM – 8:00 PM
            </span>
          </div>
        </div>
      </div>

      {/* Sticky Modern Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Dog className="h-6 w-6" />
            </div>
            <div>
              <span className="block text-lg font-extrabold tracking-tight text-slate-900">
                PawCare <span className="text-emerald-600">Vet</span>
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Dr. Dhruv&apos;s Pet Hospital
              </span>
            </div>
          </a>

          {/* Desktop Nav Links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex">
            <a href="#doctor" className="hover:text-emerald-700 transition">
              Dr. Dhruv Desai
            </a>
            <a href="#about" className="hover:text-emerald-700 transition">
              Hospital
            </a>
            <a href="#services" className="hover:text-emerald-700 transition">
              Services
            </a>
            <a href="#video" className="hover:text-emerald-700 transition">
              Tour
            </a>
            <a href="#testimonials" className="hover:text-emerald-700 transition">
              Testimonials
            </a>
            <a href="#membership" className="hover:text-emerald-700 transition">
              Membership
            </a>
          </nav>

          {/* Clearly Visible Sign Up & Login Buttons */}
          <div className="hidden items-center gap-2.5 sm:flex">
            {sessionUser && (
              <button
                type="button"
                onClick={() => router.push(`/${sessionUser.role}`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Dashboard ({sessionUser.clientCode || sessionUser.role})
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthModal("login")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-400 hover:bg-slate-50"
            >
              <LogIn className="h-4 w-4 text-slate-600" />
              Login
            </button>
            <button
              type="button"
              onClick={() => setAuthModal("signup")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <UserPlus className="h-4 w-4" />
              Sign Up
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg border border-slate-200 p-2 text-slate-700 sm:hidden"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 sm:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="#doctor" onClick={() => setMobileMenuOpen(false)}>
                Dr. Dhruv Desai
              </a>
              <a href="#about" onClick={() => setMobileMenuOpen(false)}>
                Hospital
              </a>
              <a href="#services" onClick={() => setMobileMenuOpen(false)}>
                Services
              </a>
              <a href="#video" onClick={() => setMobileMenuOpen(false)}>
                Hospital Tour
              </a>
              <a href="#testimonials" onClick={() => setMobileMenuOpen(false)}>
                Testimonials
              </a>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModal("login");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
                >
                  <LogIn className="h-4 w-4" />
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModal("signup");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <UserPlus className="h-4 w-4" />
                  Sign Up
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <div className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              GVC Accredited Canine Specialty Hospital • Reg. #GVC-2017-4812
            </div>

            <h1 className="animate-fade-up-delay-1 mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Advanced Veterinary Care,{" "}
              <span className="text-emerald-400">Built Around Your Dog.</span>
            </h1>

            <p className="animate-fade-up-delay-2 mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Led by Chief Veterinarian <strong className="text-white">Dr. Dhruv Desai</strong>,
              PawCare combines compassionate canine medicine, in-house digital diagnostics,
              and a connected Client Membership Portal—keeping your pet&apos;s profiles,
              appointments, prescriptions, and lab reports synchronized in real time.
            </p>

            <div className="animate-fade-up-delay-2 mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => setAuthModal("signup")}
                className="hover-btn-glow inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400"
              >
                <UserPlus className="h-4 w-4" />
                Join Membership (Sign Up)
              </button>
              <button
                type="button"
                onClick={() => setAuthModal("login")}
                className="hover-btn-glow inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                <LogIn className="h-4 w-4" />
                Member / Staff Login
              </button>
              <a
                href="#video"
                className="inline-flex items-center gap-2 px-3 py-3 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
              >
                <PlayCircle className="h-5 w-5" />
                Watch Hospital Tour
              </a>
            </div>

            {/* Trust Stats */}
            <div className="mt-10 grid grid-cols-2 gap-4 border-t border-white/10 pt-8 sm:grid-cols-4">
              <div>
                <p className="text-2xl font-extrabold text-white">9+ Yrs</p>
                <p className="text-xs text-slate-400">Canine Surgical Expertise</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-white">12,500+</p>
                <p className="text-xs text-slate-400">Dogs Treated Safely</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-white">4.9 / 5</p>
                <p className="text-xs text-slate-400">Pet Parent Rating</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-white">24 / 7</p>
                <p className="text-xs text-slate-400">Emergency & ICU Team</p>
              </div>
            </div>
          </div>

          {/* Hero Visual Card */}
          <div className="lg:col-span-5">
            <div className="animate-float-slow group relative overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-3 shadow-2xl backdrop-blur transition duration-500 hover:border-emerald-400/40">
              <div className="overflow-hidden rounded-2xl">
                <img
                  src="/images/dr-dhruv-desai.jpg"
                  alt="Dr. Dhruv Desai with a canine patient"
                  className="h-[380px] w-full rounded-2xl object-cover object-top transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-900/90 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-white">
                    Dr. Dhruv Desai
                  </p>
                  <p className="text-xs text-emerald-300">
                    BVSc &amp; AH, MVSc (Surgery &amp; Radiology)
                  </p>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
                  Available Today
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Doctor Profile Section */}
      <section id="doctor" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="group overflow-hidden rounded-2xl bg-slate-100">
              <img
                src="/images/dr-dhruv-desai.jpg"
                alt="Dr. Dhruv Desai — Chief Veterinarian"
                className="h-80 w-full object-cover object-top transition-transform duration-700 group-hover:scale-105 sm:h-96"
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Award className="h-3.5 w-3.5" />
              Chief Veterinarian &amp; Medical Director
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
              Meet Dr. Dhruv Desai
            </h2>
            <p className="mt-1 text-sm font-semibold text-emerald-700">
              BVSc &amp; AH, MVSc (Veterinary Surgery &amp; Radiology) • 9+ Years Experience
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Dr. Dhruv Desai founded PawCare with a single mission: delivering fear-free,
              evidence-based medical care exclusively tailored for dogs. Trained in advanced
              soft-tissue surgery, orthopedics, and canine internal medicine, he personally
              oversees surgical protocols, ICU recovery, and complex diagnostic cases.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <Stethoscope className="mt-0.5 h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">Canine Surgery &amp; Ortho</p>
                  <p className="text-xs text-slate-500">
                    Minimally invasive procedures &amp; fracture repair
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <Clock className="mt-0.5 h-5 w-5 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold text-slate-900">Consultation Hours</p>
                  <p className="text-xs text-slate-500">
                    Mon – Sun • 9:30 AM – 1:30 PM &amp; 4:00 PM – 8:00 PM
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setAuthModal("signup")}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Calendar className="h-4 w-4" />
                Book with Dr. Dhruv
              </button>
              <a
                href="#services"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Explore Services
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Hospital Introduction Section */}
      <section id="about" className="bg-white py-16 border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                About PawCare Hospital
              </span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                Designed to Keep Dogs Calm, Safe &amp; Connected
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                Traditional clinics can overwhelm dogs with noise and long waits. Our
                Navrangpura facility features sound-buffered consultation suites,
                non-slip recovery flooring, and an integrated digital record system
                connecting our Reception Desk, Doctor Console, and your Client Portal.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  Instant Unique Client ID (`CL-XXXX`) with zero duplicate paperwork
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  Real-time synchronization across Client, Reception &amp; Doctor dashboards
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  Direct access to prescriptions, vaccination history &amp; downloadable lab reports
                </li>
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="hover-card-lift rounded-2xl border border-slate-200 bg-slate-50 p-5 hover:border-emerald-300 hover:bg-white">
                <ShieldCheck className="h-8 w-8 text-emerald-600 transition-transform duration-300 group-hover:scale-110" />
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Sterile Surgical Suites
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  HEPA-filtered operating room with isoflurane gas anesthesia and continuous ECG/SpO2 monitoring.
                </p>
              </div>
              <div className="hover-card-lift rounded-2xl border border-slate-200 bg-slate-50 p-5 hover:border-sky-300 hover:bg-white">
                <Microscope className="h-8 w-8 text-sky-600" />
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Same-Hour Lab Results
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  On-site hematology, biochemistry, and digital X-ray uploaded straight to your account.
                </p>
              </div>
              <div className="hover-card-lift rounded-2xl border border-slate-200 bg-slate-50 p-5 hover:border-rose-300 hover:bg-white">
                <HeartPulse className="h-8 w-8 text-rose-600" />
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  24/7 Canine ICU
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Dedicated critical care nurses, oxygen cages, and post-operative pain management.
                </p>
              </div>
              <div className="hover-card-lift rounded-2xl border border-slate-200 bg-slate-50 p-5 hover:border-amber-300 hover:bg-white">
                <Crown className="h-8 w-8 text-amber-600" />
                <h3 className="mt-3 text-base font-bold text-slate-900">
                  Member Benefits
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Annual wellness plans, priority slots, and multi-pet family profiles under one login.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Comprehensive Canine Care
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Veterinary Services Under One Roof
          </h2>
          <p className="mt-3 text-sm text-slate-600">
            From routine puppy vaccinations to complex orthopedic surgery and 24/7 ICU care.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((svc) => (
            <div
              key={svc.title}
              className="hover-card-lift group rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-300"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-50">
                  {svc.icon}
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  {svc.tag}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">{svc.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {svc.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Puppy & Dog Vaccination Schedule Timeline */}
      <section
        id="vaccination-schedule"
        className="border-t border-slate-200 bg-gradient-to-b from-emerald-50/50 via-white to-slate-50 py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <Syringe className="h-3.5 w-3.5" />
              Age-Wise Immunization Timeline
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
              Puppy &amp; Dog Vaccination Schedule
            </h2>
            <p className="mt-2.5 text-sm text-slate-600">
              Follow Dr. Dhruv Desai&apos;s recommended vaccination &amp; deworming timeline from
              6 weeks to annual boosters. Hover over any stage for full details.
            </p>
          </div>

          <div className="relative mt-12">
            {/* Horizontal Timeline Connector (Desktop) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-10 right-10 top-8 hidden h-1 rounded-full bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-300 lg:block"
            />

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {VACCINATION_SCHEDULE.map((item) => (
                <div
                  key={item.step}
                  className="hover-card-lift group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all duration-300 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-900/5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-emerald-200 bg-emerald-50 text-xs font-extrabold text-emerald-700 transition-all duration-300 group-hover:scale-110 group-hover:border-emerald-600 group-hover:bg-emerald-600 group-hover:text-white">
                        {item.step}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition-colors group-hover:bg-emerald-50 group-hover:text-emerald-700">
                        {item.badge}
                      </span>
                    </div>

                    <div className="mt-4">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-600">
                        {item.age}
                      </p>
                      <h3 className="mt-1 text-base font-bold text-slate-900 transition-colors group-hover:text-emerald-800">
                        {item.title}
                      </h3>
                    </div>

                    <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2 text-xs font-semibold text-emerald-900 transition-colors group-hover:bg-emerald-50">
                      {item.vaccines}
                    </div>

                    <p className="mt-3 text-[11px] font-semibold text-slate-500">
                      Protects against:{" "}
                      <span className="font-medium text-slate-700">{item.protects}</span>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {item.detail}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <a
                      href="/qr"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-emerald-700 transition-all duration-200 group-hover:border-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Book Vaccination
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white px-6 py-4 shadow-xs sm:flex-row">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="font-bold text-slate-900">
                  Official Signed Vaccination Booklet Included
                </p>
                <p className="text-xs text-slate-500">
                  Every vaccine dose is synced to your Client ID (`CL-XXXX`) with batch details &amp; next due date.
                </p>
              </div>
            </div>
            <a
              href="/qr"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Syringe className="h-4 w-4" />
              Book Vaccination Now
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Interactive Hospital Tour Video Section */}
      <section id="video" className="bg-slate-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Virtual Walkthrough
              </span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight">
                Inside PawCare Dog Hospital
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400">
                Take a 4-chapter interactive tour through our triage desk, Dr. Dhruv Desai&apos;s
                consultation suite, diagnostics lab, and 24/7 recovery ward.
              </p>
            </div>
          </div>
          <HospitalIntroVideo />
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Pet Parent Stories
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Trusted by Thousands of Dog Families
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div
              key={t.owner}
              className="hover-card-lift flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-300"
            >
              <div>
                <div className="flex items-center gap-1 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-700">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>
              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="text-sm font-bold text-slate-900">{t.owner}</p>
                <p className="text-xs text-slate-500">{t.pet}</p>
                <span className="mt-2 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  {t.treatment}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Membership Plans & Direct Sign Up / Login Section */}
      <section id="membership" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-800 ring-1 ring-amber-300">
              Coming Soon • Client Membership
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Choose a Plan &amp; Register Your Dog
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Membership plans are launching soon! Every member receives a Unique
              Client ID (`CL-XXXX`) stored securely in our PostgreSQL database.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {MEMBERSHIP_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`relative rounded-2xl border p-6 opacity-90 transition ${
                  tier.featured
                    ? "border-emerald-300 bg-emerald-50/30 shadow-xs"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-300">
                    Coming Soon
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">
                  {tier.price}
                </p>
                <p className="mt-1 text-xs text-slate-500">{tier.subtitle}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      {perk}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="mt-6 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-sm font-semibold text-slate-400"
                >
                  Coming Soon
                </button>
              </div>
            ))}
          </div>

          {/* Dual QR Section Above Footer: (1) Direct Appointment QR + (2) Google 5-Star Review QR */}
          <div
            id="qr-and-reviews"
            className="mt-14 grid gap-8 lg:grid-cols-2 lg:items-stretch"
          >
            {/* Card 1: Direct Appointment & Sign In QR Code */}
            <div className="hover-card-lift flex flex-col items-center justify-between rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 p-6 text-center shadow-sm sm:p-8">
              <div className="flex flex-col items-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <QrCode className="h-3.5 w-3.5" />
                  Scan QR for Instant Check-In
                </span>
                <h3 className="mt-3 text-xl font-extrabold text-slate-900">
                  Quick QR Appointment Scanner
                </h3>
                <p className="mt-1 max-w-sm text-xs text-slate-600">
                  Scan this QR code on your phone or click the link below to{" "}
                  <strong>Sign In</strong> or book a{" "}
                  <strong>Direct Appointment (No Password)</strong>.
                </p>
              </div>

              <div className="my-5 flex flex-col items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-md">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(`${qrOrigin}/qr`)}`}
                  alt="Scan QR for PawCare Sign In or Direct Appointment"
                  className="h-44 w-44 rounded-lg"
                />
                <a
                  href="/qr"
                  className="mt-1 break-all text-xs font-bold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
                >
                  {qrOrigin}/qr
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href="/qr"
                  className="hover-btn-glow inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <QrCode className="h-4 w-4" />
                  Open QR Page
                </a>
                <button
                  type="button"
                  onClick={() =>
                    printOnlyQr(
                      "PawCare Quick Check-In",
                      "Scan to Sign In or book a Direct Appointment (No Password)",
                      `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(`${qrOrigin}/qr`)}`,
                      `${qrOrigin}/qr`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print QR
                </button>
              </div>
            </div>

            {/* Card 2: Google 5-Star Rating & Review QR Code */}
            <div
              id="google-review"
              className="hover-card-lift flex flex-col items-center justify-between rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-slate-50 p-6 text-center shadow-sm sm:p-8"
            >
              <div className="flex flex-col items-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  4.9 ★ Google Rating • 1,200+ Pet Parents
                </span>
                <h3 className="mt-3 text-xl font-extrabold text-slate-900">
                  Rate Your Experience on Google
                </h3>
                <div className="mt-1.5 flex items-center gap-1 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                  <span className="ml-1.5 text-xs font-bold text-slate-700">
                    4.9 / 5.0
                  </span>
                </div>
                <p className="mt-1.5 max-w-sm text-xs text-slate-600">
                  Happy with Dr. Dhruv Desai&apos;s care? Scan the QR code or
                  click below to share your 5-star Google review.
                </p>
              </div>

              <div className="my-5 flex flex-col items-center gap-2 rounded-2xl border-2 border-amber-200/80 bg-white p-4 shadow-md">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(googleReviewUrl)}`}
                  alt="Scan QR to leave a Google Review for PawCare"
                  className="h-44 w-44 rounded-lg"
                />
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 break-all text-xs font-bold text-amber-700 underline underline-offset-2 hover:text-amber-900"
                >
                  Click Here to Submit Google Review ★
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover-btn-glow inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
                >
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  Leave a Google Review
                </a>
                <button
                  type="button"
                  onClick={() =>
                    printOnlyQr(
                      "Rate PawCare on Google ★",
                      "Scan to leave a 5-Star Google Review for Dr. Dhruv Desai",
                      `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(googleReviewUrl)}`,
                      googleReviewUrl
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print Review QR
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 24/7 Emergency Symptoms & FAQ Section */}
      <section
        id="emergency-faq"
        className="border-t border-slate-200 bg-gradient-to-b from-slate-50 via-white to-emerald-50/30 py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left: Loving Photo + 24/7 Emergency Symptoms */}
            <div className="space-y-6 lg:col-span-6">
              <div className="group relative overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-md">
                <img
                  src="/images/loving-dog-care.jpg"
                  alt="Compassionate veterinarian and pet parent comforting a happy golden retriever at PawCare"
                  className="h-64 w-full object-cover transition-transform duration-500 group-hover:scale-105 sm:h-72"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-5 text-white">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                    <HeartPulse className="h-3.5 w-3.5" />
                    24/7 Canine Emergency &amp; ICU
                  </span>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight">
                    When to Rush to the Vet Immediately?
                  </h2>
                  <p className="mt-1 text-xs text-slate-200">
                    Loving, stress-free emergency care led by Dr. Dhruv Desai — walk in anytime, day or night.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {EMERGENCY_SIGNS.map((sign) => (
                  <div
                    key={sign.title}
                    className="hover-card-lift rounded-2xl border border-rose-100 bg-white p-4 shadow-xs transition-all hover:border-rose-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                        {sign.tag}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-slate-900">
                      {sign.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {sign.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-extrabold text-rose-950">
                    Need Urgent Help Right Now?
                  </p>
                  <p className="text-xs text-rose-800">
                    Call our 24/7 Emergency Helpline before arriving so our ICU bay is ready.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href="tel:+919825011223"
                    className="hover-btn-glow inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call +91 98250 11223
                  </a>
                  <a
                    href="/qr"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-xs font-bold text-rose-800 hover:bg-rose-100/60"
                  >
                    <Thermometer className="h-3.5 w-3.5" />
                    Direct Visit
                  </a>
                </div>
              </div>
            </div>

            {/* Right: Frequently Asked Questions (FAQ) */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-6">
              <div className="border-b border-slate-100 pb-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
                  <HelpCircle className="h-3.5 w-3.5" />
                  Pet Parent FAQ
                </span>
                <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                  Common Questions Answered
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Everything you need to know about QR Direct Appointments, online reports, and 24/7 care.
                </p>
              </div>

              <div className="mt-5 space-y-3">
                {HOSPITAL_FAQS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={faq.q}
                      className={`rounded-2xl border transition-all duration-200 ${
                        isOpen
                          ? "border-emerald-300 bg-emerald-50/40 shadow-xs"
                          : "border-slate-200 bg-white hover:border-emerald-200"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                      >
                        <span className="text-sm font-bold text-slate-900">
                          {faq.q}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-emerald-700 transition-transform duration-200 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-emerald-100 px-4 pb-4 pt-2.5 text-xs leading-relaxed text-slate-600">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-950 py-12 text-slate-400">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <Dog className="h-6 w-6 text-emerald-400" />
              <span className="text-lg font-extrabold">PawCare Vet Hospital</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed">
              Dedicated canine specialty hospital led by Dr. Dhruv Desai. Synchronized
              with PostgreSQL (`dhruv_pet_hospital`) for real-time patient care.
            </p>
          </div>
          <div className="text-xs space-y-2">
            <p className="font-bold uppercase tracking-wider text-white">Location &amp; Hours</p>
            <p>14, Commerce Six Road, Navrangpura, Ahmedabad 380009</p>
            <p>OPD: Mon – Sun, 9:00 AM – 8:00 PM</p>
            <p className="text-emerald-400 font-semibold">Emergency &amp; ICU: Open 24/7</p>
          </div>
          <div className="text-xs space-y-2">
            <p className="font-bold uppercase tracking-wider text-white">Contact &amp; Credentials</p>
            <p>Helpline: +91 98250 11223</p>
            <p>Email: care@pawcare.vet</p>
            <p>GVC Reg. #GVC-2017-4812 • ISO Canine Hygiene Certified</p>
            {sessionUser?.role === "client" ? (
              <div className="pt-2">
                <a
                  href="/client"
                  className="hover-btn-glow inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Open My Client Dashboard ({sessionUser.clientCode || "Member"})
                </a>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href="/staff-login?role=doctor"
                  className="hover-btn-glow rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Doctor Login
                </a>
                <a
                  href="/staff-login?role=reception"
                  className="hover-btn-glow rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  Reception Login
                </a>
                <a
                  href="/staff-login?role=medical_store"
                  className="hover-btn-glow rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/25"
                >
                  Medical Store Login
                </a>
              </div>
            )}
          </div>
        </div>
      </footer>

      {/* Auth Modal (Login / Sign Up triggered from Navbar & Hero) */}
      {authModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setAuthModal(null)}
              className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 flex items-center gap-2 border-b border-slate-200 pb-4">
              <button
                type="button"
                onClick={() => setAuthModal("login")}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  authModal === "login"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Client Login
              </button>
              <button
                type="button"
                onClick={() => setAuthModal("signup")}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  authModal === "signup"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                New Client Sign Up
              </button>
            </div>

            {authModal === "login" ? renderLoginForm(true) : renderSignUpForm()}
          </div>
        </div>
      )}
    </div>
  );
}
