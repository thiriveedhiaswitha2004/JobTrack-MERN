const { z } = require('zod');
const { STATUSES } = require('../models/Application');

const optionalText = (max) =>
  z.string().trim().max(max, `Must be at most ${max} characters`).optional();

const requiredText = (label, max) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

// Only http(s) links are accepted so a stored value can never be a `javascript:` URL.
const isHttpUrl = (value) => {
  if (value === '') return true;
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

const dateString = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')
  .transform((v) => new Date(v));

const status = z.enum(STATUSES, {
  errorMap: () => ({ message: `Status must be one of: ${STATUSES.join(', ')}` }),
});

const baseShape = {
  company: requiredText('Company', 100),
  role: requiredText('Role', 100),
  location: optionalText(100),
  jobUrl: z.string().trim().max(500, 'Must be at most 500 characters').refine(isHttpUrl, 'Must be a valid http(s) URL').optional(),
  appliedDate: dateString.optional(),
  followUpDate: dateString.nullable().optional(),
  notes: optionalText(2000),
};

// Unknown keys (e.g. `user`) are stripped by zod, which prevents mass assignment.
const createApplicationSchema = z.object({ ...baseShape, status: status.default('applied') });

const updateApplicationSchema = z
  .object({ ...baseShape, status })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

const listQuerySchema = z.object({
  status: status.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'company']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = { createApplicationSchema, updateApplicationSchema, listQuerySchema };
