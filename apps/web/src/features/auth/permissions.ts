import type { CurrentUser, Role, TreatmentPlan } from '@/lib/types';

/**
 * UI permission checks, mirroring the API's role rules. They only hide controls;
 * the API is the source of truth and enforces every rule itself.
 */
const is = (role: Role, ...allowed: Role[]) => allowed.includes(role);

export const can = {
  registerPatient: (u: CurrentUser) => is(u.role, 'ADMIN', 'RECEPTIONIST'),
  editPatientDetails: (u: CurrentUser) => is(u.role, 'ADMIN', 'RECEPTIONIST'),
  editMedicalHistory: (u: CurrentUser) => is(u.role, 'ADMIN', 'THERAPIST'),
  deletePatient: (u: CurrentUser) => is(u.role, 'ADMIN'),
  bookAppointments: (u: CurrentUser) => is(u.role, 'ADMIN', 'RECEPTIONIST'),
  writeSessionNotes: (u: CurrentUser) => is(u.role, 'ADMIN', 'THERAPIST'),
  viewClinical: (u: CurrentUser) => is(u.role, 'ADMIN', 'THERAPIST'),
  createPlan: (u: CurrentUser) => is(u.role, 'ADMIN', 'THERAPIST'),
  editPlan: (u: CurrentUser, plan: Pick<TreatmentPlan, 'therapistId'>) =>
    u.role === 'ADMIN' || (u.role === 'THERAPIST' && plan.therapistId === u.id),
  manageUsers: (u: CurrentUser) => is(u.role, 'ADMIN'),
};
