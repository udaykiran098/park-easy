import React from 'react';
import { formatInr } from '../../lib/time.js';

export function EarningsChart({ data = [] }) {
  const maxVal = Math.max(10, ...data.map((d) => Number(d.amountInr) || 0));
  const hasAny = data.some((d) => (Number(d.amountInr) || 0) > 0);

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-ink">Weekly Earnings (Last 7 IST Days)</h3>
          <p className="text-xs text-ink-secondary">
            Calculated exclusively from real paid bookings.
          </p>
        </div>
        {!hasAny && <span className="badge-neutral">No bookings yet</span>}
      </div>

      <div className="w-full overflow-x-auto">
        <div
          className="grid grid-cols-7 gap-2 items-end h-48 min-w-[320px] pt-6 pb-1 px-1"
          role="img"
          aria-label="Bar chart of weekly parking rental earnings in INR"
        >
          {data.map((d) => {
            const val = Number(d.amountInr) || 0;
            const pct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 4;
            return (
              <div key={d.dateKey} className="flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[10px] font-semibold text-ink-secondary tabular-nums">
                  {val > 0 ? formatInr(val) : '₹0'}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[44px] rounded-t-xl transition-all duration-300 ${
                      val > 0 ? 'bg-brand hover:bg-brand-dark' : 'bg-surface-muted'
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${d.label}: ${formatInr(val)} (${d.bookings} booking${d.bookings === 1 ? '' : 's'})`}
                  />
                </div>
                <span className="text-[10px] font-medium text-ink-tertiary text-center leading-tight">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
