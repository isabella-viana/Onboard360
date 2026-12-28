import React from 'react';
import { ONBOARDING_STATUS_META, type OnboardingStatus } from '../shared/onboardingSchema';

const TONE_DOT_CLASS: Record<string, string> = {
  neutral: 'bg-[#96908A] dark:bg-[#827A7D]',
  info: 'bg-[#5B6B94] dark:bg-[#89A2D4]',
  brand: 'bg-[#55449A] dark:bg-[#B3A3EC]',
  warning: 'bg-[#B57B20] dark:bg-[#E5BE74]',
  success: 'bg-[#227051] dark:bg-[#56BF93]',
  danger: 'bg-[#A82C22] dark:bg-[#EBA099]',
};

export function StatusIndicator({ status }: { status: OnboardingStatus }) {
  const meta = ONBOARDING_STATUS_META[status];
  const dotClass = TONE_DOT_CLASS[meta.tone] ?? TONE_DOT_CLASS.neutral;

  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#29252D] dark:text-[#E5E0DB] whitespace-nowrap">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
