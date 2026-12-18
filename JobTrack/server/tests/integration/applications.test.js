const request = require('supertest');
const createApp = require('../../src/app');
const { connectTestDB, clearDatabase, closeTestDB } = require('../helpers/db');

const app = createApp();

beforeAll(connectTestDB);
afterEach(clearDatabase);
afterAll(closeTestDB);

async function signUp(email = 'a@example.com') {
  const res = await request(app).post('/api/auth/register').send({ name: 'Test User', email, password: 'Passw0rd1' });
  return res.body.token;
}
const authed = (token) => ({ Authorization: `Bearer ${token}` });
const create = (token, body) => request(app).post('/api/applications').set(authed(token)).send(body);

describe('authentication guard', () => {
  it.each([
    ['get', '/api/applications'],
    ['post', '/api/applications'],
    ['get', '/api/applications/stats'],
    ['patch', '/api/applications/507f1f77bcf86cd799439011'],
    ['delete', '/api/applications/507f1f77bcf86cd799439011'],
  ])('%s %s requires a token', async (method, url) => {
    expect((await request(app)[method](url)).status).toBe(401);
  });
});

describe('POST /api/applications', () => {
  it('creates an application owned by the caller with defaults', async () => {
    const token = await signUp();
    const res = await create(token, { company: 'Acme', role: 'Dev' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ company: 'Acme', role: 'Dev', status: 'applied' });
    expect(res.body.data.appliedDate).toBeDefined();
  });

  it('ignores a client-supplied `user` field', async () => {
    const token = await signUp();
    const other = await signUp('b@example.com');
    const meB = await request(app).get('/api/auth/me').set(authed(other));
    const res = await create(token, { company: 'Acme', role: 'Dev', user: meB.body.user._id });
    expect(res.body.data.user).not.toBe(meB.body.user._id);
  });

  it('returns 400 with field errors for invalid input', async () => {
    const token = await signUp();
    const res = await create(token, { company: '', status: 'hired', jobUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(['company', 'role', 'status', 'jobUrl']));
  });
});

describe('GET /api/applications', () => {
  let token;
  beforeEach(async () => {
    token = await signUp();
    await create(token, { company: 'Acme', role: 'Python Engineer', status: 'applied' });
    await create(token, { company: 'Globex', role: 'MERN Developer', status: 'interview' });
    await create(token, { company: 'Initech', role: 'Backend Intern', status: 'applied' });
  });

  it('lists only the caller\'s applications, newest first, with pagination', async () => {
    const other = await signUp('b@example.com');
    await create(other, { company: 'Secret', role: 'Spy' });

    const res = await request(app).get('/api/applications').set(authed(token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((a) => a.company)).toEqual(['Initech', 'Globex', 'Acme']);
    expect(res.body.pagination).toEqual({ page: 1, limit: 10, total: 3, pages: 1 });
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/applications?status=applied').set(authed(token));
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.every((a) => a.status === 'applied')).toBe(true);
  });

  it('searches company and role case-insensitively and treats input literally', async () => {
    const byRole = await request(app).get('/api/applications?search=mern').set(authed(token));
    expect(byRole.body.data.map((a) => a.company)).toEqual(['Globex']);

    const regexChars = await request(app).get('/api/applications?search=.*').set(authed(token));
    expect(regexChars.status).toBe(200);
    expect(regexChars.body.data).toHaveLength(0);
  });

  it('sorts by company and paginates', async () => {
    const res = await request(app).get('/api/applications?sort=company&limit=2&page=2').set(authed(token));
    expect(res.body.data.map((a) => a.company)).toEqual(['Initech']);
    expect(res.body.pagination).toEqual({ page: 2, limit: 2, total: 3, pages: 2 });
  });

  it('rejects invalid query params with 400', async () => {
    expect((await request(app).get('/api/applications?status=bogus').set(authed(token))).status).toBe(400);
    expect((await request(app).get('/api/applications?limit=999').set(authed(token))).status).toBe(400);
  });
});

describe('GET /api/applications/stats', () => {
  it('returns zero-filled counts per status plus total', async () => {
    const token = await signUp();
    expect((await request(app).get('/api/applications/stats').set(authed(token))).body).toEqual({
      total: 0,
      byStatus: { wishlist: 0, applied: 0, interview: 0, offer: 0, rejected: 0 },
      followUpsDue: 0,
    });

    await create(token, { company: 'A', role: 'R', status: 'applied', followUpDate: '2020-01-01' });
    await create(token, { company: 'B', role: 'R', status: 'applied' });
    await create(token, { company: 'C', role: 'R', status: 'offer', followUpDate: '2020-01-01' });

    const res = await request(app).get('/api/applications/stats').set(authed(token));
    expect(res.body.total).toBe(3);
    expect(res.body.byStatus).toMatchObject({ applied: 2, offer: 1, rejected: 0 });
    expect(res.body.followUpsDue).toBe(1); // offers do not need follow-up
  });

  it('does not count other users\' applications', async () => {
    const a = await signUp();
    const b = await signUp('b@example.com');
    await create(b, { company: 'X', role: 'Y' });
    expect((await request(app).get('/api/applications/stats').set(authed(a))).body.total).toBe(0);
  });
});

describe('GET / PATCH / DELETE /api/applications/:id', () => {
  let token;
  let id;
  beforeEach(async () => {
    token = await signUp();
    id = (await create(token, { company: 'Acme', role: 'Dev', notes: 'hello' })).body.data._id;
  });

  it('gets one', async () => {
    const res = await request(app).get(`/api/applications/${id}`).set(authed(token));
    expect(res.status).toBe(200);
    expect(res.body.data.company).toBe('Acme');
  });

  it('updates status and clears followUpDate with null', async () => {
    await request(app).patch(`/api/applications/${id}`).set(authed(token)).send({ followUpDate: '2030-01-01' });
    const res = await request(app)
      .patch(`/api/applications/${id}`)
      .set(authed(token))
      .send({ status: 'interview', followUpDate: null });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'interview', followUpDate: null, company: 'Acme' });
  });

  it('rejects invalid and empty updates', async () => {
    expect((await request(app).patch(`/api/applications/${id}`).set(authed(token)).send({ status: 'x' })).status).toBe(400);
    expect((await request(app).patch(`/api/applications/${id}`).set(authed(token)).send({})).status).toBe(400);
  });

  it('deletes (204) then returns 404', async () => {
    expect((await request(app).delete(`/api/applications/${id}`).set(authed(token))).status).toBe(204);
    expect((await request(app).get(`/api/applications/${id}`).set(authed(token))).status).toBe(404);
  });

  it('returns 400 for malformed ids (including 12-char strings) and 404 for unknown ids', async () => {
    expect((await request(app).get('/api/applications/not-an-id').set(authed(token))).status).toBe(400);
    expect((await request(app).get('/api/applications/abcdefghijkl').set(authed(token))).status).toBe(400);
    expect((await request(app).get('/api/applications/507f1f77bcf86cd799439011').set(authed(token))).status).toBe(404);
  });

  it('prevents other users from reading, editing or deleting it (404, data untouched)', async () => {
    const intruder = await signUp('evil@example.com');
    expect((await request(app).get(`/api/applications/${id}`).set(authed(intruder))).status).toBe(404);
    expect((await request(app).patch(`/api/applications/${id}`).set(authed(intruder)).send({ company: 'Hacked' })).status).toBe(404);
    expect((await request(app).delete(`/api/applications/${id}`).set(authed(intruder))).status).toBe(404);

    const res = await request(app).get(`/api/applications/${id}`).set(authed(token));
    expect(res.body.data.company).toBe('Acme');
  });
});
