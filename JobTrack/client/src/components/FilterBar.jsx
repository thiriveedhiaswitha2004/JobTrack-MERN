import { STATUSES, STATUS_LABELS } from '../utils/format.js';

export default function FilterBar({ filters, onChange }) {
  return (
    <div className="filters">
      <input
        type="search"
        placeholder="Search company or role…"
        aria-label="Search applications"
        value={filters.search}
        maxLength={100}
        onChange={(e) => onChange({ search: e.target.value })}
      />
      <select aria-label="Filter by status" value={filters.status} onChange={(e) => onChange({ status: e.target.value })}>
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      <select aria-label="Sort applications" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value })}>
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
        <option value="company">Company A–Z</option>
      </select>
    </div>
  );
}
