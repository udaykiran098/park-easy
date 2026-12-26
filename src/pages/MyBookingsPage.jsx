import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Download,
  Heart,
  MapPin,
  Navigation,
  Plus,
  Star,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';
import { BOOKING_STATUS_META } from '../lib/constants.js';
import { formatCountdown, formatInr, formatIst } from '../lib/time.js';
import { QrCodeCanvas } from '../components/booking/QrCodeCanvas.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States.jsx';

function downloadReceipt(booking) {
  const safe = (v) => String(v ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>ParkEasy Receipt ${safe(booking.bookingCode)}</title>
<style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#14281d;max-width:600px;margin:0 auto;}
.box{border:1px solid #d8e4dc;border-radius:16px;padding:24px;}
.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #15803d;padding-bottom:14px;margin-bottom:18px;}
.row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #eef3f0;font-size:14px;}
.total{font-size:18px;font-weight:800;color:#15803d;border-bottom:0;padding-top:12px;}
.note{margin-top:20px;font-size:12px;color:#647c6e;}</style></head>
<body><div class="box">
<div class="hdr"><div><strong style="font-size:22px;color:#15803d;">ParkEasy</strong><div style="font-size:12px;color:#647c6e;">Parking Booking Receipt</div></div>
<div style="text-align:right;font-family:monospace;font-weight:700;">${safe(booking.bookingCode)}</div></div>
<div class="row"><span>Space</span><strong>${safe(booking.spaceTitle)}</strong></div>
<div class="row"><span>Address</span><span>${safe(booking.spaceAddress)}</span></div>
<div class="row"><span>Driver</span><span>${safe(booking.driverName)} (${safe(booking.driverEmail)})</span></div>
<div class="row"><span>Vehicle</span><span>${safe(booking.vehicleType?.toUpperCase())} ${safe(booking.vehicleNumber)}</span></div>
<div class="row"><span>Start (IST)</span><span>${safe(booking.startIst || formatIst(booking.startUtc))}</span></div>
<div class="row"><span>End (IST)</span><span>${safe(booking.endIst || formatIst(booking.endUtc))}</span></div>
<div class="row"><span>Duration</span><span>${safe(booking.billableHours)} hour(s)</span></div>
<div class="row"><span>Rent</span><span>₹${safe(booking.rentInr)}</span></div>
<div class="row"><span>Platform Fee</span><span>₹${safe(booking.platformFeeInr)}</span></div>
<div class="row total"><span>Total Paid</span><span>₹${safe(booking.totalInr)}</span></div>
<div class="row"><span>Status</span><span>${safe(booking.status)} (${safe(booking.paymentMode || 'demo')})</span></div>
<div class="row"><span>Payment ID</span><span style="font-family:monospace;">${safe(booking.paymentId || '—')}</span></div>
${booking.refundId ? `<div class="row"><span>Refund ID</span><span style="font-family:monospace;">${safe(booking.refundId)}</span></div>` : ''}
<p class="note">Timestamps stored in UTC, displayed in IST (UTC+05:30). Prototype receipt — no real money charged.</p>
</div></body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ParkEasy-Receipt-${booking.bookingCode}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function MyBookingsPage() {
  const { user, loading: authLoading, favouriteIds, toggleFavourite } = useAuth();
  const [tab, setTab] = useState('bookings'); // 'bookings' | 'favourites'
  const [bookings, setBookings] = useState([]);
  const [favSpaces, setFavSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [busyId, setBusyId] = useState(null);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [extendTarget, setExtendTarget] = useState(null);
  const [extraHours, setExtraHours] = useState(1);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const bRes = await apiFetch('/api/bookings-list?scope=driver');
      setBookings(bRes.bookings || []);
      const sRes = await apiFetch('/api/spaces-list?vehicle=car', { auth: false });
      const all = sRes.spaces || [];
      setFavSpaces(all.filter((s) => favouriteIds.includes(s.id)));
    } catch (err) {
      setError(err.message || 'Could not load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [user, favouriteIds]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!authLoading && !user) return <Navigate to="/login" state={{ from: '/bookings' }} replace />;

  const runAction = async (bookingId, payload) => {
    setBusyId(bookingId);
    setMessage('');
    setError('');
    try {
      const res = await apiFetch('/api/bookings-action', {
        method: 'POST',
        body: { bookingId, ...payload },
      });
      setMessage(res.message || 'Booking updated.');
      setExtendTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusyId(reviewTarget.id);
    setError('');
    try {
      const res = await apiFetch('/api/reviews-create', {
        method: 'POST',
        body: { bookingId: reviewTarget.id, rating: Number(rating), comment },
      });
      setMessage(res.message || 'Review submitted!');
      setReviewTarget(null);
      setComment('');
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            QR passes, live countdowns, Google Maps directions, extensions, receipts, and favourites.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-surface-border bg-surface-card p-1">
          <button
            type="button"
            onClick={() => setTab('bookings')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              tab === 'bookings' ? 'bg-brand text-white' : 'text-ink-secondary'
            }`}
          >
            Bookings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('favourites')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              tab === 'favourites' ? 'bg-brand text-white' : 'text-ink-secondary'
            }`}
          >
            Favourites ({favouriteIds.length})
          </button>
        </div>
      </div>

      {message && (
        <div role="status" className="mt-4 rounded-xl border border-brand/25 bg-brand-tint px-4 py-3 text-sm text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]">
          {message}
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4">
          <ErrorState message={error} onRetry={loadData} />
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading your bookings..." />
      ) : tab === 'favourites' ? (
        <div className="mt-6">
          {favSpaces.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="No saved parking spots yet"
              body="Tap the heart icon on any verified spot to keep it handy here."
              action={<Link to="/search" className="btn-primary">Find Parking</Link>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {favSpaces.map((s) => (
                <div key={s.id} className="card p-4 flex flex-col gap-3">
                  <Link to={`/spot/${s.id}`} className="font-bold text-ink hover:text-brand">
                    {s.title}
                  </Link>
                  <p className="text-xs text-ink-secondary">{s.address}</p>
                  <div className="mt-auto flex items-center justify-between">
                    <span className="text-sm font-bold text-brand">{formatInr(s.displayRate)}/hr</span>
                    <button
                      type="button"
                      onClick={() => toggleFavourite(s.id)}
                      className="btn-ghost text-xs text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Calendar}
            title="No bookings yet"
            body="Once you book a parking spot, your QR pass, live countdown, and receipt will appear here."
            action={<Link to="/search" className="btn-primary">Find Parking</Link>}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {bookings.map((b) => {
            const meta = BOOKING_STATUS_META[b.status] || { label: b.status, cls: 'bg-surface-muted text-ink-secondary' };
            const showQr = ['confirmed', 'checked_in', 'pending_owner'].includes(b.status);
            const canCancel = ['hold', 'pending_owner', 'confirmed'].includes(b.status);
            const canExtend = ['confirmed', 'checked_in'].includes(b.status);
            const canReview = b.status === 'completed' && !b.reviewed;
            const countdownTarget =
              b.status === 'hold'
                ? b.holdExpiresMs
                : b.startMs > nowMs
                ? b.startMs
                : b.endMs > nowMs
                ? b.endMs
                : null;
            const countdownLabel =
              b.status === 'hold'
                ? 'Hold expires in'
                : b.startMs > nowMs
                ? 'Starts in'
                : b.endMs > nowMs
                ? 'Ends in'
                : '';

            return (
              <article key={b.id} className="card p-5 sm:p-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`badge ${meta.cls}`}>{meta.label}</span>
                      <span className="font-mono text-xs font-bold text-ink-secondary">
                        {b.bookingCode}
                      </span>
                      {b.paymentMode === 'demo' && (
                        <span className="badge-neutral">Demo Payment</span>
                      )}
                      {countdownTarget && countdownLabel && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand dark:text-[#4ade80]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {countdownLabel}: {formatCountdown(countdownTarget, nowMs)}
                        </span>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-ink">{b.spaceTitle}</h2>
                    <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {b.spaceAddress}
                    </p>
                    <div className="grid gap-2 pt-2 text-xs text-ink-secondary sm:grid-cols-2">
                      <div><strong>Start (IST):</strong> {b.startIst || formatIst(b.startUtc)}</div>
                      <div><strong>End (IST):</strong> {b.endIst || formatIst(b.endUtc)}</div>
                      <div><strong>Vehicle:</strong> {b.vehicleType?.toUpperCase()} {b.vehicleNumber || ''}</div>
                      <div>
                        <strong>Total:</strong> {formatInr(b.totalInr)} (Rent {formatInr(b.rentInr)} + ₹{b.platformFeeInr} fee)
                      </div>
                    </div>
                    {b.refundId && (
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        Refund issued: {b.refundId}
                      </p>
                    )}
                  </div>

                  {showQr && (
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <QrCodeCanvas value={b.bookingCode} size={132} />
                      <span className="font-mono text-xs font-bold text-ink">{b.bookingCode}</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-surface-border pt-4">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${b.spaceLat},${b.spaceLng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary py-2 px-3 text-xs"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    Navigate
                  </a>
                  <button
                    type="button"
                    onClick={() => downloadReceipt(b)}
                    className="btn-outline py-2 px-3 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Receipt
                  </button>
                  {canExtend && (
                    <button
                      type="button"
                      onClick={() => {
                        setExtendTarget(b);
                        setExtraHours(1);
                      }}
                      className="btn-outline py-2 px-3 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Extend
                    </button>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => runAction(b.id, { action: 'driver_cancel' })}
                      className="btn-ghost py-2 px-3 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  )}
                  {canReview && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget(b);
                        setRating(5);
                        setComment('');
                      }}
                      className="btn-primary py-2 px-3 text-xs"
                    >
                      <Star className="h-3.5 w-3.5" aria-hidden="true" />
                      Leave Review
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Extend Modal */}
      {extendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-bold text-ink">Extend {extendTarget.bookingCode}</h2>
            <p className="text-xs text-ink-secondary">
              Hourly rate: {formatInr(extendTarget.hourlyRateInr)}. Availability is checked transactionally.
            </p>
            <div>
              <label htmlFor="ext-hours" className="label">Extra Hours</label>
              <input
                id="ext-hours"
                type="number"
                min="1"
                max="24"
                value={extraHours}
                onChange={(e) => setExtraHours(e.target.value)}
                className="input"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setExtendTarget(null)} className="btn-outline">Close</button>
              <button
                type="button"
                disabled={busyId === extendTarget.id}
                onClick={() => runAction(extendTarget.id, { action: 'driver_extend', extraHours: Number(extraHours) })}
                className="btn-primary"
              >
                Confirm +{extraHours}h
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={submitReview} className="card w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-bold text-ink">Review {reviewTarget.spaceTitle}</h2>
            <div>
              <span className="label">Rating</span>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                      n <= rating ? 'border-amber-400 bg-amber-50 text-amber-500' : 'border-surface-border text-ink-tertiary'
                    }`}
                  >
                    <Star className={`h-5 w-5 ${n <= rating ? 'fill-amber-400' : ''}`} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="rev-comment" className="label">Comment (optional)</label>
              <textarea
                id="rev-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="input"
                placeholder="Share what other drivers should know..."
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setReviewTarget(null)} className="btn-outline">Close</button>
              <button type="submit" disabled={busyId === reviewTarget.id} className="btn-primary">Submit Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
