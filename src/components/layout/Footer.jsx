import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../ui/BrandLogo.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

export function Footer() {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-surface-border bg-surface-card">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <BrandLogo />
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{t('footer.summary')}</p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-tertiary">
              {t('footer.product')}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/search" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('nav.find')}
                </Link>
              </li>
              <li>
                <Link to="/list-space" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('nav.list')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('nav.signIn')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-tertiary">
              {t('footer.company')}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/how-it-works" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('nav.howItWorks')}
                </Link>
              </li>
              <li>
                <Link to="/faq" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('nav.faq')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('nav.contact')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink-tertiary">
              {t('footer.legal')}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/terms" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('legal.termsTitle')}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-ink-secondary hover:text-brand transition-colors">
                  {t('legal.privacyTitle')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-surface-border pt-6 text-xs text-ink-tertiary sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {year} {t('footer.copyright')}
          </p>
          <p>{t('footer.osmNote')}</p>
        </div>
      </div>
    </footer>
  );
}
