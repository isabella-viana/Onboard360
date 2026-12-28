import React from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

export type BadgeTone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#F4F4F6] dark:bg-[#1B1F2B] text-[#525866] dark:text-[#A3AAB9] border-[#E6E6EC] dark:border-[#2A3040]',
  brand: 'bg-[#F3F1FA] dark:bg-[#221E3D] text-[#51449B] dark:text-[#BFB5F2] border-[#DFDAF3] dark:border-[#393268]',
  info: 'bg-[#F0F4FA] dark:bg-[#172238] text-[#355391] dark:text-[#98B4EC] border-[#D8E2F4] dark:border-[#283B61]',
  success: 'bg-[#ECF7F2] dark:bg-[#102920] text-[#1B7A57] dark:text-[#5ECBA1] border-[#CBEBD9] dark:border-[#1E4A39]',
  warning: 'bg-[#FCF5E8] dark:bg-[#2B2110] text-[#8A5A10] dark:text-[#E9C170] border-[#F0DEC0] dark:border-[#4F3B17]',
  danger: 'bg-[#FCEEEE] dark:bg-[#31171B] text-[#A62218] dark:text-[#EE948D] border-[#F4D0CE] dark:border-[#56252B]',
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
      ? 'bg-white/[0.08] text-[#E4E6EE] border-white/[0.12]'
      : tone === 'blue'
        ? 'bg-[#F0F4FA] text-[#355391] border-[#DCE5F4] dark:bg-[#19243A] dark:text-[#A4BCEE] dark:border-[#293B5E]'
        : tone === 'violet'
          ? 'bg-[#F2F0FA] text-[#51449B] border-[#E0DBF3] dark:bg-[#221E3D] dark:text-[#C5BCF5] dark:border-[#3A336A]'
          : 'bg-[#F3F4F6] text-[#4B5160] border-[#E4E6EC] dark:bg-[#1D2230] dark:text-[#C4C9D6] dark:border-[#2D3346]';

  const sizeClass = size === 'md' ? 'w-8 h-8 text-[11px]' : 'w-6.5 h-6.5 text-[10px]';

  return (
    <span
      aria-hidden="true"
      className={`${sizeClass} rounded-full border inline-flex items-center justify-center font-medium tracking-[0.01em] shrink-0`}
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
      ? 'border-[#51449B] dark:border-[#8F82E2] bg-white dark:bg-[#131722]'
      : 'border-[#E6E6EC] dark:border-[#232836] bg-white dark:bg-[#131722]'
  } ${onClick ? 'hover:border-[#C5C3D4] dark:hover:border-[#3D4359] cursor-pointer' : ''}`;

  const content = (
    <div className="space-y-1.5 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-[#5F6575] dark:text-[#9BA2B4] truncate">
          {label}
        </p>
        {Icon && (
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${
              active ? 'text-[#51449B] dark:text-[#A99DEB]' : 'text-[#878D9E] dark:text-[#6E768A]'
            }`}
            strokeWidth={1.65}
            aria-hidden="true"
          />
        )}
      </div>
      <p
        className={`font-display text-[22px] leading-none font-semibold tracking-[-0.025em] tabular-nums ${
          active ? 'text-[#51449B] dark:text-[#BFB5F2]' : 'text-[#111318] dark:text-[#F2F3F7]'
        }`}
      >
        {value}
      </p>
      {hint && (
        <p className="text-[11px] font-normal text-[#878D9E] dark:text-[#6E768A] truncate">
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
      wrap: 'bg-[#F6F6F9] dark:bg-[#131722] border-[#E6E6EC] dark:border-[#232836] border-l-2 border-l-[#51449B] dark:border-l-[#8F82E2] text-[#2B303C] dark:text-[#D5DAE6]',
      iconColor: 'text-[#51449B] dark:text-[#A99DEB]',
      Icon: Info,
    },
    success: {
      wrap: 'bg-[#F4FAF7] dark:bg-[#0F1E18] border-[#D4ECE0] dark:border-[#1E4636] border-l-2 border-l-[#1B7A57] text-[#16543D] dark:text-[#9BE2C5]',
      iconColor: 'text-[#1B7A57] dark:text-[#4AC294]',
      Icon: CheckCircle2,
    },
    warning: {
      wrap: 'bg-[#FCF8EE] dark:bg-[#1E1910] border-[#EFE0C3] dark:border-[#493A1C] border-l-2 border-l-[#B47412] text-[#6A470E] dark:text-[#EED08E]',
      iconColor: 'text-[#9A6515] dark:text-[#E9C170]',
      Icon: AlertCircle,
    },
    danger: {
      wrap: 'bg-[#FCF4F4] dark:bg-[#221316] border-[#F0D1D0] dark:border-[#4F252A] border-l-2 border-l-[#B42318] text-[#7D1B14] dark:text-[#F4B0AA]',
      iconColor: 'text-[#B42318] dark:text-[#EE948D]',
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
        {title && <p className="font-medium text-[#111318] dark:text-[#F2F3F7]">{title}</p>}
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
        <div className="w-9 h-9 rounded-[8px] bg-[#F6F6F9] dark:bg-[#171C28] border border-[#E6E6EC] dark:border-[#232836] flex items-center justify-center text-[#5F6575] dark:text-[#9BA2B4]">
          <Icon className="w-4 h-4" strokeWidth={1.65} aria-hidden="true" />
        </div>
      )}
      <div className="space-y-1 max-w-sm">
        <p className="text-[13px] font-medium text-[#111318] dark:text-[#F2F3F7]">{title}</p>
        {description && <p className="text-xs text-[#5F6575] dark:text-[#9BA2B4] leading-relaxed">{description}</p>}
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
          className="h-9 rounded-[6px] bg-[#F2F2F6] dark:bg-[#191E2A] animate-pulse"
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
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-[5px] bg-[#111318] dark:bg-[#F2F3F7] text-white dark:text-[#111318] text-[11px] font-medium whitespace-nowrap z-40"
      >
        {content}
      </span>
    </span>
  );
}
