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
  tone?: 'jade' | 'teal' | 'blue' | 'navy' | 'slate' | 'amber' | 'neutral';
  active?: boolean;
  onClick?: () => void;
}) {
  const normalizedTone = tone === 'navy' ? 'slate' : tone;
  const palettes = {
    jade: {
      surface: 'bg-[#E5F2EE] dark:bg-[#0D2B27]',
      border: 'border-[#BDD9D0] dark:border-[#1B574E]',
      borderActive: 'border-[#00A88F] dark:border-[#34D1B8] ring-2 ring-[#00A88F]/20 dark:ring-[#34D1B8]/25',
      hover: 'hover:border-[#00A88F] dark:hover:border-[#34D1B8]',
      circleOuter: 'bg-[#C6E5DB] dark:bg-[#133F39]',
      circleInner: 'bg-[#00A88F] text-white',
      waveA: '#B5D8CF',
      waveB: '#00A88F',
      label: 'text-[#0E4A40] dark:text-[#9FE2D6]',
      value: 'text-[#17243B] dark:text-[#FFFFFF]',
      hint: 'text-[#3B625B] dark:text-[#A4C6C0]',
      hintIcon: 'text-[#008773] dark:text-[#34D1B8]',
    },
    teal: {
      surface: 'bg-[#DFEFEA] dark:bg-[#0B2623]',
      border: 'border-[#B2D3C8] dark:border-[#1A4D46]',
      borderActive: 'border-[#008773] dark:border-[#4ADBC3] ring-2 ring-[#008773]/20 dark:ring-[#4ADBC3]/25',
      hover: 'hover:border-[#008773] dark:hover:border-[#4ADBC3]',
      circleOuter: 'bg-[#BDE0D5] dark:bg-[#113A35]',
      circleInner: 'bg-[#006E5E] dark:bg-[#00A88F] text-white',
      waveA: '#A9D3C5',
      waveB: '#006E5E',
      label: 'text-[#0B433A] dark:text-[#9EE0D4]',
      value: 'text-[#17243B] dark:text-[#FFFFFF]',
      hint: 'text-[#355A53] dark:text-[#9FC2BC]',
      hintIcon: 'text-[#006E5E] dark:text-[#4ADBC3]',
    },
    blue: {
      surface: 'bg-[#E9F0FC] dark:bg-[#132340]',
      border: 'border-[#C5D5F3] dark:border-[#264173]',
      borderActive: 'border-[#365FD6] dark:border-[#6E92F2] ring-2 ring-[#365FD6]/20 dark:ring-[#6E92F2]/25',
      hover: 'hover:border-[#365FD6] dark:hover:border-[#6E92F2]',
      circleOuter: 'bg-[#CFE0FA] dark:bg-[#1D335C]',
      circleInner: 'bg-[#365FD6] text-white',
      waveA: '#C2D1F4',
      waveB: '#365FD6',
      label: 'text-[#213D7D] dark:text-[#AEC5F8]',
      value: 'text-[#17243B] dark:text-[#FFFFFF]',
      hint: 'text-[#435883] dark:text-[#9FB4DB]',
      hintIcon: 'text-[#365FD6] dark:text-[#6E92F2]',
    },
    slate: {
      surface: 'bg-[#E6ECEF] dark:bg-[#162235]',
      border: 'border-[#C7D3D9] dark:border-[#2C3F5E]',
      borderActive: 'border-[#17243B] dark:border-[#6E92F2] ring-2 ring-[#17243B]/15 dark:ring-[#6E92F2]/25',
      hover: 'hover:border-[#496178] dark:hover:border-[#5D7EA8]',
      circleOuter: 'bg-[#D0DCE2] dark:bg-[#223450]',
      circleInner: 'bg-[#17243B] dark:bg-[#314A70] text-white',
      waveA: '#C7D3D9',
      waveB: '#17243B',
      label: 'text-[#26384F] dark:text-[#C4D3E3]',
      value: 'text-[#17243B] dark:text-[#FFFFFF]',
      hint: 'text-[#4A5A6C] dark:text-[#9DB0C4]',
      hintIcon: 'text-[#3D526B] dark:text-[#A4B5C7]',
    },
    amber: {
      surface: 'bg-[#F7EFE0] dark:bg-[#261E11]',
      border: 'border-[#E3CFA9] dark:border-[#4D3B1D]',
      borderActive: 'border-[#B57B20] dark:border-[#E5BE74] ring-2 ring-[#B57B20]/20 dark:ring-[#E5BE74]/25',
      hover: 'hover:border-[#B57B20] dark:hover:border-[#E5BE74]',
      circleOuter: 'bg-[#EDD8B2] dark:bg-[#3A2C16]',
      circleInner: 'bg-[#B57B20] text-white',
      waveA: '#E5CFA6',
      waveB: '#B57B20',
      label: 'text-[#6B4812] dark:text-[#F0D39A]',
      value: 'text-[#17243B] dark:text-[#FFFFFF]',
      hint: 'text-[#7A5B2A] dark:text-[#D5B982]',
      hintIcon: 'text-[#9A6314] dark:text-[#E5BE74]',
    },
    neutral: {
      surface: 'bg-[#EEECE6] dark:bg-[#1A2433]',
      border: 'border-[#D8D4CB] dark:border-[#2C384B]',
      borderActive: 'border-[#5C646C] dark:border-[#758AA1] ring-2 ring-[#5C646C]/15',
      hover: 'hover:border-[#9AA0A6] dark:hover:border-[#4A5B73]',
      circleOuter: 'bg-[#E0DCD2] dark:bg-[#253246]',
      circleInner: 'bg-[#464D56] dark:bg-[#3B4C66] text-white',
      waveA: '#D8D4CB',
      waveB: '#5C646C',
      label: 'text-[#3E434A] dark:text-[#C5CFD9]',
      value: 'text-[#17243B] dark:text-[#FFFFFF]',
      hint: 'text-[#5C646C] dark:text-[#98A7B5]',
      hintIcon: 'text-[#5C646C] dark:text-[#98A7B5]',
    },
  }[normalizedTone];

  const cardClasses = `relative overflow-hidden text-left rounded-[12px] border px-5 py-4.5 ${palettes.surface} transition-colors duration-150 ${
    active ? palettes.borderActive : palettes.border
  } ${onClick ? `${palettes.hover} cursor-pointer` : ''}`;

  const body = (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 180 110"
        fill="none"
        preserveAspectRatio="xMaxYMax slice"
        className="pointer-events-none select-none absolute right-0 bottom-0 h-full w-40 opacity-50 dark:opacity-16"
      >
        <path d="M55 110C88 68 128 38 180 28V110H55Z" fill={palettes.waveA} fillOpacity="0.6" />
        <path d="M100 110C124 78 150 60 180 54V110H100Z" fill={palettes.waveB} fillOpacity="0.22" />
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
        <div className="min-w-0 space-y-1">
          <p className={`text-[12.5px] font-semibold tracking-[-0.005em] truncate ${palettes.label}`}>
            {label}
          </p>
          <p className={`font-display text-[30px] leading-[1.05] font-bold tracking-[-0.035em] tabular-nums ${palettes.value}`}>
            {value}
          </p>
          {hint && (
            <p className={`text-[11.5px] font-normal flex items-center gap-1 pt-0.5 truncate ${palettes.hint}`}>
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
      <button type="button" onClick={onClick} aria-pressed={active} className={`${cardClasses} w-full`}>
        {body}
      </button>
    );
  }
  return <div className={cardClasses}>{body}</div>;
}

/**
 * Operational mini-metric card with category-tinted soft backgrounds and stronger hierarchy.
 */
export function MiniMetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'jade',
  active = false,
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: 'jade' | 'teal' | 'blue' | 'navy' | 'slate' | 'amber' | 'neutral';
  active?: boolean;
  onClick?: () => void;
}) {
  const normalizedTone = tone === 'navy' ? 'slate' : tone;
  const palettes = {
    jade: {
      surface: 'bg-[#E5F2EE] dark:bg-[#0D2B27]',
      border: 'border-[#BDD9D0] dark:border-[#1B574E]',
      borderActive: 'border-[#00A88F] dark:border-[#34D1B8] ring-2 ring-[#00A88F]/20 dark:ring-[#34D1B8]/25',
      hover: 'hover:border-[#00A88F] dark:hover:border-[#34D1B8]',
      icon: 'bg-[#C6E5DB] dark:bg-[#133F39] text-[#006E5E] dark:text-[#4ADBC3]',
      label: 'text-[#0E4A40] dark:text-[#9FE2D6]',
      hint: 'text-[#3B625B] dark:text-[#A4C6C0]',
      chevron: 'text-[#008773] dark:text-[#34D1B8]',
    },
    teal: {
      surface: 'bg-[#DFEFEA] dark:bg-[#0B2623]',
      border: 'border-[#B2D3C8] dark:border-[#1A4D46]',
      borderActive: 'border-[#008773] dark:border-[#4ADBC3] ring-2 ring-[#008773]/20 dark:ring-[#4ADBC3]/25',
      hover: 'hover:border-[#008773] dark:hover:border-[#4ADBC3]',
      icon: 'bg-[#BDE0D5] dark:bg-[#113A35] text-[#00574A] dark:text-[#4ADBC3]',
      label: 'text-[#0B433A] dark:text-[#9EE0D4]',
      hint: 'text-[#355A53] dark:text-[#9FC2BC]',
      chevron: 'text-[#006E5E] dark:text-[#4ADBC3]',
    },
    blue: {
      surface: 'bg-[#E9F0FC] dark:bg-[#132340]',
      border: 'border-[#C5D5F3] dark:border-[#264173]',
      borderActive: 'border-[#365FD6] dark:border-[#6E92F2] ring-2 ring-[#365FD6]/20 dark:ring-[#6E92F2]/25',
      hover: 'hover:border-[#365FD6] dark:hover:border-[#6E92F2]',
      icon: 'bg-[#CFE0FA] dark:bg-[#1D335C] text-[#2448AD] dark:text-[#8FB0F7]',
      label: 'text-[#213D7D] dark:text-[#AEC5F8]',
      hint: 'text-[#435883] dark:text-[#9FB4DB]',
      chevron: 'text-[#365FD6] dark:text-[#6E92F2]',
    },
    slate: {
      surface: 'bg-[#E6ECEF] dark:bg-[#162235]',
      border: 'border-[#C7D3D9] dark:border-[#2C3F5E]',
      borderActive: 'border-[#17243B] dark:border-[#6E92F2] ring-2 ring-[#17243B]/15 dark:ring-[#6E92F2]/25',
      hover: 'hover:border-[#496178] dark:hover:border-[#5D7EA8]',
      icon: 'bg-[#D0DCE2] dark:bg-[#223450] text-[#17243B] dark:text-[#C4D3E3]',
      label: 'text-[#26384F] dark:text-[#C4D3E3]',
      hint: 'text-[#4A5A6C] dark:text-[#9DB0C4]',
      chevron: 'text-[#3D526B] dark:text-[#A4B5C7]',
    },
    amber: {
      surface: 'bg-[#F7EFE0] dark:bg-[#261E11]',
      border: 'border-[#E3CFA9] dark:border-[#4D3B1D]',
      borderActive: 'border-[#B57B20] dark:border-[#E5BE74] ring-2 ring-[#B57B20]/20 dark:ring-[#E5BE74]/25',
      hover: 'hover:border-[#B57B20] dark:hover:border-[#E5BE74]',
      icon: 'bg-[#EDD8B2] dark:bg-[#3A2C16] text-[#855814] dark:text-[#F0D39A]',
      label: 'text-[#6B4812] dark:text-[#F0D39A]',
      hint: 'text-[#7A5B2A] dark:text-[#D5B982]',
      chevron: 'text-[#9A6314] dark:text-[#E5BE74]',
    },
    neutral: {
      surface: 'bg-[#EEECE6] dark:bg-[#1A2433]',
      border: 'border-[#D8D4CB] dark:border-[#2C384B]',
      borderActive: 'border-[#5C646C] dark:border-[#758AA1] ring-2 ring-[#5C646C]/15',
      hover: 'hover:border-[#9AA0A6] dark:hover:border-[#4A5B73]',
      icon: 'bg-[#E0DCD2] dark:bg-[#253246] text-[#30343B] dark:text-[#C5CFD9]',
      label: 'text-[#3E434A] dark:text-[#C5CFD9]',
      hint: 'text-[#5C646C] dark:text-[#98A7B5]',
      chevron: 'text-[#5C646C] dark:text-[#98A7B5]',
    },
  }[normalizedTone];

  const classes = `w-full text-left rounded-[12px] border ${palettes.surface} ${
    active ? palettes.borderActive : palettes.border
  } px-4 py-4 flex items-center justify-between gap-3 transition-colors duration-150 ${
    onClick ? `${palettes.hover} cursor-pointer` : ''
  }`;

  const content = (
    <>
      <div className="flex items-center gap-3.5 min-w-0">
        <span
          aria-hidden="true"
          className={`w-11 h-11 rounded-[10px] ${palettes.icon} inline-flex items-center justify-center shrink-0`}
        >
          <Icon className="w-5 h-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0 space-y-0.5">
          <p className={`text-[12px] font-semibold leading-tight truncate ${palettes.label}`}>
            {label}
          </p>
          <p className="font-display text-[26px] font-bold leading-[1.08] tracking-[-0.03em] text-[#17243B] dark:text-[#FFFFFF] tabular-nums">
            {value}
          </p>
          {hint && (
            <p className={`text-[11px] font-normal truncate pt-0.5 ${palettes.hint}`}>
              {hint}
            </p>
          )}
        </div>
      </div>
      {onClick && (
        <ChevronRight className={`w-4 h-4 shrink-0 ${palettes.chevron}`} strokeWidth={1.9} aria-hidden="true" />
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={classes}>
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
  const palette =
    tone === 'blue'
      ? {
          card: 'bg-[#E9F0FC] dark:bg-[#132340] border-[#C5D5F3] dark:border-[#264173]',
          icon: 'bg-[#CFE0FA] dark:bg-[#1D335C] text-[#2448AD] dark:text-[#8FB0F7]',
        }
      : tone === 'teal'
        ? {
            card: 'bg-[#E6ECEF] dark:bg-[#162235] border-[#C7D3D9] dark:border-[#2C3F5E]',
            icon: 'bg-[#D0DCE2] dark:bg-[#223450] text-[#17243B] dark:text-[#C4D3E3]',
          }
        : {
            card: 'bg-[#E5F2EE] dark:bg-[#0D2B27] border-[#BDD9D0] dark:border-[#1B574E]',
            icon: 'bg-[#C6E5DB] dark:bg-[#133F39] text-[#006E5E] dark:text-[#4ADBC3]',
          };

  return (
    <div className={`rounded-[12px] border px-4 py-3.5 flex items-center gap-3.5 ${palette.card}`}>
      <span
        aria-hidden="true"
        className={`w-10 h-10 rounded-[10px] ${palette.icon} inline-flex items-center justify-center shrink-0`}
      >
        <Icon className="w-4.5 h-4.5" strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-[#17243B] dark:text-[#FFFFFF] leading-snug">
          {title}
        </p>
        <p className="text-[12px] font-normal text-[#4B5B63] dark:text-[#A4B5C7] leading-snug">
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
