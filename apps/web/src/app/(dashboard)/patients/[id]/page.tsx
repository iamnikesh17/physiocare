'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppointmentStatusBadge, PlanStatusBadge } from '@/components/status-badges';
import { Button, ButtonLink, Card, EmptyState, ErrorText, Loading, PageHeader, Table, Td } from '@/components/ui';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import {
  useDeletePatient,
  usePatient,
  usePatientAppointments,
  usePatientPlans,
  useUpdatePatient,
} from '@/features/patients/api';
import { PatientForm } from '@/features/patients/patient-form';
import { ageFrom, fmtDate, fmtDateTime, fmtTime, fullName } from '@/lib/format';
import type { CurrentUser } from '@/lib/types';

const TABS = ['Details', 'Appointments', 'Treatment plans'] as const;
type Tab = (typeof TABS)[number];

export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const { data: patient, isLoading, error } = usePatient(id);
  const update = useUpdatePatient(id);
  const remove = useDeletePatient();
  const [tab, setTab] = useState<Tab>('Details');

  if (isLoading || !user) return <Loading />;
  if (error || !patient) return <ErrorText error={error ?? 'Patient not found'} />;

  const onDelete = () => {
    if (!confirm(`Delete ${fullName(patient)} and all their appointments, plans and notes? This cannot be undone.`)) return;
    remove.mutate(id, { onSuccess: () => router.push('/patients') });
  };

  return (
    <>
      <PageHeader
        title={fullName(patient)}
        subtitle={`${ageFrom(patient.dateOfBirth)} years · ${patient.gender.toLowerCase()} · ${patient.phone}`}
        actions={
          <>
            {can.bookAppointments(user) && (
              <ButtonLink variant="secondary" href={`/appointments/new?patientId=${id}`}>
                Book appointment
              </ButtonLink>
            )}
            {can.createPlan(user) && (
              <ButtonLink variant="secondary" href={`/plans/new?patientId=${id}`}>
                New plan
              </ButtonLink>
            )}
            {can.deletePatient(user) && (
              <Button variant="danger" onClick={onDelete} disabled={remove.isPending}>
                Delete
              </Button>
            )}
          </>
        }
      />
      <ErrorText error={remove.error} />

      <div className="mb-4 flex gap-1 border-b border-slate-200" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={clsx(
              '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
              tab === t ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Details' && (
        <Card className="max-w-3xl">
          <PatientForm
            key={patient.id}
            user={user}
            patient={patient}
            submitLabel="Save changes"
            pending={update.isPending}
            error={update.error}
            onSubmit={(input) => update.mutate(input)}
          />
          {update.isSuccess && <p className="mt-2 text-right text-sm text-emerald-700">Saved.</p>}
        </Card>
      )}
      {tab === 'Appointments' && <PatientAppointments patientId={id} user={user} />}
      {tab === 'Treatment plans' && <PatientPlans patientId={id} user={user} />}
    </>
  );
}

function PatientAppointments({ patientId, user }: { patientId: string; user: CurrentUser }) {
  const { data, isLoading, error } = usePatientAppointments(patientId);
  return (
    <Card title={user.role === 'THERAPIST' ? 'Your appointments with this patient' : 'Appointments'}>
      <ErrorText error={error} />
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <EmptyState>No appointments.</EmptyState>
      ) : (
        <Table head={['When', 'Therapist', 'Status', 'Pain', 'Notes']}>
          {data.map((a) => (
            <tr key={a.id}>
              <Td>
                {fmtDateTime(a.startsAt)}–{fmtTime(a.endsAt)}
              </Td>
              <Td>{a.therapist.name}</Td>
              <Td>
                <AppointmentStatusBadge status={a.status} />
              </Td>
              <Td>{a.sessionNote ? `${a.sessionNote.painScore}/10` : '—'}</Td>
              <Td className="max-w-xs truncate">{a.notes ?? ''}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function PatientPlans({ patientId, user }: { patientId: string; user: CurrentUser }) {
  const { data, isLoading, error } = usePatientPlans(patientId);
  const clinical = can.viewClinical(user);
  return (
    <Card title="Treatment plans">
      <ErrorText error={error} />
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <EmptyState>No treatment plans.</EmptyState>
      ) : (
        <Table head={[clinical ? 'Diagnosis' : 'Plan', 'Therapist', 'Status', 'Dates']}>
          {data.map((p) => (
            <tr key={p.id}>
              <Td>
                {clinical ? (
                  <Link href={`/plans/${p.id}`} className="font-medium text-teal-800 hover:underline">
                    {p.diagnosis}
                  </Link>
                ) : (
                  'Treatment plan'
                )}
              </Td>
              <Td>{p.therapist.name}</Td>
              <Td>
                <PlanStatusBadge status={p.status} />
              </Td>
              <Td>
                {fmtDate(p.startDate)} – {p.endDate ? fmtDate(p.endDate) : 'ongoing'}
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
