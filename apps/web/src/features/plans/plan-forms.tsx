'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, ErrorText, Field, Input, Textarea } from '@/components/ui';
import { useAddExercise, useAddNote } from './api';

const exerciseSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(200),
  sets: z.coerce.number().int().min(1).max(20),
  reps: z.coerce.number().int().min(1).max(200),
  frequency: z.string().trim().min(2, 'e.g. Daily').max(100),
  instructions: z.string().max(2000),
});
type ExerciseValues = z.infer<typeof exerciseSchema>;

export function ExerciseForm({ planId }: { planId: string }) {
  const add = useAddExercise(planId);
  const { register, handleSubmit, reset, formState } = useForm<z.input<typeof exerciseSchema>, unknown, ExerciseValues>({
    resolver: zodResolver(exerciseSchema),
    defaultValues: { name: '', sets: 3, reps: 10, frequency: 'Daily', instructions: '' },
  });
  const err = formState.errors;

  const submit = handleSubmit((v) =>
    add.mutate(
      { ...v, instructions: v.instructions.trim() || undefined },
      { onSuccess: () => reset() },
    ),
  );

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-slate-200 pt-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-[2fr_5rem_5rem_1fr]">
        <Field label="Exercise" error={err.name?.message}>
          <Input {...register('name')} />
        </Field>
        <Field label="Sets" error={err.sets?.message}>
          <Input type="number" min={1} {...register('sets')} />
        </Field>
        <Field label="Reps" error={err.reps?.message}>
          <Input type="number" min={1} {...register('reps')} />
        </Field>
        <Field label="Frequency" error={err.frequency?.message}>
          <Input {...register('frequency')} />
        </Field>
      </div>
      <Field label="Instructions (optional)">
        <Input {...register('instructions')} />
      </Field>
      <ErrorText error={add.error} />
      <Button type="submit" variant="secondary" disabled={add.isPending}>
        Add exercise
      </Button>
    </form>
  );
}

const noteSchema = z.object({
  painScore: z.coerce.number().int().min(0, '0–10').max(10, '0–10'),
  notes: z.string().trim().min(1, 'Required').max(5000),
  progress: z.string().max(2000),
});
type NoteValues = z.infer<typeof noteSchema>;

export function NoteForm({ planId }: { planId: string }) {
  const add = useAddNote(planId);
  const { register, handleSubmit, reset, formState } = useForm<z.input<typeof noteSchema>, unknown, NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { painScore: 5, notes: '', progress: '' },
  });
  const err = formState.errors;

  const submit = handleSubmit((v) =>
    add.mutate({ ...v, progress: v.progress.trim() || undefined }, { onSuccess: () => reset() }),
  );

  return (
    <form onSubmit={submit} className="space-y-3 border-t border-slate-200 pt-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr_1fr]">
        <Field label="Pain (0–10)" error={err.painScore?.message}>
          <Input type="number" min={0} max={10} {...register('painScore')} />
        </Field>
        <Field label="Session notes" error={err.notes?.message}>
          <Textarea rows={2} {...register('notes')} />
        </Field>
        <Field label="Progress (optional)">
          <Textarea rows={2} {...register('progress')} />
        </Field>
      </div>
      <ErrorText error={add.error} />
      <Button type="submit" variant="secondary" disabled={add.isPending}>
        Add note
      </Button>
    </form>
  );
}
