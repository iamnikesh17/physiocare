/** Shapes returned by the API. Kept in sync by hand with apps/api (Prisma models + selects). */

export type Role = 'ADMIN' | 'THERAPIST' | 'RECEPTIONIST';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type AppointmentStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type PlanStatus = 'ACTIVE' | 'COMPLETED' | 'DISCONTINUED';

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface StaffUser extends CurrentUser {
  isActive: boolean;
  createdAt: string;
}

export interface PersonRef {
  id: string;
  name: string;
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  email: string | null;
  address: string | null;
  medicalHistory: string | null;
  emergencyContact: string | null;
  createdAt: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  therapistId: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  notes: string | null;
  patient?: { id: string; firstName: string; lastName: string; phone: string };
  therapist: PersonRef;
  sessionNote?: { id: string; painScore: number } | null;
}

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  frequency: string;
  instructions: string | null;
}

export interface SessionNote {
  id: string;
  painScore: number;
  notes: string;
  progress: string | null;
  appointmentId: string | null;
  createdAt: string;
  createdBy: PersonRef;
}

/** Receptionists receive only the summary fields; clinical fields are absent. */
export interface TreatmentPlan {
  id: string;
  patientId: string;
  therapistId: string;
  status: PlanStatus;
  startDate: string;
  endDate: string | null;
  patient: { id: string; firstName: string; lastName: string };
  therapist: PersonRef;
  diagnosis?: string;
  goals?: string;
  exercises?: Exercise[];
  notes?: SessionNote[];
  _count?: { exercises: number; notes: number };
}
