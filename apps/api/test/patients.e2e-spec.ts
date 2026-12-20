import { bearer, createTestApp, patientPayload, TestContext } from './setup';

describe('Patients (e2e)', () => {
  let ctx: TestContext;
  let patientId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.app.close());

  it('lets a receptionist register a patient', async () => {
    const res = await ctx
      .http()
      .post('/api/v1/patients')
      .set(bearer(ctx.tokens.receptionist))
      .send(patientPayload)
      .expect(201);
    patientId = res.body.id;
  });

  it('validates input', async () => {
    const res = await ctx
      .http()
      .post('/api/v1/patients')
      .set(bearer(ctx.tokens.admin))
      .send({ ...patientPayload, gender: 'X', unknownField: 1 })
      .expect(400);
    expect(JSON.stringify(res.body.message)).toMatch(/gender|unknownField/);
  });

  it('stops therapists from registering patients', () =>
    ctx.http().post('/api/v1/patients').set(bearer(ctx.tokens.therapist)).send(patientPayload).expect(403));

  it('searches and paginates', async () => {
    const res = await ctx
      .http()
      .get('/api/v1/patients?search=patie&page=1&limit=5')
      .set(bearer(ctx.tokens.therapist))
      .expect(200);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 5, total: 1 });
    expect(res.body.data[0].id).toBe(patientId);
  });

  it('enforces field-level permissions on update', async () => {
    await ctx
      .http()
      .patch(`/api/v1/patients/${patientId}`)
      .set(bearer(ctx.tokens.therapist))
      .send({ medicalHistory: 'Hypertension' })
      .expect(200);
    await ctx
      .http()
      .patch(`/api/v1/patients/${patientId}`)
      .set(bearer(ctx.tokens.therapist))
      .send({ phone: '000000' })
      .expect(403);
    await ctx
      .http()
      .patch(`/api/v1/patients/${patientId}`)
      .set(bearer(ctx.tokens.receptionist))
      .send({ medicalHistory: 'x' })
      .expect(403);
  });

  it('only lets admins delete', async () => {
    await ctx.http().delete(`/api/v1/patients/${patientId}`).set(bearer(ctx.tokens.receptionist)).expect(403);
    await ctx.http().delete(`/api/v1/patients/${patientId}`).set(bearer(ctx.tokens.admin)).expect(204);
    await ctx.http().get(`/api/v1/patients/${patientId}`).set(bearer(ctx.tokens.admin)).expect(404);
  });
});
