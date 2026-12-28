import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Lock,
  Paperclip,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { BrandLogo, ThemeToggle, type ThemeMode } from '../components/BrandLogo';
import { useCookieConsent } from '../components/CookieConsentManager';
import { SignaturePad } from '../components/SignaturePad';
import { StatusIndicator } from '../components/StatusIndicator';
import {
  ANTECEDENCIA_GMUD_OPCOES,
  CANAIS_ATENDIMENTO_OPCOES,
  CATALOGO_SERVICOS_GRUPOS,
  COLABORADORES_OPCOES,
  CRITICIDADE_AMBIENTE_OPCOES,
  FLUXO_APROVACAO_REQUISICAO_OPCOES,
  HORARIOS_OPERACAO_OPCOES,
  MODELOS_AMBIENTE_OPCOES,
  PERIODICIDADE_RELATORIO_OPCOES,
  PORTAL_CHAMADOS_OPCOES,
  PROVEDORES_OPCOES,
  UF_OPCOES,
  WELCOME_CONTENT_FROM_CSV,
  createEmptyAmbiente,
  formatCep,
  formatCnpj,
  isValidEmail,
  normalizeFormData,
  validateStage,
  type AmbienteItem,
  type OnboardingAcceptance,
  type OnboardingAttachment,
  type OnboardingFormData,
  type OnboardingStatus,
  type TermsConfig,
} from '../shared/onboardingSchema';
import { exportOnboardingToPdf } from '../utils/pdfExport';

interface PortalResponse {
  id: string;
  clientName: string;
  clientTradeName: string;
  cnpj: string;
  status: OnboardingStatus;
  currentVersion: number;
  editable: boolean;
  correctionRequestNotes: string;
  submittedAt: string | null;
  updatedAt: string;
  tokenExpiresAt: string | null;
  formData: OnboardingFormData;
  attachments: OnboardingAttachment[];
  latestAcceptance: OnboardingAcceptance | null;
  termsConfig: TermsConfig;
}

interface ClientPortalPageProps {
  token: string;
  theme: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
  onNavigate: (path: string) => void;
}

const STAGES = [
  { id: 1, short: 'Identificação', title: 'Etapa 1: Identificação do cliente' },
  { id: 2, short: 'Responsáveis', title: 'Etapa 2: Responsáveis e contatos' },
  { id: 3, short: 'Serviço e Ambiente', title: 'Etapa 3: Informações do serviço' },
  { id: 4, short: 'Complementos', title: 'Etapa 4: Informações complementares' },
  { id: 5, short: 'Revisão e Aceite', title: 'Etapa 5: Revisão e assinatura' },
];

