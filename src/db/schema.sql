-- PawCare Dog Hospital Management System - PostgreSQL Schema

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('client', 'reception', 'doctor', 'medical_store')),
  full_name VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  client_code VARCHAR(32) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  emergency_contact VARCHAR(100) DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pets (
  id SERIAL PRIMARY KEY,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  breed VARCHAR(120) NOT NULL,
  age_years INTEGER NOT NULL DEFAULT 0,
  age_months INTEGER NOT NULL DEFAULT 0,
  gender VARCHAR(20) NOT NULL CHECK (gender IN ('Male', 'Female')),
  weight_kg NUMERIC(5,2) DEFAULT 0,
  color VARCHAR(80) DEFAULT '',
  microchip_id VARCHAR(80) DEFAULT '',
  photo_url TEXT DEFAULT '',
  medical_history TEXT NOT NULL DEFAULT '',
  allergies TEXT NOT NULL DEFAULT 'None known',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  doctor_code VARCHAR(32) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  specialization VARCHAR(150) NOT NULL,
  qualification VARCHAR(150) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL,
  consultation_fee INTEGER NOT NULL DEFAULT 500,
  experience_years INTEGER NOT NULL DEFAULT 5,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  bio TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  appointment_code VARCHAR(32) UNIQUE NOT NULL,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  appointment_date DATE NOT NULL,
  appointment_time VARCHAR(20) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'checked_in', 'in_progress', 'completed', 'cancelled')),
  reception_notes TEXT NOT NULL DEFAULT '',
  created_by_role VARCHAR(20) NOT NULL DEFAULT 'client',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id SERIAL PRIMARY KEY,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  diagnosis VARCHAR(255) NOT NULL,
  treatment_notes TEXT NOT NULL DEFAULT '',
  client_guidance TEXT NOT NULL DEFAULT '',
  is_visible_to_client BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medications (
  id SERIAL PRIMARY KEY,
  prescription_id INTEGER NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  medication_name VARCHAR(200) NOT NULL,
  dosage VARCHAR(120) NOT NULL,
  frequency VARCHAR(120) NOT NULL,
  duration VARCHAR(120) NOT NULL,
  instructions TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS medical_reports (
  id SERIAL PRIMARY KEY,
  pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  appointment_id INTEGER REFERENCES appointments(id) ON DELETE SET NULL,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  report_name VARCHAR(255) NOT NULL,
  report_type VARCHAR(80) NOT NULL,
  file_url TEXT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  doctor_remarks TEXT NOT NULL DEFAULT '',
  is_visible_to_client BOOLEAN NOT NULL DEFAULT TRUE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sync_state (
  id INTEGER PRIMARY KEY DEFAULT 1,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO sync_state (id, last_updated)
VALUES (1, NOW())
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_clients_code ON clients(client_code);
CREATE INDEX IF NOT EXISTS idx_pets_client_id ON pets(client_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_client ON appointments(client_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_pet ON prescriptions(pet_id);
CREATE INDEX IF NOT EXISTS idx_reports_pet ON medical_reports(pet_id);

-- Shared patient record extensions (idempotent)
ALTER TABLE clients ADD COLUMN IF NOT EXISTS registration_type VARCHAR(20) NOT NULL DEFAULT 'online';
ALTER TABLE clients ADD COLUMN IF NOT EXISTS membership_tier VARCHAR(30) NOT NULL DEFAULT 'Standard Care';
ALTER TABLE clients ADD COLUMN IF NOT EXISTS membership_status VARCHAR(20) NOT NULL DEFAULT 'Active';
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS medical_store_status VARCHAR(20) NOT NULL DEFAULT 'pending';
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS dispensed_at TIMESTAMPTZ;
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(5,2);
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS temperature_f NUMERIC(5,2);
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS follow_up_date DATE;

CREATE TABLE IF NOT EXISTS reception_alerts (
  id SERIAL PRIMARY KEY,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  doctor_name VARCHAR(255) NOT NULL,
  message TEXT NOT NULL DEFAULT 'Doctor needs assistance at the consultation room.',
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ
);

-- Emergency Triage & IPD Ward Tracker
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS priority VARCHAR(20) NOT NULL DEFAULT 'normal';

CREATE TABLE IF NOT EXISTS ipd_admissions (
  id SERIAL PRIMARY KEY,
  pet_id INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  cage_number VARCHAR(32) NOT NULL,
  admission_reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'admitted' CHECK (status IN ('admitted', 'discharged')),
  admitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  discharged_at TIMESTAMPTZ,
  discharge_summary TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ipd_vitals (
  id SERIAL PRIMARY KEY,
  admission_id INTEGER NOT NULL REFERENCES ipd_admissions(id) ON DELETE CASCADE,
  temperature_f VARCHAR(20) NOT NULL DEFAULT '',
  heart_rate_bpm VARCHAR(20) NOT NULL DEFAULT '',
  iv_drip_status VARCHAR(120) NOT NULL DEFAULT '',
  appetite_notes VARCHAR(120) NOT NULL DEFAULT '',
  vitals_notes TEXT NOT NULL DEFAULT '',
  recorded_by VARCHAR(120) NOT NULL DEFAULT '',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE clients ADD COLUMN IF NOT EXISTS membership_joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE pets ADD COLUMN IF NOT EXISTS problem_complaint TEXT NOT NULL DEFAULT '';
ALTER TABLE pets ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS stored_files (
  id SERIAL PRIMARY KEY,
  folder VARCHAR(32) NOT NULL,
  filename VARCHAR(255) NOT NULL,
  content_type VARCHAR(120) NOT NULL,
  data_base64 TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (folder, filename)
);
