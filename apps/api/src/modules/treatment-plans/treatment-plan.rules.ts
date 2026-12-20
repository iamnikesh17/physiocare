import { PlanStatus } from '@prisma/client';

/** A plan is either active or closed; closed plans cannot be reopened (start a new plan instead). */
export function canTransitionPlan(from: PlanStatus, to: PlanStatus): boolean {
  if (from === to) return true;
  return from === PlanStatus.ACTIVE;
}

export function validatePlanDates(startDate: Date, endDate?: Date | null): string | null {
  if (endDate && endDate < startDate) return 'endDate cannot be before startDate';
  return null;
}
