const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../../src/app');
const User = require('../../src/models/User');
const { connectTestDB, clearDatabase, closeTestDB } = require('../helpers/db');

const app = createApp();
const creds = { name: 'Guna', email: 'guna@example.com', password: 'Passw0rd1' };

beforeAll(connectTestDB);
afterEach(clearDatabase);
afterAll(closeTestDB);

describe('POST /api/auth/register', () => {
  it('creates a user, returns a token, and never exposes the password', async () => {
    const res = await request(app).post('/api/auth/register').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Guna', email: 'guna@example.com' });
    expect(res.body.user.password).toBeUndefined();

    const stored = await User.findOne({ email: creds.email }).select('+password');
    expect(stored.password).not.toBe(creds.password); // hashed
  });

  it('rejects duplicate email (409) even with different casing', async () => {
    await request(app).post('/api/auth/register').send(creds);
    const res = await request(app).post('/api/auth/register').send({ ...creds, email: 'GUNA@example.com' });
    expect(res.status).toBe(409);
  });

  it('returns 400 with field errors for invalid input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'G', email: 'x', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'name', 'password']);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => request(app).post('/api/auth/register').send(creds));

  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: creds.email, password: creds.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('gives the same 401 for wrong password and unknown email', async () => {
    const wrongPw = await request(app).post('/api/auth/login').send({ email: creds.email, password: 'Wrong1234' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'who@example.com', password: 'Passw0rd1' });
    expect(wrongPw.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPw.body.message).toBe(unknown.body.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { body } = await request(app).post('/api/auth/register').send(creds);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(creds.email);
  });

  it('rejects missing, garbage and expired tokens with 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);

    const { body } = await request(app).post('/api/auth/register').send(creds);
    const expired = jwt.sign({ sub: body.user._id }, 'test-secret', { expiresIn: -10 });
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`)).status).toBe(401);
  });

  it('rejects a valid token whose user was deleted', async () => {
    const { body } = await request(app).post('/api/auth/register').send(creds);
    await User.deleteMany({});
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(401);
  });
});

describe('misc', () => {
  it('health endpoint reports db status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });

  it('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/not found/i);
  });
});
