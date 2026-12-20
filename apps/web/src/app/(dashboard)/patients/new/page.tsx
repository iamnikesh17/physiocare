'use client';

import { useRouter } from 'next/navigation';
import { Card, PageHeader } from '@/components/ui';
import { useCurrentUser } from '@/features/auth/api';
import { useCreatePatient } from '@/features/patients/api';
import { PatientForm } from '@/features/patients/patient-form';

export default function NewPatientPage() {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const create = useCreatePatient();
  if (!user) return null;

  return (
    <>
      <PageHeader title="New patient" />
      <Card className="max-w-3xl">
        <PatientForm
          user={user}
          submitLabel="Register patient"
          pending={create.isPending}
          error={create.error}
          onSubmit={(input) =>
            create.mutate(input, { onSuccess: (p) => router.push(`/patients/${p.id}`) })
          }
        />
      </Card>
    </>
  );
}
