import { useCallback, useEffect, useState } from 'react';
import { applicationsApi } from '../api/endpoints.js';
import useDebounce from '../hooks/useDebounce.js';
import StatsBar from '../components/StatsBar.jsx';
import FilterBar from '../components/FilterBar.jsx';
import ApplicationCard from '../components/ApplicationCard.jsx';
import ApplicationForm from '../components/ApplicationForm.jsx';
import Pagination from '../components/Pagination.jsx';

const PAGE_SIZE = 10;

export default function DashboardPage() {
  const [filters, setFilters] = useState({ status: '', search: '', sort: 'newest', page: 1 });
  const debouncedSearch = useDebounce(filters.search);

  const [list, setList] = useState({ data: [], pagination: null, loading: true, error: '' });
  const [stats, setStats] = useState(null);
  const [formTarget, setFormTarget] = useState(null); // null = closed, 'new' = add, object = edit
  const [actionError, setActionError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(() => setRefreshKey((k) => k + 1), []);

  // Any filter change goes back to page 1.
  const updateFilters = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  useEffect(() => {
    let ignore = false; // drop responses from superseded requests (fast typing, quick filter changes)
    setList((l) => ({ ...l, loading: true, error: '' }));
    applicationsApi
      .list({ status: filters.status, search: debouncedSearch, sort: filters.sort, page: filters.page, limit: PAGE_SIZE })
      .then((res) => {
        if (ignore) return;
        // Deleted the last item on the final page: step back one page.
        if (res.data.length === 0 && filters.page > 1) {
          setFilters((f) => ({ ...f, page: res.pagination.pages }));
          return;
        }
        setList({ data: res.data, pagination: res.pagination, loading: false, error: '' });
      })
      .catch((err) => !ignore && setList((l) => ({ ...l, loading: false, error: err.message })));
    return () => {
      ignore = true;
    };
  }, [filters.status, debouncedSearch, filters.sort, filters.page, refreshKey]);

  useEffect(() => {
    applicationsApi.stats().then(setStats).catch(() => setStats(null));
  }, [refreshKey]);

  async function handleSave(payload) {
    if (formTarget && formTarget !== 'new') await applicationsApi.update(formTarget._id, payload);
    else await applicationsApi.create(payload);
    setFormTarget(null);
    reload();
  }

  async function handleStatusChange(application, status) {
    setActionError('');
    try {
      await applicationsApi.update(application._id, { status });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDelete(application) {
    if (!window.confirm(`Delete "${application.role}" at ${application.company}?`)) return;
    setActionError('');
    try {
      await applicationsApi.remove(application._id);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  const hasFilters = Boolean(filters.status || filters.search);

  return (
    <main className="container">
      <div className="page-head">
        <h1>My applications</h1>
        <button className="btn btn-primary" onClick={() => setFormTarget('new')}>
          + Add application
        </button>
      </div>

      <StatsBar stats={stats} activeStatus={filters.status} onSelect={(status) => updateFilters({ status })} />
      <FilterBar filters={filters} onChange={updateFilters} />

      {actionError && <p className="alert">{actionError}</p>}
      {list.error && (
        <p className="alert">
          {list.error} <button className="link" onClick={reload}>Retry</button>
        </p>
      )}

      {list.loading && list.data.length === 0 && !list.error && <p className="center-note">Loading…</p>}

      {!list.loading && !list.error && list.data.length === 0 && (
        <div className="empty">
          {hasFilters ? (
            <p>No applications match your filters.</p>
          ) : (
            <>
              <p>No applications yet.</p>
              <button className="btn btn-primary" onClick={() => setFormTarget('new')}>
                Add your first application
              </button>
            </>
          )}
        </div>
      )}

      <ul className={`cards ${list.loading ? 'is-loading' : ''}`}>
        {list.data.map((a) => (
          <ApplicationCard key={a._id} application={a} onEdit={setFormTarget} onDelete={handleDelete} onStatusChange={handleStatusChange} />
        ))}
      </ul>

      <Pagination pagination={list.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />

      {formTarget && (
        <ApplicationForm
          application={formTarget === 'new' ? null : formTarget}
          onSubmit={handleSave}
          onClose={() => setFormTarget(null)}
        />
      )}
    </main>
  );
}
