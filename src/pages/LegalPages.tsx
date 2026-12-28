import React, { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Database,
  FileCheck2,
  FileText,
  Fingerprint,
  HardDrive,
  KeyRound,
  Lock,
  Palette,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo, ThemeToggle, type ThemeMode } from '../components/BrandLogo';
import { useCookieConsent } from '../components/CookieConsentManager';
import {
  DATA_SUBJECT_REQUEST_LABELS,
  UNCONFIGURED_FIELD_LABEL,
  formatConfigurableField,
  type DataSubjectRequestType,
  type LegalAndPrivacyConfig,
} from '../shared/legalSchema';

interface LegalPagesProps {
  page: 'privacidade' | 'termos' | 'cookies';
  theme: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
  onNavigate: (path: string) => void;
}

function PolicySection({
  number,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  number: string;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="py-6 border-b border-[#D4DFDA] dark:border-[#273957]">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-start justify-between gap-4 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A88F] rounded-[6px]"
      >
        <div className="flex items-start gap-4 min-w-0">
          <span className="font-mono text-xs font-semibold text-[#00A88F] dark:text-[#23C9AF] pt-1 shrink-0 w-6 tabular-nums">
            {number}
          </span>
          <div className="space-y-0.5 min-w-0">
            <h2 className="font-display text-[15px] font-semibold tracking-[-0.015em] text-[#30343B] dark:text-[#FFFFFF] group-hover:text-[#00A88F] dark:group-hover:text-[#34D1B8] transition-colors">
              {title}
            </h2>
            <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
              {summary}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#7E868C] dark:text-[#758AA1] shrink-0 mt-1 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.65}
          aria-hidden="true"
        />
      </button>
      {open && <div className="pl-10 pt-4 space-y-4">{children}</div>}
    </section>
  );
}

