"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dog,
  LogOut,
  Menu,
  RefreshCw,
  X,
} from "lucide-react";
import type { SessionUser, UserRole } from "@/lib/types";

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

const ROLE_THEMES: Record<
  UserRole,
  {
    title: string;
    pill: string;
    accentBg: string;
    activeNav: string;
  }
> = {
  client: {
    title: "Pet Owner Portal",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
    accentBg: "from-emerald-600 to-teal-600",
    activeNav: "bg-emerald-50 text-emerald-700 font-semibold border-emerald-200",
  },
  reception: {
    title: "Reception Desk",
    pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
    accentBg: "from-indigo-600 to-violet-600",
    activeNav: "bg-indigo-50 text-indigo-700 font-semibold border-indigo-200",
  },
  doctor: {
    title: "Doctor Console",
    pill: "bg-sky-50 text-sky-700 border-sky-200",
    accentBg: "from-sky-600 to-blue-700",
    activeNav: "bg-sky-50 text-sky-700 font-semibold border-sky-200",
  },
  medical_store: {
    title: "Dhruv Medical Store",
    pill: "bg-teal-50 text-teal-700 border-teal-200",
    accentBg: "from-teal-600 to-emerald-700",
    activeNav: "bg-teal-50 text-teal-700 font-semibold border-teal-200",
  },
};

export function DashboardShell({
  user,
  navItems,
  activeTab,
  onTabChange,
  onRefresh,
  isRefreshing = false,
  children,
}: {
  user: SessionUser;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const theme = ROLE_THEMES[user.role];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${theme.accentBg} text-white shadow-sm`}
          >
            <Dog className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-slate-900">
              PawCare Vet
            </p>
            <p className="text-xs text-slate-500">{theme.title}</p>
          </div>
        </div>

        <nav className="space-y-1 p-3">
          {navItems.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onTabChange(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm transition ${
                  isActive
                    ? theme.activeNav
                    : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase ${theme.pill}`}
            >
              {user.role}
            </span>
            {(user.clientCode || user.doctorCode) && (
              <span className="font-mono text-xs font-semibold text-slate-600">
                {user.clientCode || user.doctorCode}
              </span>
            )}
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-slate-900">
            {user.fullName}
          </p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>

        <button
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                {navItems.find((n) => n.id === activeTab)?.label || theme.title}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                PawCare Veterinary Hospital • Real-Time Synchronized System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 sm:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Live Sync
            </span>
            {onRefresh && (
              <button
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
