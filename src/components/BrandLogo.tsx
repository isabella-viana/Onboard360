import React from 'react';
import { Contrast, Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark' | 'black';

export function Onboard360Mark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M8.5 22C9.6 14.3 16.1 8.5 24 8.5C29.6 8.5 34.5 11.4 37.3 15.9"
        stroke="#DDD7FA"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M33.4 15.4L37.6 16.3L38.2 12.1"
        stroke="#DDD7FA"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39.5 26C38.4 33.7 31.9 39.5 24 39.5C18.4 39.5 13.5 36.6 10.7 32.1"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M14.6 32.6L10.4 31.7L9.8 35.9"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="24"
        y="28"
        textAnchor="middle"
        fill="currentColor"
        fontFamily="Poppins, Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
        fontSize="12.6"
        fontWeight="700"
        letterSpacing="-0.5"
      >
        360
      </text>
    </svg>
  );
}

export function BrandLogo({
  size = 'md',
  compact = false,
  onDark = false,
  showIcon = true,
  onClick,
  title,
}: {
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
  onDark?: boolean;
  showIcon?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const boxClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-[9px]'
      : size === 'lg'
        ? 'h-11 w-11 rounded-[12px]'
        : 'h-9 w-9 rounded-[10px]';
  const markClass = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-8 w-8' : 'h-7 w-7';
  const textClass = !showIcon
    ? size === 'sm'
      ? 'text-[18px]'
      : size === 'lg'
        ? 'text-[23px]'
        : 'text-[21px]'
    : size === 'sm'
      ? 'text-[16px]'
      : size === 'lg'
        ? 'text-[21px]'
        : 'text-[19px]';

  const content = (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none group">
      {showIcon && (
        <span
          className={`${boxClass} inline-flex items-center justify-center bg-[#51449B] border border-[#8F82E2]/35 shadow-[0_4px_14px_rgba(81,68,155,0.2)] text-white transition-transform duration-150 group-hover:scale-[1.03] shrink-0`}
          aria-hidden="true"
        >
          <Onboard360Mark className={markClass} />
        </span>
      )}
      {!compact ? (
        <span className="inline-flex items-baseline leading-none">
          <span
            className={`font-display tracking-[-0.03em] transition-opacity duration-150 group-hover:opacity-90 ${textClass} ${
              !showIcon ? 'font-medium' : 'font-semibold'
            } ${onDark ? 'text-[#F4F5FA]' : 'text-[#172033] dark:text-[#F4F5F9]'}`}
          >
            Onboard
            <span
              className={`font-semibold ${
                onDark ? 'text-[#B2A6F4]' : 'text-[#51449B] dark:text-[#B2A6F4]'
              }`}
            >
              360
            </span>
          </span>
        </span>
      ) : !showIcon ? (
        <span
          className={`font-display text-[15px] tracking-[-0.03em] leading-none font-semibold ${
            onDark ? 'text-[#B2A6F4]' : 'text-[#51449B] dark:text-[#B2A6F4]'
          }`}
        >
          360
        </span>
      ) : null}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className="inline-flex items-center cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#51449B]"
      >
        {content}
      </button>
    );
  }

  return content;
}

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  title: string;
  Icon: typeof Sun;
}> = [
  { id: 'light', label: 'Claro', title: 'Tema Claro', Icon: Sun },
  { id: 'dark', label: 'Noturno', title: 'Tema Noturno', Icon: Moon },
  { id: 'black', label: 'Dark', title: 'Tema Dark (Fundo Preto)', Icon: Contrast },
];

export function ThemeToggle({
  theme,
  onToggle,
}: {
  theme: ThemeMode;
  onToggle: (next?: ThemeMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Selecionar tema da interface"
      className="inline-flex items-center p-1 gap-0.5 rounded-[10px] border border-[#DFDAF2] dark:border-[#2C3156] bg-white dark:bg-[#141F35] shrink-0"
    >
      {THEME_OPTIONS.map(({ id, label, title, Icon }) => {
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onToggle(id)}
            aria-pressed={active}
            aria-label={title}
            title={title}
            className={`inline-flex items-center gap-1.5 h-7.5 px-2.5 rounded-[7px] text-[11px] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#51449B] ${
              active
                ? 'bg-[#51449B] text-white shadow-xs'
                : 'text-[#667085] dark:text-[#A9B3C7] hover:text-[#172033] dark:hover:text-[#F4F5F9] hover:bg-[#F4F3F8] dark:hover:bg-[#192640]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
