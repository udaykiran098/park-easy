import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.jsx';

export function FaqPage() {
  const { t } = useLanguage();
  const items = t('faq.items');
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t('faq.title')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-secondary">{t('faq.subtitle')}</p>
      </header>

      <div className="mt-10 space-y-3">
        {items.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `faq-panel-${index}`;
          const btnId = `faq-button-${index}`;
          return (
            <div key={item.q} className="card overflow-hidden">
              <button
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : index)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                <span className="text-sm sm:text-base">{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-ink-tertiary transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-brand' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className="border-t border-surface-border px-5 py-4 text-sm leading-relaxed text-ink-secondary animate-fade-in"
                >
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-10 rounded-2xl border border-surface-border bg-surface-card p-6 text-center">
        <p className="text-sm text-ink-secondary">Still have a question about ParkEasy?</p>
        <Link to="/contact" className="btn-secondary mt-3">
          {t('nav.contact')}
        </Link>
      </div>
    </div>
  );
}
