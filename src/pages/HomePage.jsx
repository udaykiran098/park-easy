import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export function HomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned) {
      navigate(`/search?q=${encodeURIComponent(cleaned)}`);
    } else {
      navigate('/search');
    }
  };

  const driverFeatures = t('home.driverFeatures');
  const ownerFeatures = t('home.ownerFeatures');
  const driverSteps = t('how.driverSteps').slice(0, 3);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-surface-border bg-gradient-to-b from-brand-tint/70 via-surface-bg to-surface-bg dark:from-brand-tint-dark/60 dark:via-surface-bg dark:to-surface-bg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-72 max-w-4xl rounded-full bg-brand/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-3xl text-center animate-fade-up">
            <span className="badge-brand">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {t('home.badge')}
            </span>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1]">
              {t('home.heroTitle')}{' '}
              <span className="text-brand dark:text-[#4ade80]">{t('home.heroTitleAccent')}</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              {t('home.heroSubtitle')}
            </p>

            {/* Quick Search Bar */}
            <form
              onSubmit={handleSearch}
              role="search"
              aria-label={t('home.ctaFind')}
              className="mx-auto mt-8 flex max-w-xl flex-col gap-2 rounded-2xl border border-surface-border bg-surface-card p-2 shadow-card sm:flex-row sm:items-center"
            >
              <label htmlFor="hero-search" className="sr-only">
                {t('home.searchPlaceholder')}
              </label>
              <div className="relative flex flex-1 items-center">
                <MapPin
                  className="pointer-events-none ml-2.5 h-4 w-4 shrink-0 text-ink-tertiary"
                  aria-hidden="true"
                />
                <input
                  id="hero-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('home.searchPlaceholder')}
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-ink placeholder:text-ink-tertiary focus:outline-none"
                />
              </div>
              <button type="submit" className="btn-primary w-full sm:w-auto px-5 py-2.5">
                <Search className="h-4 w-4" aria-hidden="true" />
                {t('home.searchBtn')}
              </button>
            </form>

            {/* Primary CTAs */}
            <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/search" className="btn-secondary w-full sm:w-auto">
                <Car className="h-4 w-4" aria-hidden="true" />
                {t('home.ctaFind')}
              </Link>
              <Link to="/list-space" className="btn-outline w-full sm:w-auto">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {t('home.ctaList')}
              </Link>
            </div>

            {/* Trust Safeguards (Real system rules, zero invented stats) */}
            <ul className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs font-medium text-ink-secondary sm:text-sm">
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                {t('home.trustServerPrice')}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                {t('home.trustHold')}
              </li>
              <li className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-brand shrink-0" aria-hidden="true" />
                {t('home.trustCancel')}
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Dual Value Proposition */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {t('home.modesTitle')}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
            {t('home.modesSubtitle')}
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <article className="card flex flex-col p-6 sm:p-8 transition-shadow hover:shadow-card">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
              <Car className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-xl font-bold text-ink">{t('home.driverCardTitle')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {t('home.driverCardDesc')}
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-ink-secondary flex-1">
              {driverFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Link to="/search" className="btn-primary w-full sm:w-auto">
                {t('home.ctaFind')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>

          <article className="card flex flex-col p-6 sm:p-8 transition-shadow hover:shadow-card">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-5 text-xl font-bold text-ink">{t('home.ownerCardTitle')}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {t('home.ownerCardDesc')}
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-ink-secondary flex-1">
              {ownerFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <Link to="/list-space" className="btn-secondary w-full sm:w-auto">
                {t('home.ctaList')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </section>

      {/* Three Simple Steps */}
      <section className="border-y border-surface-border bg-surface-card">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {t('home.howMiniTitle')}
            </h2>
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-brand-dark dark:text-[#4ade80]"
            >
              {t('home.howMiniCta')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {driverSteps.map((step, index) => (
              <div key={step.title} className="rounded-2xl border border-surface-border bg-surface-bg p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand text-xs font-bold text-white">
                  0{index + 1}
                </span>
                <h3 className="mt-4 text-base font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Transparent Zero-Fake-Data Notice */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-brand/20 bg-brand-tint/60 p-5 sm:flex-row sm:items-center dark:border-brand/30 dark:bg-brand-tint-dark/50">
          <Info className="h-5 w-5 shrink-0 text-brand dark:text-[#86efac]" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-ink-secondary">{t('home.liveDataNote')}</p>
        </div>
      </section>
    </div>
  );
}
