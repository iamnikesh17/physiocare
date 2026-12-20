'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Appointment, Paginated, Patient, TreatmentPlan } from '@/lib/types';

export type PatientInput = Partial<Omit<Patient, 'id' | 'createdAt'>>;

export const patientKeys = {
  all: ['patients'] as const,
  list: (search: string, page: number) => ['patients', 'list', { search, page }] as const,
  detail: (id: string) => ['patients', id] as const,
  appointments: (id: string) => ['patients', id, 'appointments'] as const,
  plans: (id: string) => ['patients', id, 'plans'] as const,
};

export function usePatients(search: string, page: number, limit = 20) {
  return useQuery({
    queryKey: patientKeys.list(search, page),
    queryFn: () => api.get<Paginated<Patient>>('/patients', { search, page, limit }),
    placeholderData: keepPreviousData,
  });
}

export function usePatient(id: string) {
  return useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: () => api.get<Patient>(`/patients/${id}`),
    enabled: Boolean(id),
  });
}

export function usePatientAppointments(id: string) {
  return useQuery({
    queryKey: patientKeys.appointments(id),
    queryFn: () => api.get<Appointment[]>(`/patients/${id}/appointments`),
  });
}

export function usePatientPlans(id: string) {
  return useQuery({
    queryKey: patientKeys.plans(id),
    queryFn: () => api.get<TreatmentPlan[]>(`/patients/${id}/plans`),
  });
}

export function useCreatePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PatientInput) => api.post<Patient>('/patients', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: patientKeys.all }),
  });
}

export function useUpdatePatient(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PatientInput) => api.patch<Patient>(`/patients/${id}`, body),
    onSuccess: (patient) => {
      qc.setQueryData(patientKeys.detail(id), patient);
      qc.invalidateQueries({ queryKey: ['patients', 'list'] });
    },
  });
}

export function useDeletePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/patients/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: patientKeys.all }),
  });
}
