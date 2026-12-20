'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ButtonLink, Card, EmptyState, ErrorText, Input, Loading, PageHeader, Pagination, Table, Td } from '@/components/ui';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import { usePatients } from '@/features/patients/api';
import { ageFrom, fullName } from '@/lib/format';

export default function PatientsPage() {
  const { data: user } = useCurrentUser();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Debounce typing so we don't query on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(input.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [input]);

  const { data, isLoading, error } = usePatients(search, page);

  return (
    <>
      <PageHeader
        title="Patients"
        subtitle={data ? `${data.meta.total} patient${data.meta.total === 1 ? '' : 's'}` : undefined}
        actions={user && can.registerPatient(user) && <ButtonLink href="/patients/new">New patient</ButtonLink>}
      />
      <Card>
        <Input
          type="search"
          placeholder="Search by name, phone or email"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="mb-4 max-w-sm"
        />
        <ErrorText error={error} />
        {isLoading ? (
          <Loading />
        ) : !data?.data.length ? (
          <EmptyState>{search ? 'No patients match your search.' : 'No patients yet.'}</EmptyState>
        ) : (
          <Table head={['Name', 'Age', 'Gender', 'Phone', 'Email']}>
            {data.data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <Td>
                  <Link href={`/patients/${p.id}`} className="font-medium text-teal-800 hover:underline">
                    {fullName(p)}
                  </Link>
                </Td>
                <Td>{ageFrom(p.dateOfBirth)}</Td>
                <Td className="capitalize">{p.gender.toLowerCase()}</Td>
                <Td>{p.phone}</Td>
                <Td>{p.email ?? '—'}</Td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />}
      </Card>
    </>
  );
}
