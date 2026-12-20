'use client';

import { useState } from 'react';
import { Button, ButtonLink, Card, ErrorText, Input, Loading, PageHeader, Select } from '@/components/ui';
import { useAppointments, useTherapists } from '@/features/appointments/api';
import { AppointmentList } from '@/features/appointments/appointment-list';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import { addDays, localDayRange, toDateInput } from '@/lib/format';

export default function AppointmentsPage() {
  const { data: user } = useCurrentUser();
  const [day, setDay] = useState(() => toDateInput(new Date()));
  const [therapistId, setTherapistId] = useState('');
  const isTherapist = user?.role === 'THERAPIST';
  const therapists = useTherapists();
  const { data, isLoading, error } = useAppointments({
    ...localDayRange(day),
    therapistId: therapistId || undefined,
  });

  if (!user) return null;

  const heading = new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle={isTherapist ? 'Your schedule' : 'Clinic schedule'}
        actions={can.bookAppointments(user) && <ButtonLink href="/appointments/new">Book appointment</ButtonLink>}
      />
      <Card
        title={heading}
        actions={
          <>
            <Button variant="secondary" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">
              ←
            </Button>
            <Button variant="secondary" onClick={() => setDay(toDateInput(new Date()))}>
              Today
            </Button>
            <Button variant="secondary" onClick={() => setDay(addDays(day, 1))} aria-label="Next day">
              →
            </Button>
          </>
        }
      >
        <div className="mb-4 flex flex-wrap gap-3">
          <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="w-auto" />
          {!isTherapist && (
            <Select value={therapistId} onChange={(e) => setTherapistId(e.target.value)} className="w-auto">
              <option value="">All therapists</option>
              {therapists.data?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
        </div>
        <ErrorText error={error} />
        {isLoading ? <Loading /> : <AppointmentList appointments={data?.data ?? []} user={user} showTherapist={!isTherapist} />}
      </Card>
    </>
  );
}
