import { getDb } from './_lib/firebase.mjs';
import { handleError, handlePreflight, json, requireAuth } from './_lib/http.mjs';

const EARNING_STATUSES = ['confirmed', 'checked_in', 'completed'];

function istDateKey(isoUtc) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(isoUtc));
}

function istDayLabel(dateKey) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
  }).format(new Date(`${dateKey}T12:00:00+05:30`));
}

export async function handler(event) {
  const pre = handlePreflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed.' }, event);

  try {
    const auth = await requireAuth(event);
    const db = getDb();

    const [bookingsSnap, payoutsSnap] = await Promise.all([
      db.collection('bookings').where('ownerId', '==', auth.uid).get(),
      db.collection('payoutRequests').where('ownerId', '==', auth.uid).get(),
    ]);

    const allBookings = bookingsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const earnedBookings = allBookings.filter((b) => EARNING_STATUSES.includes(b.status) && b.paymentStatus === 'paid');

    const totalRentInr = earnedBookings.reduce((sum, b) => sum + (Number(b.rentInr) || 0), 0);
    const completedBookingsCount = earnedBookings.filter((b) => b.status === 'completed').length;
    const upcomingEarningsInr = earnedBookings
      .filter((b) => b.status === 'confirmed' || b.status === 'checked_in')
      .reduce((sum, b) => sum + (Number(b.rentInr) || 0), 0);

    // Last 7 IST days real earnings chart buckets
    const buckets = [];
    const now = Date.now();
    for (let i = 6; i >= 0; i--) {
      const key = istDateKey(new Date(now - i * 86400000).toISOString());
      buckets.push({ dateKey: key, label: istDayLabel(key), amountInr: 0, bookings: 0 });
    }
    const bucketMap = new Map(buckets.map((b) => [b.dateKey, b]));

    for (const b of earnedBookings) {
      const ts = b.paidAtUtc || b.createdAtUtc;
      if (!ts) continue;
      const key = istDateKey(ts);
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.amountInr += Number(b.rentInr) || 0;
        bucket.bookings += 1;
      }
    }

    const payouts = payoutsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.createdAtUtc || '').localeCompare(String(a.createdAtUtc || '')));

    const demoRequestedTotal = payouts
      .filter((p) => p.status !== 'demo_rejected')
      .reduce((sum, p) => sum + (Number(p.amountInr) || 0), 0);

    const availableDemoBalanceInr = Math.max(0, totalRentInr - demoRequestedTotal);

    return json(
      200,
      {
        ok: true,
        summary: {
          totalRentInr,
          upcomingEarningsInr,
          availableDemoBalanceInr,
          paidBookingsCount: earnedBookings.length,
          completedBookingsCount,
          pendingRequestsCount: allBookings.filter((b) => b.status === 'pending_owner').length,
        },
        weeklyChart: buckets,
        payouts,
      },
      event
    );
  } catch (err) {
    return handleError(err, event);
  }
}
