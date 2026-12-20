import { bearer, createTestApp, PASSWORD, TestContext } from './setup';

describe('Auth & users (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.app.close());

  it('rejects a wrong password', () =>
    ctx.http().post('/api/v1/auth/login').send({ email: 'admin@test.local', password: 'nope' }).expect(401));

  it('returns tokens and the user on login, without the password hash', async () => {
    const res = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ email: 'ADMIN@test.local', password: PASSWORD })
      .expect(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
    expect(res.body.user).toMatchObject({ email: 'admin@test.local', role: 'ADMIN' });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('requires a token for protected routes', () => ctx.http().get('/api/v1/patients').expect(401));

  it('returns the current user from /auth/me', async () => {
    const res = await ctx.http().get('/api/v1/auth/me').set(bearer(ctx.tokens.therapist)).expect(200);
    expect(res.body).toMatchObject({ id: ctx.ids.therapist, role: 'THERAPIST' });
  });

  it('issues new tokens from a refresh token', async () => {
    const login = await ctx
      .http()
      .post('/api/v1/auth/login')
      .send({ email: 'therapist@test.local', password: PASSWORD });
    const res = await ctx
      .http()
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login.body.refreshToken })
      .expect(200);
    expect(res.body.accessToken).toBeDefined();
  });

  it('does not accept an access token as a refresh token', async () => {
    await ctx.http().post('/api/v1/auth/refresh').send({ refreshToken: ctx.tokens.admin }).expect(401);
  });

  it('only lets admins manage users', async () => {
    await ctx.http().get('/api/v1/users').set(bearer(ctx.tokens.receptionist)).expect(403);
    const res = await ctx
      .http()
      .post('/api/v1/users')
      .set(bearer(ctx.tokens.admin))
      .send({ email: 'new@test.local', password: 'Password123!', name: 'New Therapist', role: 'THERAPIST' })
      .expect(201);
    expect(res.body.passwordHash).toBeUndefined();
  });

  it('lists therapists for every role', async () => {
    const res = await ctx.http().get('/api/v1/users/therapists').set(bearer(ctx.tokens.receptionist)).expect(200);
    expect(res.body.map((t: { id: string }) => t.id)).toEqual(
      expect.arrayContaining([ctx.ids.therapist, ctx.ids.therapist2]),
    );
  });

  it('blocks a deactivated user immediately', async () => {
    await ctx.http().delete(`/api/v1/users/${ctx.ids.therapist2}`).set(bearer(ctx.tokens.admin)).expect(200);
    await ctx.http().get('/api/v1/auth/me').set(bearer(ctx.tokens.therapist2)).expect(401);
  });
});
