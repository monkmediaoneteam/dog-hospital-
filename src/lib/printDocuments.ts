"use client";

import type { IpdAdmissionRecord, PrescriptionRecord } from "@/lib/types";

function escapeHtml(str: string | number | null | undefined): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function openPrintDocument(title: string, bodyHtml: string) {
  const win = window.open("", "_blank", "width=880,height=920");
  if (!win) {
    alert("Please allow pop-ups to print or download the PDF.");
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 28px;
      background: #ffffff;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #059669;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .clinic-name { font-size: 22px; font-weight: 800; color: #064e3b; margin: 0; }
    .clinic-sub { font-size: 11px; color: #475569; margin-top: 3px; }
    .doc-box { text-align: right; font-size: 11px; color: #334155; }
    .doc-name { font-size: 14px; font-weight: 700; color: #0f172a; }
    .badge {
      display: inline-block;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 11px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 16px;
    }
    .label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .val { font-size: 13px; font-weight: 600; color: #0f172a; }
    h2 { font-size: 14px; margin: 16px 0 8px; color: #0f172a; border-left: 3px solid #059669; padding-left: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 12px; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    .guidance {
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      border-radius: 8px;
      padding: 10px 12px;
      margin-top: 14px;
      font-size: 12px;
    }
    .footer {
      margin-top: 36px;
      padding-top: 14px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11px;
      color: #475569;
    }
    .sig { text-align: right; }
    .sig-line { width: 190px; border-top: 1px solid #0f172a; margin-bottom: 4px; margin-left: auto; }
    @media print {
      body { padding: 12px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px; text-align:right;">
    <button onclick="window.print()" style="background:#059669;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:700;cursor:pointer;">
      Print / Save as PDF
    </button>
  </div>
  ${bodyHtml}
  <script>setTimeout(() => window.print(), 250);</script>
</body>
</html>`);
  win.document.close();
}

export function printPrescriptionPdf(
  rx: PrescriptionRecord & {
    pet_breed?: string;
    pet_age_years?: number;
    pet_age_months?: number;
    pet_gender?: string;
    client_name?: string;
    client_code?: string;
    doctor_qualification?: string;
  }
) {
  const medsRows = rx.medications
    .map(
      (m, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(m.medication_name)}</strong></td>
        <td>${escapeHtml(m.dosage)}</td>
        <td>${escapeHtml(m.frequency)}</td>
        <td>${escapeHtml(m.duration)}</td>
        <td>${escapeHtml(m.instructions || "—")}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <p class="clinic-name">PawCare Veterinary Hospital</p>
        <p class="clinic-sub">14 Commerce Six Road, Navrangpura, Ahmedabad 380009</p>
        <p class="clinic-sub">24/7 Canine Emergency: +91 79 4000 9111 • GVC Reg. No. GJ-4821/2017</p>
      </div>
      <div class="doc-box">
        <div class="doc-name">${escapeHtml(rx.doctor_name || "Dr. Dhruv Desai")}</div>
        <div>${escapeHtml(rx.doctor_qualification || "BVSc & AH, MVSc (Surgery)")}</div>
        <div>GVC Reg. No.: <strong>GJ-4821/2017</strong></div>
      </div>
    </div>

    <span class="badge">VETERINARY PRESCRIPTION • ${escapeHtml(rx.appointment_code || `RX-${rx.id}`)}</span>

    <div class="grid">
      <div>
        <div class="label">Patient (Dog)</div>
        <div class="val">${escapeHtml(rx.pet_name)} ${rx.pet_breed ? `(${escapeHtml(rx.pet_breed)})` : ""}</div>
      </div>
      <div>
        <div class="label">Owner / Client ID</div>
        <div class="val">${escapeHtml(rx.client_name || "Pet Owner")} ${rx.client_code ? `(${escapeHtml(rx.client_code)})` : ""}</div>
      </div>
      <div>
        <div class="label">Age / Gender</div>
        <div class="val">${rx.pet_age_years ?? "—"}y ${rx.pet_age_months ?? 0}m • ${escapeHtml(rx.pet_gender || "—")}</div>
      </div>
      <div>
        <div class="label">Prescription Date</div>
        <div class="val">${new Date(rx.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</div>
      </div>
      ${
        rx.weight_kg != null || rx.temperature_f != null
          ? `<div>
              <div class="label">Recorded Vitals</div>
              <div class="val">${rx.weight_kg != null ? `${escapeHtml(rx.weight_kg)} kg` : "—"}${rx.temperature_f != null ? ` • ${escapeHtml(rx.temperature_f)}°F` : ""}</div>
            </div>`
          : ""
      }
      ${
        rx.follow_up_date
          ? `<div>
              <div class="label">Next Follow-up Date</div>
              <div class="val">${escapeHtml(rx.follow_up_date)}</div>
            </div>`
          : ""
      }
    </div>

    <h2>Diagnosis</h2>
    <p style="margin:0 0 12px;font-weight:600;">${escapeHtml(rx.diagnosis)}</p>

    <h2>Prescribed Medications &amp; Dosage</h2>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Medication Name</th>
          <th>Dosage</th>
          <th>Frequency</th>
          <th>Duration</th>
          <th>Instructions</th>
        </tr>
      </thead>
      <tbody>
        ${medsRows || `<tr><td colspan="6">No medications listed.</td></tr>`}
      </tbody>
    </table>

    ${
      rx.client_guidance
        ? `<div class="guidance"><strong>Home Care Guidance:</strong> ${escapeHtml(rx.client_guidance)}</div>`
        : ""
    }

    <div class="footer">
      <div>
        <div>Generated by PawCare Hospital Management System</div>
        <div>Keep this prescription for follow-up visits and pharmacy dispensing.</div>
      </div>
      <div class="sig">
        <div class="sig-line"></div>
        <div><strong>${escapeHtml(rx.doctor_name || "Dr. Dhruv Desai")}</strong></div>
        <div>GVC Reg. No. GJ-4821/2017</div>
      </div>
    </div>
  `;

  openPrintDocument(`Prescription - ${rx.pet_name || "Patient"}`, html);
}

export function printDischargeSummaryPdf(adm: IpdAdmissionRecord) {
  const vitalsRows = adm.vitals
    .slice(0, 6)
    .map(
      (v) => `
      <tr>
        <td>${new Date(v.recorded_at).toLocaleString()}</td>
        <td>${escapeHtml(v.temperature_f || "—")}</td>
        <td>${escapeHtml(v.heart_rate_bpm || "—")}</td>
        <td>${escapeHtml(v.iv_drip_status || "—")}</td>
        <td>${escapeHtml(v.appetite_notes || "—")}</td>
        <td>${escapeHtml(v.vitals_notes || "—")}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <p class="clinic-name">PawCare Veterinary Hospital</p>
        <p class="clinic-sub">14 Commerce Six Road, Navrangpura, Ahmedabad 380009</p>
        <p class="clinic-sub">24/7 Canine Emergency: +91 79 4000 9111 • GVC Reg. No. GJ-4821/2017</p>
      </div>
      <div class="doc-box">
        <div class="doc-name">${escapeHtml(adm.doctor_name || "Dr. Dhruv Desai")}</div>
        <div>BVSc &amp; AH, MVSc (Surgery)</div>
        <div>GVC Reg. No.: <strong>GJ-4821/2017</strong></div>
      </div>
    </div>

    <span class="badge">IPD WARD ${adm.status === "discharged" ? "DISCHARGE SUMMARY" : "IN-PATIENT RECORD"} • CAGE ${escapeHtml(adm.cage_number)}</span>

    <div class="grid">
      <div>
        <div class="label">Patient (Dog)</div>
        <div class="val">${escapeHtml(adm.pet_name)} (${escapeHtml(adm.pet_breed || "")})</div>
      </div>
      <div>
        <div class="label">Owner / Client ID</div>
        <div class="val">${escapeHtml(adm.client_name)} (${escapeHtml(adm.client_code)})</div>
      </div>
      <div>
        <div class="label">Admitted At</div>
        <div class="val">${new Date(adm.admitted_at).toLocaleString()}</div>
      </div>
      <div>
        <div class="label">${adm.discharged_at ? "Discharged At" : "Ward Status"}</div>
        <div class="val">${adm.discharged_at ? new Date(adm.discharged_at).toLocaleString() : "Currently Admitted"}</div>
      </div>
    </div>

    <h2>Admission Reason</h2>
    <p style="margin:0 0 12px;">${escapeHtml(adm.admission_reason)}</p>

    <h2>Daily Vitals &amp; IV Drip Log</h2>
    <table>
      <thead>
        <tr>
          <th>Date &amp; Time</th>
          <th>Temp (°F)</th>
          <th>Heart Rate</th>
          <th>IV Drip / Fluids</th>
          <th>Appetite</th>
          <th>Notes</th>
        </tr>
      </thead>
      <tbody>
        ${vitalsRows || `<tr><td colspan="6">No vitals recorded yet.</td></tr>`}
      </tbody>
    </table>

    ${
      adm.discharge_summary
        ? `<div class="guidance"><strong>Discharge Summary &amp; Care Instructions:</strong><br/>${escapeHtml(adm.discharge_summary)}</div>`
        : ""
    }

    <div class="footer">
      <div>PawCare Veterinary Hospital • IPD Ward Record</div>
      <div class="sig">
        <div class="sig-line"></div>
        <div><strong>${escapeHtml(adm.doctor_name || "Dr. Dhruv Desai")}</strong></div>
        <div>GVC Reg. No. GJ-4821/2017</div>
      </div>
    </div>
  `;

  openPrintDocument(`IPD Summary - ${adm.pet_name || "Patient"}`, html);
}
