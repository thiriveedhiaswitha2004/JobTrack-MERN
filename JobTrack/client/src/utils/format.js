export const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'];

export const STATUS_LABELS = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

/** ISO string -> "yyyy-mm-dd" for <input type="date"> ('' when empty). */
export function toDateInput(iso) {
  return iso ? String(iso).slice(0, 10) : '';
}

/** ISO string -> "15 Jan 2026" ('' when empty). */
export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** True when a follow-up date is today or earlier and the application is still active. */
export function isFollowUpDue(application, now = new Date()) {
  if (!application.followUpDate) return false;
  if (!['applied', 'interview'].includes(application.status)) return false;
  return new Date(application.followUpDate).getTime() <= now.getTime();
}

/** Client-side mirror of the server rules, for instant feedback. Server remains the authority. */
export function validateApplicationForm(values) {
  const errors = {};
  if (!values.company.trim()) errors.company = 'Company is required';
  else if (values.company.length > 100) errors.company = 'Company must be at most 100 characters';
  if (!values.role.trim()) errors.role = 'Role is required';
  else if (values.role.length > 100) errors.role = 'Role must be at most 100 characters';
  if (values.jobUrl.trim()) {
    try {
      const { protocol } = new URL(values.jobUrl.trim());
      if (protocol !== 'http:' && protocol !== 'https:') throw new Error();
    } catch {
      errors.jobUrl = 'Must be a valid http(s) URL';
    }
  }
  if (values.notes.length > 2000) errors.notes = 'Notes must be at most 2000 characters';
  return errors;
}

/** Form state -> API payload. Empty dates are omitted (appliedDate) or sent as null (followUpDate). */
export function toPayload(values) {
  const payload = {
    company: values.company.trim(),
    role: values.role.trim(),
    status: values.status,
    location: values.location.trim(),
    jobUrl: values.jobUrl.trim(),
    notes: values.notes.trim(),
    followUpDate: values.followUpDate || null,
  };
  if (values.appliedDate) payload.appliedDate = values.appliedDate;
  return payload;
}
