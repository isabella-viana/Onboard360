import React from 'react';
import { Check, ChevronRight } from 'lucide-react';

/**
 * Approved Onboard360 editorial banner header used across internal workspace modules.
 * Features subtle curved jade/sage vector artwork on the right edge (zero glow/gradients),
 * bold Navy title, short description, and optional right-aligned editorial phrase.
 */
export function ModuleBanner({
  eyebrow,
  title,
  description,
  tagline,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  tagline?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-[12px] pt-2 pb-4 sm:pb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      {/* Subtle right-side geometric curved arcs echoing the approved reference */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 140"
        fill="none"
        preserveAspectRatio="xMaxYMid slice"
        className="pointer-events-none select-none hidden md:block absolute right-0 top-0 bottom-0 h-full w-[420px] max-w-[55%] opacity-90 dark:opacity-25"
      >
        <path
          d="M90 140C140 52 245 6 420 0V140H90Z"
          fill="#DCE9E4"
          fillOpacity="0.65"
        />
        <path
          d="M175 140C215 74 300 28 420 16V140H175Z"
          fill="#B5D8CF"
          fillOpacity="0.38"
        />
        <path
          d="M132 140C188 64 282 18 420 10"
          stroke="#00A88F"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
      </svg>

      <div className="relative z-10 space-y-1.5 min-w-0 max-w-2xl">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#00A88F] dark:text-[#34D1B8]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.03em] text-[#17243B] dark:text-[#FFFFFF] leading-[1.15] text-balance">
          {title}
        </h1>
        {description && (
          <p className="text-[13.5px] font-normal text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed max-w-xl">
            {description}
          </p>
        )}
      </div>

      <div className="relative z-10 flex flex-col sm:items-end gap-3 shrink-0">
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : (
          tagline && (
            <div className="hidden lg:flex flex-col items-start gap-2.5 pr-4 pb-1 max-w-[190px]">
              <p className="text-[12px] font-medium text-[#17243B] dark:text-[#E6EEF5] leading-snug">
                {tagline}
              </p>
              <span className="h-[2px] w-16 rounded-full bg-[#00A88F]" aria-hidden="true" />
            </div>
          )
        )}
      </div>
    </div>
  );
}

export interface StepItem {
  id: string;
  number: number;
  label: string;
  status: 'completed' | 'current' | 'upcoming';
  onClick?: () => void;
}

/**
 * Approved horizontal stepper matching Novo onboarding (4 steps) & Termos e políticas (5 steps).
 */
