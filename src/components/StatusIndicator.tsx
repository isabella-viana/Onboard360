import React from 'react';
import { ONBOARDING_STATUS_META, type OnboardingStatus } from '../shared/onboardingSchema';

const TONE_DOT_CLASS: Record<string, string> = {
  neutral: 'bg-[#7E868C] dark:bg-[#7D91A6]',
  info: 'bg-[#365FD6] dark:bg-[#6E92F2]',
  brand: 'bg-[#00A88F] dark:bg-[#34D1B8]',
  warning: 'bg-[#B57B20] dark:bg-[#E5BE74]',
  success: 'bg-[#008773] dark:bg-[#4ADBC3]',
  danger: 'bg-[#A82C22] dark:bg-[#F0A49D]',
};

export function StatusIndicator({ status }: { status: OnboardingStatus }) {
  const meta = ONBOARDING_STATUS_META[status];
  const dotClass = TONE_DOT_CLASS[meta.tone] ?? TONE_DOT_CLASS.neutral;

  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#30343B] dark:text-[#E6EEF5] whitespace-nowrap">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
