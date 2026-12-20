import { AppointmentStatus, Gender, PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/** Development seed. All accounts use the password "Password123!". */
async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const upsertUser = (email: string, name: string, role: Role) =>
    prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role, passwordHash },
    });

  await upsertUser('admin@physio.local', 'Alex Admin', Role.ADMIN);
  const therapist = await upsertUser('therapist@physio.local', 'Dr. Tara Thomas', Role.THERAPIST);
  await upsertUser('therapist2@physio.local', 'Dr. Sam Shrestha', Role.THERAPIST);
  await upsertUser('reception@physio.local', 'Riya Reception', Role.RECEPTIONIST);

  if ((await prisma.patient.count()) > 0) {
    console.log('Patients already exist; skipping demo clinical data.');
    return;
  }

  const patient = await prisma.patient.create({
    data: {
      firstName: 'Maya',
      lastName: 'Gurung',
      dateOfBirth: new Date('1988-04-12'),
      gender: Gender.FEMALE,
      phone: '+977-9800000001',
      email: 'maya@example.com',
      medicalHistory: 'Right ACL reconstruction (2026-10). No other conditions.',
      emergencyContact: 'Ram Gurung, +977-9800000002',
    },
  });
  await prisma.patient.create({
    data: {
      firstName: 'John',
      lastName: 'Doe',
      dateOfBirth: new Date('1975-09-30'),
      gender: Gender.MALE,
      phone: '+977-9800000003',
      medicalHistory: 'Chronic lower back pain.',
    },
  });

  const plan = await prisma.treatmentPlan.create({
    data: {
      patientId: patient.id,
      therapistId: therapist.id,
      diagnosis: 'Post-operative rehabilitation, right ACL reconstruction',
      goals: 'Full knee extension, 120° flexion, return to jogging in 16 weeks',
      startDate: new Date('2026-11-01'),
      exercises: {
        create: [
          { name: 'Quad sets', sets: 3, reps: 15, frequency: 'Daily', instructions: 'Hold 5 seconds each.' },
          { name: 'Heel slides', sets: 3, reps: 10, frequency: 'Daily' },
          { name: 'Mini squats', sets: 3, reps: 12, frequency: '3x per week' },
        ],
      },
    },
  });

  // A few completed past sessions with decreasing pain, plus upcoming bookings.
  const day = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const pain = [7, 6, 6, 4, 3];
  for (let i = 0; i < pain.length; i++) {
    const startsAt = new Date(now - (pain.length - i) * 7 * day);
    startsAt.setUTCHours(9, 0, 0, 0);
    const appt = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        therapistId: therapist.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 45 * 60 * 1000),
        status: AppointmentStatus.COMPLETED,
      },
    });
    await prisma.sessionNote.create({
      data: {
        planId: plan.id,
        appointmentId: appt.id,
        createdById: therapist.id,
        painScore: pain[i],
        notes: `Session ${i + 1}: progressed exercises as tolerated.`,
        createdAt: startsAt,
      },
    });
  }

  for (const offsetDays of [0, 2]) {
    const startsAt = new Date(now + offsetDays * day);
    startsAt.setUTCHours(10, 0, 0, 0);
    await prisma.appointment.create({
      data: {
        patientId: patient.id,
        therapistId: therapist.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 45 * 60 * 1000),
      },
    });
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
