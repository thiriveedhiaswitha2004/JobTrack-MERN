import { useEffect, useRef, useState } from 'react';
import { STATUSES, STATUS_LABELS, toDateInput, toPayload, validateApplicationForm } from '../utils/format.js';

const emptyForm = {
  company: '',
  role: '',
  status: 'applied',
  location: '',
  jobUrl: '',
  appliedDate: '',
  followUpDate: '',
  notes: '',
};

const fromApplication = (a) => ({
  company: a.company,
  role: a.role,
  status: a.status,
  location: a.location || '',
  jobUrl: a.jobUrl || '',
  appliedDate: toDateInput(a.appliedDate),
  followUpDate: toDateInput(a.followUpDate),
  notes: a.notes || '',
});

/** Modal form used for both "add" (application = null) and "edit". */
export default function ApplicationForm({ application, onSubmit, onClose }) {
  const [values, setValues] = useState(application ? fromApplication(application) : emptyForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    firstField.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateApplicationForm(values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    setSaving(true);
    try {
      await onSubmit(toPayload(values));
    } catch (err) {
      // Surface server-side validation next to the right field, anything else as a banner.
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else setFormError(err.message);
      setSaving(false);
    }
  }

  const field = (name, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={values[name]} onChange={set(name)} aria-invalid={Boolean(errors[name])} {...props} />
      {errors[name] && <small className="error">{errors[name]}</small>}
    </label>
  );

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" onSubmit={handleSubmit} noValidate>
        <h2 id="form-title">{application ? 'Edit application' : 'Add application'}</h2>
        {formError && <p className="alert">{formError}</p>}

        <div className="grid-2">
          <label className="field">
            <span>Company *</span>
            <input ref={firstField} value={values.company} onChange={set('company')} maxLength={100} aria-invalid={Boolean(errors.company)} />
            {errors.company && <small className="error">{errors.company}</small>}
          </label>
          {field('role', 'Role *', { maxLength: 100 })}
        </div>

        <div className="grid-2">
          <label className="field">
            <span>Status</span>
            <select value={values.status} onChange={set('status')}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          {field('location', 'Location', { maxLength: 100 })}
        </div>

        <div className="grid-2">
          {field('appliedDate', 'Applied on', { type: 'date' })}
          {field('followUpDate', 'Follow up on', { type: 'date' })}
        </div>

        {field('jobUrl', 'Job posting URL', { type: 'url', placeholder: 'https://…', maxLength: 500 })}

        <label className="field">
          <span>Notes</span>
          <textarea rows={3} value={values.notes} onChange={set('notes')} maxLength={2000} />
          {errors.notes && <small className="error">{errors.notes}</small>}
        </label>

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
