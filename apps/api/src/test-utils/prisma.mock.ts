import { Role } from '@prisma/client';
import { AuthUser } from '../common/types/auth-user';
import { PrismaService } from '../prisma/prisma.service';

type MockModel = Record<'findUnique' | 'findFirst' | 'findMany' | 'count' | 'create' | 'update' | 'delete', jest.Mock>;

const model = (): MockModel => ({
  findUnique: jest.fn(),
  findFirst: jest.fn(),
  findMany: jest.fn(),
  count: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
});

export type PrismaMock = {
  user: MockModel;
  patient: MockModel;
  appointment: MockModel;
  treatmentPlan: MockModel;
  exercise: MockModel;
  sessionNote: MockModel;
  $transaction: jest.Mock;
};

/** A PrismaService stand-in whose interactive transactions run against the same mock. */
export function createPrismaMock(): PrismaMock & PrismaService {
  const mock: PrismaMock = {
    user: model(),
    patient: model(),
    appointment: model(),
    treatmentPlan: model(),
    exercise: model(),
    sessionNote: model(),
    $transaction: jest.fn(),
  };
  mock.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? arg(mock) : Promise.all(arg as Promise<unknown>[]),
  );
  return mock as unknown as PrismaMock & PrismaService;
}

export const users: Record<'admin' | 'therapist' | 'otherTherapist' | 'receptionist', AuthUser> = {
  admin: { id: 'u-admin', email: 'a@x.io', name: 'Admin', role: Role.ADMIN },
  therapist: { id: 'u-ther', email: 't@x.io', name: 'Ther', role: Role.THERAPIST },
  otherTherapist: { id: 'u-ther2', email: 't2@x.io', name: 'Ther 2', role: Role.THERAPIST },
  receptionist: { id: 'u-rec', email: 'r@x.io', name: 'Rec', role: Role.RECEPTIONIST },
};
