import React from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export type BadgeTone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#EBF2EF] dark:bg-[#1E2E47] text-[#4B555B] dark:text-[#C1D0DF] border-[#D4DFDA] dark:border-[#2F4363]',
  brand: 'bg-[#DCE9E4] dark:bg-[#0D3834] text-[#006E5E] dark:text-[#4ADBC3] border-[#9CD1C6] dark:border-[#1B665B]',
  info: 'bg-[#E8EEFA] dark:bg-[#192A4F] text-[#2448AD] dark:text-[#8FB0F7] border-[#C2D1F4] dark:border-[#2F4C8A]',
  success: 'bg-[#E3F3EE] dark:bg-[#0F312A] text-[#006E5E] dark:text-[#4ADBC3] border-[#A9D8C9] dark:border-[#1E5C4E]',
  warning: 'bg-[#F8F0E1] dark:bg-[#2B2314] text-[#855814] dark:text-[#E8C27A] border-[#E7D4B2] dark:border-[#4D3B1D]',
  danger: 'bg-[#F9EBEB] dark:bg-[#2D181C] text-[#9A2820] dark:text-[#F0A49D] border-[#ECCDCB] dark:border-[#52272D]',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium leading-tight whitespace-nowrap shrink-0 ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function InitialsAvatar({
  name,
  tone = 'violet',
  size = 'sm',
}: {
  name: string;
  tone?: 'violet' | 'lavender' | 'blue' | 'slate' | 'sidebar';
  size?: 'sm' | 'md';
}) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    parts.length === 0
      ? '—'
      : parts.length === 1
        ? parts[0].slice(0, 2).toUpperCase()
        : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();

  const toneClass =
    tone === 'sidebar'
      ? 'bg-[#00A88F]/20 text-[#FFFFFF] border-[#00A88F]/40'
      : tone === 'blue'
        ? 'bg-[#E8EEFA] text-[#2448AD] border-[#C2D1F4] dark:bg-[#192A4F] dark:text-[#8FB0F7] dark:border-[#2F4C8A]'
        : tone === 'violet' || tone === 'lavender'
          ? 'bg-[#DCE9E4] text-[#006E5E] border-[#9CD1C6] dark:bg-[#0D3834] dark:text-[#4ADBC3] dark:border-[#1B665B]'
          : 'bg-[#EBF2EF] text-[#30343B] border-[#D4DFDA] dark:bg-[#1E2E47] dark:text-[#DCE6F0] dark:border-[#2F4363]';

  const sizeClass = size === 'md' ? 'w-8 h-8 text-[11px]' : 'w-6.5 h-6.5 text-[10px]';

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} ${toneClass} rounded-full border inline-flex items-center justify-center font-medium tracking-[0.01em] shrink-0`}
    >
      {initials}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
  active,
  icon: Icon,
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  active?: boolean;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  iconTone?: 'violet' | 'amber' | 'blue' | 'emerald';
  onClick?: () => void;
}) {
  const baseClass = `text-left px-4 py-3.5 rounded-[12px] border transition-colors duration-150 ${
    active
      ? 'border-[#00A88F] dark:border-[#34D1B8] bg-[#FFFFFF] dark:bg-[#17243B]'
      : 'border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B]'
  } ${onClick ? 'hover:border-[#00A88F]/60 dark:hover:border-[#34D1B8]/60 cursor-pointer' : ''}`;

  const content = (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-[#5C646C] dark:text-[#A4B5C7] truncate">
          {label}
        </p>
        {Icon && (
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              active ? 'text-[#00A88F] dark:text-[#34D1B8]' : 'text-[#7E868C] dark:text-[#758AA1]'
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
      </div>
      <p
        className={`font-display text-[22px] leading-none font-semibold tracking-[-0.025em] tabular-nums ${
          active ? 'text-[#006E5E] dark:text-[#34D1B8]' : 'text-[#17243B] dark:text-[#FFFFFF]'
        }`}
      >
        {value}
      </p>
      {hint && (
        <p className="text-[11px] font-normal text-[#7E868C] dark:text-[#758AA1] truncate">
          {hint}
        </p>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={baseClass}>
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}

export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: {
      wrap: 'bg-[#E8EEFA] dark:bg-[#152440] border-[#C2D1F4] dark:border-[#2A4475] border-l-2 border-l-[#365FD6] dark:border-l-[#6E92F2] text-[#24396B] dark:text-[#CFE0FA]',
      iconColor: 'text-[#365FD6] dark:text-[#6E92F2]',
      Icon: Info,
    },
    success: {
      wrap: 'bg-[#DCE9E4] dark:bg-[#0D2E2B] border-[#9CD1C6] dark:border-[#1B5C53] border-l-2 border-l-[#00A88F] text-[#00574A] dark:text-[#86E6D5]',
      iconColor: 'text-[#008773] dark:text-[#34D1B8]',
      Icon: CheckCircle2,
    },
    warning: {
      wrap: 'bg-[#F8F0E1] dark:bg-[#231D13] border-[#E7D4B2] dark:border-[#4D3B1D] border-l-2 border-l-[#A66B16] text-[#6B4812] dark:text-[#E8C88A]',
      iconColor: 'text-[#9A6314] dark:text-[#E5BE74]',
      Icon: AlertCircle,
    },
    danger: {
      wrap: 'bg-[#F9EBEB] dark:bg-[#261619] border-[#ECCDCB] dark:border-[#52272D] border-l-2 border-l-[#A82C22] text-[#7D211A] dark:text-[#F0AEA8]',
      iconColor: 'text-[#A82C22] dark:text-[#EBA099]',
      Icon: ShieldAlert,
    },
  }[tone];

  const Icon = styles.Icon;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`px-3.5 py-2.5 rounded-[8px] border flex items-start gap-2.5 text-xs leading-relaxed ${styles.wrap} ${className}`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${styles.iconColor}`} strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-medium text-[#17243B] dark:text-[#FFFFFF]">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center space-y-2.5">
      {Icon && (
        <div className="w-9 h-9 rounded-full bg-[#DCE9E4] dark:bg-[#121D31] border border-[#9CD1C6] dark:border-[#273957] flex items-center justify-center text-[#006E5E] dark:text-[#34D1B8]">
          <Icon className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
        </div>
      )}
      <div className="space-y-1 max-w-sm">
        <p className="text-[13px] font-medium text-[#30343B] dark:text-[#FFFFFF]">{title}</p>
        {description && <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">{description}</p>}
      </div>
      {action && <div className="pt-1.5">{action}</div>}
    </div>
  );
}

export function LoadingState({ rows = 5, label = 'Carregando registros...' }: { rows?: number; label?: string }) {
  return (
    <div className="p-4 space-y-2.5" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-9 rounded-[8px] bg-[#E2EAE6] dark:bg-[#1E2E47] animate-pulse"
        />
      ))}
      <p className="sr-only">{label}</p>
    </div>
  );
}

export function Tooltip({
  content,
  children,
}: {
  content: string;
  children: React.ReactNode;
}) {
  return (
    <span className="relative inline-flex group">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2.5 py-1 rounded-[6px] bg-[#17243B] dark:bg-[#FFFFFF] text-[#FFFFFF] dark:text-[#17243B] text-[11px] font-medium whitespace-nowrap z-40"
      >
        {content}
      </span>
    </span>
  );
}