export function ClientPortalPage({ token, theme, onToggleTheme, onNavigate }: ClientPortalPageProps) {
  const { openManager } = useCookieConsent();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [portal, setPortal] = useState<PortalResponse | null>(null);
  const [formData, setFormData] = useState<OnboardingFormData | null>(null);

  const [viewMode, setViewMode] = useState<'welcome' | 'wizard' | 'receipt'>('welcome');
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [lastSavedText, setLastSavedText] = useState('');
  const [actionFeedback, setActionFeedback] = useState('');

  // Attachments state
  const [uploading, setUploading] = useState(false);

  // CEP lookup state
  const [cepLookup, setCepLookup] = useState<{ loading: boolean; message: string; isError: boolean }>({
    loading: false,
    message: '',
    isError: false,
  });

  // Step 5 acceptance state
  const [signerName, setSignerName] = useState('');
  const [signerRole, setSignerRole] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [signatureMethod, setSignatureMethod] = useState<'handwritten_canvas' | 'accessible_keyboard'>('handwritten_canvas');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchPortal = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}`);
      const json = await res.json();
      if (!res.ok) {
        setLoadError(json.error || 'Não foi possível carregar este link de onboarding.');
        return;
      }
      const data = json as PortalResponse;
      const normalized = normalizeFormData(data.formData);
      setPortal({ ...data, formData: normalized });
      setFormData(normalized);
      setSignerName(normalized.etapa2.principalNome || '');
      setSignerRole(normalized.etapa2.principalCargo || '');
      setSignerEmail(normalized.etapa2.principalEmail || '');

      if (!data.editable) {
        setViewMode('receipt');
      } else if (data.status === 'em_preenchimento' || data.status === 'aguardando_complementacao') {
        setViewMode('welcome');
      }
    } catch {
      setLoadError('Falha de comunicação ao carregar o portal. Tente novamente em instantes.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  const handleSaveDraft = async (silent = false) => {
    if (!formData || !portal?.editable) return true;
    setSaving(true);
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}/draft`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formData }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (!silent) setActionFeedback(json.error || 'Erro ao salvar rascunho.');
        return false;
      }
      setPortal(json);
      const timeStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setLastSavedText(`Salvo às ${timeStr}`);
      if (!silent) {
        setActionFeedback('Rascunho salvo com segurança no servidor.');
        setTimeout(() => setActionFeedback(''), 3500);
      }
      return true;
    } catch {
      if (!silent) setActionFeedback('Erro de conexão ao salvar rascunho.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleNextStep = async () => {
    if (!formData) return;
    const errors = validateStage(currentStep, formData);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    await handleSaveDraft(true);
    if (currentStep === 4) {
      setSignerName((prev) => prev || formData.etapa2.principalNome);
      setSignerRole((prev) => prev || formData.etapa2.principalCargo);
      setSignerEmail((prev) => prev || formData.etapa2.principalEmail);
    }
    setCurrentStep((s) => Math.min(5, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevStep = () => {
    setFieldErrors({});
    setCurrentStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpStep = (step: number) => {
    if (step < currentStep) {
      setFieldErrors({});
      setCurrentStep(step);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (step > currentStep && formData) {
      const errors = validateStage(currentStep, formData);
      setFieldErrors(errors);
      if (Object.keys(errors).length === 0) {
        handleSaveDraft(true);
        setCurrentStep(step);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setActionFeedback('O arquivo excede o limite máximo de 10 MB.');
      return;
    }

    setUploading(true);
    setActionFeedback('');
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
        reader.readAsDataURL(file);
      });

      const res = await fetch(`/api/portal/${encodeURIComponent(token)}/attachments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          stepKey: 'etapa4',
          contentBase64,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionFeedback(json.error || 'Erro ao enviar anexo.');
        return;
      }
      setPortal((prev) =>
        prev ? { ...prev, attachments: [json as OnboardingAttachment, ...prev.attachments] } : prev,
      );
      setActionFeedback(`Arquivo "${file.name}" anexado com sucesso.`);
    } catch {
      setActionFeedback('Falha ao enviar o arquivo.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}/attachments/${attachmentId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setPortal((prev) =>
          prev ? { ...prev, attachments: prev.attachments.filter((a) => a.id !== attachmentId) } : prev,
        );
      }
    } catch {
      setActionFeedback('Não foi possível remover o anexo.');
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData || !portal) return;
    setSubmitError('');

    if (signerName.trim().length < 3) {
      setSubmitError('Informe o nome completo do signatário.');
      return;
    }
    if (signerRole.trim().length < 2) {
      setSubmitError('Informe o cargo ou função do signatário.');
      return;
    }
    if (!isValidEmail(signerEmail)) {
      setSubmitError('Confirme um e-mail corporativo válido.');
      return;
    }
    if (!termsAccepted) {
      setSubmitError('Você precisa marcar a caixa confirmando a leitura e concordância com o termo.');
      return;
    }
    if (!signatureDataUrl) {
      setSubmitError('Realize a assinatura manuscrita ou confirme a alternativa por teclado antes de finalizar.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/portal/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formData,
          acceptance: {
            signerName: signerName.trim(),
            signerRole: signerRole.trim(),
            signerEmail: signerEmail.trim(),
            termsAccepted: true,
            signatureDataUrl,
            signatureMethod,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || 'Não foi possível concluir o envio. Verifique os campos informados.');
        return;
      }
      setPortal(json as PortalResponse);
      setViewMode('receipt');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('Erro de conexão ao enviar o formulário. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const lookupCep = async (cepValue: string) => {
    const digits = cepValue.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepLookup({ loading: true, message: 'Buscando endereço pelo CEP...', isError: false });
    try {
      const res = await fetch(`/api/cep/${digits}`);
      const json = await res.json();
      if (!res.ok) {
        setCepLookup({
          loading: false,
          message: json.error || 'CEP não encontrado. Preencha o endereço manualmente.',
          isError: true,
        });
        return;
      }
      setFormData((prev) =>
        prev
          ? {
              ...prev,
              etapa1: {
                ...prev.etapa1,
                cep: json.cep || formatCep(digits),
                logradouro: json.logradouro || prev.etapa1.logradouro,
                bairro: json.bairro || prev.etapa1.bairro,
                cidade: json.cidade || prev.etapa1.cidade,
                uf: json.uf || prev.etapa1.uf,
                complemento: prev.etapa1.complemento || json.complemento || '',
              },
            }
          : prev,
      );
      setCepLookup({ loading: false, message: 'Endereço preenchido automaticamente via CEP.', isError: false });
    } catch {
      setCepLookup({
        loading: false,
        message: 'Não foi possível consultar o CEP automaticamente.',
        isError: true,
      });
    }
  };

  const handleCepChange = (raw: string) => {
    if (!formData) return;
    const formatted = formatCep(raw);
    setFormData({ ...formData, etapa1: { ...formData.etapa1, cep: formatted } });
    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 8) {
      void lookupCep(digits);
    } else if (cepLookup.message) {
      setCepLookup({ loading: false, message: '', isError: false });
    }
  };

  const toggleMultiOption = (
    section: 'etapa2' | 'etapa3',
    field: 'canaisPreferenciais' | 'servicosContratados',
    option: string,
  ) => {
    if (!formData) return;
    setFormData((prev) => {
      if (!prev) return prev;
      if (section === 'etapa2' && field === 'canaisPreferenciais') {
        const current = prev.etapa2.canaisPreferenciais;
        const next = current.includes(option) ? current.filter((x) => x !== option) : [...current, option];
        return { ...prev, etapa2: { ...prev.etapa2, canaisPreferenciais: next } };
      }
      if (section === 'etapa3' && field === 'servicosContratados') {
        const current = prev.etapa3.servicosContratados;
        const next = current.includes(option) ? current.filter((x) => x !== option) : [...current, option];
        return { ...prev, etapa3: { ...prev.etapa3, servicosContratados: next } };
      }
      return prev;
    });
  };

  const addAmbiente = () => {
    setFormData((prev) =>
      prev
        ? {
            ...prev,
            etapa3: {
              ...prev.etapa3,
              ambientes: [...prev.etapa3.ambientes, createEmptyAmbiente(prev.etapa3.ambientes.length + 1)],
            },
          }
        : prev,
    );
  };

  const removeAmbiente = (id: string) => {
    setFormData((prev) => {
      if (!prev || prev.etapa3.ambientes.length <= 1) return prev;
      return {
        ...prev,
        etapa3: {
          ...prev.etapa3,
          ambientes: prev.etapa3.ambientes.filter((a) => a.id !== id),
        },
      };
    });
  };

  const updateAmbiente = (id: string, patch: Partial<AmbienteItem>) => {
    setFormData((prev) =>
      prev
        ? {
            ...prev,
            etapa3: {
              ...prev.etapa3,
              ambientes: prev.etapa3.ambientes.map((a) => (a.id === id ? { ...a, ...patch } : a)),
            },
          }
        : prev,
    );
  };

  const toggleAmbienteProvider = (id: string, provider: string) => {
    setFormData((prev) =>
      prev
        ? {
            ...prev,
            etapa3: {
              ...prev.etapa3,
              ambientes: prev.etapa3.ambientes.map((a) => {
                if (a.id !== id) return a;
                const next = a.provedoresUso.includes(provider)
                  ? a.provedoresUso.filter((p) => p !== provider)
                  : [...a.provedoresUso, provider];
                return { ...a, provedoresUso: next };
              }),
            },
          }
        : prev,
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F3F8] dark:bg-[#0D1526]">
        <div className="text-center space-y-3">
          <BrandLogo size="lg" />
          <p className="text-sm text-[#667085] dark:text-[#A9B3C7]">Carregando seu portal no Onboard360...</p>
        </div>
      </div>
    );
  }

  if (loadError || !portal || !formData) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F4F3F8] dark:bg-[#0D1526] text-[#172033] dark:text-[#F4F5F9]">
        <header className="border-b border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#0D1526] px-4 sm:px-8 h-16 flex items-center justify-between">
          <BrandLogo
            size="md"
            title="Voltar ao início do Onboard360"
            onClick={() => onNavigate('/')}
          />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="ic-surface max-w-md w-full p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-lg bg-red-500/10 text-red-700 dark:text-red-300 mx-auto flex items-center justify-center">
              <Lock className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h1 className="font-display text-lg font-bold text-[#172033] dark:text-white">Acesso indisponível</h1>
            <p className="text-sm text-[#667085] dark:text-[#A9B3C7] leading-relaxed">{loadError}</p>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
            >
              Voltar ao início
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleDownloadPdf = () => {
    exportOnboardingToPdf({
      id: portal.id,
      clientName: portal.clientName,
      clientTradeName: portal.clientTradeName,
      cnpj: portal.cnpj,
      status: portal.status,
      currentVersion: portal.currentVersion,
      createdAt: portal.updatedAt,
      submittedAt: portal.submittedAt,
      formData,
      attachments: portal.attachments,
      acceptance: portal.latestAcceptance,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F3F8] dark:bg-[#0D1526] text-[#172033] dark:text-[#F4F5F9] transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#51449B] focus:text-white focus:text-xs focus:font-semibold"
      >
        Pular para o conteúdo principal
      </a>

      {/* Slim Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E3EC] dark:border-[#26334E] bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <BrandLogo
            size="md"
            title={portal.editable ? 'Voltar à apresentação do Onboard360' : 'Onboard360'}
            onClick={() => {
              if (portal.editable) {
                setViewMode('welcome');
              }
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
          <div className="hidden sm:flex items-center gap-3 text-xs text-[#667085] dark:text-[#A9B3C7] truncate">
            <span className="font-medium text-[#172033] dark:text-[#E2E8F0] truncate max-w-[220px]">
              {portal.clientName}
            </span>
            <span aria-hidden="true">·</span>
            <StatusIndicator status={portal.status} />
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            {viewMode === 'wizard' && portal.editable && (
              <button
                type="button"
                onClick={() => handleSaveDraft(false)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium border border-[#D9D6E3] dark:border-[#34415E] bg-white dark:bg-[#141F35] text-[#172033] dark:text-[#E2E8F0] hover:bg-[#F8F8FB] dark:hover:bg-[#192640] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 text-[#6556BD] dark:text-[#9F91EC]" strokeWidth={1.75} aria-hidden="true" />
                {saving ? 'Salvando...' : 'Salvar rascunho'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 focus:outline-none">
        {/* Pending Correction Banner */}
        {portal.status === 'aguardando_complementacao' && portal.correctionRequestNotes && (
          <div className="mb-6 p-4 sm:p-5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-700/60 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              Solicitação de complementação da equipe responsável (Versão {portal.currentVersion})
            </div>
            <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-100 leading-relaxed whitespace-pre-line">
              {portal.correctionRequestNotes}
            </p>
          </div>
        )}

        {/* VIEW 1: WELCOME SCREEN */}
        {viewMode === 'welcome' && (
          <div className="space-y-6">
            <div className="ic-surface grid lg:grid-cols-12 gap-0 items-stretch overflow-hidden">
              <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-between space-y-6">
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#667085] dark:text-[#A9B3C7]">
                    <span className="font-semibold text-[#51449B] dark:text-[#A89BEF]">Portal do Cliente · Onboard360</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} /> Tempo estimado: ~{portal.termsConfig.estimatedMinutes} min
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">v{portal.currentVersion}</span>
                  </div>

                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-white text-balance">
                    {WELCOME_CONTENT_FROM_CSV.headline}
                  </h1>
                  <p className="text-base font-semibold ic-gradient-text">
                    {WELCOME_CONTENT_FROM_CSV.subheadline}
                  </p>
                  <p className="text-sm text-[#667085] dark:text-[#A9B3C7] leading-relaxed">
                    {WELCOME_CONTENT_FROM_CSV.body}
                  </p>
                  <p className="text-sm font-medium text-[#172033] dark:text-[#E2E8F0]">
                    {WELCOME_CONTENT_FROM_CSV.instruction}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('wizard')}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-lg text-xs sm:text-sm font-semibold text-white ic-gradient-bg ic-gradient-bg-hover transition-colors cursor-pointer"
                  >
                    {portal.status === 'em_preenchimento' || portal.status === 'aguardando_complementacao'
                      ? 'Continuar preenchimento'
                      : 'Começar onboarding'}
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                  <span className="text-xs text-[#667085] dark:text-[#A9B3C7]">
                    Seus dados ficam salvos com segurança a cada etapa.
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 relative min-h-[240px] bg-[#172554]">
                <img
                  src="/src/assets/images/onboard360_hero_bg_1798483337452.jpg"
                  alt="Onboard360 — Gestão completa do onboarding"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0D1526]/90 via-[#0D1526]/30 to-transparent" />
                <div className="absolute bottom-5 inset-x-5 text-white text-xs space-y-1">
                  <p className="font-semibold text-sm text-[#F4F5F9]">{portal.clientName}</p>
                  {portal.cnpj && <p className="font-mono text-[#A9B3C7]">CNPJ: {portal.cnpj}</p>}
                </div>
              </div>
            </div>

            {/* Interactive numbered index matching CSV instruction */}
            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#667085] dark:text-[#A9B3C7]">
                Etapas do questionário
              </h2>
              <div className="ic-surface grid sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E3EC] dark:divide-[#26334E] overflow-hidden">
                {STAGES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setCurrentStep(st.id);
                      setViewMode('wizard');
                    }}
                    className="text-left p-4 hover:bg-[#F4F3F8] dark:hover:bg-[#111B2E] transition-colors cursor-pointer space-y-1"
                  >
                    <span className="font-mono text-xs font-semibold text-[#6556BD] dark:text-[#A89BEF]">
                      Etapa 0{st.id}
                    </span>
                    <p className="text-sm font-semibold text-[#172033] dark:text-white">{st.short}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: MULTI-STEP WIZARD */}
        {viewMode === 'wizard' && portal.editable && (
          <div className="space-y-6">
            {/* Step Progress Indicator */}
            <div className="ic-surface p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#667085] dark:text-[#A9B3C7]">
                    Etapa {currentStep} de 5 {lastSavedText ? `· ${lastSavedText}` : ''}
                  </p>
                  <h1 className="font-display text-lg font-bold text-[#172033] dark:text-white">
                    {STAGES[currentStep - 1].title}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('welcome')}
                  className="text-xs font-semibold text-[#51449B] dark:text-[#A89BEF] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Apresentação
                </button>
              </div>

              <div className="flex overflow-x-auto pb-1 sm:pb-0 sm:grid sm:grid-cols-5 gap-2">
                {STAGES.map((st) => {
                  const isActive = st.id === currentStep;
                  const isDone = st.id < currentStep;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleJumpStep(st.id)}
                      className={`min-w-[122px] sm:min-w-0 shrink-0 text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#6556BD] bg-[#6556BD]/10 dark:bg-[#6556BD]/20 text-[#51449B] dark:text-[#D1C9FA] font-semibold'
                          : isDone
                            ? 'border-[#4263A5]/30 bg-[#4263A5]/8 dark:bg-[#4263A5]/15 text-[#172554] dark:text-[#AFC6F5] font-medium'
                            : 'border-[#E5E3EC] dark:border-[#26334E] text-[#667085] dark:text-[#A9B3C7] hover:bg-[#F4F3F8] dark:hover:bg-[#111B2E]'
                      }`}
                    >
                      <span className="font-mono block text-[11px]">0{st.id}</span>
                      <span className="truncate block">{st.short}</span>
                    </button>
                  );
                })}
              </div>
              <div className="h-1 w-full rounded-full bg-[#E5E3EC] dark:bg-[#26334E] overflow-hidden">
                <div
                  className="h-full ic-gradient-bg transition-all duration-200"
                  style={{ width: `${(currentStep / 5) * 100}%` }}
                />
              </div>
            </div>

            {actionFeedback && (
              <div className="p-3.5 rounded-lg bg-[#6556BD]/10 dark:bg-[#6556BD]/20 border border-[#6556BD]/30 text-xs font-medium text-[#51449B] dark:text-[#D1C9FA]">
                {actionFeedback}
              </div>
            )}

            {Object.keys(fieldErrors).length > 0 && (
              <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 space-y-1">
                <p className="font-semibold">Revise os campos obrigatórios destacados abaixo antes de avançar:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {Object.values(fieldErrors).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Form Surface */}
            <div className="ic-surface p-6 sm:p-8 space-y-8">
              {/* ETAPA 1 */}
              {currentStep === 1 && (
                <div className="space-y-8">
                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        1.1 Dados cadastrais da empresa
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Informações jurídicas e perfil organizacional da contratante.
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-5">
                      <FormField
                        label="Razão social"
                        required
                        error={fieldErrors['etapa1.razaoSocial']}
                        value={formData.etapa1.razaoSocial}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, razaoSocial: v } })
                        }
                        placeholder="Razão social completa conforme CNPJ"
                      />
                      <FormField
                        label="Nome fantasia"
                        value={formData.etapa1.nomeFantasia}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, nomeFantasia: v } })
                        }
                        placeholder="Nome comercial utilizado"
                      />
                      <FormField
                        label="CNPJ"
                        required
                        mono
                        error={fieldErrors['etapa1.cnpj']}
                        value={formData.etapa1.cnpj}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, cnpj: formatCnpj(v) } })
                        }
                        placeholder="00.000.000/0000-00"
                      />
                      <FormField
                        label="Inscrição Estadual / Municipal"
                        value={formData.etapa1.inscricaoEstadualMunicipal}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa1: { ...formData.etapa1, inscricaoEstadualMunicipal: v },
                          })
                        }
                        placeholder="Opcional ou isento"
                      />
                      <FormField
                        label="Site institucional"
                        value={formData.etapa1.website}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, website: v } })
                        }
                        placeholder="https://www.empresa.com.br"
                      />
                      <FormField
                        label="Segmento de atuação"
                        value={formData.etapa1.segmento}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, segmento: v } })
                        }
                        placeholder="Ex.: Indústria, Saúde, Varejo, Serviços Financeiros"
                      />
                      <SelectField
                        label="Porte / Quantidade estimada de colaboradores"
                        value={formData.etapa1.colaboradoresFaixa}
                        options={COLABORADORES_OPCOES}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, colaboradoresFaixa: v } })
                        }
                      />
                    </div>
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        1.2 Endereço e informações institucionais
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Localização da matriz, horário de operação e eventuais filiais.
                      </p>
                    </div>

                    <div className="grid sm:grid-cols-6 gap-5">
                      <div className="sm:col-span-2 space-y-1.5">
                        <span className="block text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">
                          CEP (preenchimento automático)
                        </span>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={formData.etapa1.cep}
                            onChange={(e) => handleCepChange(e.target.value)}
                            placeholder="00000-000"
                            className="ic-input font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => void lookupCep(formData.etapa1.cep)}
                            disabled={cepLookup.loading || formData.etapa1.cep.replace(/\D/g, '').length !== 8}
                            title="Buscar endereço pelo CEP"
                            className="inline-flex items-center justify-center h-10 px-3.5 rounded-lg border border-[#D9D6E3] dark:border-[#34415E] bg-[#F4F3F8] dark:bg-[#111B2E] hover:bg-[#E5E3EC] dark:hover:bg-[#192640] text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
                          >
                            <Search className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>
                        {cepLookup.message && (
                          <span
                            className={`block text-[11px] ${
                              cepLookup.isError
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {cepLookup.message}
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-3">
                        <FormField
                          label="Logradouro"
                          required
                          error={fieldErrors['etapa1.logradouro']}
                          value={formData.etapa1.logradouro}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa1: { ...formData.etapa1, logradouro: v } })
                          }
                          placeholder="Av. / Rua"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <FormField
                          label="Número"
                          required
                          error={fieldErrors['etapa1.numero']}
                          value={formData.etapa1.numero}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa1: { ...formData.etapa1, numero: v } })
                          }
                          placeholder="Nº"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <FormField
                          label="Complemento"
                          value={formData.etapa1.complemento}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa1: { ...formData.etapa1, complemento: v } })
                          }
                          placeholder="Sala, andar, bloco"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <FormField
                          label="Bairro"
                          value={formData.etapa1.bairro}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa1: { ...formData.etapa1, bairro: v } })
                          }
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <FormField
                          label="Cidade"
                          required
                          error={fieldErrors['etapa1.cidade']}
                          value={formData.etapa1.cidade}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa1: { ...formData.etapa1, cidade: v } })
                          }
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <SelectField
                          label="UF"
                          required
                          error={fieldErrors['etapa1.uf']}
                          value={formData.etapa1.uf}
                          options={UF_OPCOES}
                          onChange={(v) => setFormData({ ...formData, etapa1: { ...formData.etapa1, uf: v } })}
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-5">
                      <SelectField
                        label="Horário padrão de funcionamento da operação"
                        value={formData.etapa1.horarioOperacao}
                        options={HORARIOS_OPERACAO_OPCOES}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, horarioOperacao: v } })
                        }
                      />
                      <YesNoField
                        label="A empresa possui filiais ou unidades remotas atendidas?"
                        value={formData.etapa1.possuiFiliais}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, possuiFiliais: v } })
                        }
                      />
                    </div>

                    {formData.etapa1.possuiFiliais === 'Sim' && (
                      <TextAreaField
                        label="Informe as cidades/endereços das filiais ou unidades remotas"
                        required
                        error={fieldErrors['etapa1.detalhesFiliais']}
                        value={formData.etapa1.detalhesFiliais}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa1: { ...formData.etapa1, detalhesFiliais: v } })
                        }
                        placeholder="Liste as unidades e se possuem infraestrutura local ou conectividade dedicada."
                      />
                    )}
                  </section>
                </div>
              )}

              {/* ETAPA 2 */}
              {currentStep === 2 && (
                <div className="space-y-8">
                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        2.1 Responsável principal pelo onboarding
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Contato central para alinhamento do projeto junto à equipe responsável.
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-5">
                      <FormField
                        label="Nome completo"
                        required
                        error={fieldErrors['etapa2.principalNome']}
                        value={formData.etapa2.principalNome}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa2: { ...formData.etapa2, principalNome: v } })
                        }
                      />
                      <FormField
                        label="Cargo / Função"
                        required
                        error={fieldErrors['etapa2.principalCargo']}
                        value={formData.etapa2.principalCargo}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa2: { ...formData.etapa2, principalCargo: v } })
                        }
                      />
                      <FormField
                        label="E-mail corporativo"
                        type="email"
                        required
                        error={fieldErrors['etapa2.principalEmail']}
                        value={formData.etapa2.principalEmail}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa2: { ...formData.etapa2, principalEmail: v } })
                        }
                      />
                      <FormField
                        label="Telefone / WhatsApp corporativo"
                        required
                        error={fieldErrors['etapa2.principalTelefone']}
                        value={formData.etapa2.principalTelefone}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa2: { ...formData.etapa2, principalTelefone: v } })
                        }
                        placeholder="(11) 99999-9999"
                      />
                    </div>
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  <section className="space-y-5">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      2.1.1 Responsável técnico (TI / Operação)
                    </h2>
                    <YesNoField
                      label="O responsável técnico é a mesma pessoa que o responsável principal?"
                      required
                      error={fieldErrors['etapa2.tecnicoMesmoQuePrincipal']}
                      value={formData.etapa2.tecnicoMesmoQuePrincipal}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa2: { ...formData.etapa2, tecnicoMesmoQuePrincipal: v } })
                      }
                    />
                    {formData.etapa2.tecnicoMesmoQuePrincipal === 'Não' && (
                      <div className="grid sm:grid-cols-2 gap-5">
                        <FormField
                          label="Nome completo do responsável técnico"
                          required
                          error={fieldErrors['etapa2.tecnicoNome']}
                          value={formData.etapa2.tecnicoNome}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, tecnicoNome: v } })
                          }
                        />
                        <FormField
                          label="Cargo / Função"
                          value={formData.etapa2.tecnicoCargo}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, tecnicoCargo: v } })
                          }
                        />
                        <FormField
                          label="E-mail técnico"
                          type="email"
                          required
                          error={fieldErrors['etapa2.tecnicoEmail']}
                          value={formData.etapa2.tecnicoEmail}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, tecnicoEmail: v } })
                          }
                        />
                        <FormField
                          label="Telefone técnico"
                          required
                          error={fieldErrors['etapa2.tecnicoTelefone']}
                          value={formData.etapa2.tecnicoTelefone}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, tecnicoTelefone: v } })
                          }
                        />
                      </div>
                    )}

                    <CheckboxGrid
                      label="Canais preferenciais para comunicação e atendimento técnico"
                      options={CANAIS_ATENDIMENTO_OPCOES}
                      selected={formData.etapa2.canaisPreferenciais}
                      onToggle={(opt) => toggleMultiOption('etapa2', 'canaisPreferenciais', opt)}
                    />
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  <section className="space-y-5">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      2.2 Responsável administrativo / financeiro
                    </h2>
                    <YesNoField
                      label="O responsável administrativo/financeiro é a mesma pessoa que o responsável principal?"
                      required
                      error={fieldErrors['etapa2.adminMesmoQuePrincipal']}
                      value={formData.etapa2.adminMesmoQuePrincipal}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa2: { ...formData.etapa2, adminMesmoQuePrincipal: v } })
                      }
                    />
                    {formData.etapa2.adminMesmoQuePrincipal === 'Não' && (
                      <div className="grid sm:grid-cols-2 gap-5">
                        <FormField
                          label="Nome completo do responsável administrativo"
                          required
                          error={fieldErrors['etapa2.adminNome']}
                          value={formData.etapa2.adminNome}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, adminNome: v } })
                          }
                        />
                        <FormField
                          label="Cargo / Função"
                          value={formData.etapa2.adminCargo}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, adminCargo: v } })
                          }
                        />
                        <FormField
                          label="E-mail administrativo/financeiro"
                          type="email"
                          required
                          error={fieldErrors['etapa2.adminEmail']}
                          value={formData.etapa2.adminEmail}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, adminEmail: v } })
                          }
                        />
                        <FormField
                          label="Telefone"
                          value={formData.etapa2.adminTelefone}
                          onChange={(v) =>
                            setFormData({ ...formData, etapa2: { ...formData.etapa2, adminTelefone: v } })
                          }
                        />
                      </div>
                    )}
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  <section className="space-y-4">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      2.3 Contatos de emergência / escalonamento crítico
                    </h2>
                    <YesNoField
                      label="Existe lista de escalonamento específico para incidentes críticos fora do horário comercial?"
                      value={formData.etapa2.possuiEscalonamento}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa2: { ...formData.etapa2, possuiEscalonamento: v } })
                      }
                    />
                    {formData.etapa2.possuiEscalonamento === 'Sim' && (
                      <TextAreaField
                        label="Informe os contatos de escalonamento (Nome, ordem de acionamento e telefone)"
                        required
                        error={fieldErrors['etapa2.contatosEscalonamento']}
                        value={formData.etapa2.contatosEscalonamento}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa2: { ...formData.etapa2, contatosEscalonamento: v } })
                        }
                      />
                    )}
                  </section>
                </div>
              )}

              {/* ETAPA 3 */}
              {currentStep === 3 && (
                <div className="space-y-8">
                  {/* 3.1 Catálogo Detalhado de Serviços (Operações, Infraestrutura, Entrega/Governança) */}
                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        3.1 Serviços contratados e soluções utilizadas *
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Selecione todas as frentes e especialidades contempladas no escopo contratado.
                      </p>
                    </div>

                    <div className="space-y-4">
                      {CATALOGO_SERVICOS_GRUPOS.map((grupo) => (
                        <div
                          key={grupo.id}
                          className="ic-surface-subtle p-4 sm:p-5 space-y-3"
                        >
                          <div>
                            <h3 className="font-display text-sm font-semibold text-[#172033] dark:text-white">
                              {grupo.title}
                            </h3>
                            <p className="text-[11px] text-[#667085] dark:text-[#A9B3C7]">{grupo.subtitle}</p>
                          </div>
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {grupo.items.map((item) => {
                              const valueKey = `${item.code} - ${item.name}`;
                              const checked = formData.etapa3.servicosContratados.includes(valueKey);
                              return (
                                <button
                                  key={item.code}
                                  type="button"
                                  onClick={() => toggleMultiOption('etapa3', 'servicosContratados', valueKey)}
                                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                                    checked
                                      ? 'border-[#6556BD] bg-[#6556BD]/10 dark:bg-[#6556BD]/20 text-[#172033] dark:text-white font-semibold'
                                      : 'border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35] text-[#667085] dark:text-[#A9B3C7] hover:border-[#B9C5DC] dark:hover:border-[#3A4D78]'
                                  }`}
                                >
                                  <span
                                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                      checked
                                        ? 'ic-gradient-bg border-transparent text-white'
                                        : 'border-[#A9B3C7] dark:border-[#3A4D78] bg-white dark:bg-[#12192B]'
                                    }`}
                                  >
                                    {checked && <Check className="w-3 h-3" strokeWidth={2.25} />}
                                  </span>
                                  <span className="font-mono text-[11px] font-semibold text-[#51449B] dark:text-[#A89BEF] shrink-0">
                                    {item.code}
                                  </span>
                                  <span className="truncate">{item.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>

                    {fieldErrors['etapa3.servicosContratados'] && (
                      <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                        {fieldErrors['etapa3.servicosContratados']}
                      </p>
                    )}

                    <FormField
                      label="Outro serviço ou item específico previsto no escopo"
                      value={formData.etapa3.outroServico}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa3: { ...formData.etapa3, outroServico: v } })
                      }
                      placeholder="Descreva caso haja alguma frente adicional"
                    />
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  {/* 3.1.1 Detalhamento Técnico dos Serviços */}
                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        3.1.1 Detalhamento técnico dos serviços e soluções
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Informe as tecnologias e ferramentas utilizadas em cada especialidade aplicável ao escopo.
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-5">
                      <FormField
                        label="Monitoração / SRE / Observabilidade (SRE)"
                        value={formData.etapa3.detalhesTecnicosServicos.ferramentasMonitoramento}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              detalhesTecnicosServicos: {
                                ...formData.etapa3.detalhesTecnicosServicos,
                                ferramentasMonitoramento: v,
                              },
                            },
                          })
                        }
                        placeholder="Ex.: Zabbix, Grafana, Datadog, Dynatrace, Prometheus"
                      />
                      <FormField
                        label="Cloud, Redes e Conectividade (CLD / NET)"
                        value={formData.etapa3.detalhesTecnicosServicos.tecnologiasCloudRedes}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              detalhesTecnicosServicos: {
                                ...formData.etapa3.detalhesTecnicosServicos,
                                tecnologiasCloudRedes: v,
                              },
                            },
                          })
                        }
                        placeholder="Ex.: Fortinet, Palo Alto, Cisco, ExpressRoute, Direct Connect"
                      />
                      <FormField
                        label="Bancos de Dados e Middleware (DTB / INT / DVO)"
                        value={formData.etapa3.detalhesTecnicosServicos.bancosDadosAplicacoes}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              detalhesTecnicosServicos: {
                                ...formData.etapa3.detalhesTecnicosServicos,
                                bancosDadosAplicacoes: v,
                              },
                            },
                          })
                        }
                        placeholder="Ex.: SQL Server, PostgreSQL, Oracle, Kubernetes, Azure DevOps"
                      />
                      <FormField
                        label="Backup e Continuidade / Retenção (BKP / STG)"
                        value={formData.etapa3.detalhesTecnicosServicos.politicaBackupRetencao}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              detalhesTecnicosServicos: {
                                ...formData.etapa3.detalhesTecnicosServicos,
                                politicaBackupRetencao: v,
                              },
                            },
                          })
                        }
                        placeholder="Ex.: Veeam, Commvault, Azure Backup (RPO/RTO desejados)"
                      />
                      <div className="sm:col-span-2">
                        <FormField
                          label="Cibersegurança / Endpoint / SOC (CSI)"
                          value={formData.etapa3.detalhesTecnicosServicos.ferramentasSeguranca}
                          onChange={(v) =>
                            setFormData({
                              ...formData,
                              etapa3: {
                                ...formData.etapa3,
                                detalhesTecnicosServicos: {
                                  ...formData.etapa3.detalhesTecnicosServicos,
                                  ferramentasSeguranca: v,
                                },
                              },
                            })
                          }
                          placeholder="Ex.: Microsoft Defender, CrowdStrike, SentinelOne, Wazuh, SIEM"
                        />
                      </div>
                    </div>
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  {/* 3.2 Sustentação e Ambientes Múltiplos */}
                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        3.2 Ambiente e infraestrutura atual (Sustentação)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        O inventário de ambientes abaixo aplica-se apenas quando o contrato contempla sustentação operacional.
                      </p>
                    </div>

                    <YesNoField
                      label="O cliente contratou escopo de sustentação contínua de ambiente/infraestrutura?"
                      required
                      error={fieldErrors['etapa3.clienteSustentacao']}
                      value={formData.etapa3.clienteSustentacao}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa3: { ...formData.etapa3, clienteSustentacao: v } })
                      }
                    />

                    {formData.etapa3.clienteSustentacao === 'Não' && (
                      <div className="ic-surface-subtle p-4 text-xs text-[#667085] dark:text-[#A9B3C7]">
                        Escopo sem sustentação contínua selecionado (ex.: projeto pontual, LPU, banco de horas ou bodyshop). O
                        detalhamento de ambientes de produção foi dispensado.
                      </div>
                    )}

                    {formData.etapa3.clienteSustentacao === 'Sim' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">
                            Ambientes sob sustentação ({formData.etapa3.ambientes.length})
                          </p>
                          <button
                            type="button"
                            onClick={addAmbiente}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Adicionar outro ambiente
                          </button>
                        </div>

                        {formData.etapa3.ambientes.map((amb, idx) => (
                          <div
                            key={amb.id}
                            className="ic-surface-subtle p-5 space-y-5"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-mono text-xs font-semibold text-[#51449B] dark:text-[#A89BEF]">
                                Ambiente #{idx + 1}
                              </span>
                                {formData.etapa3.ambientes.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeAmbiente(amb.id)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Remover ambiente
                                </button>
                              )}
                            </div>

                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              <FormField
                                label="Identificação / Nome do ambiente"
                                required
                                error={fieldErrors[`etapa3.ambientes.${idx}.nomeAmbiente`]}
                                value={amb.nomeAmbiente}
                                onChange={(v) => updateAmbiente(amb.id, { nomeAmbiente: v })}
                                placeholder="Ex.: Produção Matriz, ERP Cloud, Filial RJ"
                              />
                              <SelectField
                                label="Modelo do ambiente"
                                required
                                error={fieldErrors[`etapa3.ambientes.${idx}.modeloAmbiente`]}
                                value={amb.modeloAmbiente}
                                options={MODELOS_AMBIENTE_OPCOES}
                                onChange={(v) => updateAmbiente(amb.id, { modeloAmbiente: v })}
                              />
                              <SelectField
                                label="Criticidade operacional"
                                value={amb.criticidade}
                                options={CRITICIDADE_AMBIENTE_OPCOES}
                                onChange={(v) => updateAmbiente(amb.id, { criticidade: v })}
                              />
                              <FormField
                                label="Qtd. aproximada de servidores / VMs"
                                mono
                                value={amb.qtdServidores}
                                onChange={(v) => updateAmbiente(amb.id, { qtdServidores: v })}
                                placeholder="Ex.: 12"
                              />
                              <FormField
                                label="Qtd. aproximada de estações / usuários"
                                mono
                                value={amb.qtdEstacoes}
                                onChange={(v) => updateAmbiente(amb.id, { qtdEstacoes: v })}
                                placeholder="Ex.: 85"
                              />
                            </div>

                            <CheckboxGrid
                              label="Provedores e plataformas neste ambiente"
                              options={PROVEDORES_OPCOES}
                              selected={amb.provedoresUso}
                              onToggle={(opt) => toggleAmbienteProvider(amb.id, opt)}
                            />

                            <FormField
                              label="Observações específicas deste ambiente"
                              value={amb.observacoesAmbiente}
                              onChange={(v) => updateAmbiente(amb.id, { observacoesAmbiente: v })}
                              placeholder="Sistemas hospedados, dependências ou particularidades deste ambiente"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  {/* 3.3 Conectividade, acessos e janela de manutenção */}
                  <section className="space-y-5">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      3.3 Conectividade, acessos e janela de manutenção
                    </h2>
                    <div className="grid sm:grid-cols-2 gap-5">
                      <YesNoField
                        label="Possui VPN ou acesso remoto administrativo configurado?"
                        value={formData.etapa3.possuiVpn}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa3: { ...formData.etapa3, possuiVpn: v } })
                        }
                      />
                      <YesNoField
                        label="Existe janela preferencial para manutenções programadas?"
                        value={formData.etapa3.possuiJanelaManutencao}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa3: { ...formData.etapa3, possuiJanelaManutencao: v } })
                        }
                      />
                    </div>

                    {formData.etapa3.possuiVpn === 'Sim' && (
                      <FormField
                        label="Descreva a tecnologia de VPN ou método de acesso remoto utilizado"
                        required
                        error={fieldErrors['etapa3.detalhesVpn']}
                        value={formData.etapa3.detalhesVpn}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa3: { ...formData.etapa3, detalhesVpn: v } })
                        }
                        placeholder="Ex.: FortiClient VPN, OpenVPN, Bastion Host, Azure Virtual Desktop"
                      />
                    )}

                    {formData.etapa3.possuiJanelaManutencao === 'Sim' && (
                      <FormField
                        label="Informe os dias e horários da janela de manutenção"
                        required
                        error={fieldErrors['etapa3.janelaManutencaoDescricao']}
                        value={formData.etapa3.janelaManutencaoDescricao}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: { ...formData.etapa3, janelaManutencaoDescricao: v },
                          })
                        }
                        placeholder="Ex.: Sábados das 22h às 04h (horário de Brasília)"
                      />
                    )}

                    <TextAreaField
                      label="Observações técnicas gerais"
                      value={formData.etapa3.observacoesTecnicas}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa3: { ...formData.etapa3, observacoesTecnicas: v } })
                      }
                      placeholder="Sistemas críticos, ERPs, dependências de rede ou integrações que merecem atenção."
                    />
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  {/* 3.4 Governança Operacional (Chamado, Requisição, PRB, GMUD) */}
                  <section className="space-y-6">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        3.4 Governança operacional e processos (Chamado, Requisição, PRB e GMUD)
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Definições de atendimento, aprovações, investigação de causa raiz e gestão de mudanças.
                      </p>
                    </div>

                    {/* 3.4.1 Chamados / Incidentes */}
                    <div className="ic-surface-subtle p-5 space-y-4">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        3.4.1 Gestão de Incidentes / Chamados
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <SelectField
                          label="Ferramenta / Portal para abertura de chamados"
                          value={formData.etapa3.governanca.chamado.origemPortal}
                          options={PORTAL_CHAMADOS_OPCOES}
                          onChange={(v) =>
                            setFormData({
                              ...formData,
                              etapa3: {
                                ...formData.etapa3,
                                governanca: {
                                  ...formData.etapa3.governanca,
                                  chamado: { ...formData.etapa3.governanca.chamado, origemPortal: v },
                                },
                              },
                            })
                          }
                        />
                        {formData.etapa3.governanca.chamado.origemPortal.includes('cliente') && (
                          <FormField
                            label="Nome da ferramenta ITSM utilizada pelo cliente"
                            required
                            error={fieldErrors['etapa3.governanca.chamado.nomeFerramentaCliente']}
                            value={formData.etapa3.governanca.chamado.nomeFerramentaCliente}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    chamado: { ...formData.etapa3.governanca.chamado, nomeFerramentaCliente: v },
                                  },
                                },
                              })
                            }
                            placeholder="Ex.: ServiceNow, Jira Service Management, GLPI, Movidesk"
                          />
                        )}
                      </div>
                      <FormField
                        label="Critérios de severidade / priorização de chamados (P1 a P4)"
                        value={formData.etapa3.governanca.chamado.criteriosPrioridade}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              governanca: {
                                ...formData.etapa3.governanca,
                                chamado: { ...formData.etapa3.governanca.chamado, criteriosPrioridade: v },
                              },
                            },
                          })
                        }
                        placeholder="Ex.: Parada total = P1 Crítico; degradação parcial = P2 Alto"
                      />
                      <div className="grid sm:grid-cols-2 gap-4">
                        <YesNoField
                          label="Exige envio periódico de relatório de chamados e SLA?"
                          value={formData.etapa3.governanca.chamado.exigeRelatorioSla}
                          onChange={(v) =>
                            setFormData({
                              ...formData,
                              etapa3: {
                                ...formData.etapa3,
                                governanca: {
                                  ...formData.etapa3.governanca,
                                  chamado: { ...formData.etapa3.governanca.chamado, exigeRelatorioSla: v },
                                },
                              },
                            })
                          }
                        />
                        {formData.etapa3.governanca.chamado.exigeRelatorioSla === 'Sim' && (
                          <SelectField
                            label="Periodicidade do relatório"
                            value={formData.etapa3.governanca.chamado.periodicidadeRelatorio}
                            options={PERIODICIDADE_RELATORIO_OPCOES}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    chamado: { ...formData.etapa3.governanca.chamado, periodicidadeRelatorio: v },
                                  },
                                },
                              })
                            }
                          />
                        )}
                      </div>
                    </div>

                    {/* 3.4.2 Requisições */}
                    <div className="ic-surface-subtle p-5 space-y-4">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        3.4.2 Gestão de Requisições de Serviço
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <SelectField
                          label="Fluxo de aprovação para requisições"
                          value={formData.etapa3.governanca.requisicao.fluxoAprovacao}
                          options={FLUXO_APROVACAO_REQUISICAO_OPCOES}
                          onChange={(v) =>
                            setFormData({
                              ...formData,
                              etapa3: {
                                ...formData.etapa3,
                                governanca: {
                                  ...formData.etapa3.governanca,
                                  requisicao: { ...formData.etapa3.governanca.requisicao, fluxoAprovacao: v },
                                },
                              },
                            })
                          }
                        />
                        <FormField
                          label="Aprovadores autorizados (nomes / e-mails)"
                          value={formData.etapa3.governanca.requisicao.aprovadoresRequisicao}
                          onChange={(v) =>
                            setFormData({
                              ...formData,
                              etapa3: {
                                ...formData.etapa3,
                                governanca: {
                                  ...formData.etapa3.governanca,
                                  requisicao: { ...formData.etapa3.governanca.requisicao, aprovadoresRequisicao: v },
                                },
                              },
                            })
                          }
                          placeholder="Quem aprova solicitações de acesso, provisionamento ou novas entregas"
                        />
                      </div>
                      <FormField
                        label="Principais tipos de requisições recorrentes no contrato"
                        value={formData.etapa3.governanca.requisicao.tiposRecorrentes}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              governanca: {
                                ...formData.etapa3.governanca,
                                requisicao: { ...formData.etapa3.governanca.requisicao, tiposRecorrentes: v },
                              },
                            },
                          })
                        }
                        placeholder="Ex.: Criação de usuários, liberação de firewall/VPN, provisionamento de VM, restore"
                      />
                    </div>

                    {/* 3.4.3 Gestão de Problemas (PRB) */}
                    <div className="ic-surface-subtle p-5 space-y-4">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        3.4.3 Gestão de Problemas (PRB / Análise de Causa Raiz)
                      </h3>
                      <YesNoField
                        label="O contrato contempla fluxo formal de PRB (Problem Management / RCA)?"
                        value={formData.etapa3.governanca.prb.possuiGestaoPrb}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              governanca: {
                                ...formData.etapa3.governanca,
                                prb: { ...formData.etapa3.governanca.prb, possuiGestaoPrb: v },
                              },
                            },
                          })
                        }
                      />
                      {formData.etapa3.governanca.prb.possuiGestaoPrb === 'Sim' && (
                        <div className="grid sm:grid-cols-2 gap-4">
                          <FormField
                            label="Critério para abertura de PRB / entrega de RCA"
                            required
                            error={fieldErrors['etapa3.governanca.prb.criterioAberturaPrb']}
                            value={formData.etapa3.governanca.prb.criterioAberturaPrb}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    prb: { ...formData.etapa3.governanca.prb, criterioAberturaPrb: v },
                                  },
                                },
                              })
                            }
                            placeholder="Ex.: Todo incidente P1 ou 3+ recorrências do mesmo incidente em 30 dias"
                          />
                          <FormField
                            label="Participantes do cliente na revisão de PRB / Post-Mortem"
                            value={formData.etapa3.governanca.prb.participantesRca}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    prb: { ...formData.etapa3.governanca.prb, participantesRca: v },
                                  },
                                },
                              })
                            }
                            placeholder="Nomes / cargos envolvidos nas reuniões de causa raiz"
                          />
                        </div>
                      )}
                    </div>

                    {/* 3.4.4 Gestão de Mudanças (GMUD) */}
                    <div className="ic-surface-subtle p-5 space-y-4">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        3.4.4 Gestão de Mudanças (GMUD)
                      </h3>
                      <YesNoField
                        label="Exige abertura e aprovação formal de GMUD antes de mudanças em produção?"
                        value={formData.etapa3.governanca.gmud.exigeGmudFormal}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa3: {
                              ...formData.etapa3,
                              governanca: {
                                ...formData.etapa3.governanca,
                                gmud: { ...formData.etapa3.governanca.gmud, exigeGmudFormal: v },
                              },
                            },
                          })
                        }
                      />
                      {formData.etapa3.governanca.gmud.exigeGmudFormal === 'Sim' && (
                        <div className="grid sm:grid-cols-3 gap-4">
                          <FormField
                            label="Aprovadores / Comitê (CAB) de GMUD"
                            required
                            error={fieldErrors['etapa3.governanca.gmud.aprovadoresGmud']}
                            value={formData.etapa3.governanca.gmud.aprovadoresGmud}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    gmud: { ...formData.etapa3.governanca.gmud, aprovadoresGmud: v },
                                  },
                                },
                              })
                            }
                            placeholder="Nomes e e-mails que aprovam GMUD"
                          />
                          <SelectField
                            label="Antecedência mínima de solicitação"
                            value={formData.etapa3.governanca.gmud.antecedenciaMinima}
                            options={ANTECEDENCIA_GMUD_OPCOES}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    gmud: { ...formData.etapa3.governanca.gmud, antecedenciaMinima: v },
                                  },
                                },
                              })
                            }
                          />
                          <FormField
                            label="Janela autorizada para mudanças"
                            value={formData.etapa3.governanca.gmud.janelaMudancas}
                            onChange={(v) =>
                              setFormData({
                                ...formData,
                                etapa3: {
                                  ...formData.etapa3,
                                  governanca: {
                                    ...formData.etapa3.governanca,
                                    gmud: { ...formData.etapa3.governanca.gmud, janelaMudancas: v },
                                  },
                                },
                              })
                            }
                            placeholder="Ex.: Terças e quintas após 20h"
                          />
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {/* ETAPA 4 */}
              {currentStep === 4 && (
                <div className="space-y-8">
                  <section className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        4.1 Documentação técnica e anexos
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Anexe inventários, diagramas de topologia, contratos técnicos ou documentos de apoio.
                      </p>
                    </div>

                    <YesNoField
                      label="A empresa já possui inventário de ativos, diagrama de rede ou documentação prévia?"
                      value={formData.etapa4.possuiDocumentacaoPrevia}
                      onChange={(v) =>
                        setFormData({
                          ...formData,
                          etapa4: { ...formData.etapa4, possuiDocumentacaoPrevia: v },
                        })
                      }
                    />

                    {formData.etapa4.possuiDocumentacaoPrevia === 'Sim' && (
                      <TextAreaField
                        label="Descreva os documentos disponíveis ou como serão compartilhados"
                        required
                        error={fieldErrors['etapa4.descricaoDocumentacao']}
                        value={formData.etapa4.descricaoDocumentacao}
                        onChange={(v) =>
                          setFormData({
                            ...formData,
                            etapa4: { ...formData.etapa4, descricaoDocumentacao: v },
                          })
                        }
                      />
                    )}

                    {/* Real File Upload */}
                    <div className="p-5 rounded-lg border border-dashed border-[#A9B3C7] dark:border-[#33446B] bg-[#F4F3F8] dark:bg-[#111B2E] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-[#172033] dark:text-white">
                            Enviar documentos e anexos
                          </p>
                          <p className="text-xs text-[#667085] dark:text-[#A9B3C7]">
                            Formatos aceitos: PDF, PNG, JPG, DOCX, XLSX, CSV ou TXT (máx. 10 MB por arquivo).
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                          {uploading ? 'Enviando...' : 'Selecionar arquivo'}
                          <input
                            type="file"
                            className="hidden"
                            disabled={uploading}
                            accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.csv,.txt"
                            onChange={handleFileUpload}
                          />
                        </label>
                      </div>

                      {portal.attachments.length > 0 && (
                        <ul className="divide-y divide-[#E5E3EC] dark:divide-[#26334E] rounded-lg border border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35]">
                          {portal.attachments.map((att) => (
                            <li key={att.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Paperclip className="w-3.5 h-3.5 text-[#6556BD] dark:text-[#9F91EC] shrink-0" strokeWidth={1.75} />
                                <span className="font-medium text-[#172033] dark:text-[#E2E8F0] truncate">
                                  {att.originalName}
                                </span>
                                <span className="font-mono text-[#667085] dark:text-[#A9B3C7] shrink-0">
                                  {(att.sizeBytes / 1024).toFixed(1)} KB
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <a
                                  href={`/api/portal/${encodeURIComponent(token)}/attachments/${att.id}`}
                                  className="text-[#51449B] dark:text-[#A89BEF] hover:underline font-medium"
                                >
                                  Baixar
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAttachment(att.id)}
                                  className="text-red-600 dark:text-red-400 hover:text-red-700 p-1 cursor-pointer"
                                  aria-label={`Remover ${att.originalName}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </section>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  <section className="space-y-5">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      4.2 Particularidades da operação e cronograma
                    </h2>
                    <YesNoField
                      label="Existem restrições regulatórias, auditorias ou períodos críticos de negócio?"
                      value={formData.etapa4.possuiRestricoes}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa4: { ...formData.etapa4, possuiRestricoes: v } })
                      }
                    />
                    {formData.etapa4.possuiRestricoes === 'Sim' && (
                      <TextAreaField
                        label="Detalhe as restrições ou janelas críticas"
                        required
                        error={fieldErrors['etapa4.detalhesRestricoes']}
                        value={formData.etapa4.detalhesRestricoes}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa4: { ...formData.etapa4, detalhesRestricoes: v } })
                        }
                      />
                    )}
                    <div className="grid sm:grid-cols-2 gap-5">
                      <FormField
                        label="Data desejada para início da operação assistida"
                        type="date"
                        value={formData.etapa4.dataInicioDesejada}
                        onChange={(v) =>
                          setFormData({ ...formData, etapa4: { ...formData.etapa4, dataInicioDesejada: v } })
                        }
                      />
                    </div>
                    <TextAreaField
                      label="Observações e considerações adicionais"
                      value={formData.etapa4.observacoesGerais}
                      onChange={(v) =>
                        setFormData({ ...formData, etapa4: { ...formData.etapa4, observacoesGerais: v } })
                      }
                      placeholder="Qualquer outra informação relevante para o sucesso do seu onboarding."
                    />
                  </section>
                </div>
              )}

              {/* ETAPA 5: REVISÃO, TERMO DE CIÊNCIA E ASSINATURA */}
              {currentStep === 5 && (
                <form onSubmit={handleFinalSubmit} className="space-y-8">
                  <div className="space-y-5">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        5.1 Revisão das informações preenchidas
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Confira os dados abaixo. Você pode retornar diretamente para corrigir qualquer etapa antes de assinar.
                      </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <ReviewCard
                        title="Etapa 1 · Identificação"
                        onEdit={() => setCurrentStep(1)}
                        rows={[
                          ['Razão Social', formData.etapa1.razaoSocial],
                          ['Nome Fantasia', formData.etapa1.nomeFantasia || 'Não informado'],
                          ['CNPJ', formData.etapa1.cnpj],
                          [
                            'Endereço',
                            `${formData.etapa1.logradouro}, ${formData.etapa1.numero} · ${formData.etapa1.cidade}/${formData.etapa1.uf}`,
                          ],
                          ['Operação', formData.etapa1.horarioOperacao || 'Não informado'],
                        ]}
                      />
                      <ReviewCard
                        title="Etapa 2 · Responsáveis"
                        onEdit={() => setCurrentStep(2)}
                        rows={[
                          [
                            'Principal',
                            `${formData.etapa2.principalNome} (${formData.etapa2.principalEmail})`,
                          ],
                          [
                            'Técnico',
                            formData.etapa2.tecnicoMesmoQuePrincipal === 'Sim'
                              ? 'Mesmo que o principal'
                              : `${formData.etapa2.tecnicoNome || 'Não informado'} (${formData.etapa2.tecnicoEmail || 'Não informado'})`,
                          ],
                          [
                            'Administrativo',
                            formData.etapa2.adminMesmoQuePrincipal === 'Sim'
                              ? 'Mesmo que o principal'
                              : `${formData.etapa2.adminNome || 'Não informado'} (${formData.etapa2.adminEmail || 'Não informado'})`,
                          ],
                          ['Canais', formData.etapa2.canaisPreferenciais.join(', ') || 'Não informado'],
                        ]}
                      />
                      <ReviewCard
                        title="Etapa 3 · Serviço, Sustentação e Governança"
                        onEdit={() => setCurrentStep(3)}
                        rows={[
                          ['Serviços', formData.etapa3.servicosContratados.join(', ') || formData.etapa3.outroServico],
                          [
                            'Sustentação',
                            formData.etapa3.clienteSustentacao === 'Sim'
                              ? `Sim · ${formData.etapa3.ambientes.length} ambiente(s) (${formData.etapa3.ambientes
                                  .map((a) => a.nomeAmbiente)
                                  .join(', ')})`
                              : formData.etapa3.clienteSustentacao || 'Não informado',
                          ],
                          [
                            'Governança (Chamado / PRB / GMUD)',
                            `${formData.etapa3.governanca.chamado.origemPortal || 'Portal padrão'} · PRB: ${
                              formData.etapa3.governanca.prb.possuiGestaoPrb || 'Não informado'
                            } · GMUD: ${formData.etapa3.governanca.gmud.exigeGmudFormal || 'Não informado'}`,
                          ],
                          ['VPN / Acesso', formData.etapa3.possuiVpn || 'Não informado'],
                        ]}
                      />
                      <ReviewCard
                        title="Etapa 4 · Complementos"
                        onEdit={() => setCurrentStep(4)}
                        rows={[
                          ['Documentação Prévia', formData.etapa4.possuiDocumentacaoPrevia || 'Não informado'],
                          ['Anexos Enviados', `${portal.attachments.length} arquivo(s)`],
                          ['Início Desejado', formData.etapa4.dataInicioDesejada || 'Não informado'],
                          ['Observações', formData.etapa4.observacoesGerais || 'Não informado'],
                        ]}
                      />
                    </div>
                  </div>

                  <hr className="border-[#E5E3EC] dark:border-[#26334E]" />

                  {/* Termo de Ciência e Concordância */}
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-base font-bold text-[#172033] dark:text-white">
                          5.2 {portal.termsConfig.title}
                        </h2>
                        <p className="text-xs text-[#667085] dark:text-[#A9B3C7]">
                          Versão do Termo: <span className="font-mono font-semibold">v{portal.termsConfig.version}</span> ·
                          Leia atentamente antes de formalizar o envio.
                        </p>
                      </div>
                    </div>

                    <div className="p-5 rounded-lg border border-[#E5E3EC] dark:border-[#26334E] bg-[#F4F3F8] dark:bg-[#111B2E] max-h-60 overflow-y-auto text-xs sm:text-sm leading-relaxed text-[#667085] dark:text-[#A9B3C7] whitespace-pre-line">
                      {portal.termsConfig.body}
                    </div>

                    <label className="flex items-start gap-3 p-4 rounded-lg border border-[#E5E3EC] dark:border-[#26334E] bg-[#F4F3F8] dark:bg-[#111B2E] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded accent-[#6556BD] cursor-pointer"
                      />
                      <span className="text-xs sm:text-sm font-medium text-[#172033] dark:text-[#E2E8F0] leading-relaxed">
                        Declaro que li integralmente o Termo de Ciência e Concordância (v{portal.termsConfig.version}) e
                        confirmo que as informações prestadas neste formulário são verdadeiras e autorizadas pela empresa.
                      </span>
                    </label>

                    <div className="grid sm:grid-cols-3 gap-4">
                      <FormField
                        label="Nome completo do signatário"
                        required
                        value={signerName}
                        onChange={setSignerName}
                        placeholder="Nome completo"
                      />
                      <FormField
                        label="Cargo ou função"
                        required
                        value={signerRole}
                        onChange={setSignerRole}
                        placeholder="Ex.: Diretor de TI / Sócio"
                      />
                      <FormField
                        label="Confirmar e-mail corporativo"
                        type="email"
                        required
                        value={signerEmail}
                        onChange={setSignerEmail}
                        placeholder="nome@empresa.com.br"
                      />
                    </div>

                    <SignaturePad
                      value={signatureDataUrl}
                      defaultSignerName={signerName}
                      onChange={(dataUrl, method) => {
                        setSignatureDataUrl(dataUrl);
                        if (method) setSignatureMethod(method);
                      }}
                    />

                    <div className="p-4 rounded-lg bg-[#F4F3F8] dark:bg-[#111B2E] border border-[#E5E3EC] dark:border-[#26334E] text-[11px] text-[#667085] dark:text-[#A9B3C7] leading-relaxed space-y-1">
                      <p className="font-semibold text-[#172033] dark:text-[#E2E8F0]">
                        Registro de integridade e rastreabilidade do aceite eletrônico
                      </p>
                      <p>
                        Ao finalizar, o sistema registra o nome, cargo, e-mail, imagem da assinatura, versão do termo,
                        data e horário exatos, endereço IP de origem, navegador e resumo criptográfico SHA-256 dos dados
                        enviados. Este mecanismo garante evidência técnica e rastreabilidade de aceite operacional, não
                        substituindo assinatura digital qualificada via certificado ICP-Brasil caso exigida por instrumento
                        contratual específico.
                      </p>
                    </div>

                    {submitError && (
                      <div role="alert" className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
                        {submitError}
                      </div>
                    )}
                  </div>

                  {/* Step 5 Footer Actions */}
                  <div className="pt-4 border-t border-[#E5E3EC] dark:border-[#26334E] flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={handlePrevStep}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-xs sm:text-sm font-medium border border-[#D9D6E3] dark:border-[#34415E] hover:bg-[#F8F8FB] dark:hover:bg-[#192640] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      Voltar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 h-10 px-6 rounded-lg text-xs sm:text-sm font-semibold text-white ic-gradient-bg ic-gradient-bg-hover transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      {submitting ? 'Formalizando envio...' : 'Finalizar e Enviar Onboarding'}
                    </button>
                  </div>
                </form>
              )}

              {/* Steps 1 a 4 Footer Navigation */}
              {currentStep < 5 && (
                <div className="pt-4 border-t border-[#E5E3EC] dark:border-[#26334E] flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={currentStep === 1 ? () => setViewMode('welcome') : handlePrevStep}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-xs sm:text-sm font-medium border border-[#D9D6E3] dark:border-[#34415E] hover:bg-[#F8F8FB] dark:hover:bg-[#192640] transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
                    {currentStep === 1 ? 'Voltar à apresentação' : 'Etapa anterior'}
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSaveDraft(false)}
                      disabled={saving}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-lg text-xs sm:text-sm font-medium text-[#51449B] dark:text-[#A89BEF] hover:bg-[#6556BD]/8 transition-colors cursor-pointer"
                    >
                      <Save className="w-4 h-4" strokeWidth={1.75} />
                      Salvar progresso
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-lg text-xs sm:text-sm font-semibold text-white ic-gradient-bg ic-gradient-bg-hover transition-colors cursor-pointer"
                    >
                      Avançar
                      <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 3: SUBMISSION RECEIPT & STATUS VIEW */}
        {(viewMode === 'receipt' || !portal.editable) && (
          <div className="space-y-6">
            <div className="ic-surface p-7 sm:p-9 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-lg ic-gradient-bg flex items-center justify-center text-white shrink-0">
                    <CheckCircle2 className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033] dark:text-white">
                        Onboarding Formalizado
                      </h1>
                      <StatusIndicator status={portal.status} />
                    </div>
                    <p className="text-sm text-[#667085] dark:text-[#A9B3C7]">
                      Obrigado! A equipe responsável recebeu o formulário completo de{' '}
                      <span className="font-semibold text-[#172033] dark:text-white">{portal.clientName}</span>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                  Baixar Comprovante PDF
                </button>
              </div>

              {portal.latestAcceptance && (
                <div className="grid md:grid-cols-12 gap-6 pt-5 border-t border-[#E5E3EC] dark:border-[#26334E]">
                  <div className="md:col-span-7 space-y-3 text-xs">
                    <h2 className="font-display text-sm font-semibold text-[#172033] dark:text-white">
                      Evidências do Aceite Eletrônico (v{portal.latestAcceptance.versionNumber})
                    </h2>
                    <dl className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[#667085] dark:text-[#A9B3C7]">Signatário</dt>
                        <dd className="font-semibold text-[#172033] dark:text-white">
                          {portal.latestAcceptance.signerName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#667085] dark:text-[#A9B3C7]">Cargo / Função</dt>
                        <dd className="font-semibold text-[#172033] dark:text-white">
                          {portal.latestAcceptance.signerRole}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#667085] dark:text-[#A9B3C7]">E-mail confirmado</dt>
                        <dd className="font-medium text-[#172033] dark:text-[#E2E8F0]">
                          {portal.latestAcceptance.signerEmail}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#667085] dark:text-[#A9B3C7]">Data e horário do envio</dt>
                        <dd className="font-mono text-[#172033] dark:text-[#E2E8F0]">
                          {new Date(portal.latestAcceptance.submittedAt).toLocaleString('pt-BR')}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-[#667085] dark:text-[#A9B3C7]">Hash de integridade (SHA-256)</dt>
                        <dd className="font-mono text-[11px] break-all text-[#667085] dark:text-[#A9B3C7]">
                          {portal.latestAcceptance.payloadSha256}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <div className="md:col-span-5 space-y-2">
                    <p className="text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">Assinatura vinculada</p>
                    <div className="rounded-lg border border-[#E5E3EC] dark:border-[#26334E] bg-white p-3">
                      <img
                        src={portal.latestAcceptance.signatureDataUrl}
                        alt="Assinatura eletrônica do responsável"
                        className="w-full h-28 object-contain"
                      />
                    </div>
                    <p className="text-[11px] text-[#667085] dark:text-[#A9B3C7]">
                      Termo v{portal.latestAcceptance.termsVersion} aceito em{' '}
                      {new Date(portal.latestAcceptance.acceptedAt).toLocaleString('pt-BR')}.
                    </p>
                  </div>
                </div>
              )}

              <div className="ic-surface-subtle p-4 flex items-center gap-3 text-xs text-[#667085] dark:text-[#A9B3C7]">
                <ShieldCheck className="w-5 h-5 text-[#6556BD] dark:text-[#9F91EC] shrink-0" strokeWidth={1.75} />
                <span>
                  Caso a equipe responsável solicite alguma complementação ou ajuste, este mesmo link será reaberto
                  automaticamente para edição mantendo o histórico da versão anterior.
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#0D1526] py-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#667085] dark:text-[#A9B3C7]">
          <span>Onboard360 · Gestão completa do onboarding</span>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => onNavigate('/privacidade')} className="hover:text-[#172033] dark:hover:text-white hover:underline cursor-pointer">
              Política de Privacidade
            </button>
            <button type="button" onClick={() => onNavigate('/termos')} className="hover:text-[#172033] dark:hover:text-white hover:underline cursor-pointer">
              Termos de Uso
            </button>
            <button type="button" onClick={() => onNavigate('/cookies')} className="hover:text-[#172033] dark:hover:text-white hover:underline cursor-pointer">
              Cookies
            </button>
            <button
              type="button"
              onClick={openManager}
              className="font-semibold text-[#51449B] dark:text-[#A89BEF] hover:underline cursor-pointer"
            >
              Gerenciar cookies
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ==========================================
// REUSABLE FORM FIELD HELPERS
// ==========================================

function FormField({
  label,
  value,
  onChange,
  placeholder,
  required,
  error,
  type = 'text',
  mono,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  type?: string;
  mono?: boolean;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">
        {label} {required && <span className="text-[#6556BD] dark:text-[#A89BEF]" aria-hidden="true">*</span>}
      </span>
      <input
        type={type}
        value={value}
        aria-required={required}
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`ic-input ${mono ? 'font-mono' : ''} ${
          error ? '!border-red-500 dark:!border-red-500' : ''
        }`}
      />
      {error && (
        <span role="alert" className="block text-[11px] font-medium text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
  required,
  error,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">
        {label} {required && <span className="text-[#6556BD] dark:text-[#A89BEF]" aria-hidden="true">*</span>}
      </span>
      <select
        value={value}
        aria-required={required}
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange(e.target.value)}
        className={`ic-input ${error ? '!border-red-500 dark:!border-red-500' : ''}`}
      >
        <option value="">Selecione...</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="block text-[11px] font-medium text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  required,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">
        {label} {required && <span className="text-[#6556BD] dark:text-[#A89BEF]" aria-hidden="true">*</span>}
      </span>
      <textarea
        rows={3}
        value={value}
        aria-required={required}
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`ic-input ${error ? '!border-red-500 dark:!border-red-500' : ''}`}
      />
      {error && (
        <span role="alert" className="block text-[11px] font-medium text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
    </label>
  );
}

function YesNoField({
  label,
  value,
  onChange,
  required,
  error,
}: {
  label: string;
  value: 'Sim' | 'Não' | '';
  onChange: (value: 'Sim' | 'Não') => void;
  required?: boolean;
  error?: string;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">
        {label} {required && <span className="text-[#6556BD] dark:text-[#A89BEF]">*</span>}
      </span>
      <div className="grid grid-cols-2 gap-2 max-w-xs">
        {(['Sim', 'Não'] as const).map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={`h-10 px-4 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border-[#6556BD] bg-[#6556BD]/10 dark:bg-[#6556BD]/20 text-[#51449B] dark:text-[#D1C9FA]'
                  : 'border-[#D9D6E3] dark:border-[#34415E] bg-white dark:bg-[#141F35] text-[#667085] dark:text-[#A9B3C7] hover:bg-[#F8F8FB] dark:hover:bg-[#192640]'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {error && <span className="block text-[11px] font-medium text-red-700 dark:text-red-300">{error}</span>}
    </div>
  );
}

function CheckboxGrid({
  label,
  options,
  selected,
  onToggle,
  error,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <span className="block text-xs font-semibold text-[#172033] dark:text-[#E2E8F0]">{label}</span>
      <div className="grid sm:grid-cols-2 gap-2">
        {options.map((opt) => {
          const checked = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onToggle(opt)}
              className={`flex items-center gap-2.5 px-3.5 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                checked
                  ? 'border-[#6556BD] bg-[#6556BD]/10 dark:bg-[#6556BD]/20 text-[#172033] dark:text-white font-semibold'
                  : 'border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35] text-[#667085] dark:text-[#A9B3C7] hover:border-[#B9C5DC] dark:hover:border-[#3A4D78]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                  checked
                    ? 'ic-gradient-bg border-transparent text-white'
                    : 'border-[#A9B3C7] dark:border-[#3A4D78] bg-white dark:bg-[#12192B]'
                }`}
              >
                {checked && <Check className="w-3 h-3" strokeWidth={2.25} />}
              </span>
              <span className="leading-snug">{opt}</span>
            </button>
          );
        })}
      </div>
      {error && <span className="block text-[11px] font-medium text-red-700 dark:text-red-300">{error}</span>}
    </div>
  );
}

function ReviewCard({
  title,
  rows,
  onEdit,
}: {
  title: string;
  rows: Array<[string, string]>;
  onEdit: () => void;
}) {
  return (
    <div className="ic-surface-subtle p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-xs font-semibold text-[#172033] dark:text-white flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-[#6556BD] dark:text-[#9F91EC]" strokeWidth={1.75} />
          {title}
        </h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-[11px] font-semibold text-[#51449B] dark:text-[#A89BEF] hover:underline cursor-pointer"
        >
          Editar etapa
        </button>
      </div>
      <dl className="space-y-1.5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-col">
            <dt className="text-[#667085] dark:text-[#A9B3C7]">{k}</dt>
            <dd className="font-medium text-[#172033] dark:text-[#F4F5F9] break-words">{v || 'Não informado'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
