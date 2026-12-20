import { bearer, createTestApp, patientPayload, TestContext } from './setup';

describe('Treatment plans (e2e)', () => {
  let ctx: TestContext;
  let patientId: string;
  let planId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    patientId = (
      await ctx.http().post('/api/v1/patients').set(bearer(ctx.tokens.admin)).send(patientPayload)
    ).body.id;
  });
  afterAll(() => ctx.app.close());

  const planBody = () => ({
    patientId,
    diagnosis: 'Rotator cuff tendinopathy',
    goals: 'Overhead reach without pain',
    startDate: '2027-01-01',
  });

  it('stops receptionists from creating plans', () =>
    ctx.http().post('/api/v1/treatment-plans').set(bearer(ctx.tokens.receptionist)).send(planBody()).expect(403));

  it('lets a therapist create a plan for themselves', async () => {
    const res = await ctx
      .http()
      .post('/api/v1/treatment-plans')
      .set(bearer(ctx.tokens.therapist))
      .send(planBody())
      .expect(201);
    planId = res.body.id;
    expect(res.body.therapistId).toBe(ctx.ids.therapist);
  });

  it('allows only one active plan per patient and therapist', () =>
    ctx.http().post('/api/v1/treatment-plans').set(bearer(ctx.tokens.therapist)).send(planBody()).expect(409));

  it('manages exercises and notes', async () => {
    await ctx
      .http()
      .post(`/api/v1/treatment-plans/${planId}/exercises`)
      .set(bearer(ctx.tokens.therapist))
      .send({ name: 'External rotation with band', sets: 3, reps: 12, frequency: 'Daily' })
      .expect(201);
    await ctx
      .http()
      .post(`/api/v1/treatment-plans/${planId}/notes`)
      .set(bearer(ctx.tokens.therapist))
      .send({ painScore: 6, notes: 'Initial assessment' })
      .expect(201);
    await ctx
      .http()
      .post(`/api/v1/treatment-plans/${planId}/notes`)
      .set(bearer(ctx.tokens.therapist))
      .send({ painScore: 11, notes: 'Out of range' })
      .expect(400);

    const res = await ctx.http().get(`/api/v1/treatment-plans/${planId}`).set(bearer(ctx.tokens.therapist)).expect(200);
    expect(res.body.exercises).toHaveLength(1);
    expect(res.body.notes).toHaveLength(1);
  });

  it("stops another therapist from changing the plan, but lets them read it", async () => {
    await ctx
      .http()
      .patch(`/api/v1/treatment-plans/${planId}`)
      .set(bearer(ctx.tokens.therapist2))
      .send({ goals: 'Hijacked' })
      .expect(403);
    await ctx.http().get(`/api/v1/treatment-plans/${planId}`).set(bearer(ctx.tokens.therapist2)).expect(200);
  });

  it('gives receptionists a summary only, and no notes', async () => {
    const res = await ctx
      .http()
      .get(`/api/v1/treatment-plans/${planId}`)
      .set(bearer(ctx.tokens.receptionist))
      .expect(200);
    expect(res.body.status).toBe('ACTIVE');
    expect(res.body.diagnosis).toBeUndefined();
    expect(res.body.notes).toBeUndefined();
    await ctx.http().get(`/api/v1/treatment-plans/${planId}/notes`).set(bearer(ctx.tokens.receptionist)).expect(403);
  });

  it('records a session note when the therapist completes an appointment', async () => {
    const appt = await ctx
      .http()
      .post('/api/v1/appointments')
      .set(bearer(ctx.tokens.receptionist))
      .send({
        patientId,
        therapistId: ctx.ids.therapist,
        startsAt: '2027-01-05T09:00:00.000Z',
        endsAt: '2027-01-05T09:45:00.000Z',
      })
      .expect(201);
    await ctx
      .http()
      .patch(`/api/v1/appointments/${appt.body.id}/status`)
      .set(bearer(ctx.tokens.therapist))
      .send({ status: 'COMPLETED', sessionNote: { painScore: 4, notes: 'Improving' } })
      .expect(200);

    const notes = await ctx
      .http()
      .get(`/api/v1/treatment-plans/${planId}/notes`)
      .set(bearer(ctx.tokens.therapist))
      .expect(200);
    expect(notes.body.map((n: { painScore: number }) => n.painScore)).toEqual([6, 4]);
  });

  it('closes a plan and then blocks changes', async () => {
    const res = await ctx
      .http()
      .patch(`/api/v1/treatment-plans/${planId}`)
      .set(bearer(ctx.tokens.therapist))
      .send({ status: 'COMPLETED' })
      .expect(200);
    expect(res.body.endDate).toBeTruthy();
    await ctx
      .http()
      .post(`/api/v1/treatment-plans/${planId}/exercises`)
      .set(bearer(ctx.tokens.therapist))
      .send({ name: 'Late exercise', sets: 1, reps: 1, frequency: 'Daily' })
      .expect(409);
    // A new active plan is now allowed.
    await ctx.http().post('/api/v1/treatment-plans').set(bearer(ctx.tokens.therapist)).send(planBody()).expect(201);
  });
});
