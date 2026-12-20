'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { Fragment, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AppointmentStatusBadge } from '@/components/status-badges';
import { Button, EmptyState, ErrorText, Field, Input, Table, Td, Textarea } from '@/components/ui';
import { can } from '@/features/auth/permissions';
import { fmtTime, fullName } from '@/lib/format';
import type { Appointment, CurrentUser } from '@/lib/types';
import { useChangeAppointmentStatus } from './api';

/** A day's appointments with the status actions the current role may take. */
export function AppointmentList({
  appointments,
  user,
  showTherapist = true,
}: {
  appointments: Appointment[];
  user: CurrentUser;
  showTherapist?: boolean;
}) {
  const [completing, setCompleting] = useState<string | null>(null);
  const change = useChangeAppointmentStatus();

  if (!appointments.length) return <EmptyState>No appointments.</EmptyState>;

  const setStatus = (a: Appointment, status: 'CANCELLED' | 'NO_SHOW' | 'COMPLETED') => {
    if (status === 'CANCELLED' && !confirm('Cancel this appointment?')) return;
    change.mutate({ id: a.id, status });
  };

  return (
    <>
      <ErrorText error={change.error} />
      <Table head={['Time', 'Patient', ...(showTherapist ? ['Therapist'] : []), 'Status', '']}>
        {appointments.map((a) => (
          <Fragment key={a.id}>
            <tr>
              <Td className="whitespace-nowrap font-medium">
                {fmtTime(a.startsAt)}–{fmtTime(a.endsAt)}
              </Td>
              <Td>
                {a.patient && (
                  <Link href={`/patients/${a.patientId}`} className="text-teal-800 hover:underline">
                    {fullName(a.patient)}
                  </Link>
                )}
                {a.notes && <p className="text-xs text-slate-500">{a.notes}</p>}
              </Td>
              {showTherapist && <Td>{a.therapist.name}</Td>}
              <Td>
                <AppointmentStatusBadge status={a.status} />
                {a.sessionNote && <span className="ml-2 text-xs text-slate-500">pain {a.sessionNote.painScore}/10</span>}
              </Td>
              <Td className="text-right whitespace-nowrap">
                {a.status === 'SCHEDULED' && (
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="secondary"
                      disabled={change.isPending}
                      onClick={() =>
                        can.writeSessionNotes(user) ? setCompleting(completing === a.id ? null : a.id) : setStatus(a, 'COMPLETED')
                      }
                    >
                      Complete
                    </Button>
                    <Button variant="ghost" disabled={change.isPending} onClick={() => setStatus(a, 'NO_SHOW')}>
                      No-show
                    </Button>
                    <Button variant="ghost" disabled={change.isPending} onClick={() => setStatus(a, 'CANCELLED')}>
                      Cancel
                    </Button>
                  </div>
                )}
              </Td>
            </tr>
            {completing === a.id && (
              <tr>
                <td colSpan={showTherapist ? 5 : 4} className="bg-slate-50 px-3 py-3">
                  <CompleteForm appointment={a} onDone={() => setCompleting(null)} />
                </td>
              </tr>
            )}
          </Fragment>
        ))}
      </Table>
    </>
  );
}

const noteSchema = z.object({
  addNote: z.boolean(),
  painScore: z.coerce.number().int().min(0).max(10),
  notes: z.string().max(5000),
  progress: z.string().max(2000),
});
type NoteValues = z.infer<typeof noteSchema>;

/** Completing as a clinician: optionally record a session note on the active plan. */
function CompleteForm({ appointment, onDone }: { appointment: Appointment; onDone: () => void }) {
  const change = useChangeAppointmentStatus();
  const { register, handleSubmit, watch, setError, formState } = useForm<z.input<typeof noteSchema>, unknown, NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { addNote: true, painScore: 5, notes: '', progress: '' },
  });
  const addNote = watch('addNote');

  const submit = handleSubmit((v) => {
    if (v.addNote && !v.notes.trim()) {
      setError('notes', { message: 'Write a short note, or untick "Add session note"' });
      return;
    }
    change.mutate(
      {
        id: appointment.id,
        status: 'COMPLETED',
        sessionNote: v.addNote
          ? { painScore: v.painScore, notes: v.notes.trim(), progress: v.progress.trim() || undefined }
          : undefined,
      },
      { onSuccess: onDone },
    );
  });

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" {...register('addNote')} /> Add session note to the patient&apos;s active plan
      </label>
      {addNote && (
        <div className="grid gap-3 sm:grid-cols-[8rem_1fr_1fr]">
          <Field label="Pain (0–10)" error={formState.errors.painScore?.message}>
            <Input type="number" min={0} max={10} {...register('painScore')} />
          </Field>
          <Field label="Session notes" error={formState.errors.notes?.message}>
            <Textarea rows={2} {...register('notes')} />
          </Field>
          <Field label="Progress (optional)">
            <Textarea rows={2} {...register('progress')} />
          </Field>
        </div>
      )}
      <ErrorText error={change.error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={change.isPending}>
          Mark completed
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Close
        </Button>
      </div>
    </form>
  );
}
