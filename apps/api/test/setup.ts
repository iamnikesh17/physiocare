import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';

export const PASSWORD = 'Password123!';

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  tokens: Record<'admin' | 'therapist' | 'therapist2' | 'receptionist', string>;
  ids: Record<'admin' | 'therapist' | 'therapist2' | 'receptionist', string>;
  http: () => ReturnType<typeof request>;
}

/** Boots the real app against the test database with a clean slate and one user per role. */
export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();

  const prisma = app.get(PrismaService);
  await prisma.$executeRawUnsafe(
    'TRUNCATE "SessionNote", "Exercise", "TreatmentPlan", "Appointment", "Patient", "User" CASCADE',
  );

  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const make = (key: string, role: Role) =>
    prisma.user.create({ data: { email: `${key}@test.local`, name: key, role, passwordHash } });

  const created = {
    admin: await make('admin', Role.ADMIN),
    therapist: await make('therapist', Role.THERAPIST),
    therapist2: await make('therapist2', Role.THERAPIST),
    receptionist: await make('receptionist', Role.RECEPTIONIST),
  };

  const http = () => request(app.getHttpServer());
  const login = async (email: string) =>
    (await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(200)).body
      .accessToken as string;

  const keys = Object.keys(created) as (keyof typeof created)[];
  const tokens = {} as TestContext['tokens'];
  const ids = {} as TestContext['ids'];
  for (const k of keys) {
    tokens[k] = await login(created[k].email);
    ids[k] = created[k].id;
  }

  return { app, prisma, tokens, ids, http };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const patientPayload = {
  firstName: 'Test',
  lastName: 'Patient',
  dateOfBirth: '1990-01-15',
  gender: 'FEMALE',
  phone: '+977-9811111111',
};
