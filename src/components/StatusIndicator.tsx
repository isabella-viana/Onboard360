import React from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  FileSearch,
  Link2,
  PenLine,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { ONBOARDING_STATUS_META, type OnboardingStatus } from '../shared/onboardingSchema';

const TONE_BADGE_CLASS: Record<string, string> = {
  neutral: 'bg-[#E6ECEF] dark:bg-[#1E2E47] text-[#30343B] dark:text-[#C5D3E2] border-[#C7D3D9] dark:border-[#2F4363]',
  info: 'bg-[#E8EEFA] dark:bg-[#192A4F] text-[#2448AD] dark:text-[#96B5F8] border-[#C2D1F4] dark:border-[#2F4C8A]',
  brand: 'bg-[#DCEEE8] dark:bg-[#0D3834] text-[#006E5E] dark:text-[#4ADBC3] border-[#9CD1C6] dark:border-[#1B665B]',
  warning: 'bg-[#F7EFE0] dark:bg-[#2B2314] text-[#855814] dark:text-[#F0D39A] border-[#E3CFA9] dark:border-[#4D3B1D]',
  success: 'bg-[#DCF0EA] dark:bg-[#0E332B] text-[#005E4E] dark:text-[#5BE0CA] border-[#A3D5C6] dark:border-[#1D6052]',
  danger: 'bg-[#F9EBEB] dark:bg-[#2D181C] text-[#9A2820] dark:text-[#F0A49D] border-[#ECCDCB] dark:border-[#52272D]',
};

const STATUS_ICONS: Record<OnboardingStatus, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  link_gerado: Link2,
  aguardando_preenchimento: Clock,
  em_preenchimento: PenLine,
  enviado_pelo_cliente: Send,
  em_analise_interna: FileSearch,
  aguardando_complementacao: AlertCircle,
  aprovado: ShieldCheck,
  concluido: CheckCircle2,
  cancelado: Ban,
};

export function StatusIndicator({ status }: { status: OnboardingStatus }) {
  const meta = ONBOARDING_STATUS_META[status];
  const badgeClass = TONE_BADGE_CLASS[meta.tone] ?? TONE_BADGE_CLASS.neutral;
  const Icon = STATUS_ICONS[status] ?? Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold leading-tight whitespace-nowrap shrink-0 ${badgeClass}`}
    >
      <Icon className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

