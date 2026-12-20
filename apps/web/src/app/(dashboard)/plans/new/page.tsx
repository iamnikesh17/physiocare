'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, ErrorText, Field, Input, Loading, PageHeader, Select, Textarea } from '@/components/ui';
import { useTherapists } from '@/features/appointments/api';
import { useCurrentUser } from '@/features/auth/api';
import { usePatient } from '@/features/patients/api';
import { useCreatePlan } from '@/features/plans/api';
import { fullName, toDateInput } from '@/lib/format';

const schema = z
  .object({
    therapistId: z.string(),
    diagnosis: z.string().trim().min(2, 'Required').max(1000),
    goals: z.string().trim().min(2, 'Required').max(2000),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Required'),
    endDate: z.string(),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, {
    message: 'Must be on or after the start date',
    path: ['endDate'],
  });
type Values = z.infer<typeof schema>;

function NewPlanForm() {
  const router = useRouter();
  const patientId = useSearchParams().get('patientId') ?? '';
  const { data: user } = useCurrentUser();
  const patient = usePatient(patientId);
  const therapists = useTherapists();
  const create = useCreatePlan();
  const isAdmin = user?.role === 'ADMIN';

  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { therapistId: '', diagnosis: '', goals: '', startDate: toDateInput(new Date()), endDate: '' },
  });
  const err = formState.errors;

  if (!patientId) return <ErrorText error="Open a patient and choose “New plan” to create a plan for them." />;
  if (patient.isLoading || !user) return <Loading />;
  if (!patient.data) return <ErrorText error={patient.error ?? 'Patient not found'} />;

  const submit = handleSubmit((v) => {
    if (isAdmin && !v.therapistId) {
      setError('therapistId', { message: 'Choose a therapist' });
      return;
    }
    create.mutate(
      {
        patientId,
        // Therapists always own the plans they create; the API ignores this for them.
        therapistId: isAdmin ? v.therapistId : undefined,
        diagnosis: v.diagnosis,
        goals: v.goals,
        startDate: v.startDate,
        endDate: v.endDate || undefined,
      },
      { onSuccess: (plan) => router.push(`/plans/${plan.id}`) },
    );
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-slate-600">
        Patient: <strong className="text-slate-900">{fullName(patient.data)}</strong>
      </p>
      {isAdmin && (
        <Field label="Therapist" error={err.therapistId?.message}>
          <Select {...register('therapistId')}>
            <option value="">Select…</option>
            {therapists.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Diagnosis" error={err.diagnosis?.message}>
        <Textarea rows={2} {...register('diagnosis')} />
      </Field>
      <Field label="Goals" error={err.goals?.message}>
        <Textarea rows={3} {...register('goals')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" error={err.startDate?.message}>
          <Input type="date" {...register('startDate')} />
        </Field>
        <Field label="Planned end date (optional)" error={err.endDate?.message}>
          <Input type="date" {...register('endDate')} />
        </Field>
      </div>
      <ErrorText error={create.error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create plan'}
        </Button>
      </div>
    </form>
  );
}

export default function NewPlanPage() {
  return (
    <>
      <PageHeader title="New treatment plan" subtitle="A patient can have one active plan per therapist." />
      <Card className="max-w-3xl">
        <Suspense>
          <NewPlanForm />
        </Suspense>
      </Card>
    </>
  );
}
