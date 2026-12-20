'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Card, ErrorText, Field, Input, PageHeader, Select, Textarea } from '@/components/ui';
import { useBookAppointment, useTherapists } from '@/features/appointments/api';
import { usePatient, usePatients } from '@/features/patients/api';
import { fullName, toDateInput } from '@/lib/format';

const schema = z
  .object({
    patientId: z.string().uuid('Choose a patient'),
    therapistId: z.string().uuid('Choose a therapist'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'),
    time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time'),
    duration: z.coerce.number().int().min(15).max(240),
    notes: z.string().max(1000),
  })
  .refine((v) => new Date(`${v.date}T${v.time}`) > new Date(), {
    message: 'Choose a time in the future',
    path: ['time'],
  });
type Values = z.infer<typeof schema>;

function BookingForm() {
  const router = useRouter();
  const presetPatientId = useSearchParams().get('patientId') ?? '';
  const [search, setSearch] = useState('');
  const patients = usePatients(search, 1, 10);
  const preset = usePatient(presetPatientId);
  const therapists = useTherapists();
  const book = useBookAppointment();

  const { register, handleSubmit, formState } = useForm<z.input<typeof schema>, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      patientId: presetPatientId,
      therapistId: '',
      date: toDateInput(new Date()),
      time: '09:00',
      duration: 45,
      notes: '',
    },
  });
  const err = formState.errors;

  // Make sure a preselected patient is in the dropdown even if not in the search results.
  const options = [...(patients.data?.data ?? [])];
  if (preset.data && !options.some((p) => p.id === preset.data.id)) options.unshift(preset.data);

  const submit = handleSubmit((v) => {
    const startsAt = new Date(`${v.date}T${v.time}`);
    const endsAt = new Date(startsAt.getTime() + v.duration * 60_000);
    book.mutate(
      {
        patientId: v.patientId,
        therapistId: v.therapistId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        notes: v.notes.trim() || undefined,
      },
      { onSuccess: () => router.push('/appointments') },
    );
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Find patient" hint="Type to filter the list below">
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or phone" />
        </Field>
        <Field label="Patient" error={err.patientId?.message}>
          <Select {...register('patientId')}>
            <option value="">Select…</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {fullName(p)} · {p.phone}
              </option>
            ))}
          </Select>
        </Field>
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
        <Field label="Duration" error={err.duration?.message}>
          <Select {...register('duration')}>
            {[30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date" error={err.date?.message}>
          <Input type="date" {...register('date')} />
        </Field>
        <Field label="Start time" error={err.time?.message}>
          <Input type="time" step={900} {...register('time')} />
        </Field>
      </div>
      <Field label="Notes (optional)" error={err.notes?.message}>
        <Textarea rows={2} {...register('notes')} />
      </Field>
      <ErrorText error={book.error} />
      <div className="flex justify-end">
        <Button type="submit" disabled={book.isPending}>
          {book.isPending ? 'Booking…' : 'Book appointment'}
        </Button>
      </div>
    </form>
  );
}

export default function NewAppointmentPage() {
  return (
    <>
      <PageHeader title="Book appointment" subtitle="Double bookings for the therapist or patient are rejected." />
      <Card className="max-w-3xl">
        <Suspense>
          <BookingForm />
        </Suspense>
      </Card>
    </>
  );
}
