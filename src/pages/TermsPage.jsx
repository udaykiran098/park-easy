import React from 'react';
import { useLanguage } from '../context/LanguageContext.jsx';

const SECTIONS = [
  {
    title: '1. Prototype Nature & Zero Real Charges',
    body: 'ParkEasy is a working demonstration prototype built for Indian parking rentals. No real money is collected. Payment flows run in Razorpay Test Mode or a clearly labelled Demo Payment Mode.',
  },
  {
    title: '2. Bookings, Holds & Pricing',
    body: 'All booking prices are computed solely on the server as hourly rent multiplied by the selected duration plus a flat Rs.5 platform fee. Starting checkout places a 5-minute hold via a Firestore transaction to reduce double-booking risks.',
  },
  {
    title: '3. Cancellations & Refunds',
    body: 'Drivers may cancel free of charge up to 1 hour before the scheduled start time (displayed in IST). Late or declined test/demo payments trigger an automatic test/demo refund state update.',
  },
  {
    title: '4. Owner Listings & Verification',
    body: 'Space owners are responsible for accurate pricing, vehicle dimensions, entrance pins, and lawful permission to rent the listed parking bay. Public visibility requires administrator verification.',
  },
  {
    title: '5. Acceptable Use',
    body: 'Users must not bypass rate limits, manipulate booking requests, upload unlawful imagery, or interfere with OTP authentication. Violations may result in listing removal or account restriction.',
  },
];

export function TermsPage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
        {t('legal.termsTitle')}
      </h1>
      <p className="mt-2 text-xs font-medium uppercase tracking-wide text-ink-tertiary">
        {t('legal.updated')}
      </p>
      <div className="mt-8 space-y-6">
        {SECTIONS.map((s) => (
          <section key={s.title} className="card p-6">
            <h2 className="text-base font-bold text-ink">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
