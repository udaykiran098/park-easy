import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  IndianRupee,
  Loader2,
  MapPin,
  Pause,
  Play,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiFetch } from '../lib/api.js';
import { AMENITY_LIST, BOOKING_STATUS_META, uploadSpacePhoto } from '../lib/constants.js';
import { formatInr, formatIst } from '../lib/time.js';
import { ParkingMap } from '../components/map/ParkingMap.jsx';
import { EarningsChart } from '../components/owner/EarningsChart.jsx';
import { EmptyState, LoadingState } from '../components/ui/States.jsx';

const EMPTY_FORM = {
  id: null,
  title: '',
  description: '',
  address: '',
  city: '',
  landmark: '',
  instructions: '',
  lat: 17.385,
  lng: 78.4867,
  capacity: { car: 1, suv: 0, bike: 0, ev: 0 },
  rates: { car: 40, suv: 50, bike: 15, ev: 60 },
  amenities: ['covered', 'cctv'],
  autoApprove: true,
  photos: [],
};

export function OwnerDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('spaces'); // 'spaces' | 'new' | 'bookings' | 'earnings'
  const [wizardStep, setWizardStep] = useState(1);

  const [spaces, setSpaces] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [geoQuery, setGeoQuery] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoModeBadge, setPhotoModeBadge] = useState('');
  const [checkinCodes, setCheckinCodes] = useState({});
  const [payoutAmount, setPayoutAmount] = useState('');

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [sRes, bRes, eRes] = await Promise.all([
        apiFetch('/api/spaces-list?mine=true'),
        apiFetch('/api/bookings-list?scope=owner'),
        apiFetch('/api/owner-earnings'),
      ]);
      setSpaces(sRes.spaces || []);
      setBookings(bRes.bookings || []);
      setEarnings(eRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) loadAll();
  }, [user, loadAll]);

  if (!authLoading && !user) return <Navigate to="/login" state={{ from: '/owner' }} replace />;

  const handleGeocode = async () => {
    const q = geoQuery.trim() || form.address.trim();
    if (q.length < 3) {
      setError('Enter at least 3 characters to locate on the map.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await apiFetch(`/api/geocode?q=${encodeURIComponent(q)}`, { auth: false });
      const first = res.results?.[0];
      if (!first) {
        setError('Address not found on OpenStreetMap. Click the map directly to drop your pin.');
        return;
      }
      setForm((prev) => ({
        ...prev,
        lat: first.lat,
        lng: first.lng,
        city: prev.city || first.city || '',
        address: prev.address || first.displayName.split(',').slice(0, 3).join(', '),
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - form.photos.length);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const uploaded = [];
      for (const file of files) {
        const res = await uploadSpacePhoto(file);
        uploaded.push(res.url);
        setPhotoModeBadge(res.mode);
      }
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...uploaded].slice(0, 4) }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const saveSpace = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/spaces-save', { method: 'POST', body: form });
      setNotice(
        form.id
          ? 'Space updated successfully.'
          : 'Space submitted! It will appear on the public map once verified by Admin.'
      );
      setForm(EMPTY_FORM);
      setWizardStep(1);
      setTab('spaces');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const togglePause = async (spaceId) => {
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/spaces-save', { method: 'POST', body: { action: 'toggle_pause', id: spaceId } });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (space) => {
    setForm({
      id: space.id,
      title: space.title || '',
      description: space.description || '',
      address: space.address || '',
      city: space.city || '',
      landmark: space.landmark || '',
      instructions: space.instructions || '',
      lat: space.lat,
      lng: space.lng,
      capacity: { car: 0, suv: 0, bike: 0, ev: 0, ...(space.capacity || {}) },
      rates: { car: 40, suv: 50, bike: 15, ev: 60, ...(space.rates || {}) },
      amenities: Array.isArray(space.amenities) ? space.amenities : [],
      autoApprove: Boolean(space.autoApprove),
      photos: (space.photos || []).map((p) => (typeof p === 'string' ? p : p.url)),
    });
    setWizardStep(1);
    setTab('new');
  };

  const bookingAction = async (bookingId, action, extra = {}) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/bookings-action', {
        method: 'POST',
        body: { bookingId, action, ...extra },
      });
      setNotice('Booking updated.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestDemoPayout = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/owner-payout-demo', {
        method: 'POST',
        body: { amountInr: payoutAmount ? Number(payoutAmount) : undefined },
      });
      setPayoutAmount('');
      setNotice('Demo payout request logged (status-only, no bank details stored).');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Owner Studio
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            List spaces in 3 steps, manage bookings, check in drivers, and track real earnings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY_FORM);
            setWizardStep(1);
            setTab('new');
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          List a New Space
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-surface-border pb-3">
        {[
          { id: 'spaces', label: `My Spaces (${spaces.length})` },
          { id: 'new', label: form.id ? 'Edit Space' : '3-Step Listing' },
          { id: 'bookings', label: `Bookings & Check-In (${bookings.length})` },
          { id: 'earnings', label: 'Earnings & Demo Payout' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === t.id
                ? 'bg-brand text-white'
                : 'bg-surface-card border border-surface-border text-ink-secondary hover:bg-surface-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="mt-4 rounded-xl border border-brand/25 bg-brand-tint px-4 py-3 text-sm text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading owner studio..." />
      ) : tab === 'spaces' ? (
        <div className="mt-6">
          {spaces.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="You have not listed a space yet"
              body="Complete the 3-step wizard to submit your driveway, garage, or parking bay."
              action={
                <button type="button" onClick={() => setTab('new')} className="btn-primary">
                  Start 3-Step Listing
                </button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {spaces.map((s) => (
                <article key={s.id} className="card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`badge ${
                        s.verificationStatus === 'verified'
                          ? 'badge-brand'
                          : s.verificationStatus === 'rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {s.verificationStatus}
                    </span>
                    {s.paused && <span className="badge-neutral">Paused</span>}
                  </div>
                  <h2 className="text-lg font-bold text-ink">{s.title}</h2>
                  <p className="text-xs text-ink-secondary">{s.address}</p>
                  <p className="text-xs text-ink-tertiary">
                    Car {formatInr(s.rates?.car || 0)}/h ({s.capacity?.car || 0}) • SUV {s.capacity?.suv || 0} • Bike {s.capacity?.bike || 0} • EV {s.capacity?.ev || 0}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-surface-border">
                    <button type="button" onClick={() => startEdit(s)} className="btn-outline py-1.5 px-3 text-xs">
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button type="button" disabled={busy} onClick={() => togglePause(s.id)} className="btn-secondary py-1.5 px-3 text-xs">
                      {s.paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
                      {s.paused ? 'Resume' : 'Pause'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'new' ? (
        <form onSubmit={saveSpace} className="card mt-6 p-6 sm:p-8 space-y-6">
          {/* Stepper */}
          <div className="flex items-center justify-between gap-2 border-b border-surface-border pb-4">
            {[
              { n: 1, label: 'Location & Pin' },
              { n: 2, label: 'Pricing & Amenities' },
              { n: 3, label: 'Photos & Publish' },
            ].map((st) => (
              <button
                key={st.n}
                type="button"
                onClick={() => setWizardStep(st.n)}
                className={`flex items-center gap-2 text-xs sm:text-sm font-semibold ${
                  wizardStep === st.n ? 'text-brand' : 'text-ink-tertiary'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    wizardStep === st.n ? 'bg-brand text-white' : 'bg-surface-muted text-ink-secondary'
                  }`}
                >
                  {st.n}
                </span>
                <span className="hidden sm:inline">{st.label}</span>
              </button>
            ))}
          </div>

          {wizardStep === 1 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sp-title" className="label">Space Title</label>
                  <input id="sp-title" required className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Covered Car Bay near Metro" />
                </div>
                <div>
                  <label htmlFor="sp-city" className="label">City</label>
                  <input id="sp-city" required className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Hyderabad" />
                </div>
              </div>
              <div>
                <label htmlFor="sp-address" className="label">Full Address</label>
                <div className="flex gap-2">
                  <input id="sp-address" required className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, area, pincode" />
                  <button type="button" onClick={handleGeocode} disabled={busy} className="btn-secondary whitespace-nowrap">Locate</button>
                </div>
              </div>
              <div>
                <label htmlFor="sp-geo" className="label">Or find landmark on OpenStreetMap</label>
                <div className="flex gap-2">
                  <input id="sp-geo" className="input" value={geoQuery} onChange={(e) => setGeoQuery(e.target.value)} placeholder="e.g. Hitech City Metro Hyderabad" />
                  <button type="button" onClick={handleGeocode} disabled={busy} className="btn-outline whitespace-nowrap">Find Pin</button>
                </div>
              </div>
              <div>
                <span className="label">Click or drag pin to exact entrance ({form.lat.toFixed(5)}, {form.lng.toFixed(5)})</span>
                <ParkingMap
                  pickerMode
                  pinnedLocation={{ lat: form.lat, lng: form.lng }}
                  center={{ lat: form.lat, lng: form.lng, zoom: 14 }}
                  onPinChange={(pos) => setForm((prev) => ({ ...prev, lat: pos.lat, lng: pos.lng }))}
                  heightClass="h-[320px]"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sp-landmark" className="label">Nearby Landmark</label>
                  <input id="sp-landmark" className="input" value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} placeholder="Optional" />
                </div>
                <div>
                  <label htmlFor="sp-inst" className="label">Arrival Instructions</label>
                  <input id="sp-inst" className="input" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="Gate code or watchman note" />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={() => setWizardStep(2)} className="btn-primary">Next: Pricing & Amenities</button>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="sp-desc" className="label">Description</label>
                <textarea id="sp-desc" rows={3} className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe access width, clearance, lighting, and security..." />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {['car', 'suv', 'bike', 'ev'].map((v) => (
                  <div key={v} className="rounded-xl border border-surface-border p-4 space-y-2">
                    <div className="font-bold text-sm uppercase text-ink">{v}</div>
                    <label className="block text-[11px] text-ink-secondary">
                      Slots
                      <input
                        type="number"
                        min="0"
                        max="200"
                        className="input mt-1"
                        value={form.capacity[v]}
                        onChange={(e) =>
                          setForm({ ...form, capacity: { ...form.capacity, [v]: Number(e.target.value) } })
                        }
                      />
                    </label>
                    <label className="block text-[11px] text-ink-secondary">
                      Rate (₹/hr)
                      <input
                        type="number"
                        min="0"
                        max="5000"
                        className="input mt-1"
                        value={form.rates[v]}
                        onChange={(e) =>
                          setForm({ ...form, rates: { ...form.rates, [v]: Number(e.target.value) } })
                        }
                      />
                    </label>
                  </div>
                ))}
              </div>

              <div>
                <span className="label">Amenities</span>
                <div className="flex flex-wrap gap-2">
                  {AMENITY_LIST.map((a) => {
                    const active = form.amenities.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            amenities: active
                              ? form.amenities.filter((x) => x !== a.id)
                              : [...form.amenities, a.id],
                          })
                        }
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                          active ? 'bg-brand text-white' : 'bg-surface-muted text-ink-secondary'
                        }`}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-surface-border p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.autoApprove}
                  onChange={(e) => setForm({ ...form, autoApprove: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-brand"
                />
                <span className="text-sm">
                  <strong className="text-ink">Auto-approve bookings</strong>
                  <span className="block text-xs text-ink-secondary">
                    If off, paid bookings arrive as requests for you to Accept or Decline (decline auto-refunds).
                  </span>
                </span>
              </label>

              <div className="flex justify-between">
                <button type="button" onClick={() => setWizardStep(1)} className="btn-outline">Back</button>
                <button type="button" onClick={() => setWizardStep(3)} className="btn-primary">Next: Photos & Publish</button>
              </div>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="space-y-5">
              <div className="rounded-xl border border-dashed border-surface-border p-6 text-center space-y-2">
                <Upload className="mx-auto h-7 w-7 text-brand" aria-hidden="true" />
                <p className="text-sm font-semibold text-ink">Upload up to 4 space photos</p>
                <p className="text-xs text-ink-secondary">
                  Uses signed Cloudinary upload when configured, or clearly labelled <strong>Demo Photo Mode</strong> (compressed WebP/JPEG) when keys are skipped.
                </p>
                <label className="btn-secondary mt-2 cursor-pointer inline-flex">
                  {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                  {uploadingPhoto ? 'Processing...' : 'Choose Photos'}
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={handlePhotoUpload} disabled={uploadingPhoto || form.photos.length >= 4} />
                </label>
                {photoModeBadge === 'demo' && (
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    Active mode: Demo Photo Mode (Cloudinary keys skipped)
                  </p>
                )}
              </div>

              {form.photos.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {form.photos.map((url, idx) => (
                    <div key={idx} className="relative overflow-hidden rounded-xl border border-surface-border h-28">
                      <img src={url} alt={`Space preview ${idx + 1}`} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        aria-label="Remove photo"
                        onClick={() => setForm({ ...form, photos: form.photos.filter((_, i) => i !== idx) })}
                        className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between pt-4 border-t border-surface-border">
                <button type="button" onClick={() => setWizardStep(2)} className="btn-outline">Back</button>
                <button type="submit" disabled={busy || uploadingPhoto} className="btn-primary px-6">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {busy ? 'Saving...' : form.id ? 'Save Changes' : 'Submit for Verification'}
                </button>
              </div>
            </div>
          )}
        </form>
      ) : tab === 'bookings' ? (
        <div className="mt-6 space-y-4">
          {bookings.length === 0 ? (
            <EmptyState title="No incoming bookings yet" body="Real driver bookings for your verified spaces will appear here." />
          ) : (
            bookings.map((b) => {
              const meta = BOOKING_STATUS_META[b.status] || { label: b.status, cls: 'bg-surface-muted' };
              return (
                <article key={b.id} className="card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`badge ${meta.cls}`}>{meta.label}</span>
                      <span className="font-mono text-xs font-bold">{b.bookingCode}</span>
                    </div>
                    <span className="font-bold text-brand">{formatInr(b.rentInr)} rent</span>
                  </div>
                  <div className="text-sm">
                    <strong className="text-ink">{b.spaceTitle}</strong> — {b.driverName} ({b.vehicleType?.toUpperCase()} {b.vehicleNumber || ''})
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {b.startIst || formatIst(b.startUtc)} to {b.endIst || formatIst(b.endUtc)} IST
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-border">
                    {b.status === 'pending_owner' && (
                      <>
                        <button type="button" disabled={busy} onClick={() => bookingAction(b.id, 'owner_accept')} className="btn-primary py-1.5 px-3 text-xs">Accept</button>
                        <button type="button" disabled={busy} onClick={() => bookingAction(b.id, 'owner_decline')} className="btn-outline py-1.5 px-3 text-xs text-red-600">Decline & Refund</button>
                      </>
                    )}
                    {b.status === 'confirmed' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Enter PE-XXXXXX"
                          value={checkinCodes[b.id] || ''}
                          onChange={(e) => setCheckinCodes({ ...checkinCodes, [b.id]: e.target.value.toUpperCase() })}
                          className="input w-40 py-1.5 text-xs font-mono uppercase"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => bookingAction(b.id, 'owner_checkin', { bookingCode: checkinCodes[b.id] || '' })}
                          className="btn-primary py-1.5 px-3 text-xs"
                        >
                          Check In Driver
                        </button>
                        <button type="button" disabled={busy} onClick={() => bookingAction(b.id, 'owner_decline')} className="btn-ghost py-1.5 px-3 text-xs text-red-600">Decline</button>
                      </div>
                    )}
                    {(b.status === 'checked_in' || b.status === 'confirmed') && (
                      <button type="button" disabled={busy} onClick={() => bookingAction(b.id, 'owner_complete')} className="btn-secondary py-1.5 px-3 text-xs">
                        Mark Completed
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <div className="text-xs font-semibold uppercase text-ink-tertiary">Total Real Rent Earned</div>
              <div className="mt-1 text-2xl font-extrabold text-ink">{formatInr(earnings?.summary?.totalRentInr || 0)}</div>
              <div className="mt-1 text-xs text-ink-secondary">{earnings?.summary?.paidBookingsCount || 0} paid booking(s)</div>
            </div>
            <div className="card p-5">
              <div className="text-xs font-semibold uppercase text-ink-tertiary">Upcoming / Active</div>
              <div className="mt-1 text-2xl font-extrabold text-ink">{formatInr(earnings?.summary?.upcomingEarningsInr || 0)}</div>
              <div className="mt-1 text-xs text-ink-secondary">{earnings?.summary?.pendingRequestsCount || 0} awaiting approval</div>
            </div>
            <div className="card p-5">
              <div className="text-xs font-semibold uppercase text-ink-tertiary">Available (Demo Balance)</div>
              <div className="mt-1 text-2xl font-extrabold text-brand dark:text-[#4ade80]">
                {formatInr(earnings?.summary?.availableDemoBalanceInr || 0)}
              </div>
              <div className="mt-1 text-xs text-ink-secondary">Status-only Demo payout</div>
            </div>
          </div>

          <EarningsChart data={earnings?.weeklyChart || []} />

          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-ink">Demo Payout Request</h3>
                <p className="text-xs text-ink-secondary">
                  Status-only request. ParkEasy never asks for or stores bank account or UPI details.
                </p>
              </div>
              <span className="badge-neutral">Demo Mode</span>
            </div>

            <form onSubmit={requestDemoPayout} className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1 max-w-xs">
                <label htmlFor="po-amt" className="label">Amount (₹)</label>
                <input
                  id="po-amt"
                  type="number"
                  min="1"
                  max={earnings?.summary?.availableDemoBalanceInr || 0}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder={`Max ${earnings?.summary?.availableDemoBalanceInr || 0}`}
                  className="input"
                />
              </div>
              <button
                type="submit"
                disabled={busy || (earnings?.summary?.availableDemoBalanceInr || 0) <= 0}
                className="btn-primary"
              >
                <IndianRupee className="h-4 w-4" aria-hidden="true" />
                Request Demo Payout
              </button>
            </form>

            {earnings?.payouts?.length > 0 && (
              <div className="divide-y divide-surface-border border-t border-surface-border pt-2">
                {earnings.payouts.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <span className="font-bold text-ink">{formatInr(p.amountInr)}</span>
                      <span className="ml-2 text-xs text-ink-tertiary">{formatIst(p.createdAtUtc)}</span>
                    </div>
                    <span className="badge-brand">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
