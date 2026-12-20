import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PlanStatus, Prisma, Role, TreatmentPlan } from '@prisma/client';
import { paginate } from '../../common/dto/pagination.dto';
import { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateExerciseDto,
  CreateSessionNoteDto,
  CreateTreatmentPlanDto,
  ListTreatmentPlansQueryDto,
  UpdateExerciseDto,
  UpdateTreatmentPlanDto,
} from './dto/treatment-plan.dto';
import { canTransitionPlan, validatePlanDates } from './treatment-plan.rules';

const personSelect = {
  patient: { select: { id: true, firstName: true, lastName: true } },
  therapist: { select: { id: true, name: true } },
} as const;

/** What receptionists may see: scheduling-relevant fields only, no clinical content. */
const summarySelect = {
  id: true,
  patientId: true,
  therapistId: true,
  status: true,
  startDate: true,
  endDate: true,
  ...personSelect,
} satisfies Prisma.TreatmentPlanSelect;

@Injectable()
export class TreatmentPlansService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Admins and therapists see full plans (therapists can read colleagues' plans
   * for continuity of care, but only change their own). Receptionists get a summary.
   */
  async findAll(query: ListTreatmentPlansQueryDto, user: AuthUser) {
    const where: Prisma.TreatmentPlanWhereInput = {
      patientId: query.patientId,
      therapistId: query.therapistId,
      status: query.status,
    };
    const select: Prisma.TreatmentPlanSelect =
      user.role === Role.RECEPTIONIST
        ? summarySelect
        : { ...summarySelect, diagnosis: true, goals: true, _count: { select: { exercises: true, notes: true } } };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.treatmentPlan.findMany({
        where,
        select,
        orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.treatmentPlan.count({ where }),
    ]);
    return paginate(data, total, query);
  }

  async findOne(id: string, user: AuthUser) {
    if (user.role === Role.RECEPTIONIST) {
      const plan = await this.prisma.treatmentPlan.findUnique({ where: { id }, select: summarySelect });
      if (!plan) throw new NotFoundException('Treatment plan not found');
      return plan;
    }
    const plan = await this.prisma.treatmentPlan.findUnique({
      where: { id },
      include: {
        ...personSelect,
        exercises: { orderBy: { createdAt: 'asc' } },
        notes: {
          orderBy: { createdAt: 'asc' },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });
    if (!plan) throw new NotFoundException('Treatment plan not found');
    return plan;
  }

  async create(dto: CreateTreatmentPlanDto, user: AuthUser) {
    const therapistId = user.role === Role.THERAPIST ? user.id : dto.therapistId;
    if (!therapistId) throw new BadRequestException('therapistId is required');

    const startDate = new Date(dto.startDate);
    const endDate = dto.endDate ? new Date(dto.endDate) : null;
    this.assertDates(startDate, endDate);

    return this.prisma.$transaction(
      async (tx) => {
        const patient = await tx.patient.findUnique({ where: { id: dto.patientId }, select: { id: true } });
        if (!patient) throw new BadRequestException('Patient does not exist');

        const therapist = await tx.user.findUnique({ where: { id: therapistId } });
        if (!therapist || therapist.role !== Role.THERAPIST || !therapist.isActive) {
          throw new BadRequestException('therapistId must be an active therapist');
        }

        // Business rule: one active plan per patient per therapist.
        const active = await tx.treatmentPlan.findFirst({
          where: { patientId: dto.patientId, therapistId, status: PlanStatus.ACTIVE },
          select: { id: true },
        });
        if (active) {
          throw new ConflictException(
            'This patient already has an active plan with this therapist. Complete or discontinue it first.',
          );
        }

        return tx.treatmentPlan.create({
          data: {
            patientId: dto.patientId,
            therapistId,
            diagnosis: dto.diagnosis,
            goals: dto.goals,
            startDate,
            endDate,
          },
          include: personSelect,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async update(id: string, dto: UpdateTreatmentPlanDto, user: AuthUser) {
    const plan = await this.getWritablePlan(id, user);

    if (dto.status && !canTransitionPlan(plan.status, dto.status)) {
      throw new ConflictException(`Cannot change plan status from ${plan.status} to ${dto.status}`);
    }
    if (plan.status !== PlanStatus.ACTIVE && this.hasContentChanges(dto)) {
      throw new ConflictException('Closed plans cannot be edited');
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : plan.startDate;
    let endDate = dto.endDate ? new Date(dto.endDate) : plan.endDate;
    // Closing a plan without an end date stamps today's date (never earlier than the start date).
    if (dto.status && dto.status !== PlanStatus.ACTIVE && !endDate) {
      const today = startOfToday();
      endDate = today < startDate ? startDate : today;
    }
    this.assertDates(startDate, endDate);

    return this.prisma.treatmentPlan.update({
      where: { id },
      data: { diagnosis: dto.diagnosis, goals: dto.goals, status: dto.status, startDate, endDate },
      include: personSelect,
    });
  }

  async remove(id: string) {
    await this.prisma.treatmentPlan.delete({ where: { id } });
  }

  // ---- exercises -----------------------------------------------------------

  async addExercise(planId: string, dto: CreateExerciseDto, user: AuthUser) {
    await this.getWritablePlan(planId, user, { requireActive: true });
    return this.prisma.exercise.create({ data: { ...dto, planId } });
  }

  async updateExercise(planId: string, exerciseId: string, dto: UpdateExerciseDto, user: AuthUser) {
    await this.getWritablePlan(planId, user, { requireActive: true });
    await this.assertExerciseInPlan(planId, exerciseId);
    return this.prisma.exercise.update({ where: { id: exerciseId }, data: dto });
  }

  async removeExercise(planId: string, exerciseId: string, user: AuthUser) {
    await this.getWritablePlan(planId, user, { requireActive: true });
    await this.assertExerciseInPlan(planId, exerciseId);
    await this.prisma.exercise.delete({ where: { id: exerciseId } });
  }

  // ---- session notes -------------------------------------------------------

  async findNotes(planId: string) {
    const plan = await this.prisma.treatmentPlan.findUnique({ where: { id: planId }, select: { id: true } });
    if (!plan) throw new NotFoundException('Treatment plan not found');
    return this.prisma.sessionNote.findMany({
      where: { planId },
      include: { createdBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addNote(planId: string, dto: CreateSessionNoteDto, user: AuthUser) {
    const plan = await this.getWritablePlan(planId, user, { requireActive: true });

    if (dto.appointmentId) {
      const appointment = await this.prisma.appointment.findUnique({
        where: { id: dto.appointmentId },
        select: { patientId: true },
      });
      if (!appointment || appointment.patientId !== plan.patientId) {
        throw new BadRequestException('appointmentId must be an appointment of the same patient');
      }
    }

    return this.prisma.sessionNote.create({
      data: { ...dto, planId, createdById: user.id },
      include: { createdBy: { select: { id: true, name: true } } },
    });
  }

  async removeNote(planId: string, noteId: string) {
    const note = await this.prisma.sessionNote.findUnique({ where: { id: noteId }, select: { planId: true } });
    if (!note || note.planId !== planId) throw new NotFoundException('Session note not found');
    await this.prisma.sessionNote.delete({ where: { id: noteId } });
  }

  // ---- helpers -------------------------------------------------------------

  /** Loads a plan and checks the user may change it: admins any plan, therapists only their own. */
  private async getWritablePlan(
    id: string,
    user: AuthUser,
    opts: { requireActive?: boolean } = {},
  ): Promise<TreatmentPlan> {
    const plan = await this.prisma.treatmentPlan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Treatment plan not found');
    if (user.role === Role.THERAPIST && plan.therapistId !== user.id) {
      throw new ForbiddenException("You can only change your own patients' treatment plans");
    }
    if (opts.requireActive && plan.status !== PlanStatus.ACTIVE) {
      throw new ConflictException('This plan is closed');
    }
    return plan;
  }

  private async assertExerciseInPlan(planId: string, exerciseId: string): Promise<void> {
    const exercise = await this.prisma.exercise.findUnique({ where: { id: exerciseId }, select: { planId: true } });
    if (!exercise || exercise.planId !== planId) throw new NotFoundException('Exercise not found');
  }

  private assertDates(startDate: Date, endDate: Date | null): void {
    const error = validatePlanDates(startDate, endDate);
    if (error) throw new BadRequestException(error);
  }

  private hasContentChanges(dto: UpdateTreatmentPlanDto): boolean {
    return [dto.diagnosis, dto.goals, dto.startDate, dto.endDate].some((v) => v !== undefined);
  }
}

function startOfToday(): Date {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
