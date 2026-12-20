import { AppointmentStatus } from '@prisma/client';
import { canTransition, rangesOverlap, validateTimeRange } from './appointment.rules';

const t = (hhmm: string) => new Date(`2026-12-21T${hhmm}:00.000Z`);

describe('appointment rules', () => {
  describe('rangesOverlap', () => {
    it.each([
      ['identical', '09:00', '10:00', '09:00', '10:00', true],
      ['partial start', '09:00', '10:00', '09:30', '10:30', true],
      ['contained', '09:00', '11:00', '09:30', '10:00', true],
      ['back-to-back', '09:00', '10:00', '10:00', '11:00', false],
      ['before', '09:00', '10:00', '07:00', '08:00', false],
    ])('%s', (_name, aS, aE, bS, bE, expected) => {
      expect(rangesOverlap(t(aS), t(aE), t(bS), t(bE))).toBe(expected);
      expect(rangesOverlap(t(bS), t(bE), t(aS), t(aE))).toBe(expected);
    });
  });

  describe('validateTimeRange', () => {
    it('accepts a normal session', () => {
      expect(validateTimeRange(t('09:00'), t('09:45'))).toBeNull();
    });
    it('rejects end before or equal to start', () => {
      expect(validateTimeRange(t('09:00'), t('09:00'))).toMatch(/after/);
      expect(validateTimeRange(t('10:00'), t('09:00'))).toMatch(/after/);
    });
    it('rejects overly long sessions', () => {
      expect(validateTimeRange(t('08:00'), t('13:00'))).toMatch(/longer/);
    });
  });

  describe('canTransition', () => {
    it('allows scheduled → completed/cancelled/no-show', () => {
      expect(canTransition(AppointmentStatus.SCHEDULED, AppointmentStatus.COMPLETED)).toBe(true);
      expect(canTransition(AppointmentStatus.SCHEDULED, AppointmentStatus.CANCELLED)).toBe(true);
      expect(canTransition(AppointmentStatus.SCHEDULED, AppointmentStatus.NO_SHOW)).toBe(true);
    });
    it('treats final states as final', () => {
      expect(canTransition(AppointmentStatus.COMPLETED, AppointmentStatus.SCHEDULED)).toBe(false);
      expect(canTransition(AppointmentStatus.CANCELLED, AppointmentStatus.COMPLETED)).toBe(false);
    });
  });
});
