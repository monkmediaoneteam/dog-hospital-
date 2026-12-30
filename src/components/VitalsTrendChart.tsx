"use client";

import { Activity, CalendarClock, Scale, Thermometer } from "lucide-react";
import type { PrescriptionRecord } from "@/lib/types";

interface VitalsPoint {
  label: string;
  weight: number | null;
  temp: number | null;
}

function MiniLineSvg({
  points,
  values,
  unit,
  strokeColor,
  fillColor,
  normalRange,
}: {
  points: VitalsPoint[];
  values: (number | null)[];
  unit: string;
  strokeColor: string;
  fillColor: string;
  normalRange?: [number, number];
}) {
  const valid = points
    .map((p, idx) => ({ label: p.label, val: values[idx] }))
    .filter((d): d is { label: string; val: number } => d.val !== null && Number.isFinite(d.val));

  if (valid.length === 0) {
    return (
      <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
        No readings recorded yet
      </div>
    );
  }

  const width = 320;
  const height = 108;
  const padX = 24;
  const padY = 18;

  const nums = valid.map((d) => d.val);
  let minVal = Math.min(...nums);
  let maxVal = Math.max(...nums);
  if (minVal === maxVal) {
    minVal -= 1;
    maxVal += 1;
  } else {
    const margin = (maxVal - minVal) * 0.2;
    minVal -= margin;
    maxVal += margin;
  }

  const coords = valid.map((d, i) => {
    const x =
      valid.length === 1
        ? width / 2
        : padX + (i / (valid.length - 1)) * (width - padX * 2);
    const y =
      padY + ((maxVal - d.val) / (maxVal - minVal)) * (height - padY * 2);
    return { ...d, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaPoints =
    coords.length > 1
      ? `${coords[0].x},${height - padY} ${polylinePoints} ${coords[coords.length - 1].x},${height - padY}`
      : "";

  const latest = valid[valid.length - 1];
  const isFever = normalRange && latest.val > normalRange[1];

  return (
    <div className="space-y-1.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full overflow-visible rounded-xl bg-slate-50/80"
        role="img"
        aria-label={`Trend chart in ${unit}`}
      >
        {/* Subtle horizontal guide lines */}
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#e2e8f0"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="#e2e8f0"
          strokeDasharray="3 3"
        />
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#e2e8f0"
        />

        {areaPoints && <polygon points={areaPoints} fill={fillColor} />}

        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {coords.map((c, idx) => (
          <g key={`${c.label}-${idx}`}>
            <circle
              cx={c.x}
              cy={c.y}
              r="4.2"
              fill="#ffffff"
              stroke={strokeColor}
              strokeWidth="2.5"
            />
            <text
              x={c.x}
              y={c.y - 9}
              textAnchor="middle"
              className="fill-slate-700 text-[9px] font-bold"
            >
              {c.val}
              {unit}
            </text>
            <text
              x={c.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-slate-400 text-[8px]"
            >
              {c.label}
            </text>
          </g>
        ))}
      </svg>

      {isFever && (
        <p className="text-[11px] font-semibold text-rose-600">
          Above normal canine range ({normalRange[0]}–{normalRange[1]}°F)
        </p>
      )}
    </div>
  );
}

export function VitalsTrendChart({
  petName,
  prescriptions,
}: {
  petName: string;
  prescriptions: PrescriptionRecord[];
}) {
  // Sort oldest -> newest for chronological trend
  const sorted = [...prescriptions].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  const points: VitalsPoint[] = sorted
    .filter((rx) => rx.weight_kg != null || rx.temperature_f != null)
    .slice(-8)
    .map((rx) => ({
      label: new Date(rx.created_at).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      }),
      weight: rx.weight_kg != null ? Number(rx.weight_kg) : null,
      temp: rx.temperature_f != null ? Number(rx.temperature_f) : null,
    }));

  const latestWeight = [...points].reverse().find((p) => p.weight !== null)?.weight ?? null;
  const latestTemp = [...points].reverse().find((p) => p.temp !== null)?.temp ?? null;

  const latestFollowUp = [...prescriptions]
    .filter((rx) => rx.follow_up_date)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]
    ?.follow_up_date;

  if (points.length === 0 && !latestFollowUp) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Activity className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {petName} — Weight &amp; Temperature Trend
            </h3>
            <p className="text-[11px] text-slate-500">
              Visit-by-visit vitals recorded by Dr. Dhruv Desai
            </p>
          </div>
        </div>

        {latestFollowUp && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800">
            <CalendarClock className="h-3.5 w-3.5 text-sky-600" />
            Next Follow-up: {latestFollowUp}
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-100 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Scale className="h-3.5 w-3.5 text-emerald-600" />
              Weight Trend (kg)
            </span>
            {latestWeight !== null && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                Latest: {latestWeight} kg
              </span>
            )}
          </div>
          <MiniLineSvg
            points={points}
            values={points.map((p) => p.weight)}
            unit=" kg"
            strokeColor="#059669"
            fillColor="rgba(5, 150, 105, 0.12)"
          />
        </div>

        <div className="rounded-xl border border-slate-100 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Thermometer className="h-3.5 w-3.5 text-amber-600" />
              Temperature Trend (°F)
            </span>
            {latestTemp !== null && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  latestTemp > 102.5
                    ? "bg-rose-50 text-rose-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                Latest: {latestTemp}°F
              </span>
            )}
          </div>
          <MiniLineSvg
            points={points}
            values={points.map((p) => p.temp)}
            unit="°F"
            strokeColor="#d97706"
            fillColor="rgba(217, 119, 6, 0.12)"
            normalRange={[100.5, 102.5]}
          />
        </div>
      </div>
    </div>
  );
}
