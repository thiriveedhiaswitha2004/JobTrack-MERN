import { STATUSES, STATUS_LABELS, formatDate, isFollowUpDue } from '../utils/format.js';

export default function ApplicationCard({ application, onEdit, onDelete, onStatusChange }) {
  const a = application;
  const due = isFollowUpDue(a);

  return (
    <li className="card">
      <div className="card-main">
        <h3>{a.role}</h3>
        <p className="company">
          {a.company}
          {a.location && <span className="muted"> · {a.location}</span>}
        </p>
        <p className="muted small">
          {a.appliedDate && <>Applied {formatDate(a.appliedDate)}</>}
          {a.followUpDate && (
            <span className={due ? 'due' : ''}>
              {' '}
              · Follow up {formatDate(a.followUpDate)}
              {due && ' (due)'}
            </span>
          )}
        </p>
        {a.notes && <p className="notes">{a.notes}</p>}
        {a.jobUrl && (
          <a href={a.jobUrl} target="_blank" rel="noopener noreferrer" className="small">
            View posting ↗
          </a>
        )}
      </div>
      <div className="card-side">
        <select
          className={`status-select badge-${a.status}`}
          aria-label={`Status for ${a.company}`}
          value={a.status}
          onChange={(e) => onStatusChange(a, e.target.value)}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <div className="card-actions">
          <button className="btn" onClick={() => onEdit(a)}>
            Edit
          </button>
          <button className="btn btn-danger" onClick={() => onDelete(a)}>
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}
