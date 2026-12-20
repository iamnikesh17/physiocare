'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PlanStatusBadge } from '@/components/status-badges';
import { Card, EmptyState, ErrorText, Loading, PageHeader, Pagination, Select, Table, Td } from '@/components/ui';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import { usePlans } from '@/features/plans/api';
import { fmtDate, fullName } from '@/lib/format';
import type { PlanStatus } from '@/lib/types';

export default function PlansPage() {
  const { data: user } = useCurrentUser();
  const [status, setStatus] = useState<PlanStatus | ''>('ACTIVE');
  const [mine, setMine] = useState(true);
  const [page, setPage] = useState(1);
  const isTherapist = user?.role === 'THERAPIST';

  const { data, isLoading, error } = usePlans({
    status: status || undefined,
    therapistId: isTherapist && mine ? user.id : undefined,
    page,
  });

  if (!user) return null;
  const clinical = can.viewClinical(user);

  return (
    <>
      <PageHeader
        title="Treatment plans"
        subtitle={clinical ? 'Create a plan from a patient’s page.' : 'Summary view: clinical details are visible to therapists.'}
      />
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as PlanStatus | '');
              setPage(1);
            }}
            className="w-auto"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="DISCONTINUED">Discontinued</option>
          </Select>
          {isTherapist && (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={mine}
                onChange={(e) => {
                  setMine(e.target.checked);
                  setPage(1);
                }}
              />
              Only my plans
            </label>
          )}
        </div>
        <ErrorText error={error} />
        {isLoading ? (
          <Loading />
        ) : !data?.data.length ? (
          <EmptyState>No treatment plans.</EmptyState>
        ) : (
          <Table head={['Patient', ...(clinical ? ['Diagnosis'] : []), 'Therapist', 'Status', 'Started', ...(clinical ? ['Exercises', 'Notes'] : [])]}>
            {data.data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <Td>
                  <Link href={`/patients/${p.patientId}`} className="text-teal-800 hover:underline">
                    {fullName(p.patient)}
                  </Link>
                </Td>
                {clinical && (
                  <Td>
                    <Link href={`/plans/${p.id}`} className="font-medium text-teal-800 hover:underline">
                      {p.diagnosis}
                    </Link>
                  </Td>
                )}
                <Td>{p.therapist.name}</Td>
                <Td>
                  <PlanStatusBadge status={p.status} />
                </Td>
                <Td>{fmtDate(p.startDate)}</Td>
                {clinical && <Td>{p._count?.exercises ?? 0}</Td>}
                {clinical && <Td>{p._count?.notes ?? 0}</Td>}
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
