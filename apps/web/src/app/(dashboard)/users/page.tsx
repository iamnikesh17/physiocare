'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge, Button, Card, ErrorText, Field, Input, Loading, PageHeader, Select, Table, Td } from '@/components/ui';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import { useCreateUser, useSetUserActive, useUsers } from '@/features/users/api';
import { fmtDate } from '@/lib/format';

const schema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(100),
  email: z.string().trim().email('Invalid email'),
  password: z.string().min(8, 'At least 8 characters').max(72),
  role: z.enum(['ADMIN', 'THERAPIST', 'RECEPTIONIST']),
});
type Values = z.infer<typeof schema>;

export default function UsersPage() {
  const { data: me } = useCurrentUser();
  const users = useUsers();
  const setActive = useSetUserActive();

  if (!me) return null;
  if (!can.manageUsers(me)) return <ErrorText error="Only admins can manage staff accounts." />;

  return (
    <>
      <PageHeader title="Staff" subtitle="Accounts are deactivated rather than deleted, so clinical records keep their author." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <ErrorText error={users.error ?? setActive.error} />
          {users.isLoading ? (
            <Loading />
          ) : (
            <Table head={['Name', 'Email', 'Role', 'Status', 'Since', '']}>
              {users.data?.map((u) => (
                <tr key={u.id}>
                  <Td className="font-medium text-slate-900">{u.name}</Td>
                  <Td>{u.email}</Td>
                  <Td className="capitalize">{u.role.toLowerCase()}</Td>
                  <Td>{u.isActive ? <Badge tone="green">active</Badge> : <Badge>inactive</Badge>}</Td>
                  <Td>{fmtDate(u.createdAt)}</Td>
                  <Td className="text-right">
                    {u.id !== me.id && (
                      <Button
                        variant="ghost"
                        disabled={setActive.isPending}
                        onClick={() => setActive.mutate({ id: u.id, isActive: !u.isActive })}
                      >
                        {u.isActive ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Add staff member">
          <NewUserForm />
        </Card>
      </div>
    </>
  );
}

function NewUserForm() {
  const create = useCreateUser();
  const { register, handleSubmit, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '', role: 'THERAPIST' },
  });
  const err = formState.errors;

  return (
    <form onSubmit={handleSubmit((v) => create.mutate(v, { onSuccess: () => reset() }))} className="space-y-3" noValidate>
      <Field label="Name" error={err.name?.message}>
        <Input {...register('name')} />
      </Field>
      <Field label="Email" error={err.email?.message}>
        <Input type="email" autoComplete="off" {...register('email')} />
      </Field>
      <Field label="Temporary password" error={err.password?.message}>
        <Input type="password" autoComplete="new-password" {...register('password')} />
      </Field>
      <Field label="Role" error={err.role?.message}>
        <Select {...register('role')}>
          <option value="THERAPIST">Therapist</option>
          <option value="RECEPTIONIST">Receptionist</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </Field>
      <ErrorText error={create.error} />
      {create.isSuccess && <p className="text-sm text-emerald-700">Account created.</p>}
      <Button type="submit" disabled={create.isPending}>
        Create account
      </Button>
    </form>
  );
}
