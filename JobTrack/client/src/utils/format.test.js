import { describe, expect, it } from 'vitest';
import { formatDate, isFollowUpDue, toDateInput, toPayload, validateApplicationForm } from './format.js';
import { toQueryString } from '../api/http.js';

const blank = { company: '', role: '', status: 'applied', location: '', jobUrl: '', appliedDate: '', followUpDate: '', notes: '' };

describe('format utils', () => {
  it('formats dates safely', () => {
    expect(toDateInput('2026-01-15T00:00:00.000Z')).toBe('2026-01-15');
    expect(toDateInput(null)).toBe('');
    expect(formatDate('2026-01-15T00:00:00.000Z')).toBe('15 Jan 2026');
    expect(formatDate('garbage')).toBe('');
  });

  it('flags only active applications with a past follow-up date', () => {
    const now = new Date('2026-02-01');
    expect(isFollowUpDue({ status: 'applied', followUpDate: '2026-01-30' }, now)).toBe(true);
    expect(isFollowUpDue({ status: 'offer', followUpDate: '2026-01-30' }, now)).toBe(false);
    expect(isFollowUpDue({ status: 'applied', followUpDate: '2026-03-01' }, now)).toBe(false);
    expect(isFollowUpDue({ status: 'applied', followUpDate: null }, now)).toBe(false);
  });

  it('validates the form like the server does', () => {
    expect(Object.keys(validateApplicationForm(blank))).toEqual(['company', 'role']);
    expect(validateApplicationForm({ ...blank, company: 'A', role: 'B', jobUrl: 'javascript:alert(1)' }).jobUrl).toBeDefined();
    expect(validateApplicationForm({ ...blank, company: 'A', role: 'B', jobUrl: 'https://x.io' })).toEqual({});
  });

  it('builds payloads: trims text, nulls empty follow-up, omits empty appliedDate', () => {
    const p = toPayload({ ...blank, company: ' A ', role: ' B ' });
    expect(p).toMatchObject({ company: 'A', role: 'B', followUpDate: null });
    expect(p).not.toHaveProperty('appliedDate');
    expect(toPayload({ ...blank, company: 'A', role: 'B', appliedDate: '2026-01-01' }).appliedDate).toBe('2026-01-01');
  });
});

describe('toQueryString', () => {
  it('skips empty values', () => {
    expect(toQueryString({ a: 1, b: '', c: undefined, d: 'x y' })).toBe('?a=1&d=x+y');
    expect(toQueryString({})).toBe('');
  });
});
