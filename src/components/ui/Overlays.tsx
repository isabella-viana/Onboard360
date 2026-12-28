import React, { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  size = 'md',
  footer,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg';
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 w-full ${widthClass} max-h-[90vh] bg-white dark:bg-[#131722] border border-[#E6E6EC] dark:border-[#232836] rounded-[10px] shadow-[var(--shadow-lg)] flex flex-col overflow-hidden`}
      >
        <div className="px-5 py-3.5 border-b border-[#E6E6EC] dark:border-[#232836] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#111318] dark:text-[#F2F3F7] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs font-normal text-[#5F6575] dark:text-[#9BA2B4] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-1 rounded-[6px] text-[#5F6575] dark:text-[#9BA2B4] hover:bg-[#F6F6F9] dark:hover:bg-[#181C28] hover:text-[#111318] dark:hover:text-[#F2F3F7] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.65} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>

        {footer && (
          <div className="px-5 py-3 border-t border-[#E6E6EC] dark:border-[#232836] bg-[#FAFAFC] dark:bg-[#10131C] flex flex-wrap items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  title,
  subtitle,
  headerExtra,
  onClose,
  size = 'lg',
  footer,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  onClose: () => void;
  size?: 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'md' ? 'max-w-xl' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 w-full ${widthClass} h-full bg-white dark:bg-[#131722] text-[#111318] dark:text-[#F2F3F7] border-l border-[#E6E6EC] dark:border-[#232836] flex flex-col shadow-[var(--shadow-lg)]`}
      >
        <div className="px-5 py-3.5 border-b border-[#E6E6EC] dark:border-[#232836] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[#111318] dark:text-[#F2F3F7] truncate">
                {title}
              </h2>
              {headerExtra}
            </div>
            {subtitle && (
              <p className="text-xs font-normal text-[#5F6575] dark:text-[#9BA2B4] truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel"
            className="p-1.5 rounded-[6px] text-[#5F6575] dark:text-[#9BA2B4] hover:bg-[#F6F6F9] dark:hover:bg-[#181C28] hover:text-[#111318] dark:hover:text-[#F2F3F7] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.65} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">{children}</div>

        {footer && (
          <div className="px-5 py-3 border-t border-[#E6E6EC] dark:border-[#232836] bg-[#FAFAFC] dark:bg-[#10131C] flex flex-wrap items-center justify-between gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'brand';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const btnClass =
    tone === 'danger'
      ? 'bg-[#B42318] hover:bg-[#931C14] text-white'
      : tone === 'warning'
        ? 'bg-[#9A6515] hover:bg-[#7E520F] text-white'
        : 'ic-gradient-bg ic-gradient-bg-hover text-white';

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-8 px-3.5 rounded-[7px] text-xs font-medium border border-[#E6E6EC] dark:border-[#232836] bg-white dark:bg-[#131722] text-[#2A2F3A] dark:text-[#D5DAE6] hover:bg-[#F6F6F9] dark:hover:bg-[#181C28] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`h-8 px-3.5 rounded-[7px] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${btnClass}`}
          >
            {busy ? 'Processando...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className={`w-4 h-4 shrink-0 mt-0.5 ${
            tone === 'danger'
              ? 'text-[#B42318] dark:text-[#EE948D]'
              : tone === 'warning'
                ? 'text-[#9A6515] dark:text-[#E9C170]'
                : 'text-[#51449B] dark:text-[#A99DEB]'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="text-xs sm:text-[13px] font-normal text-[#5F6575] dark:text-[#9BA2B4] leading-relaxed">
          {description}
        </p>
      </div>
    </Modal>
  );
}

export function Dropdown({
  trigger,
  open,
  onToggle,
  onClose,
  align = 'right',
  widthClass = 'w-72',
  children,
}: {
  trigger: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  align?: 'left' | 'right';
  widthClass?: string;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <div onClick={onToggle}>{trigger}</div>
      {open && (
        <div
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } mt-1.5 ${widthClass} bg-white dark:bg-[#131722] border border-[#E6E6EC] dark:border-[#232836] rounded-[8px] shadow-[var(--shadow-sm)] p-2.5 z-30`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
