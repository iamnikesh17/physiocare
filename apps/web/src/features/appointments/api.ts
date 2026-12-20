'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Appointment, AppointmentStatus, Paginated, PersonRef } from '@/lib/types';

export interface AppointmentFilters {
  from?: string;
  to?: string;
  therapistId?: string;
  status?: AppointmentStatus;
}

export interface BookAppointmentInput {
  patientId: string;
  therapistId: string;
  startsAt: string;
  endsAt: string;
  notes?: string;
}

export interface StatusChangeInput {
  status: AppointmentStatus;
  sessionNote?: { painScore: number; notes: string; progress?: string };
}

export function useAppointments(filters: AppointmentFilters) {
  return useQuery({
    queryKey: ['appointments', filters],
    queryFn: () => api.get<Paginated<Appointment>>('/appointments', { ...filters, limit: 100 }),
  });
}

export function useTherapists() {
  return useQuery({
    queryKey: ['therapists'],
    queryFn: () => api.get<PersonRef[]>('/users/therapists'),
    staleTime: 5 * 60_000,
  });
}

/** Appointment changes affect patient tabs and plans too, so refresh all of them. */
function useInvalidateSchedule() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['appointments'] }),
      qc.invalidateQueries({ queryKey: ['patients'] }),
      qc.invalidateQueries({ queryKey: ['plans'] }),
    ]);
}

export function useBookAppointment() {
  const invalidate = useInvalidateSchedule();
  return useMutation({
    mutationFn: (body: BookAppointmentInput) => api.post<Appointment>('/appointments', body),
    onSuccess: invalidate,
  });
}

export function useChangeAppointmentStatus() {
  const invalidate = useInvalidateSchedule();
  return useMutation({
    mutationFn: ({ id, ...body }: StatusChangeInput & { id: string }) =>
      api.patch<Appointment>(`/appointments/${id}/status`, body),
    onSuccess: invalidate,
  });
}
