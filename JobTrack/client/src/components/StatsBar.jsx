import { STATUSES, STATUS_LABELS } from '../utils/format.js';

export default function StatsBar({ stats, activeStatus, onSelect }) {
  if (!stats) return <div className="stats" aria-busy="true" />;
  return (
    <section className="stats" aria-label="Application summary">
      <button className={`stat ${activeStatus === '' ? 'active' : ''}`} onClick={() => onSelect('')}>
        <strong>{stats.total}</strong>
        <span>All</span>
      </button>
      {STATUSES.map((s) => (
        <button
          key={s}
          className={`stat stat-${s} ${activeStatus === s ? 'active' : ''}`}
          onClick={() => onSelect(activeStatus === s ? '' : s)}
        >
          <strong>{stats.byStatus[s]}</strong>
          <span>{STATUS_LABELS[s]}</span>
        </button>
      ))}
      {stats.followUpsDue > 0 && (
        <div className="stat stat-alert" role="status">
          <strong>{stats.followUpsDue}</strong>
          <span>Follow-ups due</span>
        </div>
      )}
    </section>
  );
}
