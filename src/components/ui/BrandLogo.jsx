import React from 'react';

export function BrandLogo({ className = 'w-9 h-9', showText = true, subtitle = '' }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-soft ${className}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" className="w-[62%] h-[62%]" fill="none">
          <path
            d="M11 7.5H20.5C24.642 7.5 28 10.858 28 15C28 19.142 24.642 22.5 20.5 22.5H16V28.5H11V7.5ZM16 12.2V17.8H20.2C21.746 17.8 23 16.546 23 15C23 13.454 21.746 12.2 20.2 12.2H16Z"
            fill="currentColor"
          />
          <circle cx="25.5" cy="27" r="2.6" fill="#E8F5EC" />
        </svg>
      </span>
      {showText && (
        <span className="flex flex-col leading-tight">
          <span className="text-lg font-extrabold tracking-tight text-ink">
            Park<span className="text-brand dark:text-[#4ade80]">Easy</span>
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-ink-tertiary">{subtitle}</span>
          )}
        </span>
      )}
    </span>
  );
}
