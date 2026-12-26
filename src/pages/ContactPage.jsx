import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Send, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { apiFetch } from '../lib/api.js';

export function ContactPage() {
  const { t } = useLanguage();
  const topics = t('contact.topics');
  const infoItems = t('contact.infoItems');

  const [form, setForm] = useState({
    name: '',
    email: '',
    topic: topics[0],
    message: '',
  });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
    if (form.name.trim().length < 2 || !emailOk || form.message.trim().length < 10) {
      setError(t('contact.validationError'));
      return;
    }
    setError('');
    setSending(true);
    try {
      await apiFetch('/api/contact', {
        method: 'POST',
        auth: false,
        body: form,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Could not send your message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t('contact.title')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-secondary">{t('contact.subtitle')}</p>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          {submitted ? (
            <div className="card p-6 sm:p-8 text-center animate-fade-up" role="status">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-brand dark:bg-brand-tint-dark dark:text-[#86efac]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-ink">{t('contact.successTitle')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                {t('contact.successBody')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setForm({ name: '', email: '', topic: topics[0], message: '' });
                }}
                className="btn-outline mt-6"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="card space-y-5 p-6 sm:p-8" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
                >
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="label">
                    {t('contact.nameLabel')}
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={t('contact.namePlaceholder')}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="label">
                    {t('contact.emailLabel')}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder={t('contact.emailPlaceholder')}
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-topic" className="label">
                  {t('contact.topicLabel')}
                </label>
                <select
                  id="contact-topic"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  className="input"
                >
                  {topics.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="contact-message" className="label">
                  {t('contact.messageLabel')}
                </label>
                <textarea
                  id="contact-message"
                  rows={5}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder={t('contact.messagePlaceholder')}
                  className="input resize-y"
                />
              </div>

              <button type="submit" disabled={sending} className="btn-primary w-full sm:w-auto">
                <Send className="h-4 w-4" aria-hidden="true" />
                {sending ? t('contact.sending') : t('contact.submit')}
              </button>

              <p className="text-xs text-ink-tertiary">{t('contact.emailNote')}</p>
            </form>
          )}
        </div>

        <aside className="space-y-4 lg:col-span-2">
          <div className="card p-6">
            <h2 className="text-base font-bold text-ink">{t('contact.infoTitle')}</h2>
            <dl className="mt-4 space-y-4 text-sm">
              {infoItems.map((item) => (
                <div key={item.label} className="border-b border-surface-border pb-3 last:border-0 last:pb-0">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-tertiary">
                    {item.label}
                  </dt>
                  <dd className="mt-1 font-medium text-ink">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="card flex items-start gap-3 p-5 text-sm text-ink-secondary">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <p>
              Booking confirmations and OTP codes are sent via Brevo transactional email when you sign in or complete a booking.
            </p>
          </div>
          <div className="card flex items-center gap-3 p-5 text-sm text-ink-secondary">
            <MapPin className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <span>OpenStreetMap India coverage (Leaflet)</span>
          </div>
          <div className="card flex items-center gap-3 p-5 text-sm text-ink-secondary">
            <Mail className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
            <span>Server-side contact relay wires in Step 2</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
