import React from 'react';
import { ONBOARDING_STATUS_META, type OnboardingStatus } from '../shared/onboardingSchema';

const TONE_DOT_CLASS: Record<string, string> = {
  neutral: 'bg-[#878D9E] dark:bg-[#7A8296]',
  info: 'bg-[#4F6FA8] dark:bg-[#7BA0E0]',
  brand: 'bg-[#51449B] dark:bg-[#A294F4]',
  warning: 'bg-[#C4821A] dark:bg-[#E8B85D]',
  success: 'bg-[#1E8A63] dark:bg-[#4AC294]',
  danger: 'bg-[#C03025] dark:bg-[#EE7E76]',
};

export function StatusIndicator({ status }: { status: OnboardingStatus }) {
  const meta = ONBOARDING_STATUS_META[status];
  const dotClass = TONE_DOT_CLASS[meta.tone] ?? TONE_DOT_CLASS.neutral;

  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#2A2F3A] dark:text-[#D5DAE6] whitespace-nowrap">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
