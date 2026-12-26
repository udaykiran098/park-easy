import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-widest text-brand dark:text-[#4ade80]">
        {t('notFound.code')}
      </p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
        {t('notFound.title')}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{t('notFound.body')}</p>
      <Link to="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('notFound.backHome')}
      </Link>
    </div>
  );
}
