import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { Pool } from "pg";

const STORAGE_DIR = path.join(process.cwd(), "storage", "uploads");
const DOGS_DIR = path.join(STORAGE_DIR, "dogs");
const REPORTS_DIR = path.join(STORAGE_DIR, "reports");

function createDogAvatarSvg(name: string, bg: string, fur: string, ear: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="#f8fafc"/>
    </linearGradient>
  </defs>
  <rect width="320" height="320" rx="36" fill="url(#bgGrad)"/>
  <circle cx="160" cy="175" r="88" fill="${fur}"/>
  <ellipse cx="88" cy="165" rx="28" ry="58" transform="rotate(-14 88 165)" fill="${ear}"/>
  <ellipse cx="232" cy="165" rx="28" ry="58" transform="rotate(14 232 165)" fill="${ear}"/>
  <circle cx="160" cy="170" r="72" fill="${fur}"/>
  <ellipse cx="160" cy="196" rx="38" ry="28" fill="#fff7ed"/>
  <circle cx="132" cy="152" r="9" fill="#0f172a"/>
  <circle cx="188" cy="152" r="9" fill="#0f172a"/>
  <circle cx="135" cy="149" r="3" fill="#ffffff"/>
  <circle cx="191" cy="149" r="3" fill="#ffffff"/>
  <ellipse cx="160" cy="186" rx="14" ry="10" fill="#1e293b"/>
  <path d="M148 202 Q160 214 172 202" stroke="#1e293b" stroke-width="4" fill="none" stroke-linecap="round"/>
  <rect x="85" y="274" width="150" height="28" rx="14" fill="#0f172a" opacity="0.82"/>
  <text x="160" y="293" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#ffffff">${name}</text>
</svg>`;
}

function ensureSampleFiles() {
  fs.mkdirSync(DOGS_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });

  const dogs: Array<[string, string, string, string, string]> = [
    ["bruno.svg", "Bruno", "#fef3c7", "#f59e0b", "#b45309"],
    ["bella.svg", "Bella", "#fce7f3", "#d97706", "#78350f"],
    ["max.svg", "Max", "#dbeafe", "#fbbf24", "#92400e"],
    ["rocky.svg", "Rocky", "#e2e8f0", "#a16207", "#451a03"],
  ];

  for (const [filename, name, bg, fur, ear] of dogs) {
    const filePath = path.join(DOGS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, createDogAvatarSvg(name, bg, fur, ear), "utf8");
    }
  }

  const sampleReport1 = `PAWCARE VETERINARY HOSPITAL - LABORATORY REPORT
===================================================
Report Name : Complete Blood Count (CBC) & Wellness Panel
Patient     : Bruno (Golden Retriever, Male, 3y 4m)
Owner       : Aarav Patel (CL-1001)
Attending   : Dr. Dhruv Desai (MVSc, Canine Internal Medicine)
Date        : 2026-12-20

RESULTS SUMMARY:
- RBC Count       : 6.8 M/uL   (Ref: 5.5 - 8.5)   [NORMAL]
- Hemoglobin      : 15.2 g/dL  (Ref: 12.0 - 18.0) [NORMAL]
- WBC Count       : 10.4 K/uL  (Ref: 6.0 - 17.0)  [NORMAL]
- Platelets       : 290 K/uL   (Ref: 175 - 500)   [NORMAL]
- ALT (Liver)     : 42 U/L     (Ref: 10 - 125)    [NORMAL]
- Creatinine      : 1.0 mg/dL  (Ref: 0.5 - 1.8)   [NORMAL]

Impression: Healthy baseline hematology and organ function.
`;

  const sampleReport2 = `PAWCARE VETERINARY HOSPITAL - DIAGNOSTIC REPORT
===================================================
Report Name : Canine Otitis & Skin Cytology Report
Patient     : Bella (Beagle, Female, 2y 1m)
Owner       : Meera Nair (CL-1002)
Attending   : Dr. Ananya Sharma (MVSc, Veterinary Dermatology)
Date        : 2026-12-18

FINDINGS:
- Mild yeast overgrowth (Malassezia) observed in left ear swab.
- No bacterial rods detected.
- Skin scraping negative for demodex/sarcoptes mites.

Impression: Mild seasonal allergic otitis externa. Topical therapy recommended.
`;

  const r1 = path.join(REPORTS_DIR, "bruno-cbc-panel.txt");
  const r2 = path.join(REPORTS_DIR, "bella-cytology-report.txt");
  if (!fs.existsSync(r1)) fs.writeFileSync(r1, sampleReport1, "utf8");
  if (!fs.existsSync(r2)) fs.writeFileSync(r2, sampleReport2, "utf8");
}

export async function seedDatabase(pool: Pool): Promise<void> {
  ensureSampleFiles();

  const existing = await pool.query("SELECT COUNT(*)::int AS cnt FROM users");
  if ((existing.rows[0]?.cnt ?? 0) > 0) {
    return;
  }

  const clientHash = await bcrypt.hash("Client@123", 10);
  const receptionHash = await bcrypt.hash("Reception@#1", 10);
  const doctorHash = await bcrypt.hash("Dr.dhruv@#1", 10);

  // 1. Receptionist
  await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name)
     VALUES ($1, $2, 'reception', $3)`,
    ["reception@pawcare.vet", receptionHash, "Priya Kulkarni"]
  );

  // 2. Doctors (Initial Doctor: Dr. Dhruv Desai)
  const doc1User = await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name)
     VALUES ($1, $2, 'doctor', $3) RETURNING id`,
    ["dr.dhruv@pawcare.vet", doctorHash, "Dr. Dhruv Desai"]
  );
  const doc1Res = await pool.query(
    `INSERT INTO doctors (user_id, doctor_code, full_name, specialization, qualification, phone, email, consultation_fee, experience_years, is_available, bio)
     VALUES ($1, 'DR-101', 'Dr. Dhruv Desai', 'Canine Internal Medicine & Surgery', 'BVSc & AH, MVSc (Surgery)', '+91 98250 11223', 'dr.dhruv@pawcare.vet', 700, 9, TRUE, 'Lead veterinary surgeon specializing in canine orthopedics, internal medicine, and critical care.')
     RETURNING id`,
    [doc1User.rows[0].id]
  );

  const doc2User = await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name)
     VALUES ($1, $2, 'doctor', $3) RETURNING id`,
    ["dr.ananya@pawcare.vet", doctorHash, "Dr. Ananya Sharma"]
  );
  const doc2Res = await pool.query(
    `INSERT INTO doctors (user_id, doctor_code, full_name, specialization, qualification, phone, email, consultation_fee, experience_years, is_available, bio)
     VALUES ($1, 'DR-102', 'Dr. Ananya Sharma', 'Canine Dermatology & Preventive Care', 'BVSc & AH, MVSc (Medicine)', '+91 98250 44556', 'dr.ananya@pawcare.vet', 600, 6, TRUE, 'Specialist in canine allergies, dermatology, vaccinations, and nutrition counseling.')
     RETURNING id`,
    [doc2User.rows[0].id]
  );

  const dhruvId = doc1Res.rows[0].id;
  const ananyaId = doc2Res.rows[0].id;

  // 3. Clients & Pets
  const c1User = await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name)
     VALUES ($1, $2, 'client', $3) RETURNING id`,
    ["aarav.patel@example.com", clientHash, "Aarav Patel"]
  );
  const c1 = await pool.query(
    `INSERT INTO clients (user_id, client_code, full_name, phone, email, address, emergency_contact)
     VALUES ($1, 'CL-1001', 'Aarav Patel', '+91 98790 10001', 'aarav.patel@example.com', '402 Sunrise Residency, Navrangpura, Ahmedabad', '+91 98790 10099')
     RETURNING id`,
    [c1User.rows[0].id]
  );

  const c2User = await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name)
     VALUES ($1, $2, 'client', $3) RETURNING id`,
    ["meera.nair@example.com", clientHash, "Meera Nair"]
  );
  const c2 = await pool.query(
    `INSERT INTO clients (user_id, client_code, full_name, phone, email, address, emergency_contact)
     VALUES ($1, 'CL-1002', 'Meera Nair', '+91 98790 20002', 'meera.nair@example.com', '18 Gulmohar Greens, Satellite, Ahmedabad', '+91 98790 20088')
     RETURNING id`,
    [c2User.rows[0].id]
  );

  const c3User = await pool.query(
    `INSERT INTO users (email, password_hash, role, full_name)
     VALUES ($1, $2, 'client', $3) RETURNING id`,
    ["rohan.verma@example.com", clientHash, "Rohan Verma"]
  );
  const c3 = await pool.query(
    `INSERT INTO clients (user_id, client_code, full_name, phone, email, address, emergency_contact)
     VALUES ($1, 'CL-1003', 'Rohan Verma', '+91 98790 30003', 'rohan.verma@example.com', '7B Palm Grove Villas, Bopal, Ahmedabad', '+91 98790 30077')
     RETURNING id`,
    [c3User.rows[0].id]
  );

  const bruno = await pool.query(
    `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, color, microchip_id, photo_url, medical_history, allergies)
     VALUES ($1, 'Bruno', 'Golden Retriever', 3, 4, 'Male', 31.5, 'Golden', 'MC-900112233', '/api/files/dogs/bruno.svg', 'Up to date on Rabies & DHPPi vaccinations. Mild seasonal paw licking in 2025.', 'Chicken protein sensitivity')
     RETURNING id`,
    [c1.rows[0].id]
  );

  const bella = await pool.query(
    `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, color, microchip_id, photo_url, medical_history, allergies)
     VALUES ($1, 'Bella', 'Beagle', 2, 1, 'Female', 11.8, 'Tricolor', 'MC-900445566', '/api/files/dogs/bella.svg', 'Spayed in 2025. Recurrent mild ear sensitivity during monsoon.', 'Dust mites')
     RETURNING id`,
    [c2.rows[0].id]
  );

  const max = await pool.query(
    `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, color, microchip_id, photo_url, medical_history, allergies)
     VALUES ($1, 'Max', 'Labrador Retriever', 5, 0, 'Male', 34.2, 'Yellow', 'MC-900778899', '/api/files/dogs/max.svg', 'Annual wellness normal. Mild right hip stiffness after long runs.', 'None known')
     RETURNING id`,
    [c2.rows[0].id]
  );

  const rocky = await pool.query(
    `INSERT INTO pets (client_id, name, breed, age_years, age_months, gender, weight_kg, color, microchip_id, photo_url, medical_history, allergies)
     VALUES ($1, 'Rocky', 'German Shepherd', 4, 6, 'Male', 36.0, 'Black & Tan', 'MC-900991122', '/api/files/dogs/rocky.svg', 'Completed tick fever treatment in March 2026. Full recovery.', 'Sulfonamides')
     RETURNING id`,
    [c3.rows[0].id]
  );

  const today = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const addDays = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    return fmt(d);
  };

  // 4. Appointments (Today, Upcoming, Completed, Cancelled)
  const apt1 = await pool.query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
     VALUES ('APT-1001', $1, $2, $3, $4, '10:30 AM', 'Annual Wellness Checkup & Booster Review', 'completed', 'Owner arrived on time. Fasting blood sample collected.', 'reception')
     RETURNING id`,
    [c1.rows[0].id, bruno.rows[0].id, dhruvId, addDays(-4)]
  );

  const apt2 = await pool.query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
     VALUES ('APT-1002', $1, $2, $3, $4, '11:00 AM', 'Left Ear Scratching & Head Shaking', 'completed', 'Follow-up cytology done.', 'client')
     RETURNING id`,
    [c2.rows[0].id, bella.rows[0].id, ananyaId, addDays(-6)]
  );

  await pool.query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
     VALUES ('APT-1003', $1, $2, $3, $4, '04:30 PM', 'Follow-up Skin & Coat Assessment', 'checked_in', 'Waiting in exam room 2.', 'reception')`,
    [c1.rows[0].id, bruno.rows[0].id, dhruvId, fmt(today)]
  );

  await pool.query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
     VALUES ('APT-1004', $1, $2, $3, $4, '05:15 PM', 'Hind Limb Stiffness & Joint Evaluation', 'scheduled', 'Bring previous X-ray if available.', 'client')`,
    [c2.rows[0].id, max.rows[0].id, dhruvId, fmt(today)]
  );

  await pool.query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
     VALUES ('APT-1005', $1, $2, $3, $4, '10:00 AM', 'Annual Rabies & 7-in-1 Vaccination', 'scheduled', 'Pre-booked vaccination slot.', 'reception')`,
    [c3.rows[0].id, rocky.rows[0].id, dhruvId, addDays(2)]
  );

  await pool.query(
    `INSERT INTO appointments (appointment_code, client_id, pet_id, doctor_id, appointment_date, appointment_time, reason, status, reception_notes, created_by_role)
     VALUES ('APT-1006', $1, $2, $3, $4, '12:00 PM', 'Routine Dental Scaling Inquiry', 'cancelled', 'Rescheduled by owner due to travel.', 'client')`,
    [c3.rows[0].id, rocky.rows[0].id, ananyaId, addDays(-1)]
  );

  // 5. Prescriptions + Medications (with internal treatment_notes vs client_guidance)
  const rx1 = await pool.query(
    `INSERT INTO prescriptions (appointment_id, pet_id, doctor_id, diagnosis, treatment_notes, client_guidance, is_visible_to_client)
     VALUES ($1, $2, $3, 'Healthy Baseline + Mild Seasonal Paw Irritation', 'INTERNAL: Suspect mild atopic dermatitis secondary to grass pollen. Monitor ALT in 6 months; avoid systemic steroids unless pruritus escalates >6/10.', 'Keep paws dry after walks. Complete the 10-day Omega-3 supplement and soothing paw balm.', TRUE)
     RETURNING id`,
    [apt1.rows[0].id, bruno.rows[0].id, dhruvId]
  );

  await pool.query(
    `INSERT INTO medications (prescription_id, medication_name, dosage, frequency, duration, instructions)
     VALUES
     ($1, 'Omega-3 & Fish Oil Canine Softgels', '1000 mg (1 softgel)', 'Once daily with morning meal', '30 days', 'Mix with food or give whole'),
     ($1, 'Chlorhexidine Soothing Paw Balm', 'Thin topical layer', 'Twice daily after walks', '10 days', 'Prevent licking for 10 minutes after application')`,
    [rx1.rows[0].id]
  );

  const rx2 = await pool.query(
    `INSERT INTO prescriptions (appointment_id, pet_id, doctor_id, diagnosis, treatment_notes, client_guidance, is_visible_to_client)
     VALUES ($1, $2, $3, 'Mild Malassezia Otitis Externa (Left Ear)', 'INTERNAL: Tympanic membrane intact bilaterally. Cytology 2+ yeast, 0 rods. Re-check ear canal in 14 days to confirm clearance.', 'Clean left ear gently before applying ear drops. Avoid water entering ears during bath.', TRUE)
     RETURNING id`,
    [apt2.rows[0].id, bella.rows[0].id, ananyaId]
  );

  await pool.query(
    `INSERT INTO medications (prescription_id, medication_name, dosage, frequency, duration, instructions)
     VALUES
     ($1, 'Posatex / Antifungal Otic Drops', '4 drops in left ear', 'Once daily', '7 days', 'Massage ear base gently for 30 seconds'),
     ($1, 'Epi-Otic Gentle Ear Cleanser', '2 mL rinse', 'Every 3 days', '14 days', 'Use cotton ball, never cotton swabs')`,
    [rx2.rows[0].id]
  );

  // 6. Medical Reports
  await pool.query(
    `INSERT INTO medical_reports (pet_id, appointment_id, doctor_id, report_name, report_type, file_url, file_name, file_size, doctor_remarks, is_visible_to_client)
     VALUES
     ($1, $2, $3, 'Complete Blood Count (CBC) & Wellness Panel', 'Lab Report', '/api/files/reports/bruno-cbc-panel.txt', 'bruno-cbc-panel.txt', 742, 'INTERNAL: All hematology parameters within ideal range for age/breed.', TRUE),
     ($4, $5, $6, 'Canine Otitis & Skin Cytology Report', 'Cytology', '/api/files/reports/bella-cytology-report.txt', 'bella-cytology-report.txt', 625, 'INTERNAL: Mild yeast, no bacterial infection.', TRUE)`,
    [bruno.rows[0].id, apt1.rows[0].id, dhruvId, bella.rows[0].id, apt2.rows[0].id, ananyaId]
  );

  await pool.query("UPDATE sync_state SET last_updated = NOW() WHERE id = 1");
}
