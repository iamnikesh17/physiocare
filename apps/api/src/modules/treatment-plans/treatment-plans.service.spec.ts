import { ConflictException, ForbiddenException } from '@nestjs/common';
import { PlanStatus, Role } from '@prisma/client';
import { createPrismaMock, users } from '../../test-utils/prisma.mock';
import { TreatmentPlansService } from './treatment-plans.service';

describe('TreatmentPlansService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: TreatmentPlansService;

  const plan = {
    id: 'plan1',
    patientId: 'p1',
    therapistId: 'u-ther',
    status: PlanStatus.ACTIVE,
    startDate: new Date('2026-12-01'),
    endDate: null,
  };

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new TreatmentPlansService(prisma);
    prisma.patient.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.user.findUnique.mockResolvedValue({ id: 'u-ther', role: Role.THERAPIST, isActive: true });
    prisma.treatmentPlan.findUnique.mockResolvedValue(plan);
    prisma.treatmentPlan.update.mockImplementation(({ data }) => Promise.resolve({ ...plan, ...data }));
  });

  const createDto = {
    patientId: 'p1',
    therapistId: 'ignored-for-therapists',
    diagnosis: 'Low back pain',
    goals: 'Pain free walking',
    startDate: '2026-12-20',
  };

  it('creates the plan for the therapist themselves, ignoring therapistId', async () => {
    prisma.treatmentPlan.findFirst.mockResolvedValue(null);
    await service.create(createDto, users.therapist);
    expect(prisma.treatmentPlan.create.mock.calls[0][0].data.therapistId).toBe('u-ther');
  });

  it('refuses a second active plan for the same patient and therapist', async () => {
    prisma.treatmentPlan.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(service.create(createDto, users.therapist)).rejects.toThrow(ConflictException);
  });

  it("stops a therapist from editing a colleague's plan", async () => {
    await expect(service.update('plan1', { goals: 'New goals' }, users.otherTherapist)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('lets an admin edit any plan', async () => {
    await expect(service.update('plan1', { goals: 'New goals' }, users.admin)).resolves.toBeDefined();
  });

  it('stamps an end date when a plan is completed', async () => {
    const result = await service.update('plan1', { status: PlanStatus.COMPLETED }, users.therapist);
    expect(result.endDate).toBeInstanceOf(Date);
  });

  it('does not reopen a closed plan', async () => {
    prisma.treatmentPlan.findUnique.mockResolvedValue({ ...plan, status: PlanStatus.COMPLETED });
    await expect(service.update('plan1', { status: PlanStatus.ACTIVE }, users.therapist)).rejects.toThrow(
      ConflictException,
    );
  });

  it('does not add exercises to a closed plan', async () => {
    prisma.treatmentPlan.findUnique.mockResolvedValue({ ...plan, status: PlanStatus.DISCONTINUED });
    await expect(
      service.addExercise('plan1', { name: 'Bridges', sets: 3, reps: 10, frequency: 'Daily' }, users.therapist),
    ).rejects.toThrow(/closed/);
  });

  it('rejects a note linked to another patient’s appointment', async () => {
    prisma.appointment.findUnique.mockResolvedValue({ patientId: 'someone-else' });
    await expect(
      service.addNote('plan1', { painScore: 3, notes: 'ok', appointmentId: 'a9' }, users.therapist),
    ).rejects.toThrow(/same patient/);
  });

  it('gives receptionists a summary without clinical fields', async () => {
    await service.findOne('plan1', users.receptionist);
    const select = prisma.treatmentPlan.findUnique.mock.calls[0][0].select;
    expect(select).toBeDefined();
    expect(select.diagnosis).toBeUndefined();
    expect(select.goals).toBeUndefined();
  });
});
