import React from 'react';
import { useLanguage } from '../context/LanguageContext.jsx';

const SECTIONS = [
  {
    title: '1. Data We Collect',
    body: 'When you sign in, ParkEasy stores your basic Firebase Authentication profile (name, email, avatar URL) and the parking listings, favourites, bookings, and reviews you actively create.',
  },
  {
    title: '2. Security of One-Time Passcodes (OTP)',
    body: 'Email OTP codes are generated on the server with cryptographic randomness, sent via Brevo, and stored only as keyed HMAC hashes with 5-minute expiry, single use, and attempt limits.',
  },
  {
    title: '3. Location & Maps',
    body: 'GPS coordinates are requested only when you tap the locate action and are never tracked in the background. Address searches are proxied cleanly through Nominatim with OpenStreetMap attribution.',
  },
  {
    title: '4. Payment & Payout Safety',
    body: 'ParkEasy never stores card numbers, UPI PINs, or owner bank account details. Owner payout requests operate strictly in Demo status-only mode.',
  },
  {
    title: '5. Local Preferences & Cookies',
    body: 'Only lightweight localStorage preferences are used to remember your selected language (English, Telugu, or Hindi) and light/dark theme.',
  },
];

export function PrivacyPage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
        {t('legal.privacyTitle')}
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
