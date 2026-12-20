import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { AppointmentStatus, PlanStatus, Role } from '@prisma/client';
import { createPrismaMock, users } from '../../test-utils/prisma.mock';
import { AppointmentsService } from './appointments.service';

describe('AppointmentsService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: AppointmentsService;

  const dto = {
    patientId: 'p1',
    therapistId: 'u-ther',
    startsAt: '2026-12-21T09:00:00.000Z',
    endsAt: '2026-12-21T09:45:00.000Z',
  };

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new AppointmentsService(prisma);
    prisma.patient.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.user.findUnique.mockResolvedValue({ role: Role.THERAPIST, isActive: true });
    prisma.appointment.findFirst.mockResolvedValue(null);
    prisma.appointment.create.mockImplementation(({ data }) => Promise.resolve({ id: 'a1', ...data }));
  });

  describe('create', () => {
    it('books a free slot', async () => {
      await expect(service.create(dto)).resolves.toMatchObject({ id: 'a1', patientId: 'p1' });
      // Overlap query ignores cancelled appointments and checks therapist OR patient.
      const where = prisma.appointment.findFirst.mock.calls[0][0].where;
      expect(where.status).toEqual({ not: AppointmentStatus.CANCELLED });
      expect(where.OR).toEqual([{ therapistId: 'u-ther' }, { patientId: 'p1' }]);
    });

    it('rejects an overlapping booking for the therapist with 409', async () => {
      prisma.appointment.findFirst.mockResolvedValue({
        therapistId: 'u-ther',
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
      });
      await expect(service.create(dto)).rejects.toThrow(/The therapist already has/);
      expect(prisma.appointment.create).not.toHaveBeenCalled();
    });

    it('rejects an overlapping booking for the patient with 409', async () => {
      prisma.appointment.findFirst.mockResolvedValue({
        therapistId: 'someone-else',
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
      });
      await expect(service.create(dto)).rejects.toThrow(/The patient already has/);
    });

    it('rejects an invalid time range before touching the database', async () => {
      await expect(service.create({ ...dto, endsAt: dto.startsAt })).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects booking with a non-therapist', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: Role.RECEPTIONIST, isActive: true });
      await expect(service.create(dto)).rejects.toThrow(/active therapist/);
    });
  });

  describe('updateStatus', () => {
    const scheduled = { id: 'a1', patientId: 'p1', therapistId: 'u-ther', status: AppointmentStatus.SCHEDULED };

    beforeEach(() => {
      prisma.appointment.findUnique.mockResolvedValue(scheduled);
      prisma.appointment.update.mockImplementation(({ data }) => Promise.resolve({ ...scheduled, ...data }));
    });

    it('lets the assigned therapist complete with a note on the active plan', async () => {
      prisma.treatmentPlan.findFirst.mockResolvedValue({ id: 'plan1', status: PlanStatus.ACTIVE });
      const result = await service.updateStatus(
        'a1',
        { status: AppointmentStatus.COMPLETED, sessionNote: { painScore: 4, notes: 'Good' } },
        users.therapist,
      );
      expect(result.status).toBe(AppointmentStatus.COMPLETED);
      expect(prisma.sessionNote.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ planId: 'plan1', appointmentId: 'a1', painScore: 4, createdById: 'u-ther' }),
      });
    });

    it('stops another therapist from changing the appointment', async () => {
      await expect(
        service.updateStatus('a1', { status: AppointmentStatus.NO_SHOW }, users.otherTherapist),
      ).rejects.toThrow(ForbiddenException);
    });

    it('stops receptionists from writing session notes', async () => {
      await expect(
        service.updateStatus(
          'a1',
          { status: AppointmentStatus.COMPLETED, sessionNote: { painScore: 1, notes: 'x' } },
          users.receptionist,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('fails when completing with a note but there is no active plan', async () => {
      prisma.treatmentPlan.findFirst.mockResolvedValue(null);
      await expect(
        service.updateStatus(
          'a1',
          { status: AppointmentStatus.COMPLETED, sessionNote: { painScore: 1, notes: 'x' } },
          users.therapist,
        ),
      ).rejects.toThrow(/no active treatment plan/);
    });

    it('rejects transitions out of a final state', async () => {
      prisma.appointment.findUnique.mockResolvedValue({ ...scheduled, status: AppointmentStatus.CANCELLED });
      await expect(
        service.updateStatus('a1', { status: AppointmentStatus.COMPLETED }, users.admin),
      ).rejects.toThrow(ConflictException);
    });
  });
});
