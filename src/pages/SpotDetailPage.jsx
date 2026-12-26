import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  Loader2,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { AMENITY_LIST, VEHICLE_LIST } from '../lib/constants.js';
import { formatCountdown, formatInr, formatIst, getDefaultIstSlot, istLocalToUtcIso } from '../lib/time.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ParkingMap } from '../components/map/ParkingMap.jsx';
import { ErrorState, LoadingState } from '../components/ui/States.jsx';

export function SpotDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, favouriteIds, toggleFavourite } = useAuth();

  const defaults = getDefaultIstSlot();
  const [space, setSpace] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [vehicleType, setVehicleType] = useState('car');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [dateStr, setDateStr] = useState(defaults.date);
  const [timeStr, setTimeStr] = useState(defaults.time);
  const [durationHours, setDurationHours] = useState(2);

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');

  const [holdData, setHoldData] = useState(null); // { bookingId, booking, paymentOrder }
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiFetch(`/api/spaces-get?id=${encodeURIComponent(id)}`, { auth: false });
        if (!active) return;
        setSpace(res.space);
        setReviews(res.reviews || []);
        const firstAvailable = ['car', 'suv', 'ev', 'bike'].find((v) => (res.space?.capacity?.[v] || 0) > 0);
        if (firstAvailable) setVehicleType(firstAvailable);
      } catch (err) {
        if (active) setError(err.message || 'Could not load parking spot.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  // Server-only quote calculation
  useEffect(() => {
    if (!space) return;
    const startUtc = istLocalToUtcIso(dateStr, timeStr);
    if (!startUtc) return;
    let active = true;
    setQuoteLoading(true);
    setQuoteError('');
    apiFetch('/api/bookings-quote', {
      method: 'POST',
      auth: false,
      body: { spaceId: space.id, vehicleType, startUtc, durationHours: Number(durationHours) },
    })
      .then((res) => {
        if (active) setQuote(res.quote);
      })
      .catch((err) => {
        if (active) {
          setQuote(null);
          setQuoteError(err.message);
        }
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [space?.id, vehicleType, dateStr, timeStr, durationHours]);

  // Live 5-minute hold countdown
  useEffect(() => {
    if (!holdData) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [holdData]);

  const handleStartHold = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: `/spot/${id}` } });
      return;
    }
    setPayError('');
    setPayBusy(true);
    try {
      const startUtc = istLocalToUtcIso(dateStr, timeStr);
      const res = await apiFetch('/api/bookings-create-hold', {
        method: 'POST',
        body: {
          spaceId: space.id,
          vehicleType,
          vehicleNumber,
          startUtc,
          durationHours: Number(durationHours),
        },
      });
      setHoldData(res);
      setNowMs(Date.now());
    } catch (err) {
      setPayError(err.message || 'Could not hold slot.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleDemoPay = async (outcome) => {
    if (!holdData) return;
    setPayBusy(true);
    setPayError('');
    try {
      const { bookingId, paymentOrder } = holdData;
      const sig =
        outcome === 'declined' ? paymentOrder.demoDeclineToken : paymentOrder.demoConfirmToken;
      const res = await apiFetch('/api/bookings-verify-payment', {
        method: 'POST',
        body: {
          bookingId,
          orderId: paymentOrder.orderId,
          signature: sig,
          demoOutcome: outcome,
        },
      });
      if (outcome === 'declined') {
        setHoldData(null);
        setPayError(res.message || 'Demo payment declined and refunded.');
        return;
      }
      navigate('/bookings', { state: { booked: bookingId } });
    } catch (err) {
      setPayError(err.message || 'Payment verification failed.');
    } finally {
      setPayBusy(false);
    }
  };

  const handleRazorpayPay = () => {
    if (!holdData?.paymentOrder?.keyId) return;
    const { bookingId, paymentOrder } = holdData;
    const openCheckout = () => {
      const rzp = new window.Razorpay({
        key: paymentOrder.keyId,
        amount: paymentOrder.amountPaise,
        currency: 'INR',
        name: 'ParkEasy',
        description: `Parking: ${space.title}`,
        order_id: paymentOrder.orderId,
        handler: async (resp) => {
          setPayBusy(true);
          try {
            await apiFetch('/api/bookings-verify-payment', {
              method: 'POST',
              body: {
                bookingId,
                orderId: resp.razorpay_order_id,
                paymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
                amountPaise: paymentOrder.amountPaise,
              },
            });
            navigate('/bookings', { state: { booked: bookingId } });
          } catch (err) {
            setPayError(err.message);
          } finally {
            setPayBusy(false);
          }
        },
      });
      rzp.open();
    };

    if (window.Razorpay) {
      openCheckout();
    } else {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = openCheckout;
      script.onerror = () => setPayError('Could not load Razorpay checkout script.');
      document.body.appendChild(script);
    }
  };

  if (loading) return <LoadingState message="Loading parking space..." />;
  if (error || !space) return <div className="mx-auto max-w-2xl px-4 py-12"><ErrorState message={error} onRetry={() => navigate('/search')} /></div>;

  const isFav = favouriteIds.includes(space.id);
  const enabledVehicles = VEHICLE_LIST.filter((v) => (space.capacity?.[v.id] || 0) > 0);
  const holdExpired = holdData && nowMs >= (holdData.booking?.holdExpiresMs || 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <Link to="/search" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Search
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-12">
        {/* Left Details Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Photos */}
          {space.photos?.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {space.photos.map((p, idx) => (
                <div
                  key={idx}
                  className={`relative overflow-hidden rounded-2xl border border-surface-border bg-surface-muted ${
                    idx === 0 ? 'sm:col-span-2 h-64 sm:h-80' : 'h-40'
                  }`}
                >
                  <img src={p.url} alt={`${space.title} photo ${idx + 1}`} className="h-full w-full object-cover" />
                  {p.mode === 'demo' && (
                    <span className="badge absolute bottom-2 right-2 bg-black/70 text-white">
                      Demo Photo
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-52 items-center justify-center rounded-2xl border border-surface-border bg-surface-muted text-ink-tertiary">
              <MapPin className="h-10 w-10" aria-hidden="true" />
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {space.verificationStatus === 'verified' && (
                  <span className="badge-brand">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Admin Verified
                  </span>
                )}
                {space.autoApprove && (
                  <span className="badge-neutral">
                    <Zap className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Instant Approval
                  </span>
                )}
              </div>
              <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {space.title}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-secondary">
                <MapPin className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                {space.address} {space.city ? `(${space.city})` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleFavourite(space.id).catch((e) => setPayError(e.message))}
              className="btn-outline"
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`} aria-hidden="true" />
              {isFav ? 'Saved' : 'Save'}
            </button>
          </div>

          {space.description && (
            <section className="card p-5">
              <h2 className="text-base font-bold text-ink">About this space</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary whitespace-pre-line">
                {space.description}
              </p>
              {space.instructions && (
                <div className="mt-4 rounded-xl bg-brand-tint p-3.5 text-xs text-ink-secondary dark:bg-brand-tint-dark">
                  <strong className="text-ink">Arrival instructions:</strong> {space.instructions}
                </div>
              )}
            </section>
          )}

          {/* Amenities */}
          {space.amenities?.length > 0 && (
            <section className="card p-5">
              <h2 className="text-base font-bold text-ink">Amenities</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {space.amenities.map((id) => {
                  const found = AMENITY_LIST.find((a) => a.id === id);
                  return (
                    <span key={id} className="badge-neutral">
                      <CheckCircle2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                      {found?.label || id}
                    </span>
                  );
                })}
              </div>
            </section>
          )}

          {/* Map & Google Maps link */}
          <section className="card p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-ink">Exact Entrance Location</h2>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${space.lat},${space.lng}`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                Google Maps
              </a>
            </div>
            <ParkingMap
              spaces={[{ ...space, displayRate: space.rates?.[vehicleType] || space.hourlyRate }]}
              center={{ lat: space.lat, lng: space.lng, zoom: 15 }}
              selectedId={space.id}
              heightClass="h-[260px]"
            />
          </section>

          {/* Real Reviews only */}
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Driver Reviews</h2>
              {space.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-ink">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {space.ratingAvg} ({space.ratingCount})
                </span>
              )}
            </div>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-ink-tertiary">
                No reviews yet. Reviews appear strictly after drivers complete a real booking.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {reviews.map((r) => (
                  <article key={r.id} className="rounded-xl border border-surface-border p-4">
                    <div className="flex items-center justify-between text-sm">
                      <strong className="text-ink">{r.driverName}</strong>
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                        {r.rating}/5
                      </span>
                    </div>
                    {r.comment && <p className="mt-1.5 text-sm text-ink-secondary">{r.comment}</p>}
                    <p className="mt-1 text-[11px] text-ink-tertiary">{formatIst(r.createdAtUtc)}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Booking Panel */}
        <aside className="lg:col-span-5">
          <div className="card sticky top-20 p-6 shadow-card">
            {!holdData ? (
              <form onSubmit={handleStartHold} className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-surface-border pb-4">
                  <div>
                    <span className="text-2xl font-extrabold text-ink">
                      {formatInr(space.rates?.[vehicleType] || space.hourlyRate)}
                    </span>
                    <span className="text-sm text-ink-tertiary"> / hour</span>
                  </div>
                  <span className="text-xs font-medium text-ink-secondary">
                    + ₹5 flat fee
                  </span>
                </div>

                {payError && (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200">
                    {payError}
                  </div>
                )}

                <div>
                  <label htmlFor="bk-vehicle" className="label">Vehicle Type</label>
                  <select
                    id="bk-vehicle"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="input"
                  >
                    {enabledVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label} — {formatInr(space.rates?.[v.id] || space.hourlyRate)}/hr ({space.capacity[v.id]} slots)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="bk-plate" className="label">Vehicle Number (Optional)</label>
                  <input
                    id="bk-plate"
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. TS09AB1234"
                    className="input font-mono uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bk-date" className="label">Date (IST)</label>
                    <input
                      id="bk-date"
                      type="date"
                      required
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-time" className="label">Start Time (IST)</label>
                    <input
                      id="bk-time"
                      type="time"
                      required
                      value={timeStr}
                      onChange={(e) => setTimeStr(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bk-hours" className="label">Duration (Hours)</label>
                  <input
                    id="bk-hours"
                    type="number"
                    min="1"
                    max="168"
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    className="input"
                  />
                </div>

                {/* Server Price Breakdown */}
                <div className="rounded-xl border border-surface-border bg-surface-muted p-4 text-sm space-y-2">
                  {quoteLoading ? (
                    <div className="flex items-center gap-2 text-xs text-ink-secondary">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Calculating price on server...
                    </div>
                  ) : quoteError ? (
                    <p className="text-xs text-red-700 dark:text-red-300">{quoteError}</p>
                  ) : quote ? (
                    <>
                      <div className="flex justify-between text-ink-secondary">
                        <span>
                          {formatInr(quote.hourlyRateInr)} × {quote.billableHours} hr{quote.billableHours === 1 ? '' : 's'}
                        </span>
                        <span className="font-medium text-ink">{formatInr(quote.rentInr)}</span>
                      </div>
                      <div className="flex justify-between text-ink-secondary">
                        <span>Platform fee</span>
                        <span className="font-medium text-ink">{formatInr(quote.platformFeeInr)}</span>
                      </div>
                      <div className="flex justify-between border-t border-surface-border pt-2 font-bold text-ink">
                        <span>Total</span>
                        <span className="text-brand dark:text-[#4ade80]">{formatInr(quote.totalInr)}</span>
                      </div>
                      <p className="flex items-center gap-1.5 pt-1 text-[11px] text-ink-tertiary">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {quote.startIst} — {quote.endIst} IST
                      </p>
                    </>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={payBusy || quoteLoading || !quote}
                  className="btn-primary w-full py-3"
                >
                  {payBusy ? 'Holding slot...' : user ? 'Hold Slot for 5 Minutes & Pay' : 'Sign In to Book'}
                </button>

                <p className="text-center text-[11px] text-ink-tertiary">
                  Free cancellation until 1 hour before start. Stored in UTC, displayed in IST.
                </p>
              </form>
            ) : (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="badge-brand">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {holdExpired
                      ? 'Hold Expired'
                      : `Held: ${formatCountdown(holdData.booking.holdExpiresMs, nowMs)}`}
                  </span>
                  <span className="font-mono text-xs font-bold text-ink-secondary">
                    {holdData.booking.bookingCode}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-ink">Complete Payment</h2>
                <p className="text-xs text-ink-secondary">
                  {holdData.paymentOrder.mode === 'demo'
                    ? 'Demo Payment Mode is active (Razorpay keys skipped). Zero real money is charged.'
                    : 'Razorpay Test Mode is active. Zero real money is charged.'}
                </p>

                <div className="rounded-xl bg-surface-muted p-4 text-sm space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Rent ({holdData.booking.billableHours}h)</span>
                    <span>{formatInr(holdData.booking.rentInr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Platform fee</span>
                    <span>{formatInr(holdData.booking.platformFeeInr)}</span>
                  </div>
                  <div className="flex justify-between border-t border-surface-border pt-2 font-bold">
                    <span>Amount due</span>
                    <span>{formatInr(holdData.booking.totalInr)}</span>
                  </div>
                </div>

                {holdExpired && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Your 5-minute hold expired. Paying now tests automatic late-payment refunding.</span>
                  </div>
                )}

                {payError && (
                  <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{payError}</p>
                )}

                {holdData.paymentOrder.mode === 'demo' ? (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={payBusy}
                      onClick={() => handleDemoPay('paid')}
                      className="btn-primary w-full py-3"
                    >
                      {payBusy ? 'Verifying...' : `Pay ${formatInr(holdData.booking.totalInr)} (Demo Success)`}
                    </button>
                    <button
                      type="button"
                      disabled={payBusy}
                      onClick={() => handleDemoPay('declined')}
                      className="btn-outline w-full py-2.5 text-xs"
                    >
                      Simulate Declined Payment (Tests Auto-Refund)
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={payBusy}
                    onClick={handleRazorpayPay}
                    className="btn-primary w-full py-3"
                  >
                    Pay {formatInr(holdData.booking.totalInr)} with Razorpay Test
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setHoldData(null)}
                  className="btn-ghost w-full text-xs"
                >
                  Change booking time
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
