'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { ButtonLink, Card, ErrorText, Loading, PageHeader } from '@/components/ui';
import { useAppointments } from '@/features/appointments/api';
import { AppointmentList } from '@/features/appointments/appointment-list';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import { usePlans } from '@/features/plans/api';
import { fullName, localDayRange, toDateInput } from '@/lib/format';

export default function DashboardPage() {
  const { data: user } = useCurrentUser();
  const today = useMemo(() => localDayRange(toDateInput(new Date())), []);
  const appointments = useAppointments(today);
  const isTherapist = user?.role === 'THERAPIST';

  if (!user) return null;

  const list = appointments.data?.data ?? [];
  const remaining = list.filter((a) => a.status === 'SCHEDULED').length;

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]}`}
        subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        actions={
          <>
            {can.registerPatient(user) && (
              <ButtonLink variant="secondary" href="/patients/new">
                New patient
              </ButtonLink>
            )}
            {can.bookAppointments(user) && <ButtonLink href="/appointments/new">Book appointment</ButtonLink>}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label={isTherapist ? 'Your appointments today' : 'Appointments today'} value={list.length} />
        <Stat label="Still to see" value={remaining} />
        <Stat label="Completed" value={list.filter((a) => a.status === 'COMPLETED').length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Today's schedule" className="lg:col-span-2" actions={<Link href="/appointments" className="text-sm text-teal-800 hover:underline">Full schedule</Link>}>
          <ErrorText error={appointments.error} />
          {appointments.isLoading ? <Loading /> : <AppointmentList appointments={list} user={user} showTherapist={!isTherapist} />}
        </Card>
        {isTherapist && <MyActivePlans therapistId={user.id} />}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-white px-4 py-3 ring-1 ring-slate-200">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 tabular-nums">{value}</p>
    </div>
  );
}

function MyActivePlans({ therapistId }: { therapistId: string }) {
  const { data, isLoading } = usePlans({ status: 'ACTIVE', therapistId });
  return (
    <Card title="Your active plans">
      {isLoading ? (
        <Loading />
      ) : !data?.data.length ? (
        <p className="text-sm text-slate-500">No active plans.</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {data.data.map((p) => (
            <li key={p.id} className="py-2">
              <Link href={`/plans/${p.id}`} className="font-medium text-teal-800 hover:underline">
                {fullName(p.patient)}
              </Link>
              <p className="truncate text-slate-500">{p.diagnosis}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
