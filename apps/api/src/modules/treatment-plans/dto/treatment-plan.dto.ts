import { PartialType } from '@nestjs/swagger';
import { PlanStatus } from '@prisma/client';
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
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export class CreateTreatmentPlanDto {
  @IsUUID()
  patientId: string;

  /** Required for admins. Therapists always create plans for themselves; this is ignored for them. */
  @IsOptional()
  @IsUUID()
  therapistId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  diagnosis: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  goals: string;

  @IsDateString({ strict: true })
  startDate: string;

  @IsOptional()
  @IsDateString({ strict: true })
  endDate?: string;
}

export class UpdateTreatmentPlanDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(1000)
  diagnosis?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  goals?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  startDate?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  endDate?: string;

  @IsOptional()
  @IsEnum(PlanStatus)
  status?: PlanStatus;
}

export class ListTreatmentPlansQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  patientId?: string;

  @IsOptional()
  @IsUUID()
  therapistId?: string;

  @IsOptional()
  @IsEnum(PlanStatus)
  status?: PlanStatus;
}

export class CreateExerciseDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  sets: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  reps: number;

  /** e.g. "Daily", "3x per week" */
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  frequency: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  instructions?: string;
}

export class UpdateExerciseDto extends PartialType(CreateExerciseDto) {}

export class CreateSessionNoteDto {
  @Type(() => Number)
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

  /** Optional link to the appointment this note documents (must be the same patient). */
  @IsOptional()
  @IsUUID()
  appointmentId?: string;
}
