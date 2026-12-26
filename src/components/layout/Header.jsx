import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Download, Globe, LogOut, Menu, Moon, Shield, Sun, X } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatIst } from '../../lib/time.js';

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t, languages } = useLanguage();
  const { user, profile, isAdmin, notifications, unreadCount, signOut, markAllNotificationsRead, refreshNotifications } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const langRef = useRef(null);
  const notifRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    setLangOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) setLangOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
        setMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const navItems = [
    { to: '/search', label: t('nav.find') },
    { to: '/owner', label: user ? 'Owner Studio' : t('nav.list') },
    ...(user ? [{ to: '/bookings', label: 'My Bookings' }] : []),
    { to: '/how-it-works', label: t('nav.howItWorks') },
    { to: '/faq', label: t('nav.faq') },
  ];

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-brand-tint text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]'
        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-surface-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link to="/" className="shrink-0 focus-visible:rounded-xl" aria-label="ParkEasy Home">
          <BrandLogo />
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              <span className="inline-flex items-center gap-1">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Admin
              </span>
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="hidden items-center gap-1.5 rounded-xl border border-brand bg-brand-tint px-3 py-2 text-xs font-semibold text-brand-dark transition-colors hover:bg-[#d8ecde] dark:bg-brand-tint-dark dark:text-[#86efac] xl:inline-flex"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t('installApp')}
            </button>
          )}

          {user && (
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  if (!notifOpen) refreshNotifications();
                }}
                aria-label="Notifications"
                className="btn-ghost relative h-10 w-10 p-0"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-surface-border bg-surface-elevated p-3 shadow-card animate-fade-in">
                  <div className="flex items-center justify-between pb-2 border-b border-surface-border">
                    <span className="text-xs font-bold uppercase text-ink-secondary">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-surface-border">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-ink-tertiary">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <Link
                          key={n.id}
                          to={n.link || '/bookings'}
                          onClick={() => setNotifOpen(false)}
                          className={`block py-2.5 text-xs ${n.read ? 'opacity-70' : 'font-medium'}`}
                        >
                          <div className="text-ink font-semibold">{n.title}</div>
                          <div className="text-ink-secondary mt-0.5">{n.message}</div>
                          <div className="text-[10px] text-ink-tertiary mt-1">{formatIst(n.createdAtUtc)}</div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="relative" ref={langRef}>
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              aria-label={t('nav.language')}
              aria-expanded={langOpen}
              aria-haspopup="listbox"
              className="btn-ghost h-10 px-2.5 text-xs font-semibold uppercase"
            >
              <Globe className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{lang}</span>
            </button>
            {langOpen && (
              <ul
                role="listbox"
                aria-label={t('nav.language')}
                className="absolute right-0 mt-2 w-36 overflow-hidden rounded-xl border border-surface-border bg-surface-elevated p-1 shadow-card animate-fade-in"
              >
                {languages.map((item) => (
                  <li key={item.code} role="option" aria-selected={lang === item.code}>
                    <button
                      type="button"
                      onClick={() => {
                        setLang(item.code);
                        setLangOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        lang === item.code
                          ? 'bg-brand-tint font-semibold text-brand-dark dark:bg-brand-tint-dark dark:text-[#86efac]'
                          : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                      }`}
                    >
                      <span>{item.nativeLabel}</span>
                      <span className="text-[11px] uppercase opacity-70">{item.code}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t('nav.themeLight') : t('nav.themeDark')}
            className="btn-ghost h-10 w-10 p-0"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              title={`Sign out (${profile?.email || user.email})`}
              className="btn-outline hidden sm:inline-flex py-2 px-3 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          ) : (
            <Link to="/login" className="btn-primary hidden sm:inline-flex py-2 px-4">
              {t('nav.signIn')}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t('nav.menu')}
            aria-expanded={menuOpen}
            className="btn-ghost h-10 w-10 p-0 lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-surface-border bg-surface-card px-4 py-3 lg:hidden animate-fade-in"
        >
          <div className="flex flex-col gap-1">
            <NavLink to="/" end className={linkClass}>
              {t('nav.home')}
            </NavLink>
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                Admin Console
              </NavLink>
            )}
            <NavLink to="/contact" className={linkClass}>
              {t('nav.contact')}
            </NavLink>
            <div className="mt-2 flex flex-col gap-2 border-t border-surface-border pt-3">
              {installPrompt && (
                <button type="button" onClick={handleInstall} className="btn-secondary w-full">
                  <Download className="h-4 w-4" aria-hidden="true" />
                  {t('installApp')}
                </button>
              )}
              {user ? (
                <button type="button" onClick={handleSignOut} className="btn-outline w-full">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out ({profile?.email || user.email})
                </button>
              ) : (
                <Link to="/login" className="btn-primary w-full">
                  {t('nav.signIn')}
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
