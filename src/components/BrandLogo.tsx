import React from 'react';
import { Contrast, Moon, Sun } from 'lucide-react';

export type ThemeMode = 'light' | 'dark' | 'black';

export function Onboard360Mark({
  className = 'w-8 h-8',
  onDark = false,
  animated = false,
  arrowOnlySpin = false,
}: {
  className?: string;
  onDark?: boolean;
  animated?: boolean;
  arrowOnlySpin?: boolean;
}) {
  const primaryArc = onDark ? '#23C9AF' : '#00A88F';
  const secondaryArrow = onDark ? '#6E92F2' : '#365FD6';
  const textFill = onDark ? '#FFFFFF' : '#17243B';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer wrap-around 360 arrow in Jade */}
      <g
        className={animated || arrowOnlySpin ? 'o360-spin-slow' : undefined}
        style={{ transformOrigin: '30.5px 31.8px' }}
      >
        <path
          d="M44.8 45.2C41.2 49.1 36.1 51.5 30.5 51.5C19.5 51.5 10.7 42.7 10.7 31.8C10.7 21 19.5 12.2 30.5 12.2C33.6 12.2 36.5 12.9 39.2 14.2"
          stroke={primaryArc}
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M34.8 7.8L43.8 14.5L34.2 19.5Z"
          fill={primaryArc}
        />
      </g>

      {/* Secondary rising curved arrow in Electric Blue */}
      <g className={animated ? 'o360-arrow-lift' : undefined}>
        <path
          d="M27.6 48.2C36.8 47.8 44.3 40.9 45.6 31.2L45.9 27.2"
          stroke={secondaryArrow}
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M39.2 29L46.4 18.2L52.8 29.5Z"
          fill={secondaryArrow}
        />
      </g>

      {/* Clean 360 core typography in Navy / White */}
      <text
        x="29.5"
        y="36.2"
        textAnchor="middle"
        fill={textFill}
        fontFamily="Poppins, system-ui, sans-serif"
        fontSize="14.2"
        fontWeight="700"
        letterSpacing="-0.6"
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
  const markClass =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8.5 w-8.5';
  const textClass = !showIcon
    ? size === 'sm'
      ? 'text-[18px]'
      : size === 'lg'
        ? 'text-[24px]'
        : 'text-[21px]'
    : size === 'sm'
      ? 'text-[17px]'
      : size === 'lg'
        ? 'text-[24px]'
        : 'text-[19px]';

  const content = (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none group">
      {showIcon && (
        <span className="inline-flex items-center justify-center shrink-0" aria-hidden="true">
          <Onboard360Mark className={markClass} onDark={onDark} />
        </span>
      )}
      {!compact ? (
        <span className="inline-flex items-baseline leading-none">
          <span
            className={`font-display tracking-[-0.03em] transition-opacity duration-150 group-hover:opacity-90 ${textClass} font-semibold ${
              onDark ? 'text-[#FFFFFF]' : 'text-[#17243B] dark:text-[#FFFFFF]'
            }`}
          >
            Onboard
            <span
              className={`font-semibold ${
                onDark ? 'text-[#23C9AF]' : 'text-[#00A88F] dark:text-[#23C9AF]'
              }`}
            >
              360
            </span>
          </span>
        </span>
      ) : !showIcon ? (
        <span
          className={`font-display text-[15px] tracking-[-0.03em] leading-none font-semibold ${
            onDark ? 'text-[#23C9AF]' : 'text-[#00A88F] dark:text-[#23C9AF]'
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
        className="inline-flex items-center cursor-pointer rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A88F]"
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
      className="inline-flex items-center p-0.5 gap-0.5 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#DCE9E4] dark:bg-[#121D31] shrink-0"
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
            className={`inline-flex items-center gap-1.5 h-7 px-2 rounded-[6px] text-[11px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A88F] ${
              active
                ? 'bg-[#17243B] dark:bg-[#00A88F] text-white'
                : 'text-[#4B5B63] dark:text-[#A4B5C7] hover:text-[#17243B] dark:hover:text-[#FFFFFF] hover:bg-[#FFFFFF] dark:hover:bg-[#1F304D]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
