import { PartialType } from '@nestjs/swagger';
import { Gender } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreatePatientDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName: string;

  /** ISO date, e.g. 1990-05-21 */
  @IsDateString({ strict: true })
  dateOfBirth: string;

  @IsEnum(Gender)
  gender: Gender;

  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(30)
  phone: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  /** Clinical field: only admins and therapists may write it. */
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  medicalHistory?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  emergencyContact?: string;
}

export class UpdatePatientDto extends PartialType(CreatePatientDto) {}

export class ListPatientsQueryDto extends PaginationQueryDto {
  /** Matches first name, last name, phone or email. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
