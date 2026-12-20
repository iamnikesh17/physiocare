import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { paginate } from '../../common/dto/pagination.dto';
import { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePatientDto, ListPatientsQueryDto, UpdatePatientDto } from './dto/patient.dto';

/** Fields a therapist may change on a patient record. */
const THERAPIST_EDITABLE = new Set<keyof UpdatePatientDto>(['medicalHistory']);

@Injectable()
export class PatientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListPatientsQueryDto) {
    const where: Prisma.PatientWhereInput = query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: 'insensitive' } },
            { lastName: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.patient.findMany({
        where,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.patient.count({ where }),
    ]);
    return paginate(data, total, query);
  }

  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({ where: { id } });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  create(dto: CreatePatientDto, user: AuthUser) {
    this.assertCanWrite(dto, user);
    return this.prisma.patient.create({ data: this.toData(dto) as Prisma.PatientCreateInput });
  }

  async update(id: string, dto: UpdatePatientDto, user: AuthUser) {
    this.assertCanWrite(dto, user);
    await this.findOne(id);
    return this.prisma.patient.update({ where: { id }, data: this.toData(dto) });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.patient.delete({ where: { id } });
  }

  async findAppointments(id: string, user: AuthUser) {
    await this.findOne(id);
    return this.prisma.appointment.findMany({
      where: {
        patientId: id,
        ...(user.role === Role.THERAPIST ? { therapistId: user.id } : {}),
      },
      include: { therapist: { select: { id: true, name: true } } },
      orderBy: { startsAt: 'desc' },
    });
  }

  async findPlans(id: string, user: AuthUser) {
    await this.findOne(id);
    return this.prisma.treatmentPlan.findMany({
      where: { patientId: id },
      select: {
        id: true,
        status: true,
        startDate: true,
        endDate: true,
        therapist: { select: { id: true, name: true } },
        // Receptionists only get a summary, without clinical details.
        ...(user.role === Role.RECEPTIONIST ? {} : { diagnosis: true, goals: true }),
      },
      orderBy: { startDate: 'desc' },
    });
  }

  /**
   * Field-level permissions:
   * - Therapists may only edit medical history.
   * - Receptionists may edit everything except medical history.
   */
  private assertCanWrite(dto: UpdatePatientDto, user: AuthUser): void {
    const fields = Object.keys(dto).filter(
      (k) => dto[k as keyof UpdatePatientDto] !== undefined,
    ) as (keyof UpdatePatientDto)[];

    if (user.role === Role.THERAPIST && fields.some((f) => !THERAPIST_EDITABLE.has(f))) {
      throw new ForbiddenException('Therapists can only update medical history');
    }
    if (user.role === Role.RECEPTIONIST && fields.includes('medicalHistory')) {
      throw new ForbiddenException('Receptionists cannot edit medical history');
    }
  }

  private toData(dto: UpdatePatientDto): Prisma.PatientUpdateInput {
    const { dateOfBirth, ...rest } = dto;
    return { ...rest, ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth) } : {}) };
  }
}
