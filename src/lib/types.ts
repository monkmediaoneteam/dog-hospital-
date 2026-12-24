export type UserRole = "client" | "reception" | "doctor";

export type AppointmentStatus =
  | "scheduled"
  | "checked_in"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface SessionUser {
  userId: number;
  email: string;
  role: UserRole;
  fullName: string;
  clientId?: number;
  clientCode?: string;
  doctorId?: number;
  doctorCode?: string;
}

export interface ClientRecord {
  id: number;
  user_id: number;
  client_code: string;
  full_name: string;
  phone: string;
  email: string;
  address: string;
  emergency_contact: string;
  registration_type?: "online" | "walk_in";
  created_at: string;
  updated_at: string;
  pets?: PetRecord[];
}

export interface PetRecord {
  id: number;
  client_id: number;
  name: string;
  breed: string;
  age_years: number;
  age_months: number;
  gender: "Male" | "Female";
  weight_kg: number;
  color: string;
  microchip_id: string;
  photo_url: string;
  medical_history: string;
  allergies: string;
  problem_complaint?: string;
  registration_type?: "online" | "walk_in";
  client_name?: string;
  client_code?: string;
  client_address?: string;
  client_phone?: string;
}

export interface DoctorRecord {
  id: number;
  user_id: number;
  doctor_code: string;
  full_name: string;
  specialization: string;
  qualification: string;
  phone: string;
  email: string;
  consultation_fee: number;
  experience_years: number;
  is_available: boolean;
  bio: string;
}

export interface AppointmentRecord {
  id: number;
  appointment_code: string;
  client_id: number;
  pet_id: number;
  doctor_id: number | null;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  status: AppointmentStatus;
  reception_notes?: string;
  created_by_role: string;
  created_at: string;
  client_name?: string;
  client_code?: string;
  client_phone?: string;
  client_address?: string;
  pet_name?: string;
  pet_breed?: string;
  pet_photo?: string;
  pet_age_years?: number;
  pet_age_months?: number;
  pet_gender?: string;
  pet_medical_history?: string;
  pet_allergies?: string;
  pet_problem_complaint?: string;
  client_registration_type?: "online" | "walk_in";
  doctor_name?: string;
  doctor_specialization?: string;
}

export interface MedicationItem {
  id?: number;
  prescription_id?: number;
  medication_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface PrescriptionRecord {
  id: number;
  appointment_id: number;
  pet_id: number;
  doctor_id: number | null;
  diagnosis: string;
  treatment_notes?: string; // Omitted for client role
  client_guidance: string;
  is_visible_to_client: boolean;
  created_at: string;
  pet_name?: string;
  doctor_name?: string;
  appointment_code?: string;
  appointment_date?: string;
  medications: MedicationItem[];
}

export interface MedicalReportRecord {
  id: number;
  pet_id: number;
  appointment_id: number | null;
  doctor_id: number | null;
  report_name: string;
  report_type: string;
  file_url: string;
  file_name: string;
  file_size: number;
  doctor_remarks?: string; // Omitted for client role
  is_visible_to_client: boolean;
  uploaded_at: string;
  pet_name?: string;
  doctor_name?: string;
}
