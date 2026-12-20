'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, ErrorText, Field, Input, Select, Textarea } from '@/components/ui';
import { can } from '@/features/auth/permissions';
import type { CurrentUser, Patient } from '@/lib/types';
import type { PatientInput } from './api';

/** Mirrors CreatePatientDto in the API. */
const schema = z.object({
  firstName: z.string().trim().min(1, 'Required').max(100),
  lastName: z.string().trim().min(1, 'Required').max(100),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Required')
    .refine((d) => new Date(d) <= new Date(), 'Cannot be in the future'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  phone: z.string().trim().min(5, 'At least 5 characters').max(30),
  email: z.string().trim().email('Invalid email').or(z.literal('')),
  address: z.string().max(300),
  emergencyContact: z.string().max(300),
  medicalHistory: z.string().max(5000),
});
type Values = z.infer<typeof schema>;

const OPTIONAL = ['email', 'address', 'emergencyContact', 'medicalHistory'] as const;

const toValues = (p?: Patient): Values => ({
  firstName: p?.firstName ?? '',
  lastName: p?.lastName ?? '',
  dateOfBirth: p?.dateOfBirth.slice(0, 10) ?? '',
  gender: p?.gender ?? 'FEMALE',
  phone: p?.phone ?? '',
  email: p?.email ?? '',
  address: p?.address ?? '',
  emergencyContact: p?.emergencyContact ?? '',
  medicalHistory: p?.medicalHistory ?? '',
});

/**
 * Create/edit form. Fields the current role may not change are disabled and left out of
 * the request (the API would reject them anyway).
 */
export function PatientForm({
  user,
  patient,
  submitLabel,
  pending,
  error,
  onSubmit,
}: {
  user: CurrentUser;
  patient?: Patient;
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: (input: PatientInput) => void;
}) {
  const canDetails = can.editPatientDetails(user);
  const canHistory = can.editMedicalHistory(user);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toValues(patient),
  });
  const err = formState.errors;

  const submit = handleSubmit((values) => {
    const input: PatientInput = {};
    for (const [key, value] of Object.entries(values) as [keyof Values, string][]) {
      const allowed = key === 'medicalHistory' ? canHistory : canDetails;
      if (!allowed) continue;
      const optional = (OPTIONAL as readonly string[]).includes(key);
      if (optional && value === '') {
        // On create, leave empty optional fields out; on edit, null clears them.
        if (patient) (input as Record<string, unknown>)[key] = null;
        continue;
      }
      (input as Record<string, unknown>)[key] = value;
    }
    onSubmit(input);
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <fieldset disabled={!canDetails} className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" error={err.firstName?.message}>
          <Input {...register('firstName')} />
        </Field>
        <Field label="Last name" error={err.lastName?.message}>
          <Input {...register('lastName')} />
        </Field>
        <Field label="Date of birth" error={err.dateOfBirth?.message}>
          <Input type="date" {...register('dateOfBirth')} />
        </Field>
        <Field label="Gender" error={err.gender?.message}>
          <Select {...register('gender')}>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </Select>
        </Field>
        <Field label="Phone" error={err.phone?.message}>
          <Input type="tel" {...register('phone')} />
        </Field>
        <Field label="Email (optional)" error={err.email?.message}>
          <Input type="email" {...register('email')} />
        </Field>
        <Field label="Address (optional)" error={err.address?.message} className="sm:col-span-2">
          <Input {...register('address')} />
        </Field>
        <Field label="Emergency contact (optional)" error={err.emergencyContact?.message} className="sm:col-span-2">
          <Input placeholder="Name, phone" {...register('emergencyContact')} />
        </Field>
      </fieldset>

      <Field
        label="Medical history"
        error={err.medicalHistory?.message}
        hint={canHistory ? undefined : 'Only therapists and admins can edit medical history.'}
      >
        <Textarea rows={4} disabled={!canHistory} {...register('medicalHistory')} />
      </Field>

      <ErrorText error={error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