export function LegalPages({ page, theme, onToggleTheme, onNavigate }: LegalPagesProps) {
  const { consent, openManager } = useCookieConsent();
  const [config, setConfig] = useState<LegalAndPrivacyConfig | null>(null);
  const [retentionDays, setRetentionDays] = useState<number>(365);
  const [loading, setLoading] = useState(true);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    '01': true,
    '02': true,
    '03': true,
    '04': true,
    '05': true,
  });

  // Data subject request state (LGPD Art. 18)
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqDoc, setReqDoc] = useState('');
  const [reqCompany, setReqCompany] = useState('');
  const [reqType, setReqType] = useState<DataSubjectRequestType>('acesso');
  const [reqDetails, setReqDetails] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState('');
  const [reqReceipt, setReqReceipt] = useState<{ protocol: string; createdAt: string } | null>(null);

  // Terms of Use acceptance state
  const [termsActorName, setTermsActorName] = useState('');
  const [termsActorEmail, setTermsActorEmail] = useState('');
  const [termsAcceptCheck, setTermsAcceptCheck] = useState(false);
  const [termsSubmitting, setTermsSubmitting] = useState(false);
  const [termsError, setTermsError] = useState('');
  const [termsReceipt, setTermsReceipt] = useState<{
    termsVersion: string;
    acceptedAt: string;
    actorName: string;
  } | null>(null);

  const formIdPrefix = useId();

  useEffect(() => {
    setLoading(true);
    fetch('/api/legal/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.legalConfig) setConfig(data.legalConfig as LegalAndPrivacyConfig);
        if (data?.termsConfig?.lgpdRetentionDays) setRetentionDays(Number(data.termsConfig.lgpdRetentionDays));
      })
      .finally(() => setLoading(false));
  }, [page]);

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrivacySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError('');
    setReqReceipt(null);
    setReqSubmitting(true);
    try {
      const res = await fetch('/api/privacy/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterName: reqName,
          requesterEmail: reqEmail,
          requesterDocument: reqDoc,
          companyName: reqCompany,
          requestType: reqType,
          details: reqDetails,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReqError(json.error || 'Não foi possível registrar a solicitação.');
        return;
      }
      setReqReceipt({ protocol: json.protocol, createdAt: json.createdAt });
      setReqName('');
      setReqEmail('');
      setReqDoc('');
      setReqCompany('');
      setReqDetails('');
    } catch {
      setReqError('Falha de comunicação ao enviar solicitação.');
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleTermsAcceptance = async (e: React.FormEvent) => {
    e.preventDefault();
    setTermsError('');
    setTermsReceipt(null);
    if (!termsAcceptCheck) {
      setTermsError('Confirme a leitura e concordância para registrar o aceite.');
      return;
    }
    setTermsSubmitting(true);
    try {
      const res = await fetch('/api/legal/terms-acceptance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorType: 'visitor',
          actorName: termsActorName,
          actorEmail: termsActorEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setTermsError(json.error || 'Erro ao registrar aceite.');
        return;
      }
      setTermsReceipt({
        termsVersion: json.termsVersion,
        acceptedAt: json.acceptedAt,
        actorName: json.actorName,
      });
      setTermsAcceptCheck(false);
    } catch {
      setTermsError('Erro de conexão ao registrar aceite.');
    } finally {
      setTermsSubmitting(false);
    }
  };

  const hasMissingControllerData =
    !config ||
    !config.controllerLegalName.trim() ||
    !config.controllerCnpj.trim() ||
    !config.controllerAddress.trim() ||
    !config.privacyEmail.trim();

  const securityControls = [
    { label: 'Acesso', value: 'RBAC', Icon: Lock },
    { label: 'Criptografia', value: 'AES-256', Icon: ShieldCheck },
    { label: 'MFA', value: 'TOTP', Icon: KeyRound },
    { label: 'Auditoria', value: 'SHA-256', Icon: FileText },
  ];

  const rightsList = [
    'Confirmação',
    'Acesso',
    'Correção',
    'Anonimização',
    'Bloqueio',
    'Eliminação',
    'Portabilidade',
    'Revogação',
  ];

  const scrollToForm = () => {
    const el = document.getElementById(`${formIdPrefix}-lgpd-form`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] dark:bg-[#0E1624] text-[#30343B] dark:text-[#FFFFFF]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-[6px] focus:bg-[#00A88F] focus:text-white focus:text-xs focus:font-medium"
      >
        Pular para o conteúdo principal
      </a>

      <header className="sticky top-0 z-30 border-b border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <BrandLogo size="sm" title="Voltar ao início do Onboard360" onClick={() => onNavigate('/')} />

          <nav aria-label="Documentos legais" className="hidden md:flex items-center gap-6 text-xs">
            {(
              [
                { id: 'privacidade', label: 'Privacidade' },
                { id: 'termos', label: 'Termos de Uso' },
                { id: 'cookies', label: 'Cookies' },
              ] as const
            ).map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(`/${item.id}`)}
                  className={`h-14 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#00A88F] dark:border-[#23C9AF] font-medium text-[#30343B] dark:text-[#FFFFFF]'
                      : 'border-transparent text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.65} aria-hidden="true" />
              Início
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 focus:outline-none">
        {/* Mobile document switcher */}
        <nav
          aria-label="Alternar documento legal"
          className="flex md:hidden items-center gap-1 p-1 mb-6 rounded-[8px] bg-[#E2EAE6] dark:bg-[#17243B] border border-[#D4DFDA] dark:border-[#273957]"
        >
          {(
            [
              { id: 'privacidade', label: 'Privacidade' },
              { id: 'termos', label: 'Termos' },
              { id: 'cookies', label: 'Cookies' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(`/${item.id}`)}
              className={`flex-1 h-7 px-2.5 rounded-[6px] text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                page === item.id
                  ? 'bg-[#FFFFFF] dark:bg-[#1F304D] text-[#30343B] dark:text-[#FFFFFF]'
                  : 'text-[#5C646C] dark:text-[#A4B5C7]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {loading ? (
          <div className="space-y-4 py-4">
            <div className="h-7 w-56 rounded-[6px] bg-[#E2EAE6] dark:bg-[#1F304D] animate-pulse" />
            <div className="h-4 w-80 rounded-[6px] bg-[#E2EAE6] dark:bg-[#1F304D] animate-pulse" />
            <div className="h-32 w-full rounded-[8px] bg-[#E2EAE6] dark:bg-[#1F304D] animate-pulse mt-6" />
          </div>
        ) : page === 'privacidade' ? (
          <article>
            <header className="space-y-3 pb-7 border-b border-[#D4DFDA] dark:border-[#273957]">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#00A88F] dark:text-[#23C9AF]">
                LGPD · Lei nº 13.709/2018
              </p>
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[#30343B] dark:text-[#FFFFFF]">
                    Proteção de Dados e Privacidade
                  </h1>
                  <p className="text-[13px] text-[#5C646C] dark:text-[#A4B5C7]">
                    Política do Onboard360 sobre coleta, retenção, segurança e direitos dos titulares.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-[#7E868C] dark:text-[#758AA1] shrink-0 tabular-nums">
                  <span>v{config?.privacyPolicyVersion || '1.0'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{config?.privacyPolicyPublishedAt || 'Não publicada'}</span>
                </div>
              </div>
            </header>

            {hasMissingControllerData && (
              <div
                role="note"
                className="mt-5 px-3.5 py-2.5 rounded-[8px] border border-[#E9D7B7] dark:border-[#493820] border-l-2 border-l-[#A66B16] bg-[#F8F1E3] dark:bg-[#221B12] flex items-start gap-2.5 text-xs text-[#6B4812] dark:text-[#E9C988]"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#855814] dark:text-[#E5BE74]" strokeWidth={1.75} aria-hidden="true" />
                <p className="leading-relaxed">
                  Dados do Controlador ou DPO pendentes de preenchimento no painel administrativo antes da publicação oficial.
                </p>
              </div>
            )}

            <div className="mt-2">
              <PolicySection
                number="01"
                title="Controlador e Encarregado (DPO)"
                summary="Identificação institucional e canais oficiais de privacidade."
                open={openSections['01']}
                onToggle={() => toggleSection('01')}
              >
                <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4 text-xs">
                  <div>
                    <dt className="text-[#7E868C] dark:text-[#758AA1]">Razão social</dt>
                    <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                      {formatConfigurableField(config?.controllerLegalName)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#7E868C] dark:text-[#758AA1]">Nome fantasia</dt>
                    <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                      {formatConfigurableField(config?.controllerTradeName)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#7E868C] dark:text-[#758AA1]">CNPJ</dt>
                    <dd className="font-mono font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                      {formatConfigurableField(config?.controllerCnpj)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#7E868C] dark:text-[#758AA1]">Endereço</dt>
                    <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                      {formatConfigurableField(config?.controllerAddress)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#7E868C] dark:text-[#758AA1]">Contato de privacidade</dt>
                    <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                      {formatConfigurableField(config?.privacyEmail)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#7E868C] dark:text-[#758AA1]">Encarregado (DPO)</dt>
                    <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                      {config?.dpoName
                        ? `${config.dpoName}${config.dpoContact ? ` · ${config.dpoContact}` : ''}`
                        : UNCONFIGURED_FIELD_LABEL}
                    </dd>
                  </div>
                </dl>
              </PolicySection>

              <PolicySection
                number="02"
                title="Dados Coletados e Bases Legais"
                summary="Categorias tratadas, finalidades e enquadramento legal."
                open={openSections['02']}
                onToggle={() => toggleSection('02')}
              >
                <div className="border border-[#D4DFDA] dark:border-[#273957] rounded-[8px] overflow-x-auto bg-[#FFFFFF] dark:bg-[#17243B]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#D4DFDA] dark:border-[#273957] bg-[#F7F5F0] dark:bg-[#121D31] text-[#5C646C] dark:text-[#758AA1]">
                        <th className="py-2.5 px-3.5 font-medium">Categoria</th>
                        <th className="py-2.5 px-3.5 font-medium">Finalidade</th>
                        <th className="py-2.5 px-3.5 font-medium">Base legal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2EAE6] dark:divide-[#203049] text-[#5C646C] dark:text-[#A4B5C7]">
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium text-[#30343B] dark:text-[#FFFFFF]">Identificação empresarial</td>
                        <td className="py-2.5 px-3.5">Cadastro, compliance e dimensionamento operacional.</td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px]">Art. 7º, V</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium text-[#30343B] dark:text-[#FFFFFF]">Contatos e responsáveis</td>
                        <td className="py-2.5 px-3.5">Comunicação, escalonamento e governança de chamados.</td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px]">Art. 7º, V / IX</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium text-[#30343B] dark:text-[#FFFFFF]">Anexos técnicos (Etapa 4)</td>
                        <td className="py-2.5 px-3.5">Topologia, inventários e requisitos de implantação.</td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px]">Art. 7º, V</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium text-[#30343B] dark:text-[#FFFFFF]">Aceite e assinatura</td>
                        <td className="py-2.5 px-3.5">Rastreabilidade, data/hora, IP e hashes SHA-256.</td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px]">Art. 7º, V / VI</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3.5 font-medium text-[#30343B] dark:text-[#FFFFFF]">Auditoria e cookies</td>
                        <td className="py-2.5 px-3.5">Segurança, sessões e registro de consentimento.</td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px]">Art. 7º, II / IX</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </PolicySection>

              <PolicySection
                number="03"
                title="Compartilhamento com Fornecedores"
                summary="Operadores externos e eventuais transferências internacionais."
                open={openSections['03']}
                onToggle={() => toggleSection('03')}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-3 py-2.5 px-3.5 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-xs">
                  <span className="text-[#5C646C] dark:text-[#A4B5C7]">Localização principal de armazenamento</span>
                  <span className={`font-medium ${config?.storageLocation ? 'text-[#30343B] dark:text-[#FFFFFF]' : 'text-[#00A88F] dark:text-[#23C9AF]'}`}>
                    {formatConfigurableField(config?.storageLocation)}
                  </span>
                </div>

                {config && config.suppliers.length > 0 ? (
                  <div className="border border-[#D4DFDA] dark:border-[#273957] rounded-[8px] overflow-x-auto bg-[#FFFFFF] dark:bg-[#17243B]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#D4DFDA] dark:border-[#273957] bg-[#F7F5F0] dark:bg-[#121D31] text-[#5C646C] dark:text-[#758AA1]">
                          <th className="py-2.5 px-3.5 font-medium">Fornecedor</th>
                          <th className="py-2.5 px-3.5 font-medium">Finalidade</th>
                          <th className="py-2.5 px-3.5 font-medium">Localidade</th>
                          <th className="py-2.5 px-3.5 font-medium text-right">Transf. internacional</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2EAE6] dark:divide-[#203049] text-[#5C646C] dark:text-[#A4B5C7]">
                        {config.suppliers.map((sup, i) => (
                          <tr key={i}>
                            <td className="py-2.5 px-3.5 font-medium text-[#30343B] dark:text-[#FFFFFF]">{sup.name}</td>
                            <td className="py-2.5 px-3.5">{sup.purpose}</td>
                            <td className="py-2.5 px-3.5">{sup.location || '—'}</td>
                            <td className="py-2.5 px-3.5 text-right">{sup.internationalTransfer ? 'Sim' : 'Não'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-baseline justify-between gap-3 py-2.5 px-3.5 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-xs">
                    <span className="text-[#5C646C] dark:text-[#A4B5C7]">
                      Transferências internacionais e operadores
                    </span>
                    <span className="font-medium text-[#00A88F] dark:text-[#23C9AF]">
                      {UNCONFIGURED_FIELD_LABEL}
                    </span>
                  </div>
                )}

                <p className="text-[11px] text-[#7E868C] dark:text-[#758AA1]">
                  A consulta automática de endereço utiliza apenas o CEP informado (sem dados pessoais) via serviço ViaCEP.
                </p>
              </PolicySection>

              <PolicySection
                number="04"
                title="Retenção de Dados e Segurança"
                summary="Prazo configurado e controles técnicos aplicados."
                open={openSections['04']}
                onToggle={() => toggleSection('04')}
              >
                <div className="border border-[#D4DFDA] dark:border-[#273957] rounded-[8px] bg-[#FFFFFF] dark:bg-[#17243B] grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[#D4DFDA] dark:divide-[#273957]">
                  <div className="md:col-span-4 px-5 py-4 flex flex-col justify-center">
                    <span className="font-display text-[26px] font-semibold tracking-[-0.03em] text-[#30343B] dark:text-[#FFFFFF] tabular-nums leading-none">
                      {retentionDays} dias
                    </span>
                    <span className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7] mt-1">
                      Prazo base de retenção
                    </span>
                  </div>
                  <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#E2EAE6] dark:divide-[#203049]">
                    {securityControls.map(({ label, value, Icon }) => (
                      <div key={label} className="px-4 py-4 flex flex-col justify-center gap-1">
                        <Icon className="w-3.5 h-3.5 text-[#00A88F] dark:text-[#23C9AF]" strokeWidth={1.65} aria-hidden="true" />
                        <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">{label}</span>
                        <span className="font-mono text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-[#5C646C] dark:text-[#A4B5C7] pt-1">
                  <p>Controle de acesso granular por função validado no servidor.</p>
                  <p>Senhas protegidas com derivação scrypt e salt por usuário.</p>
                  <p>Tokens exclusivos com prazo de validade e revogação.</p>
                  <p>Trilha de auditoria encadeada com SHA-256 e triggers imutáveis.</p>
                </div>

                {config?.retentionCriteria?.trim() && (
                  <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7] pt-1">
                    <span className="font-medium text-[#30343B] dark:text-[#FFFFFF]">Critérios adicionais: </span>
                    {config.retentionCriteria}
                  </p>
                )}
              </PolicySection>

              <PolicySection
                number="05"
                title="Direitos dos Titulares"
                summary="Exerça seus direitos previstos no Art. 18 da LGPD."
                open={openSections['05']}
                onToggle={() => toggleSection('05')}
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#30343B] dark:text-[#E6EEF5]">
                  {rightsList.map((right, idx) => (
                    <span key={right} className="inline-flex items-center gap-4">
                      <span>{right}</span>
                      {idx < rightsList.length - 1 && (
                        <span className="text-[#BCCBC5] dark:text-[#364D73]" aria-hidden="true">/</span>
                      )}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3.5 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-xs">
                  <span className="text-[#5C646C] dark:text-[#A4B5C7]">
                    Canal direto: <strong className="font-medium text-[#30343B] dark:text-[#FFFFFF]">{formatConfigurableField(config?.privacyEmail)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={scrollToForm}
                    className="inline-flex items-center gap-1.5 font-medium text-[#365FD6] dark:text-[#6E92F2] hover:underline cursor-pointer"
                  >
                    Ir para o formulário
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                <form
                  id={`${formIdPrefix}-lgpd-form`}
                  onSubmit={handlePrivacySubmit}
                  className="mt-2 rounded-[12px] border border-[#9CD1C6] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#121D31] overflow-hidden scroll-mt-20"
                >
                  <div className="px-5 py-3.5 bg-[#17243B] text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-[8px] bg-[#00A88F] text-white inline-flex items-center justify-center shrink-0">
                        <Send className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-[13px] font-semibold leading-tight">
                          Registrar solicitação
                        </h3>
                        <p className="text-[11px] text-[#B5C5D6] truncate">
                          Atendimento aos direitos previstos no Art. 18 da LGPD
                        </p>
                      </div>
                    </div>
                    <span className="hidden sm:inline-flex font-mono text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-[#00A88F]/20 border border-[#23C9AF]/35 text-[#DCE9E4] shrink-0">
                      LGPD
                    </span>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="grid sm:grid-cols-2 gap-3.5">
                      <label htmlFor={`${formIdPrefix}-name`} className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                          Nome completo <span className="text-[#00A88F] dark:text-[#23C9AF]">*</span>
                        </span>
                        <input
                          id={`${formIdPrefix}-name`}
                          type="text"
                          required
                          value={reqName}
                          onChange={(e) => setReqName(e.target.value)}
                          className="ic-input"
                        />
                      </label>
                      <label htmlFor={`${formIdPrefix}-email`} className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                          E-mail para resposta <span className="text-[#00A88F] dark:text-[#23C9AF]">*</span>
                        </span>
                        <input
                          id={`${formIdPrefix}-email`}
                          type="email"
                          required
                          value={reqEmail}
                          onChange={(e) => setReqEmail(e.target.value)}
                          className="ic-input"
                        />
                      </label>
                      <label htmlFor={`${formIdPrefix}-company`} className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">Empresa (opcional)</span>
                        <input
                          id={`${formIdPrefix}-company`}
                          type="text"
                          value={reqCompany}
                          onChange={(e) => setReqCompany(e.target.value)}
                          className="ic-input"
                        />
                      </label>
                      <label htmlFor={`${formIdPrefix}-type`} className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                          Tipo <span className="text-[#00A88F] dark:text-[#23C9AF]">*</span>
                        </span>
                        <select
                          id={`${formIdPrefix}-type`}
                          value={reqType}
                          onChange={(e) => setReqType(e.target.value as DataSubjectRequestType)}
                          className="ic-input"
                        >
                          {Object.entries(DATA_SUBJECT_REQUEST_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label htmlFor={`${formIdPrefix}-doc`} className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                        Identificador adicional (opcional)
                      </span>
                      <input
                        id={`${formIdPrefix}-doc`}
                        type="text"
                        value={reqDoc}
                        onChange={(e) => setReqDoc(e.target.value)}
                        placeholder="Cargo ou telefone de contato"
                        className="ic-input"
                      />
                    </label>

                    <label htmlFor={`${formIdPrefix}-details`} className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                        Detalhamento <span className="text-[#00A88F] dark:text-[#23C9AF]">*</span>
                      </span>
                      <textarea
                        id={`${formIdPrefix}-details`}
                        rows={3}
                        required
                        minLength={10}
                        value={reqDetails}
                        onChange={(e) => setReqDetails(e.target.value)}
                        placeholder="Descreva o direito que deseja exercer e os registros aplicáveis."
                        className="ic-input"
                      />
                    </label>

                    {reqError && (
                      <p role="alert" className="text-xs font-medium text-[#9A2820] dark:text-[#EBA099]">
                        {reqError}
                      </p>
                    )}

                    {reqReceipt && (
                      <div role="status" className="px-3.5 py-2.5 rounded-[8px] border border-[#C9E2D2] dark:border-[#224536] border-l-2 border-l-[#227051] bg-[#E9F3EC] dark:bg-[#13261E] text-xs text-[#1A533C] dark:text-[#98DDC0] flex items-start gap-2.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#227051] dark:text-[#56BF93]" strokeWidth={1.75} aria-hidden="true" />
                        <div>
                          <p className="font-medium">
                            Protocolo registrado: <span className="font-mono">{reqReceipt.protocol}</span>
                          </p>
                          <p className="text-[11px] opacity-85">{new Date(reqReceipt.createdAt).toLocaleString('pt-BR')}</p>
                        </div>
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
                        Você receberá um protocolo imediato após o envio.
                      </span>
                      <button
                        type="submit"
                        disabled={reqSubmitting}
                        className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] text-xs font-medium text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        {reqSubmitting ? 'Enviando...' : 'Enviar solicitação'}
                      </button>
                    </div>
                  </div>
                </form>
              </PolicySection>
            </div>
          </article>
        ) : page === 'termos' ? (
          <article className="space-y-8">
            <header className="space-y-3 pb-7 border-b border-[#D4DFDA] dark:border-[#273957]">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#00A88F] dark:text-[#23C9AF]">
                Regras de uso
              </p>
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[#30343B] dark:text-[#FFFFFF]">
                    Termos de Uso
                  </h1>
                  <p className="text-[13px] text-[#5C646C] dark:text-[#A4B5C7]">
                    Condições operacionais de acesso e utilização do portal Onboard360.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-[#7E868C] dark:text-[#758AA1] shrink-0 tabular-nums">
                  <span>v{config?.termsOfUseVersion || '1.0'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{config?.termsOfUsePublishedAt || 'Não publicada'}</span>
                </div>
              </div>
            </header>

            <p className="px-3.5 py-2.5 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] border-l-2 border-l-[#00A88F] dark:border-l-[#00A88F] bg-[#FFFFFF] dark:bg-[#17243B] text-xs text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
              Estes Termos regulam apenas o uso digital do <strong className="font-medium text-[#30343B] dark:text-[#FFFFFF]">Onboard360</strong> e não substituem contratos comerciais ou SLAs específicos entre contratante e contratada.
            </p>

            <div className="divide-y divide-[#D4DFDA] dark:divide-[#273957] text-[13px] text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
              {[
                {
                  n: '01',
                  t: 'Finalidade do serviço',
                  body: (
                    <p>
                      Plataforma independente de cadastro estruturado, envio de documentação e formalização eletrônica de onboarding operada por{' '}
                      <strong className="font-medium text-[#30343B] dark:text-[#FFFFFF]">{formatConfigurableField(config?.controllerLegalName)}</strong> (CNPJ:{' '}
                      <span className="font-mono text-xs">{formatConfigurableField(config?.controllerCnpj)}</span>).
                    </p>
                  ),
                },
                {
                  n: '02',
                  t: 'Condições de acesso',
                  body: (
                    <p>
                      O portal do cliente usa links individuais com token exclusivo, expiração e revogação. O painel interno exige conta nominal, RBAC e MFA quando obrigatório.
                    </p>
                  ),
                },
                {
                  n: '03',
                  t: 'Responsabilidades do usuário',
                  body: (
                    <p>
                      Fornecer dados verídicos e autorizados, preservar o sigilo do link recebido e não tentar engenharia reversa, varredura automatizada ou envio de arquivos maliciosos.
                    </p>
                  ),
                },
                {
                  n: '04',
                  t: 'Disponibilidade e manutenção',
                  body: (
                    <p>
                      Controles de autenticação, segregação de acesso e auditoria são mantidos continuamente, podendo haver janelas programadas de manutenção.
                    </p>
                  ),
                },
                {
                  n: '05',
                  t: 'Documentos e assinatura eletrônica',
                  body: (
                    <p>
                      O aceite vincula assinatura capturada, data/hora, versão do termo e hash SHA-256 para integridade operacional. Código, layout e marca do Onboard360 pertencem aos respectivos titulares.
                    </p>
                  ),
                },
                {
                  n: '06',
                  t: 'Privacidade e alterações',
                  body: (
                    <p>
                      O tratamento de dados segue a{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('/privacidade')}
                        className="font-medium text-[#365FD6] dark:text-[#6E92F2] hover:underline cursor-pointer"
                      >
                        Política de Privacidade
                      </button>
                      . Suporte: <strong className="font-medium text-[#30343B] dark:text-[#FFFFFF]">{formatConfigurableField(config?.supportChannel)}</strong>.
                    </p>
                  ),
                },
              ].map((sec) => (
                <section key={sec.n} className="py-5 grid sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-4 flex items-baseline gap-3">
                    <span className="font-mono text-xs font-semibold text-[#00A88F] dark:text-[#23C9AF] tabular-nums">{sec.n}</span>
                    <h2 className="font-display text-sm font-semibold text-[#30343B] dark:text-[#FFFFFF]">{sec.t}</h2>
                  </div>
                  <div className="sm:col-span-8 text-xs sm:text-[13px]">{sec.body}</div>
                </section>
              ))}
            </div>

            <form
              onSubmit={handleTermsAcceptance}
              className="rounded-[12px] border border-[#9CD1C6] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#121D31] overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-[#17243B] text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-[8px] bg-[#00A88F] text-white inline-flex items-center justify-center shrink-0">
                    <FileCheck2 className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-[13px] font-semibold leading-tight">
                      Registrar aceite (v{config?.termsOfUseVersion || '1.0'})
                    </h2>
                    <p className="text-[11px] text-[#B5C5D6] truncate">
                      Formalização digital vinculada à versão vigente dos Termos
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex font-mono text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-[#00A88F]/20 border border-[#23C9AF]/35 text-[#DCE9E4] shrink-0">
                  v{config?.termsOfUseVersion || '1.0'}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <label htmlFor={`${formIdPrefix}-tname`} className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                      Nome completo <span className="text-[#00A88F] dark:text-[#23C9AF]">*</span>
                    </span>
                    <input
                      id={`${formIdPrefix}-tname`}
                      type="text"
                      required
                      value={termsActorName}
                      onChange={(e) => setTermsActorName(e.target.value)}
                      className="ic-input"
                    />
                  </label>
                  <label htmlFor={`${formIdPrefix}-temail`} className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">
                      E-mail corporativo <span className="text-[#00A88F] dark:text-[#23C9AF]">*</span>
                    </span>
                    <input
                      id={`${formIdPrefix}-temail`}
                      type="email"
                      required
                      value={termsActorEmail}
                      onChange={(e) => setTermsActorEmail(e.target.value)}
                      className="ic-input"
                    />
                  </label>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-[8px] border border-[#B5D8CF] dark:border-[#1C665C] bg-[#FFFFFF] dark:bg-[#121D31] text-xs text-[#30343B] dark:text-[#E6EEF5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAcceptCheck}
                    onChange={(e) => setTermsAcceptCheck(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 accent-[#00A88F] cursor-pointer"
                  />
                  <span>
                    Li e concordo com os Termos de Uso do Onboard360 (v{config?.termsOfUseVersion || '1.0'}).
                  </span>
                </label>

                {termsError && (
                  <p role="alert" className="text-xs font-medium text-[#9A2820] dark:text-[#EBA099]">
                    {termsError}
                  </p>
                )}

                {termsReceipt && (
                  <div role="status" className="px-3.5 py-2.5 rounded-[8px] border border-[#C9E2D2] dark:border-[#224536] border-l-2 border-l-[#227051] bg-[#E9F3EC] dark:bg-[#13261E] text-xs text-[#1A533C] dark:text-[#98DDC0] flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#227051] dark:text-[#56BF93]" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      Aceite registrado para <strong>{termsReceipt.actorName}</strong> (v{termsReceipt.termsVersion}) em{' '}
                      {new Date(termsReceipt.acceptedAt).toLocaleString('pt-BR')}.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end pt-1">
                  <button
                    type="submit"
                    disabled={termsSubmitting}
                    className="inline-flex items-center gap-2 h-9 px-4 rounded-[8px] text-xs font-medium text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {termsSubmitting ? 'Registrando...' : 'Confirmar aceite'}
                  </button>
                </div>
              </div>
            </form>
          </article>
        ) : (
          <article className="space-y-8">
            <header className="space-y-3 pb-7 border-b border-[#D4DFDA] dark:border-[#273957]">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#00A88F] dark:text-[#23C9AF]">
                Armazenamento local
              </p>
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[#30343B] dark:text-[#FFFFFF]">
                    Política de Cookies
                  </h1>
                  <p className="text-[13px] text-[#5C646C] dark:text-[#A4B5C7]">
                    Inventário real de chaves locais e status atual do seu consentimento.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono text-[#7E868C] dark:text-[#758AA1] shrink-0 tabular-nums">
                  <span>v{config?.cookiesPolicyVersion || '1.0'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{config?.cookiesPolicyPublishedAt || 'Não publicada'}</span>
                </div>
              </div>
            </header>

            <section className="ic-surface overflow-hidden">
              <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#D4DFDA] dark:border-[#273957]">
                <div className="space-y-0.5">
                  <h2 className="font-display text-sm font-semibold text-[#30343B] dark:text-[#FFFFFF]">
                    Status do consentimento
                  </h2>
                  <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">
                    {consent.decidedAt
                      ? `Registrado em ${new Date(consent.decidedAt).toLocaleString('pt-BR')} (v${consent.version}).`
                      : 'Aguardando manifestação para categorias opcionais.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openManager}
                  className="h-8 px-3.5 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
                >
                  Gerenciar preferências
                </button>
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-[#E2EAE6] dark:divide-[#203049] text-xs">
                <div className="px-5 py-3.5">
                  <dt className="text-[#7E868C] dark:text-[#758AA1]">Necessários</dt>
                  <dd className="font-medium text-[#227051] dark:text-[#56BF93] mt-0.5">Ativo</dd>
                </div>
                <div className="px-5 py-3.5">
                  <dt className="text-[#7E868C] dark:text-[#758AA1]">Preferências</dt>
                  <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{consent.preferences ? 'Ativo' : 'Desativado'}</dd>
                </div>
                <div className="px-5 py-3.5">
                  <dt className="text-[#7E868C] dark:text-[#758AA1]">Estatísticos</dt>
                  <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{consent.analytics ? 'Ativo' : 'Desativado'}</dd>
                </div>
                <div className="px-5 py-3.5">
                  <dt className="text-[#7E868C] dark:text-[#758AA1]">Marketing</dt>
                  <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{consent.marketing ? 'Ativo' : 'Desativado'}</dd>
                </div>
              </dl>
            </section>

            <section className="space-y-3">
              <div className="rounded-[12px] border border-[#9CD1C6] dark:border-[#1C665C] bg-[#FFFFFF] dark:bg-[#17243B] overflow-hidden">
                <div className="px-5 py-3.5 bg-[#17243B] dark:bg-[#101A2C] text-[#FFFFFF] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-[8px] bg-[#00A88F] text-white inline-flex items-center justify-center shrink-0">
                      <Database className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-display text-[13px] font-semibold leading-tight">
                        Inventário de chaves locais
                      </h2>
                      <p className="text-[11px] text-[#B5C5D6]">
                        Chaves realmente gravadas no navegador pelo Onboard360
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-medium px-3 py-0.5 rounded-full bg-[#00A88F]/20 border border-[#23C9AF]/35 text-[#DCE9E4] tabular-nums">
                    3 chaves ativas
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse rounded-none text-xs">
                    <thead>
                      <tr className="border-b border-[#D4DFDA] dark:border-[#273957] bg-[#DCE9E4] dark:bg-[#121D31] text-[#30343B] dark:text-[#A4B5C7] text-[11px] uppercase tracking-[0.04em]">
                        <th className="py-3 px-4 font-semibold">Identificador</th>
                        <th className="py-3 px-4 font-semibold">Categoria</th>
                        <th className="py-3 px-4 font-semibold">Mecanismo</th>
                        <th className="py-3 px-4 font-semibold">Finalidade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2EAE6] dark:divide-[#203049]">
                      {[
                        {
                          key: 'onboard360_cookie_consent_v1',
                          category: 'Necessário',
                          categoryClass:
                            'bg-[#DCE9E4] dark:bg-[#0E3333] text-[#006E5E] dark:text-[#23C9AF] border-[#9CD1C6] dark:border-[#1C665C]',
                          iconBoxClass:
                            'bg-[#DCE9E4] dark:bg-[#0E3333] text-[#006E5E] dark:text-[#23C9AF] border-[#9CD1C6] dark:border-[#1C665C]',
                          rowAccent: 'border-l-2 border-l-[#00A88F]',
                          mechanism: 'localStorage',
                          purpose: 'Armazena a escolha de consentimento de cookies.',
                          Icon: ShieldCheck,
                        },
                        {
                          key: 'onboard360_visitor_id_v1',
                          category: 'Necessário',
                          categoryClass:
                            'bg-[#E8EEFA] dark:bg-[#1B2B4B] text-[#2448AD] dark:text-[#6E92F2] border-[#C1D2F3] dark:border-[#2F4878]',
                          iconBoxClass:
                            'bg-[#E8EEFA] dark:bg-[#1B2B4B] text-[#365FD6] dark:text-[#6E92F2] border-[#C1D2F3] dark:border-[#2F4878]',
                          rowAccent: 'border-l-2 border-l-[#365FD6]',
                          mechanism: 'localStorage',
                          purpose: 'Identificador técnico aleatório para registro do consentimento.',
                          Icon: Fingerprint,
                        },
                        {
                          key: 'onboard360_theme',
                          category: 'Preferências',
                          categoryClass:
                            'bg-[#F7EFE0] dark:bg-[#292014] text-[#855814] dark:text-[#E5BE74] border-[#E9D7B7] dark:border-[#493820]',
                          iconBoxClass:
                            'bg-[#F7EFE0] dark:bg-[#292014] text-[#855814] dark:text-[#E5BE74] border-[#E9D7B7] dark:border-[#493820]',
                          rowAccent: 'border-l-2 border-l-[#B57B20]',
                          mechanism: 'localStorage',
                          purpose: 'Persiste o tema escolhido quando autorizado.',
                          Icon: Palette,
                        },
                      ].map(({ key, category, categoryClass, iconBoxClass, rowAccent, mechanism, purpose, Icon }) => (
                        <tr
                          key={key}
                          className={`${rowAccent} hover:bg-[#F7F5F0] dark:hover:bg-[#1F304D] transition-colors`}
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <span
                                className={`w-8 h-8 rounded-[8px] border inline-flex items-center justify-center shrink-0 ${iconBoxClass}`}
                                aria-hidden="true"
                              >
                                <Icon className="w-4 h-4" strokeWidth={1.75} />
                              </span>
                              <code className="font-mono text-[11.5px] font-medium px-2 py-1 rounded-[5px] bg-[#DCE9E4] dark:bg-[#0E3333] border border-[#B5D8CF] dark:border-[#1C665C] text-[#006E5E] dark:text-[#23C9AF]">
                                {key}
                              </code>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-medium ${categoryClass}`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                              {category}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#D4DFDA] dark:border-[#273957] bg-[#EBF2EF] dark:bg-[#121D31] font-mono text-[11px] text-[#30343B] dark:text-[#E6EEF5]">
                              <HardDrive className="w-3 h-3 text-[#006E5E] dark:text-[#23C9AF]" strokeWidth={1.75} aria-hidden="true" />
                              {mechanism}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#30343B] dark:text-[#A4B5C7] leading-relaxed min-w-[220px]">
                            {purpose}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="px-5 py-3 border-t border-[#D4DFDA] dark:border-[#273957] bg-[#EBF2EF] dark:bg-[#121D31] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
                  <span>Tokens de sessão administrativa ficam apenas em memória.</span>
                  <span className="font-medium text-[#227051] dark:text-[#56BF93]">
                    Sem rastreadores externos de marketing ou analytics
                  </span>
                </div>
              </div>
            </section>
          </article>
        )}
      </main>

      <footer className="border-t border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] py-5">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#7E868C] dark:text-[#758AA1]">
          <span>Onboard360 — Gestão completa do onboarding</span>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => onNavigate('/privacidade')} className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] cursor-pointer">
              Privacidade
            </button>
            <button type="button" onClick={() => onNavigate('/termos')} className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] cursor-pointer">
              Termos de Uso
            </button>
            <button type="button" onClick={() => onNavigate('/cookies')} className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] cursor-pointer">
              Cookies
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
