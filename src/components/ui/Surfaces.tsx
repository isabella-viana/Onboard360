import React from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export type BadgeTone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#F0EDE5] dark:bg-[#211C28] text-[#5C5652] dark:text-[#BEB7B8] border-[#E5E0D6] dark:border-[#2D2736]',
  brand: 'bg-[#ECE8F6] dark:bg-[#241E39] text-[#40336F] dark:text-[#C7B9F4] border-[#D5CDEA] dark:border-[#3E3363]',
  info: 'bg-[#EAEFF7] dark:bg-[#192133] text-[#354E7A] dark:text-[#A4BAE2] border-[#D2DCEF] dark:border-[#2A3956]',
  success: 'bg-[#E9F3EC] dark:bg-[#13261E] text-[#1F6A4C] dark:text-[#6BC9A3] border-[#C9E2D2] dark:border-[#224536]',
  warning: 'bg-[#F7EFE0] dark:bg-[#292014] text-[#855814] dark:text-[#E5BE74] border-[#E9D7B7] dark:border-[#493820]',
  danger: 'bg-[#F7EAEA] dark:bg-[#2C181B] text-[#9A2820] dark:text-[#EBA099] border-[#EBD0CE] dark:border-[#4E282C]',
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
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[11px] font-medium leading-tight whitespace-nowrap shrink-0 ${BADGE_CLASSES[tone]} ${className}`}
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
      ? 'bg-white/[0.09] text-[#F3F0EA] border-white/[0.14]'
      : tone === 'blue'
        ? 'bg-[#EAEFF7] text-[#354E7A] border-[#D2DCEF] dark:bg-[#192133] dark:text-[#A4BAE2] dark:border-[#2A3956]'
        : tone === 'violet'
          ? 'bg-[#ECE8F6] text-[#40336F] border-[#D5CDEA] dark:bg-[#241E39] dark:text-[#C7B9F4] dark:border-[#3E3363]'
          : 'bg-[#F0EDE5] text-[#5C5652] border-[#E5E0D6] dark:bg-[#211C28] dark:text-[#C9C2C0] dark:border-[#2D2736]';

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
  const baseClass = `text-left px-4 py-3.5 rounded-[10px] border transition-colors duration-150 ${
    active
      ? 'border-[#55449A] dark:border-[#B3A3EC] bg-[#FCFBF8] dark:bg-[#1C1821]'
      : 'border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821]'
  } ${onClick ? 'hover:border-[#C8BFE3] dark:hover:border-[#463972] cursor-pointer' : ''}`;

  const content = (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-[#77716B] dark:text-[#A69FA0] truncate">
          {label}
        </p>
        {Icon && (
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              active ? 'text-[#55449A] dark:text-[#B3A3EC]' : 'text-[#96908A] dark:text-[#7B7479]'
            }`}
            strokeWidth={1.65}
            aria-hidden="true"
          />
        )}
      </div>
      <p
        className={`font-display text-[22px] leading-none font-semibold tracking-[-0.025em] tabular-nums ${
          active ? 'text-[#55449A] dark:text-[#C7B9F4]' : 'text-[#29252D] dark:text-[#F3F0EA]'
        }`}
      >
        {value}
      </p>
      {hint && (
        <p className="text-[11px] font-normal text-[#96908A] dark:text-[#7B7479] truncate">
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
      wrap: 'bg-[#F0EDE5] dark:bg-[#1C1821] border-[#E5E0D6] dark:border-[#2D2736] border-l-2 border-l-[#55449A] dark:border-l-[#B3A3EC] text-[#3F3A42] dark:text-[#DDD7D4]',
      iconColor: 'text-[#55449A] dark:text-[#B3A3EC]',
      Icon: Info,
    },
    success: {
      wrap: 'bg-[#EEF6F1] dark:bg-[#13221B] border-[#CCE2D4] dark:border-[#224133] border-l-2 border-l-[#227051] text-[#1A533C] dark:text-[#98DDC0]',
      iconColor: 'text-[#227051] dark:text-[#56BF93]',
      Icon: CheckCircle2,
    },
    warning: {
      wrap: 'bg-[#F8F1E3] dark:bg-[#221B12] border-[#E9D7B7] dark:border-[#493820] border-l-2 border-l-[#A66B16] text-[#6B4812] dark:text-[#E9C988]',
      iconColor: 'text-[#9A6314] dark:text-[#E5BE74]',
      Icon: AlertCircle,
    },
    danger: {
      wrap: 'bg-[#F9EDED] dark:bg-[#251518] border-[#EBCFCB] dark:border-[#4E282C] border-l-2 border-l-[#A82C22] text-[#7D211A] dark:text-[#F0AEA8]',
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
        {title && <p className="font-medium text-[#29252D] dark:text-[#F3F0EA]">{title}</p>}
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
        <div className="w-9 h-9 rounded-[8px] bg-[#F0EDE5] dark:bg-[#1C1821] border border-[#E5E0D6] dark:border-[#2D2736] flex items-center justify-center text-[#77716B] dark:text-[#A69FA0]">
          <Icon className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
        </div>
      )}
      <div className="space-y-1 max-w-sm">
        <p className="text-[13px] font-medium text-[#29252D] dark:text-[#F3F0EA]">{title}</p>
        {description && <p className="text-xs text-[#77716B] dark:text-[#A69FA0] leading-relaxed">{description}</p>}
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
          className="h-9 rounded-[6px] bg-[#ECE7DE] dark:bg-[#211C28] animate-pulse"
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
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-[5px] bg-[#29252D] dark:bg-[#F3F0EA] text-[#FCFBF8] dark:text-[#29252D] text-[11px] font-medium whitespace-nowrap z-40"
      >
        {content}
      </span>
    </span>
  );
}
