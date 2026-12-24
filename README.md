# PawCare Dog Hospital Management System

A complete, full-stack **Dog Hospital Management System** built with **Next.js (App Router)**, **React**, **Tailwind CSS**, and **PostgreSQL**.

## Features & Dashboards

### 1. Client / Pet Owner Dashboard (`/client`)
- **Unique Client ID Login**: Sign in with a Client ID (e.g., `CL-1001`) or Email + Password.
- **Pet Profile**: View dog photo, name, breed, age, gender, weight, microchip ID, allergies, address, and medical history.
- **Book & View Appointments**: Book new appointments with preferred doctor/time slot and cancel scheduled visits.
- **Privacy-Filtered Medical Access**: View prescribed medication names, dosages, care guidance, and medical report names/downloads only — **internal doctor treatment notes and remarks are strictly excluded**.
- **Appointment History & Hospital Guidance**: Past visits table, pre-visit checklist, and 24/7 emergency contact info.

### 2. Reception Dashboard (`/reception`)
- **Client Registration**: Register new clients with auto-generated unique Client IDs (`CL-1001`, `CL-1002`, ...) and upload dog photos.
- **Customer & Pet Management**: Search, filter, edit client details, add additional dogs, and update pet profiles.
- **Appointment & Queue Management**: Register appointments, assign/reassign doctors, and filter by **Today**, **Upcoming**, **Completed**, and **Cancelled**.
- **Doctor Management**: Add/edit doctors and toggle availability.
- **Analytics**: Live summary cards and appointment breakdown chart.

### 3. Doctor Dashboard (`/doctor`)
- **Doctor Profile**: Initialized with **Dr. Dhruv Desai** (`DR-101`, Canine Internal Medicine & Surgery) with availability toggle and consultation stats.
- **Assigned Consultations & Patient Profiles**: Access dog photos, allergies, medical history, previous prescriptions, and previous medical reports.
- **Prescriptions & Internal Notes**: Add diagnosis, multiple medications (name, dosage, frequency, duration, instructions), internal doctor treatment notes (hidden from clients), and client care guidance.
- **Medical Reports**: Upload lab/imaging reports directly to secure storage and publish client-visible report names to the Client Dashboard.

---

## Tech Stack
- **Frontend**: Next.js 15, React 19, Tailwind CSS v4, Lucide Icons
- **Backend**: Next.js Route Handlers, Zod validation, JWT HTTP-only cookies (`jose`), `bcryptjs`
- **Database**: PostgreSQL (`pg`) with relational schema in `src/db/schema.sql`
- **Real-Time Sync**: `/api/sync` timestamp polling (`useLiveSync` hook) across all 3 dashboards

---

## Local Setup & Database Initialization

1. **Configure Environment Variables**
   Copy `.env.example` to `.env.local` and set your PostgreSQL credentials:
   ```env
   DATABASE_URL=postgresql://postgres:61204@localhost:5432/dog_hospital
   PGHOST=localhost
   PGPORT=5432
   PGUSER=postgres
   PGPASSWORD=61204
   PGDATABASE=dog_hospital
   JWT_SECRET=your-long-random-secret-key
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Initialize & Seed PostgreSQL Database**
   ```bash
   npm run db:init
   ```
   This creates the `dog_hospital` database (if missing), applies `src/db/schema.sql`, and seeds sample clients, dogs, doctors (including **Dr. Dhruv Desai**), appointments, prescriptions, and reports.

4. **Run Development Server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Sample Demo Accounts

| Role | Login Identifier | Password |
| :--- | :--- | :--- |
| **Client (Pet Owner)** | `CL-1001` (or `aarav.patel@example.com`) | `Client@123` |
| **Client (2 Dogs)** | `CL-1002` (or `meera.nair@example.com`) | `Client@123` |
| **Reception Desk** | `reception@pawcare.vet` | `Reception@123` |
| **Doctor (Primary)** | `dr.dhruv@pawcare.vet` | `Doctor@123` |
| **Doctor** | `dr.ananya@pawcare.vet` | `Doctor@123` |

---

## Production Deployment Instructions

1. Provision a managed PostgreSQL instance (e.g., AWS RDS, Supabase, Neon, or Railway).
2. Set `DATABASE_URL`, `PG*` variables, and a strong `JWT_SECRET` in your hosting environment.
3. Run `npm run db:init` once against the production database to create tables and initial staff/doctor records.
4. Build and start the Next.js server:
   ```bash
   npm run build
   npm start
   ```
5. Ensure persistent disk storage is mounted at `storage/uploads/` (or swap `src/app/api/uploads/route.ts` and `src/app/api/files/[...path]/route.ts` to S3/GCS for multi-instance deployments).
