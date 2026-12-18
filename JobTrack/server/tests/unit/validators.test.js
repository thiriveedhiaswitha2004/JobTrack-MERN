const { registerSchema, loginSchema } = require('../../src/validators/auth');
const {
  createApplicationSchema,
  updateApplicationSchema,
  listQuerySchema,
} = require('../../src/validators/application');

describe('auth validators', () => {
  const valid = { name: 'Guna', email: '  Guna@Example.COM ', password: 'Passw0rd1' };

  it('normalises email (trim + lowercase) and accepts valid input', () => {
    const out = registerSchema.parse(valid);
    expect(out.email).toBe('guna@example.com');
  });

  it.each([
    ['short password', { ...valid, password: 'a1' }],
    ['no digit', { ...valid, password: 'password' }],
    ['no letter', { ...valid, password: '12345678' }],
    ['too long (bcrypt 72-byte limit)', { ...valid, password: `a1${'x'.repeat(80)}` }],
    ['bad email', { ...valid, email: 'nope' }],
    ['short name', { ...valid, name: 'G' }],
    ['missing fields', {}],
  ])('rejects %s', (_label, input) => {
    expect(registerSchema.safeParse(input).success).toBe(false);
  });

  it('login requires email and password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});

describe('application validators', () => {
  it('applies defaults and trims on create', () => {
    const out = createApplicationSchema.parse({ company: '  Acme ', role: 'Dev' });
    expect(out.company).toBe('Acme');
    expect(out.status).toBe('applied');
  });

  it('strips unknown keys so `user` cannot be injected (mass assignment)', () => {
    const out = createApplicationSchema.parse({ company: 'A', role: 'B', user: 'hacker', _id: 'x' });
    expect(out).not.toHaveProperty('user');
    expect(out).not.toHaveProperty('_id');
  });

  it('requires company and role', () => {
    expect(createApplicationSchema.safeParse({ role: 'Dev' }).success).toBe(false);
    expect(createApplicationSchema.safeParse({ company: 'A', role: '   ' }).success).toBe(false);
  });

  it('rejects an invalid status', () => {
    expect(createApplicationSchema.safeParse({ company: 'A', role: 'B', status: 'hired' }).success).toBe(false);
  });

  it('only allows http(s) URLs (blocks javascript:)', () => {
    const base = { company: 'A', role: 'B' };
    expect(createApplicationSchema.safeParse({ ...base, jobUrl: 'https://example.com/x' }).success).toBe(true);
    expect(createApplicationSchema.safeParse({ ...base, jobUrl: '' }).success).toBe(true);
    expect(createApplicationSchema.safeParse({ ...base, jobUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(createApplicationSchema.safeParse({ ...base, jobUrl: 'not a url' }).success).toBe(false);
  });

  it('parses dates and allows followUpDate to be cleared with null', () => {
    const out = createApplicationSchema.parse({
      company: 'A',
      role: 'B',
      appliedDate: '2026-01-15',
      followUpDate: null,
    });
    expect(out.appliedDate).toBeInstanceOf(Date);
    expect(out.followUpDate).toBeNull();
    expect(createApplicationSchema.safeParse({ company: 'A', role: 'B', appliedDate: 'garbage' }).success).toBe(false);
  });

  it('update accepts partial bodies but not empty ones, and does not re-apply defaults', () => {
    expect(updateApplicationSchema.parse({ status: 'offer' })).toEqual({ status: 'offer' });
    expect(updateApplicationSchema.safeParse({}).success).toBe(false);
    expect(updateApplicationSchema.safeParse({ company: '' }).success).toBe(false);
  });

  it('list query coerces numbers, applies defaults and caps limit', () => {
    expect(listQuerySchema.parse({})).toEqual({ sort: 'newest', page: 1, limit: 10 });
    expect(listQuerySchema.parse({ page: '2', limit: '5' })).toMatchObject({ page: 2, limit: 5 });
    expect(listQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ sort: 'random' }).success).toBe(false);
  });
});
