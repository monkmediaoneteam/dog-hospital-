"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Award,
  HeartPulse,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Stethoscope,
  Volume2,
} from "lucide-react";

const CHAPTERS = [
  {
    id: 0,
    title: "01. Welcome & Express Triage",
    duration: "0:00 – 0:15",
    headline: "Stress-Free Canine Reception",
    detail:
      "Separate quiet waiting zones, instant Unique Client ID check-in, and zero duplicate paperwork.",
    badge: "Reception & Triage",
    bg: "from-emerald-900 via-teal-800 to-slate-900",
    icon: <ShieldCheck className="h-12 w-12 text-emerald-300" />,
  },
  {
    id: 1,
    title: "02. Dr. Dhruv Desai's Consultation Suite",
    duration: "0:15 – 0:30",
    headline: "Led by Dr. Dhruv Desai (MVSc Surgery)",
    detail:
      "9+ years in canine internal medicine, orthopedics, and minimally invasive soft-tissue surgery.",
    badge: "Chief Veterinarian",
    bg: "from-sky-900 via-blue-800 to-slate-900",
    icon: <Stethoscope className="h-12 w-12 text-sky-300" />,
  },
  {
    id: 2,
    title: "03. In-House Digital Diagnostics Lab",
    duration: "0:30 – 0:45",
    headline: "Same-Hour CBC, X-Ray & Cytology",
    detail:
      "Digital radiography and hematology results synced directly to your Client Dashboard.",
    badge: "Diagnostics Lab",
    bg: "from-indigo-900 via-violet-800 to-slate-900",
    icon: <Activity className="h-12 w-12 text-indigo-300" />,
  },
  {
    id: 3,
    title: "04. 24/7 ICU & Recovery Ward",
    duration: "0:45 – 1:00",
    headline: "Continuous Monitoring & Gentle Recovery",
    detail:
      "Temperature-controlled canine suites with round-the-clock veterinary nursing care.",
    badge: "Canine Recovery",
    bg: "from-slate-900 via-emerald-950 to-slate-900",
    icon: <HeartPulse className="h-12 w-12 text-rose-300" />,
  },
];

export function HospitalIntroVideo() {
  const [playing, setPlaying] = useState(false);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [progress, setProgress] = useState(12);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setChapterIdx((c) => (c + 1) % CHAPTERS.length);
          return 0;
        }
        return prev + 2;
      });
    }, 150);
    return () => clearInterval(timer);
  }, [playing]);

  const chapter = CHAPTERS[chapterIdx];

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
      <div className="grid lg:grid-cols-12">
        {/* Video Viewport */}
        <div className="relative flex aspect-video flex-col justify-between bg-slate-950 p-6 text-white sm:p-8 lg:col-span-8">
          <div
            className={`absolute inset-0 bg-gradient-to-br ${chapter.bg} opacity-95 transition-all duration-700`}
          />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.25) 0%, transparent 45%)",
            }}
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
              <span
                className={`h-2 w-2 rounded-full ${
                  playing ? "animate-ping bg-rose-400" : "bg-emerald-400"
                }`}
              />
              {chapter.badge}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs text-slate-200">
              <Volume2 className="h-3.5 w-3.5" />
              Hospital Intro Tour
            </span>
          </div>

          {/* Center Animated Scene */}
          <div className="relative z-10 my-auto flex flex-col items-start gap-4 py-6">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md transition-transform duration-500">
              {chapter.icon}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                PawCare Veterinary Hospital
              </p>
              <h3 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {chapter.headline}
              </h3>
              <p className="mt-2 max-w-xl text-sm text-slate-200">
                {chapter.detail}
              </p>
            </div>
          </div>

          {/* Player Controls */}
          <div className="relative z-10 space-y-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow hover:bg-emerald-50"
                >
                  {playing ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Pause Tour
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Play Tour
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChapterIdx(0);
                    setProgress(0);
                    setPlaying(true);
                  }}
                  className="rounded-xl bg-white/10 p-1.5 text-white hover:bg-white/20"
                  title="Restart"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
              <span className="font-mono text-xs text-slate-300">
                {chapter.duration}
              </span>
            </div>
          </div>
        </div>

        {/* Chapters Sidebar */}
        <div className="flex flex-col justify-between border-t border-slate-200 bg-slate-50 p-5 lg:col-span-4 lg:border-l lg:border-t-0">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Award className="h-4 w-4 text-emerald-600" />
              Video Chapters
            </div>
            <div className="mt-3 space-y-2">
              {CHAPTERS.map((c) => {
                const active = c.id === chapterIdx;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setChapterIdx(c.id);
                      setProgress(0);
                      setPlaying(true);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-emerald-500 bg-white shadow-sm ring-1 ring-emerald-500/30"
                        : "border-slate-200 bg-white/60 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{c.title}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {c.duration}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                      {c.headline}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-emerald-50 p-3.5 text-xs text-emerald-900">
            <strong>Live Hospital Integration:</strong> Every consultation,
            lab test, and prescription in our facility syncs directly to your
            Client ID portal.
          </div>
        </div>
      </div>
    </div>
  );
}
