import { ForbiddenException } from '@nestjs/common';
import { createPrismaMock, users } from '../../test-utils/prisma.mock';
import { PatientsService } from './patients.service';

describe('PatientsService field permissions', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: PatientsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new PatientsService(prisma);
    prisma.patient.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.patient.update.mockResolvedValue({ id: 'p1' });
  });

  it('lets a therapist update medical history', async () => {
    await expect(service.update('p1', { medicalHistory: 'Asthma' }, users.therapist)).resolves.toBeDefined();
  });

  it('stops a therapist from changing demographics', async () => {
    await expect(service.update('p1', { phone: '12345' }, users.therapist)).rejects.toThrow(ForbiddenException);
  });

  it('stops a receptionist from changing medical history', async () => {
    await expect(
      service.update('p1', { medicalHistory: 'x' }, users.receptionist),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets a receptionist change contact details', async () => {
    await expect(service.update('p1', { phone: '12345' }, users.receptionist)).resolves.toBeDefined();
  });

  it('lets an admin change anything', async () => {
    await expect(
      service.update('p1', { phone: '12345', medicalHistory: 'x' }, users.admin),
    ).resolves.toBeDefined();
  });
});
