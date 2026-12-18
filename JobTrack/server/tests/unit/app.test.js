// HTTP-level checks that never reach the database (no MongoDB needed):
// routing, auth guard, request validation and error formatting.
const request = require('supertest');
const createApp = require('../../src/app');

const app = createApp();

describe('app wiring (no database)', () => {
  it('health endpoint works and reports the db as disconnected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'disconnected' });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/not found/i);
  });

  it('sets security headers (helmet)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('protects application routes without a token', async () => {
    expect((await request(app).get('/api/applications')).status).toBe(401);
    expect((await request(app).get('/api/applications').set('Authorization', 'Bearer junk')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Basic abc')).status).toBe(401);
  });

  it('validates register/login bodies before touching the database', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'G', email: 'x', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'name', 'password']);
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(400);
  });

  it('returns 400 for malformed JSON and 413 for oversized bodies', async () => {
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{oops');
    expect(bad.status).toBe(400);
    const big = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(20000) });
    expect(big.status).toBe(413);
  });
});
