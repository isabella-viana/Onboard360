import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Cookie, Settings2, ShieldCheck, X } from 'lucide-react';
import type { CookiePreferences } from '../shared/legalSchema';

const STORAGE_KEY = 'onboard360_cookie_consent_v1';
const VISITOR_KEY = 'onboard360_visitor_id_v1';

interface CookieConsentContextValue {
  consent: CookiePreferences;
  policyVersion: string;
  openManager: () => void;
  navigateLegal: (path: string) => void;
}

const DEFAULT_CONSENT: CookiePreferences = {
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
  version: '1.0',
  decidedAt: null,
};

const CookieConsentContext = createContext<CookieConsentContextValue>({
  consent: DEFAULT_CONSENT,
  policyVersion: '1.0',
  openManager: () => {},
  navigateLegal: () => {},
});

export function useCookieConsent() {
  return useContext(CookieConsentContext);
}

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const generated = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_KEY, generated);
    return generated;
  } catch {
    return `session_${Date.now()}`;
  }
}

function readStoredConsent(): CookiePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    if (!parsed || typeof parsed.decidedAt !== 'string') return DEFAULT_CONSENT;
    return {
      necessary: true,
      preferences: Boolean(parsed.preferences),
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      version: typeof parsed.version === 'string' ? parsed.version : '1.0',
      decidedAt: parsed.decidedAt,
      actionType: parsed.actionType,
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

export function CookieConsentProvider({
  children,
  onNavigate,
}: {
  children: React.ReactNode;
  onNavigate: (path: string) => void;
}) {
  const [consent, setConsent] = useState<CookiePreferences>(readStoredConsent);
  const [policyVersion, setPolicyVersion] = useState('1.0');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusError, setStatusError] = useState('');

  // Draft toggles inside modal
  const [draftPreferences, setDraftPreferences] = useState(consent.preferences);
  const [draftAnalytics, setDraftAnalytics] = useState(consent.analytics);
  const [draftMarketing, setDraftMarketing] = useState(consent.marketing);

  useEffect(() => {
    fetch('/api/legal/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.legalConfig?.cookiesPolicyVersion) {
          setPolicyVersion(data.legalConfig.cookiesPolicyVersion);
        }
      })
      .catch(() => {
        // ignore network issues on initial legal version check
      });
  }, []);

  const openManager = useCallback(() => {
    setDraftPreferences(consent.preferences);
    setDraftAnalytics(consent.analytics);
    setDraftMarketing(consent.marketing);
    setStatusError('');
    setModalOpen(true);
  }, [consent]);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalOpen]);

  const persistChoice = async (next: {
    preferences: boolean;
    analytics: boolean;
    marketing: boolean;
    actionType: 'accept_all' | 'reject_non_essential' | 'custom';
  }) => {
    setSaving(true);
    setStatusError('');
    try {
      const visitorId = getOrCreateVisitorId();
      const res = await fetch('/api/privacy/cookies-consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId,
          preferences: next.preferences,
          analytics: next.analytics,
          marketing: next.marketing,
          actionType: next.actionType,
        }),
      });
      if (!res.ok) {
        setStatusError('Não foi possível registrar sua escolha no servidor. Tente novamente.');
        return;
      }
      const saved = (await res.json()) as CookiePreferences;
      const finalConsent: CookiePreferences = {
        necessary: true,
        preferences: Boolean(saved.preferences),
        analytics: Boolean(saved.analytics),
        marketing: Boolean(saved.marketing),
        version: saved.version || policyVersion,
        decidedAt: saved.decidedAt || new Date().toISOString(),
        actionType: next.actionType,
      };
      setConsent(finalConsent);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(finalConsent));
        if (!finalConsent.preferences) {
          localStorage.removeItem('onboard360_theme');
        }
      } catch {
        // ignore storage restrictions
      }
      setModalOpen(false);
    } catch {
      setStatusError('Falha de comunicação ao salvar preferências de cookies.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        policyVersion,
        openManager,
        navigateLegal: onNavigate,
      }}
    >
      {children}

      {/* Consent Banner (shown only before user decision) */}
      {consent.decidedAt === null && !modalOpen && (
        <aside
          aria-label="Aviso e gerenciamento de cookies"
          className="fixed bottom-4 inset-x-4 sm:inset-x-6 z-40 max-w-5xl mx-auto rounded-[12px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] shadow-[var(--shadow-lg)] p-4 sm:p-5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 text-xs sm:text-sm text-[#5C646C] dark:text-[#A4B5C7] max-w-2xl">
              <p className="font-display font-semibold text-[#30343B] dark:text-white flex items-center gap-2">
                <Cookie className="w-4 h-4 text-[#00A88F] dark:text-[#23C9AF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                Preferências de Cookies e Armazenamento Local (Versão {policyVersion})
              </p>
              <p className="text-xs leading-relaxed text-[#5C646C] dark:text-[#A4B5C7]">
                Utilizamos armazenamento estritamente necessário para funcionamento seguro da sessão e proteção contra
                fraudes. Categorias opcionais permanecem desativadas até sua escolha. Consulte a{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/cookies')}
                  className="font-semibold text-[#365FD6] dark:text-[#6E92F2] underline cursor-pointer"
                >
                  Política de Cookies
                </button>{' '}
                e a{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/privacidade')}
                  className="font-semibold text-[#365FD6] dark:text-[#6E92F2] underline cursor-pointer"
                >
                  Política de Privacidade
                </button>
                .
              </p>
              {statusError && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                  {statusError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void persistChoice({
                    preferences: false,
                    analytics: false,
                    marketing: false,
                    actionType: 'reject_non_essential',
                  })
                }
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[#BCCBC5] dark:border-[#364D73] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer whitespace-nowrap"
              >
                Rejeitar não necessários
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={openManager}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#BCCBC5] dark:border-[#364D73] text-[#00A88F] dark:text-[#23C9AF] hover:bg-[#00A88F]/8 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                Personalizar preferências
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void persistChoice({
                    preferences: true,
                    analytics: true,
                    marketing: false,
                    actionType: 'accept_all',
                  })
                }
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer whitespace-nowrap transition-colors"
              >
                Aceitar todos
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Cookie Preferences Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17243B]/55"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-modal-title"
        >
          <div className="max-w-lg w-full rounded-[16px] bg-[#FFFFFF] dark:bg-[#17243B] border border-[#D4DFDA] dark:border-[#273957] shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4DFDA] dark:border-[#273957] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#00A88F] dark:text-[#23C9AF]" strokeWidth={1.75} aria-hidden="true" />
                <h2 id="cookie-modal-title" className="font-display text-base font-semibold text-[#30343B] dark:text-white">
                  Gerenciamento de Cookies e Consentimento
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar gerenciador de cookies"
                className="p-1.5 rounded-lg text-[#5C646C] dark:text-[#A4B5C7] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3.5 max-h-[70vh] overflow-y-auto text-xs">
              <p className="text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
                Versão do aviso: <span className="font-mono font-semibold text-[#30343B] dark:text-white">v{policyVersion}</span>.
                {consent.decidedAt && (
                  <> Última escolha registrada em {new Date(consent.decidedAt).toLocaleString('pt-BR')}.</>
                )}
              </p>

              {/* Category 1: Necessary */}
              <div className="p-4 rounded-lg border border-[#D4DFDA] dark:border-[#273957] bg-[#F7F5F0] dark:bg-[#121D31] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#30343B] dark:text-white">
                    1. Estritamente necessários
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Sempre ativo
                  </span>
                </div>
                <p className="text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
                  Essenciais para integridade de navegação, proteção contra falsificação de requisições e registro da
                  sua escolha de privacidade.
                </p>
              </div>

              {/* Category 2: Preferences */}
              <label className="flex items-start justify-between gap-4 p-4 rounded-lg border border-[#D4DFDA] dark:border-[#273957] hover:bg-[#F7F5F0] dark:hover:bg-[#121D31] transition-colors cursor-pointer">
                <div className="space-y-1">
                  <span className="font-semibold text-[#30343B] dark:text-white block">
                    2. Preferências de interface
                  </span>
                  <span className="text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed block">
                    Armazena sua preferência de tema claro ou escuro entre visitas neste navegador.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={draftPreferences}
                  onChange={(e) => setDraftPreferences(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#00A88F] cursor-pointer shrink-0"
                />
              </label>

              {/* Category 3: Analytics */}
              <label className="flex items-start justify-between gap-4 p-4 rounded-lg border border-[#D4DFDA] dark:border-[#273957] hover:bg-[#F7F5F0] dark:hover:bg-[#121D31] transition-colors cursor-pointer">
                <div className="space-y-1">
                  <span className="font-semibold text-[#30343B] dark:text-white block">
                    3. Estatísticos ou analíticos
                  </span>
                  <span className="text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed block">
                    Atualmente não há scripts analíticos de terceiros ativos nesta plataforma. Se habilitados no futuro,
                    só serão carregados mediante seu consentimento prévio.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={draftAnalytics}
                  onChange={(e) => setDraftAnalytics(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#00A88F] cursor-pointer shrink-0"
                />
              </label>

              {/* Category 4: Marketing */}
              <label className="flex items-start justify-between gap-4 p-4 rounded-lg border border-[#D4DFDA] dark:border-[#273957] hover:bg-[#F7F5F0] dark:hover:bg-[#121D31] transition-colors cursor-pointer">
                <div className="space-y-1">
                  <span className="font-semibold text-[#30343B] dark:text-white block">
                    4. Marketing e publicidade
                  </span>
                  <span className="text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed block">
                    O Onboard360 não utiliza rastreadores de publicidade nem cookies de marketing comportamental.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={draftMarketing}
                  onChange={(e) => setDraftMarketing(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#00A88F] cursor-pointer shrink-0"
                />
              </label>

              {statusError && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300">
                  {statusError}
                </p>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#D4DFDA] dark:border-[#273957] flex flex-wrap items-center justify-between gap-2 bg-[#F7F5F0] dark:bg-[#121D31]">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  onNavigate('/cookies');
                }}
                className="text-xs font-semibold text-[#365FD6] dark:text-[#6E92F2] hover:underline cursor-pointer"
              >
                Ler Política de Cookies
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistChoice({
                      preferences: false,
                      analytics: false,
                      marketing: false,
                      actionType: 'reject_non_essential',
                    })
                  }
                  className="px-3 py-2 rounded-lg text-xs font-medium border border-[#BCCBC5] dark:border-[#364D73] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#FFFFFF] dark:hover:bg-[#17243B] cursor-pointer"
                >
                  Revogar opcionais
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistChoice({
                      preferences: draftPreferences,
                      analytics: draftAnalytics,
                      marketing: draftMarketing,
                      actionType: 'custom',
                    })
                  }
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
                >
                  {saving ? 'Salvando...' : 'Salvar preferências'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </CookieConsentContext.Provider>
  );
}
