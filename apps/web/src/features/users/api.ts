'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Role, StaffUser } from '@/lib/types';

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  role: Role;
}

export function useUsers() {
  return useQuery({ queryKey: ['users'], queryFn: () => api.get<StaffUser[]>('/users') });
}

function useInvalidateUsers() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['users'] }),
      qc.invalidateQueries({ queryKey: ['therapists'] }),
    ]);
}

export function useCreateUser() {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: (body: CreateUserInput) => api.post<StaffUser>('/users', body), onSuccess });
}

export function useSetUserActive() {
  const onSuccess = useInvalidateUsers();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch<StaffUser>(`/users/${id}`, { isActive }),
    onSuccess,
  });
}