export function HorizontalStepper({ steps }: { steps: StepItem[] }) {
  return (
    <nav aria-label="Progresso das etapas" className="w-full overflow-x-auto pb-1">
      <ol className="flex items-start min-w-[540px] w-full max-w-5xl mx-auto">
        {steps.map((step, idx) => {
          const isCompleted = step.status === 'completed';
          const isCurrent = step.status === 'current';
          const isLast = idx === steps.length - 1;
          const prevCompleted = idx > 0 && steps[idx - 1].status === 'completed';

          const circleClass = isCompleted
            ? 'bg-[#00A88F] text-white border-[#00A88F]'
            : isCurrent
              ? 'bg-[#00A88F] text-white border-[#00A88F] ring-4 ring-[#00A88F]/18 dark:ring-[#34D1B8]/20'
              : 'bg-[#EBF2EF] dark:bg-[#1F304D] text-[#30343B] dark:text-[#A4B5C7] border-[#D4DFDA] dark:border-[#273957]';

          const labelClass = isCurrent
            ? 'font-semibold text-[#17243B] dark:text-[#FFFFFF]'
            : isCompleted
              ? 'font-medium text-[#30343B] dark:text-[#E6EEF5]'
              : 'font-normal text-[#5C646C] dark:text-[#A4B5C7]';

          const node = (
            <div className="flex flex-col items-center gap-2 text-center px-2">
              <span
                className={`w-7 h-7 rounded-full border inline-flex items-center justify-center text-[12px] font-semibold tabular-nums transition-colors ${circleClass}`}
              >
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  step.number
                )}
              </span>
              <span className={`text-[12px] leading-tight whitespace-nowrap ${labelClass}`}>
                {step.label}
              </span>
            </div>
          );

          return (
            <li key={step.id} className="flex-1 relative flex flex-col items-center">
              {/* Left connector */}
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-[13px] left-0 right-1/2 h-[2px] mr-4 ${
                    prevCompleted ? 'bg-[#00A88F]' : 'bg-[#D4DFDA] dark:bg-[#273957]'
                  }`}
                />
              )}
              {/* Right connector */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute top-[13px] left-1/2 right-0 h-[2px] ml-4 ${
                    isCompleted ? 'bg-[#00A88F]' : 'bg-[#D4DFDA] dark:bg-[#273957]'
                  }`}
                />
              )}

              {step.onClick ? (
                <button
                  type="button"
                  onClick={step.onClick}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="relative z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A88F] rounded-[8px] py-0.5 hover:opacity-90 transition-opacity"
                >
                  {node}
                </button>
              ) : (
                <div className="relative z-10 py-0.5" aria-current={isCurrent ? 'step' : undefined}>
                  {node}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Approved section card header with soft sage-gray icon box, bold title, subtitle, and optional badge pill.
 */
export function SectionCardHeader({
  icon: Icon,
  title,
  subtitle,
  pillLabel,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  subtitle?: string;
  pillLabel?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <span
          aria-hidden="true"
          className="w-11 h-11 rounded-[10px] bg-[#DCE9E4] dark:bg-[#0D3834] border border-[#B5D8CF] dark:border-[#1B665B] text-[#00A88F] dark:text-[#34D1B8] inline-flex items-center justify-center shrink-0"
        >
          <Icon className="w-5 h-5" strokeWidth={1.85} />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[16px] font-semibold tracking-[-0.015em] text-[#17243B] dark:text-[#FFFFFF] leading-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[12.5px] font-normal text-[#5C646C] dark:text-[#A4B5C7] mt-0.5 leading-snug">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {pillLabel && (
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#DCE9E4] dark:bg-[#0D3834] text-[#006E5E] dark:text-[#4ADBC3] text-[11px] font-semibold whitespace-nowrap shrink-0">
          {pillLabel}
        </span>
      )}
    </div>
  );
}

/**
 * Large executive metric card matching the approved Governança e indicadores mockup.
 * Features circular icon badge, tabular figure, subtle right-side curved SVG wave artwork,
 * and optional interactive click state.
 */
export function ExecutiveMetricCard({
  label,
  value,
  hint,
  hintIcon: HintIcon,
  icon: Icon,
  tone = 'jade',
  active = false,
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  hintIcon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: 'jade' | 'blue' | 'navy' | 'amber';
  active?: boolean;
  onClick?: () => void;
}) {
  const palettes = {
    jade: {
      circleOuter: 'bg-[#DCE9E4] dark:bg-[#0D3834]',
      circleInner: 'bg-[#00A88F] text-white',
      waveA: '#B5D8CF',
      waveB: '#00A88F',
      borderActive: 'border-[#00A88F] dark:border-[#34D1B8]',
      hintIcon: 'text-[#00A88F] dark:text-[#34D1B8]',
    },
    blue: {
      circleOuter: 'bg-[#E8EEFA] dark:bg-[#192A4F]',
      circleInner: 'bg-[#365FD6] text-white',
      waveA: '#C2D1F4',
      waveB: '#365FD6',
      borderActive: 'border-[#365FD6] dark:border-[#6E92F2]',
      hintIcon: 'text-[#365FD6] dark:text-[#6E92F2]',
    },
    navy: {
      circleOuter: 'bg-[#E6ECEF] dark:bg-[#1E2E47]',
      circleInner: 'bg-[#17243B] dark:bg-[#2F4363] text-white',
      waveA: '#D4DFDA',
      waveB: '#17243B',
      borderActive: 'border-[#17243B] dark:border-[#6E92F2]',
      hintIcon: 'text-[#5C646C] dark:text-[#A4B5C7]',
    },
    amber: {
      circleOuter: 'bg-[#F8F0E1] dark:bg-[#2B2314]',
      circleInner: 'bg-[#B57B20] text-white',
      waveA: '#E9D7B7',
      waveB: '#B57B20',
      borderActive: 'border-[#B57B20] dark:border-[#E5BE74]',
      hintIcon: 'text-[#9A6314] dark:text-[#E5BE74]',
    },
  }[tone];

  const cardClasses = `relative overflow-hidden text-left rounded-[12px] border px-5 py-4 bg-[#FFFFFF] dark:bg-[#17243B] transition-colors duration-150 ${
    active ? palettes.borderActive : 'border-[#D4DFDA] dark:border-[#273957]'
  } ${onClick ? 'hover:border-[#00A88F]/70 dark:hover:border-[#34D1B8]/60 cursor-pointer' : ''}`;

  const body = (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 180 110"
        fill="none"
        preserveAspectRatio="xMaxYMax slice"
        className="pointer-events-none select-none absolute right-0 bottom-0 h-full w-40 opacity-55 dark:opacity-18"
      >
        <path d="M55 110C88 68 128 38 180 28V110H55Z" fill={palettes.waveA} fillOpacity="0.55" />
        <path d="M100 110C124 78 150 60 180 54V110H100Z" fill={palettes.waveB} fillOpacity="0.28" />
      </svg>

      <div className="relative z-10 flex items-center gap-4 min-w-0">
        <span
          aria-hidden="true"
          className={`w-14 h-14 rounded-full ${palettes.circleOuter} inline-flex items-center justify-center shrink-0`}
        >
          <span className={`w-10 h-10 rounded-full ${palettes.circleInner} inline-flex items-center justify-center`}>
            <Icon className="w-5 h-5" strokeWidth={2} />
          </span>
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className="text-[12.5px] font-semibold text-[#30343B] dark:text-[#E6EEF5] truncate">
            {label}
          </p>
          <p className="font-display text-[28px] leading-[1.08] font-bold tracking-[-0.03em] text-[#17243B] dark:text-[#FFFFFF] tabular-nums">
            {value}
          </p>
          {hint && (
            <p className="text-[11.5px] font-normal text-[#5C646C] dark:text-[#A4B5C7] flex items-center gap-1 pt-0.5 truncate">
              {HintIcon && <HintIcon className={`w-3.5 h-3.5 shrink-0 ${palettes.hintIcon}`} strokeWidth={1.85} aria-hidden="true" />}
              <span className="truncate">{hint}</span>
            </p>
          )}
        </div>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cardClasses} w-full`}>
        {body}
      </button>
    );
  }
  return <div className={cardClasses}>{body}</div>;
}

/**
 * Compact operational mini-metric card matching the secondary 4-column row in Governança.
 */
export function MiniMetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'jade',
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: 'jade' | 'blue' | 'navy' | 'teal';
  onClick?: () => void;
}) {
  const iconColors = {
    jade: 'bg-[#DCE9E4] dark:bg-[#0D3834] text-[#00A88F] dark:text-[#34D1B8]',
    blue: 'bg-[#E8EEFA] dark:bg-[#192A4F] text-[#365FD6] dark:text-[#6E92F2]',
    navy: 'bg-[#E6ECEF] dark:bg-[#1E2E47] text-[#17243B] dark:text-[#C1D0DF]',
    teal: 'bg-[#DCE9E4] dark:bg-[#0D3834] text-[#006E5E] dark:text-[#4ADBC3]',
  }[tone];

  const classes = `w-full text-left rounded-[12px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] px-4 py-3.5 flex items-center justify-between gap-3 transition-colors duration-150 ${
    onClick ? 'hover:border-[#00A88F]/60 dark:hover:border-[#34D1B8]/50 cursor-pointer' : ''
  }`;

  const content = (
    <>
      <div className="flex items-center gap-3 min-w-0">
        <span
          aria-hidden="true"
          className={`w-10 h-10 rounded-full ${iconColors} inline-flex items-center justify-center shrink-0`}
        >
          <Icon className="w-4.5 h-4.5" strokeWidth={1.85} />
        </span>
        <div className="min-w-0">
          <p className="text-[11.5px] font-medium text-[#5C646C] dark:text-[#A4B5C7] truncate">
            {label}
          </p>
          <p className="font-display text-[20px] font-bold leading-tight text-[#17243B] dark:text-[#FFFFFF] tabular-nums">
            {value}
          </p>
          {hint && (
            <p className="text-[11px] font-normal text-[#7E868C] dark:text-[#758AA1] truncate">
              {hint}
            </p>
          )}
        </div>
      </div>
      {onClick && (
        <ChevronRight className="w-4 h-4 text-[#7E868C] dark:text-[#758AA1] shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={classes}>
        {content}
      </button>
    );
  }
  return <div className={classes}>{content}</div>;
}

/**
 * Approved bottom-row highlight cards (Novo onboarding trust highlights).
 */
export function HighlightFeatureCard({
  icon: Icon,
  title,
  description,
  tone = 'jade',
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  tone?: 'jade' | 'blue' | 'teal';
}) {
  const toneClass =
    tone === 'blue'
      ? 'bg-[#E8EEFA] dark:bg-[#192A4F] text-[#365FD6] dark:text-[#6E92F2]'
      : tone === 'teal'
        ? 'bg-[#DCE9E4] dark:bg-[#0D3834] text-[#006E5E] dark:text-[#4ADBC3]'
        : 'bg-[#DCE9E4] dark:bg-[#0D3834] text-[#00A88F] dark:text-[#34D1B8]';

  return (
    <div className="rounded-[12px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] px-4 py-3.5 flex items-center gap-3.5">
      <span
        aria-hidden="true"
        className={`w-10 h-10 rounded-full ${toneClass} inline-flex items-center justify-center shrink-0`}
      >
        <Icon className="w-4.5 h-4.5" strokeWidth={1.85} />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-[#17243B] dark:text-[#FFFFFF] leading-snug">
          {title}
        </p>
        <p className="text-[12px] font-normal text-[#5C646C] dark:text-[#A4B5C7] leading-snug">
          {description}
        </p>
      </div>
    </div>
  );
}

export interface SegmentedTabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  count?: number;
}

/**
 * Approved pill-style segmented tab bar with Lucide icons (Governança & Termos).
 */
export function SegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel = 'Abas de navegação da seção',
}: {
  tabs: SegmentedTabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap items-center gap-2 border-b border-[#D4DFDA] dark:border-[#273957] pb-2">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-[8px] text-[12.5px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap border ${
              active
                ? 'bg-[#0B7C6C] dark:bg-[#00A88F] border-[#0B7C6C] dark:border-[#00A88F] text-white'
                : 'bg-[#FFFFFF] dark:bg-[#17243B] border-[#D4DFDA] dark:border-[#273957] text-[#30343B] dark:text-[#A4B5C7] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] hover:text-[#17243B] dark:hover:text-[#FFFFFF]'
            }`}
          >
            {Icon && (
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#5C646C] dark:text-[#758AA1]'}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-full ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EBF2EF] dark:bg-[#121D31] text-[#5C646C] dark:text-[#A4B5C7]'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
