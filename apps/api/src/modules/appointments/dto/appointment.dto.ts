import { AppointmentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class CreateAppointmentDto {
  @IsUUID()
  patientId: string;

  @IsUUID()
  therapistId: string;

  /** ISO 8601 date-time, e.g. 2026-12-21T09:00:00.000Z */
  @IsDateString()
  startsAt: string;

  @IsDateString()
  endsAt: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

/** Rescheduling / reassigning. Status changes go through the status endpoint. */
export class UpdateAppointmentDto {
  @IsOptional()
  @IsUUID()
  therapistId?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class SessionNoteInputDto {
  @IsInt()
  @Min(0)
  @Max(10)
  painScore: number;

  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  notes: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  progress?: string;
}

export class UpdateAppointmentStatusDto {
  @IsEnum(AppointmentStatus)
  status: AppointmentStatus;

  /**
   * Only with status COMPLETED: records a session note on the patient's
   * active treatment plan with this appointment's therapist.
   */
  @IsOptional()
  @ValidateNested()
  @Type(() => SessionNoteInputDto)
  sessionNote?: SessionNoteInputDto;
}

export class ListAppointmentsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  therapistId?: string;

  @IsOptional()
  @IsUUID()
  patientId?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsEnum(AppointmentStatus)
  status?: AppointmentStatus;
}
