import type { AppointmentStatus, PlanStatus } from '@/lib/types';
import { Badge } from './ui';

const appointmentTone = {
  SCHEDULED: 'blue',
  COMPLETED: 'green',
  CANCELLED: 'gray',
  NO_SHOW: 'amber',
} as const;

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge tone={appointmentTone[status]}>{status.replace('_', '-').toLowerCase()}</Badge>;
}

const planTone = { ACTIVE: 'green', COMPLETED: 'blue', DISCONTINUED: 'gray' } as const;

export function PlanStatusBadge({ status }: { status: PlanStatus }) {
  return <Badge tone={planTone[status]}>{status.toLowerCase()}</Badge>;
}
