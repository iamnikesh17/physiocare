import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/decorators';
import { AuthUser } from '../../common/types/auth-user';
import {
  CreateExerciseDto,
  CreateSessionNoteDto,
  CreateTreatmentPlanDto,
  ListTreatmentPlansQueryDto,
  UpdateExerciseDto,
  UpdateTreatmentPlanDto,
} from './dto/treatment-plan.dto';
import { TreatmentPlansService } from './treatment-plans.service';

/**
 * Write endpoints are limited to admins and therapists here; the service additionally
 * makes sure therapists only change their own plans.
 */
@ApiTags('treatment-plans')
@ApiBearerAuth()
@Controller('treatment-plans')
@Roles(Role.ADMIN, Role.THERAPIST)
export class TreatmentPlansController {
  constructor(private readonly plans: TreatmentPlansService) {}

  /** Receptionists get a summary without clinical details. */
  @Get()
  @Roles(Role.ADMIN, Role.THERAPIST, Role.RECEPTIONIST)
  findAll(@Query() query: ListTreatmentPlansQueryDto, @CurrentUser() user: AuthUser) {
    return this.plans.findAll(query, user);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.THERAPIST, Role.RECEPTIONIST)
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.plans.findOne(id, user);
  }

  @Post()
  create(@Body() dto: CreateTreatmentPlanDto, @CurrentUser() user: AuthUser) {
    return this.plans.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTreatmentPlanDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.plans.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.plans.remove(id);
  }

  // ---- exercises ----

  @Post(':id/exercises')
  addExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateExerciseDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.plans.addExercise(id, dto, user);
  }

  @Patch(':id/exercises/:exerciseId')
  updateExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('exerciseId', ParseUUIDPipe) exerciseId: string,
    @Body() dto: UpdateExerciseDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.plans.updateExercise(id, exerciseId, dto, user);
  }

  @Delete(':id/exercises/:exerciseId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeExercise(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('exerciseId', ParseUUIDPipe) exerciseId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.plans.removeExercise(id, exerciseId, user);
  }

  // ---- session notes ----

  @Get(':id/notes')
  findNotes(@Param('id', ParseUUIDPipe) id: string) {
    return this.plans.findNotes(id);
  }

  @Post(':id/notes')
  addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSessionNoteDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.plans.addNote(id, dto, user);
  }

  @Delete(':id/notes/:noteId')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  removeNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('noteId', ParseUUIDPipe) noteId: string,
  ) {
    return this.plans.removeNote(id, noteId);
  }
}
