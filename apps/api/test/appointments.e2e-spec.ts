import { bearer, createTestApp, patientPayload, TestContext } from './setup';

describe('Appointments (e2e)', () => {
  let ctx: TestContext;
  let patientId: string;
  let otherPatientId: string;
  let appointmentId: string;

  const slot = (start: string, end: string) => ({
    startsAt: `2027-01-10T${start}:00.000Z`,
    endsAt: `2027-01-10T${end}:00.000Z`,
  });

  beforeAll(async () => {
    ctx = await createTestApp();
    const create = async (phone: string) =>
      (
        await ctx
          .http()
          .post('/api/v1/patients')
          .set(bearer(ctx.tokens.admin))
          .send({ ...patientPayload, phone })
      ).body.id as string;
    patientId = await create('111111');
    otherPatientId = await create('222222');
  });
  afterAll(() => ctx.app.close());

  const book = (token: string, body: object) =>
    ctx.http().post('/api/v1/appointments').set(bearer(token)).send(body);

  it('books an appointment', async () => {
    const res = await book(ctx.tokens.receptionist, {
      patientId,
      therapistId: ctx.ids.therapist,
      ...slot('09:00', '09:45'),
    }).expect(201);
    appointmentId = res.body.id;
    expect(res.body.status).toBe('SCHEDULED');
  });

  it('returns 409 for an overlapping slot with the same therapist', async () => {
    const res = await book(ctx.tokens.receptionist, {
      patientId: otherPatientId,
      therapistId: ctx.ids.therapist,
      ...slot('09:30', '10:00'),
    }).expect(409);
    expect(res.body.message).toMatch(/therapist/i);
  });

  it('returns 409 for an overlapping slot for the same patient', () =>
    book(ctx.tokens.receptionist, {
      patientId,
      therapistId: ctx.ids.therapist2,
      ...slot('09:15', '09:30'),
    }).expect(409));

  it('allows back-to-back appointments', () =>
    book(ctx.tokens.receptionist, {
      patientId: otherPatientId,
      therapistId: ctx.ids.therapist,
      ...slot('09:45', '10:30'),
    }).expect(201));

  it('rejects end before start', () =>
    book(ctx.tokens.admin, {
      patientId,
      therapistId: ctx.ids.therapist,
      ...slot('12:00', '11:00'),
    }).expect(400));

  it('stops therapists from booking', () =>
    book(ctx.tokens.therapist, {
      patientId,
      therapistId: ctx.ids.therapist,
      ...slot('14:00', '14:30'),
    }).expect(403));

  it('shows therapists only their own schedule', async () => {
    await book(ctx.tokens.admin, {
      patientId: otherPatientId,
      therapistId: ctx.ids.therapist2,
      ...slot('15:00', '15:30'),
    }).expect(201);
    const res = await ctx
      .http()
      .get(`/api/v1/appointments?therapistId=${ctx.ids.therapist2}`)
      .set(bearer(ctx.tokens.therapist))
      .expect(200);
    expect(res.body.data.every((a: { therapistId: string }) => a.therapistId === ctx.ids.therapist)).toBe(true);
  });

  it('frees the slot after cancellation', async () => {
    await ctx
      .http()
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .set(bearer(ctx.tokens.receptionist))
      .send({ status: 'CANCELLED' })
      .expect(200);
    await book(ctx.tokens.receptionist, {
      patientId,
      therapistId: ctx.ids.therapist,
      ...slot('09:00', '09:30'),
    }).expect(201);
    // Cancelled is final.
    await ctx
      .http()
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .set(bearer(ctx.tokens.admin))
      .send({ status: 'COMPLETED' })
      .expect(409);
  });
});
