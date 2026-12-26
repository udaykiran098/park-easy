import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Car, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export function HowItWorksPage() {
  const { t } = useLanguage();
  const driverSteps = t('how.driverSteps');
  const ownerSteps = t('how.ownerSteps');
  const rules = t('how.rules');

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t('how.title')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-secondary">{t('how.subtitle')}</p>
      </header>

      <section className="mt-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
            <Car className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-bold text-ink">{t('how.driverTitle')}</h2>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {driverSteps.map((step, i) => (
            <article key={step.title} className="card p-5">
              <span className="text-xs font-bold text-brand dark:text-[#4ade80]">
                0{i + 1}
              </span>
              <h3 className="mt-1.5 text-base font-bold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-bold text-ink">{t('how.ownerTitle')}</h2>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {ownerSteps.map((step, i) => (
            <article key={step.title} className="card p-5">
              <span className="text-xs font-bold text-brand dark:text-[#4ade80]">
                0{i + 1}
              </span>
              <h3 className="mt-1.5 text-base font-bold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{step.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 card p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2 className="text-lg font-bold text-ink">{t('how.rulesTitle')}</h2>
        </div>
        <ul className="mt-4 space-y-2.5 text-sm text-ink-secondary">
          {rules.map((rule) => (
            <li key={rule} className="flex items-start gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/search" className="btn-primary">
            {t('home.ctaFind')}
          </Link>
          <Link to="/list-space" className="btn-outline">
            {t('home.ctaList')}
          </Link>
        </div>
      </section>
    </div>
  );
}
