import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { translations, LANGUAGES } from '../i18n/translations.js';

const LanguageContext = createContext(null);
const STORAGE_KEY = 'parkeasy_lang';

function resolvePath(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'te' || saved === 'hi') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en-IN' : `${lang}-IN`;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((code) => {
    if (code === 'en' || code === 'te' || code === 'hi') {
      setLangState(code);
    }
  }, []);

  const t = useCallback(
    (key) => {
      const val = resolvePath(translations[lang], key);
      if (val !== undefined) return val;
      const fallback = resolvePath(translations.en, key);
      return fallback !== undefined ? fallback : key;
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, t, languages: LANGUAGES }), [lang, setLang, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
