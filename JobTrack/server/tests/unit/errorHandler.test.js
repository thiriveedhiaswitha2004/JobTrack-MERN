const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { normalizeError } = require('../../src/middleware/errorHandler');
const AppError = require('../../src/utils/AppError');
const { createApplicationSchema } = require('../../src/validators/application');
const escapeRegex = require('../../src/utils/escapeRegex');

describe('normalizeError', () => {
  it('passes AppError status and message through', () => {
    expect(normalizeError(new AppError(404, 'nope'))).toMatchObject({ status: 404, message: 'nope' });
  });

  it('maps zod errors to 400 with field-level details', () => {
    const result = createApplicationSchema.safeParse({});
    const out = normalizeError(result.error);
    expect(out.status).toBe(400);
    expect(out.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'company' }), expect.objectContaining({ field: 'role' })])
    );
  });

  it('maps duplicate key errors (E11000) to 409', () => {
    const out = normalizeError({ code: 11000, keyPattern: { email: 1 } });
    expect(out).toMatchObject({ status: 409, message: 'Email is already in use' });
  });

  it('maps mongoose CastError to 400', () => {
    const err = new mongoose.Error.CastError('ObjectId', 'abc', '_id');
    expect(normalizeError(err).status).toBe(400);
  });

  it('maps JWT errors to 401', () => {
    expect(normalizeError(new jwt.JsonWebTokenError('bad')).status).toBe(401);
    expect(normalizeError(new jwt.TokenExpiredError('old', new Date())).status).toBe(401);
  });

  it('maps malformed JSON to 400 and hides unknown errors behind a generic 500', () => {
    expect(normalizeError({ type: 'entity.parse.failed' }).status).toBe(400);
    const out = normalizeError(new Error('secret db details'));
    expect(out).toEqual({ status: 500, message: 'Something went wrong' });
  });
});

describe('escapeRegex', () => {
  it('neutralises regex metacharacters', () => {
    expect(new RegExp(escapeRegex('a.b(c')).test('xa.b(cx')).toBe(true);
    expect(new RegExp(escapeRegex('a.b')).test('axb')).toBe(false);
  });
});
