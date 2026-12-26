import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header.jsx';
import { Footer } from './Footer.jsx';
import { OfflineBanner } from './OfflineBanner.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

export function Layout() {
  const { t } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col bg-surface-bg text-ink">
      <a href="#main-content" className="skip-link">
        {t('skipToContent')}
      </a>
      <OfflineBanner />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
