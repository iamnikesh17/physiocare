'use client';

import Link from 'next/link';
import { use } from 'react';
import { PlanStatusBadge } from '@/components/status-badges';
import { Button, Card, EmptyState, ErrorText, Loading, PageHeader, Table, Td } from '@/components/ui';
import { useCurrentUser } from '@/features/auth/api';
import { can } from '@/features/auth/permissions';
import { usePlan, useRemoveExercise, useUpdatePlan } from '@/features/plans/api';
import { PainChart } from '@/features/plans/pain-chart';
import { ExerciseForm, NoteForm } from '@/features/plans/plan-forms';
import { fmtDate, fmtDateTime, fullName } from '@/lib/format';
import type { PlanStatus } from '@/lib/types';

export default function PlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: user } = useCurrentUser();
  const { data: plan, isLoading, error } = usePlan(id);
  const update = useUpdatePlan(id);
  const removeExercise = useRemoveExercise(id);

  if (isLoading || !user) return <Loading />;
  if (error || !plan) return <ErrorText error={error ?? 'Plan not found'} />;

  const editable = can.editPlan(user, plan) && plan.status === 'ACTIVE';
  const close = (status: PlanStatus) => {
    const verb = status === 'COMPLETED' ? 'Complete' : 'Discontinue';
    if (confirm(`${verb} this plan? Closed plans can't be edited or reopened.`)) update.mutate({ status });
  };

  return (
    <>
      <PageHeader
        title={plan.diagnosis ?? 'Treatment plan'}
        subtitle={
          <>
            <Link href={`/patients/${plan.patientId}`} className="text-teal-800 hover:underline">
              {fullName(plan.patient)}
            </Link>{' '}
            · {plan.therapist.name} · {fmtDate(plan.startDate)} – {plan.endDate ? fmtDate(plan.endDate) : 'ongoing'}
          </>
        }
        actions={
          <>
            <PlanStatusBadge status={plan.status} />
            {editable && (
              <>
                <Button variant="secondary" onClick={() => close('COMPLETED')} disabled={update.isPending}>
                  Complete plan
                </Button>
                <Button variant="danger" onClick={() => close('DISCONTINUED')} disabled={update.isPending}>
                  Discontinue
                </Button>
              </>
            )}
          </>
        }
      />
      <ErrorText error={update.error} />

      {!can.viewClinical(user) ? (
        <Card>
          <p className="text-sm text-slate-600">Clinical details of treatment plans are only visible to therapists and admins.</p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Goals" className="lg:col-span-2">
            <p className="text-sm whitespace-pre-line text-slate-700">{plan.goals}</p>
          </Card>

          <Card title="Pain trend" className="lg:col-span-2">
            <PainChart notes={plan.notes ?? []} />
          </Card>

          <Card title={`Exercises (${plan.exercises?.length ?? 0})`}>
            <ErrorText error={removeExercise.error} />
            {!plan.exercises?.length ? (
              <EmptyState>No exercises yet.</EmptyState>
            ) : (
              <Table head={['Exercise', 'Dose', 'Frequency', '']}>
                {plan.exercises.map((e) => (
                  <tr key={e.id}>
                    <Td>
                      <p className="font-medium text-slate-900">{e.name}</p>
                      {e.instructions && <p className="text-xs text-slate-500">{e.instructions}</p>}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {e.sets} × {e.reps}
                    </Td>
                    <Td>{e.frequency}</Td>
                    <Td className="text-right">
                      {editable && (
                        <Button
                          variant="ghost"
                          aria-label={`Remove ${e.name}`}
                          disabled={removeExercise.isPending}
                          onClick={() => removeExercise.mutate(e.id)}
                        >
                          Remove
                        </Button>
                      )}
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
            {editable && <ExerciseForm planId={plan.id} />}
          </Card>

          <Card title={`Session notes (${plan.notes?.length ?? 0})`}>
            {!plan.notes?.length ? (
              <EmptyState>No session notes yet.</EmptyState>
            ) : (
              <ol className="mb-4 space-y-3">
                {[...plan.notes].reverse().map((n) => (
                  <li key={n.id} className="rounded-md bg-slate-50 p-3 text-sm">
                    <div className="mb-1 flex justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {fmtDateTime(n.createdAt)} · {n.createdBy.name}
                      </span>
                      <span className="font-medium text-slate-700">Pain {n.painScore}/10</span>
                    </div>
                    <p className="whitespace-pre-line text-slate-800">{n.notes}</p>
                    {n.progress && <p className="mt-1 text-slate-600">Progress: {n.progress}</p>}
                  </li>
                ))}
              </ol>
            )}
            {editable && <NoteForm planId={plan.id} />}
          </Card>
        </div>
      )}
    </>
  );
}
