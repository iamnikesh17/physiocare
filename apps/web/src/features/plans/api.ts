'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Exercise, Paginated, PlanStatus, SessionNote, TreatmentPlan } from '@/lib/types';

export interface PlanFilters {
  status?: PlanStatus;
  therapistId?: string;
  page?: number;
}

export interface CreatePlanInput {
  patientId: string;
  therapistId?: string;
  diagnosis: string;
  goals: string;
  startDate: string;
  endDate?: string;
}

export type UpdatePlanInput = Partial<Pick<CreatePlanInput, 'diagnosis' | 'goals' | 'startDate' | 'endDate'>> & {
  status?: PlanStatus;
};

export type ExerciseInput = Omit<Exercise, 'id' | 'instructions'> & { instructions?: string };
export type NoteInput = { painScore: number; notes: string; progress?: string };

const planKey = (id: string) => ['plans', id] as const;

export function usePlans(filters: PlanFilters) {
  return useQuery({
    queryKey: ['plans', 'list', filters],
    queryFn: () => api.get<Paginated<TreatmentPlan>>('/treatment-plans', { ...filters, limit: 20 }),
  });
}

export function usePlan(id: string) {
  return useQuery({ queryKey: planKey(id), queryFn: () => api.get<TreatmentPlan>(`/treatment-plans/${id}`) });
}

/** After any plan change, refresh the plan, plan lists and the patient's plan tab. */
function usePlanMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['plans'] }),
        qc.invalidateQueries({ queryKey: ['patients'] }),
      ]),
  });
}

export function useCreatePlan() {
  return usePlanMutation((body: CreatePlanInput) => api.post<TreatmentPlan>('/treatment-plans', body));
}

export function useUpdatePlan(id: string) {
  return usePlanMutation((body: UpdatePlanInput) => api.patch<TreatmentPlan>(`/treatment-plans/${id}`, body));
}

export function useAddExercise(planId: string) {
  return usePlanMutation((body: ExerciseInput) =>
    api.post<Exercise>(`/treatment-plans/${planId}/exercises`, body),
  );
}

export function useRemoveExercise(planId: string) {
  return usePlanMutation((exerciseId: string) =>
    api.delete(`/treatment-plans/${planId}/exercises/${exerciseId}`),
  );
}

export function useAddNote(planId: string) {
  return usePlanMutation((body: NoteInput) =>
    api.post<SessionNote>(`/treatment-plans/${planId}/notes`, body),
  );
}
