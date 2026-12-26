import React from 'react';
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';

export function LoadingState({ message, className = '' }) {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 py-14 text-center ${className}`}
    >
      <Loader2 className="h-7 w-7 animate-spin text-brand" aria-hidden="true" />
      <p className="text-sm font-medium text-ink-secondary">{message || t('states.loading')}</p>
    </div>
  );
}

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-live="polite">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5 space-y-3">
          <div className="skeleton h-36 w-full" />
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-3 w-1/2" />
          <div className="skeleton h-9 w-full mt-2" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, body, action }) {
  const { t } = useLanguage();
  return (
    <div className="card mx-auto flex max-w-lg flex-col items-center justify-center px-6 py-12 text-center animate-fade-up">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-ink">{title || t('states.emptyTitle')}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
        {body || t('states.emptyBody')}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, message, onRetry }) {
  const { t } = useLanguage();
  return (
    <div
      role="alert"
      className="card mx-auto flex max-w-lg flex-col items-center justify-center border-red-200 bg-red-50/60 px-6 py-10 text-center dark:border-red-900/50 dark:bg-red-950/20"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-ink">{title || t('states.errorTitle')}</h3>
      {message && <p className="mt-1 text-sm text-ink-secondary">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-outline mt-4">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('states.retry')}
        </button>
      )}
    </div>
  );
}
