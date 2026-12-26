import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';
import { formatInr, formatIst } from '../lib/time.js';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';

export function AdminDashboardPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('spaces'); // 'spaces' | 'users' | 'bookings' | 'payouts'
  const [data, setData] = useState({ spaces: [], users: [], bookings: [], payouts: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAdmin = useCallback(async () => {
    if (!user || !isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin-data');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (user && isAdmin) loadAdmin();
    else if (!authLoading) setLoading(false);
  }, [user, isAdmin, authLoading, loadAdmin]);

  if (!authLoading && !user) return <Navigate to="/login" state={{ from: '/admin' }} replace />;

  if (!authLoading && !isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <EmptyState
          icon={ShieldAlert}
          title="Administrator access only"
          body="This dashboard is locked strictly to the configured ADMIN_EMAIL account."
        />
      </div>
    );
  }

  const runAction = async (payload) => {
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/admin-action', { method: 'POST', body: payload });
      await loadAdmin();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        Admin Console
      </h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Verify owner spaces, review users and bookings, and update Demo payout statuses.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'spaces', label: `Spaces (${data.spaces.length})` },
          { id: 'users', label: `Users (${data.users.length})` },
          { id: 'bookings', label: `Bookings (${data.bookings.length})` },
          { id: 'payouts', label: `Demo Payouts (${data.payouts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === t.id ? 'bg-brand text-white' : 'border border-surface-border bg-surface-card text-ink-secondary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="mt-4"><ErrorState message={error} onRetry={loadAdmin} /></div>}

      {loading ? (
        <LoadingState message="Loading admin data..." />
      ) : tab === 'spaces' ? (
        <div className="mt-6 space-y-3">
          {data.spaces.length === 0 ? (
            <EmptyState title="No spaces submitted yet" />
          ) : (
            data.spaces.map((s) => (
              <article key={s.id} className="card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${s.verificationStatus === 'verified' ? 'badge-brand' : 'bg-amber-100 text-amber-900'}`}>
                      {s.verificationStatus}
                    </span>
                    <strong className="text-ink">{s.title}</strong>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{s.address} • Host: {s.ownerEmail}</p>
                </div>
                <div className="flex gap-2">
                  {s.verificationStatus !== 'verified' && (
                    <button type="button" disabled={busy} onClick={() => runAction({ action: 'verify_space', id: s.id })} className="btn-primary py-1.5 px-3 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify
                    </button>
                  )}
                  {s.verificationStatus !== 'rejected' && (
                    <button type="button" disabled={busy} onClick={() => runAction({ action: 'reject_space', id: s.id })} className="btn-outline py-1.5 px-3 text-xs text-red-600">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      ) : tab === 'users' ? (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-surface-border bg-surface-muted text-xs uppercase text-ink-tertiary">
              <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Joined (IST)</th></tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-medium text-ink">{u.name}</td>
                  <td className="p-3 text-ink-secondary">{u.email}</td>
                  <td className="p-3">{u.isAdmin ? <span className="badge-brand">Admin</span> : 'User'}</td>
                  <td className="p-3 text-xs text-ink-tertiary">{formatIst(u.createdAtUtc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'bookings' ? (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-surface-border bg-surface-muted text-xs uppercase text-ink-tertiary">
              <tr><th className="p-3">Code</th><th className="p-3">Space</th><th className="p-3">Driver</th><th className="p-3">Total</th><th className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.bookings.map((b) => (
                <tr key={b.id}>
                  <td className="p-3 font-mono text-xs font-bold">{b.bookingCode}</td>
                  <td className="p-3">{b.spaceTitle}</td>
                  <td className="p-3 text-ink-secondary">{b.driverEmail}</td>
                  <td className="p-3 font-semibold">{formatInr(b.totalInr)}</td>
                  <td className="p-3"><span className="badge-neutral">{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {data.payouts.length === 0 ? (
            <EmptyState title="No Demo payout requests yet" />
          ) : (
            data.payouts.map((p) => (
              <article key={p.id} className="card p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <strong className="text-ink">{formatInr(p.amountInr)}</strong>
                  <span className="ml-2 text-xs text-ink-secondary">{p.ownerEmail}</span>
                  <div className="text-xs text-ink-tertiary mt-0.5">{formatIst(p.createdAtUtc)}</div>
                </div>
                <div className="flex gap-2">
                  <span className="badge-neutral">{p.status}</span>
                  <button type="button" disabled={busy} onClick={() => runAction({ action: 'update_payout', id: p.id, status: 'demo_paid' })} className="btn-primary py-1.5 px-3 text-xs">
                    Mark Demo Paid
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
