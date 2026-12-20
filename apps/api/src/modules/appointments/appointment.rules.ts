import { AppointmentStatus } from '@prisma/client';

/** Pure domain rules for appointments, kept free of Nest/Prisma so they are trivial to unit test. */

export const MAX_APPOINTMENT_MINUTES = 240;

/** Half-open intervals [start, end): back-to-back appointments do not overlap. */
export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Returns an error message, or null if the time range is acceptable. */
export function validateTimeRange(startsAt: Date, endsAt: Date): string | null {
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return 'Invalid date';
  }
  if (endsAt <= startsAt) return 'endsAt must be after startsAt';
  const minutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (minutes > MAX_APPOINTMENT_MINUTES) {
    return `Appointments cannot be longer than ${MAX_APPOINTMENT_MINUTES} minutes`;
  }
  return null;
}

/** Only scheduled appointments can change status; completed/cancelled/no-show are final. */
const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
