import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppointmentStatus, PlanStatus, Prisma, Role } from '@prisma/client';
import { paginate } from '../../common/dto/pagination.dto';
import { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../prisma/prisma.service';
import { canTransition, validateTimeRange } from './appointment.rules';
import {
  CreateAppointmentDto,
  ListAppointmentsQueryDto,
  UpdateAppointmentDto,
  UpdateAppointmentStatusDto,
} from './dto/appointment.dto';

type Tx = Prisma.TransactionClient;

const appointmentInclude = {
  patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
  therapist: { select: { id: true, name: true } },
  sessionNote: { select: { id: true, painScore: true } },
} satisfies Prisma.AppointmentInclude;

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListAppointmentsQueryDto, user: AuthUser) {
    const where: Prisma.AppointmentWhereInput = {
      // Therapists only ever see their own schedule.
      therapistId: user.role === Role.THERAPIST ? user.id : query.therapistId,
      patientId: query.patientId,
      status: query.status,
      startsAt: {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lt: new Date(query.to) } : {}),
      },
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.appointment.findMany({
        where,
        include: appointmentInclude,
        orderBy: { startsAt: 'asc' },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.appointment.count({ where }),
    ]);
    return paginate(data, total, query);
  }

  async findOne(id: string, user: AuthUser) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: appointmentInclude,
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    this.assertCanView(appointment.therapistId, user);
    return appointment;
  }

  async create(dto: CreateAppointmentDto) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    this.assertValidRange(startsAt, endsAt);

    return this.serializable(async (tx) => {
      await this.assertPatientExists(tx, dto.patientId);
      await this.assertActiveTherapist(tx, dto.therapistId);
      await this.assertNoOverlap(tx, {
        therapistId: dto.therapistId,
        patientId: dto.patientId,
        startsAt,
        endsAt,
      });
      return tx.appointment.create({
        data: {
          patientId: dto.patientId,
          therapistId: dto.therapistId,
          startsAt,
          endsAt,
          notes: dto.notes,
        },
        include: appointmentInclude,
      });
    });
  }

  async update(id: string, dto: UpdateAppointmentDto) {
    return this.serializable(async (tx) => {
      const existing = await tx.appointment.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Appointment not found');
      if (existing.status !== AppointmentStatus.SCHEDULED) {
        throw new ConflictException('Only scheduled appointments can be changed');
      }

      const therapistId = dto.therapistId ?? existing.therapistId;
      const startsAt = dto.startsAt ? new Date(dto.startsAt) : existing.startsAt;
      const endsAt = dto.endsAt ? new Date(dto.endsAt) : existing.endsAt;
      this.assertValidRange(startsAt, endsAt);

      if (dto.therapistId) await this.assertActiveTherapist(tx, dto.therapistId);
      await this.assertNoOverlap(tx, {
        therapistId,
        patientId: existing.patientId,
        startsAt,
        endsAt,
        excludeId: id,
      });

      return tx.appointment.update({
        where: { id },
        data: { therapistId, startsAt, endsAt, notes: dto.notes },
        include: appointmentInclude,
      });
    });
  }

  async updateStatus(id: string, dto: UpdateAppointmentStatusDto, user: AuthUser) {
    if (dto.sessionNote && dto.status !== AppointmentStatus.COMPLETED) {
      throw new BadRequestException('A session note can only be added when completing an appointment');
    }
    if (dto.sessionNote && user.role === Role.RECEPTIONIST) {
      throw new ForbiddenException('Receptionists cannot write clinical session notes');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.appointment.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Appointment not found');
      this.assertCanView(existing.therapistId, user);

      if (!canTransition(existing.status, dto.status)) {
        throw new ConflictException(
          `Cannot change status from ${existing.status} to ${dto.status}`,
        );
      }

      if (dto.sessionNote) {
        const plan = await tx.treatmentPlan.findFirst({
          where: {
            patientId: existing.patientId,
            therapistId: existing.therapistId,
            status: PlanStatus.ACTIVE,
          },
        });
        if (!plan) {
          throw new BadRequestException(
            'The patient has no active treatment plan with this therapist to attach the note to',
          );
        }
        await tx.sessionNote.create({
          data: {
            planId: plan.id,
            appointmentId: existing.id,
            createdById: user.id,
            painScore: dto.sessionNote.painScore,
            notes: dto.sessionNote.notes,
            progress: dto.sessionNote.progress,
          },
        });
      }

      return tx.appointment.update({
        where: { id },
        data: { status: dto.status },
        include: appointmentInclude,
      });
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.appointment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Appointment not found');
    await this.prisma.appointment.delete({ where: { id } });
  }

  // ---- helpers -------------------------------------------------------------

  /**
   * Overlap check + write must be atomic, or two concurrent bookings could
   * both pass the check. Serializable isolation makes Postgres reject one of them
   * (P2034, mapped to 409 by the exception filter).
   */
  private serializable<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  }

  private assertValidRange(startsAt: Date, endsAt: Date): void {
    const error = validateTimeRange(startsAt, endsAt);
    if (error) throw new BadRequestException(error);
  }

  private assertCanView(therapistId: string, user: AuthUser): void {
    if (user.role === Role.THERAPIST && therapistId !== user.id) {
      throw new ForbiddenException('You can only access your own appointments');
    }
  }

  private async assertPatientExists(tx: Tx, patientId: string): Promise<void> {
    const patient = await tx.patient.findUnique({ where: { id: patientId }, select: { id: true } });
    if (!patient) throw new BadRequestException('Patient does not exist');
  }

  private async assertActiveTherapist(tx: Tx, therapistId: string): Promise<void> {
    const therapist = await tx.user.findUnique({
      where: { id: therapistId },
      select: { role: true, isActive: true },
    });
    if (!therapist || therapist.role !== Role.THERAPIST || !therapist.isActive) {
      throw new BadRequestException('therapistId must be an active therapist');
    }
  }

  private async assertNoOverlap(
    tx: Tx,
    args: { therapistId: string; patientId: string; startsAt: Date; endsAt: Date; excludeId?: string },
  ): Promise<void> {
    const clash = await tx.appointment.findFirst({
      where: {
        id: args.excludeId ? { not: args.excludeId } : undefined,
        status: { not: AppointmentStatus.CANCELLED },
        // Half-open interval overlap: existing.start < new.end AND existing.end > new.start
        startsAt: { lt: args.endsAt },
        endsAt: { gt: args.startsAt },
        OR: [{ therapistId: args.therapistId }, { patientId: args.patientId }],
      },
      select: { therapistId: true, startsAt: true, endsAt: true },
    });

    if (clash) {
      const who = clash.therapistId === args.therapistId ? 'The therapist' : 'The patient';
      throw new ConflictException(
        `${who} already has an appointment from ${clash.startsAt.toISOString()} to ${clash.endsAt.toISOString()}`,
      );
    }
  }
}
