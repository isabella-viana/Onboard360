import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  History,
  Lock,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandLogo, ThemeToggle, type ThemeMode } from '../components/BrandLogo';
import { useCookieConsent } from '../components/CookieConsentManager';

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
  onNavigate: (path: string) => void;
}

const ONBOARDING_STAGES = [
  {
    num: '01',
    short: 'Identificação',
    title: 'Identificação do cliente',
    desc: 'Razão social, nome fantasia, CNPJ, endereço com consulta de CEP e perfil operacional da empresa.',
  },
  {
    num: '02',
    short: 'Responsáveis',
    title: 'Responsáveis e contatos',
    desc: 'Pontos focais principais, equipe técnica, financeiro e matriz de escalonamento para incidentes.',
  },
  {
    num: '03',
    short: 'Serviço e PRB',
    title: 'Serviço e governança',
    desc: 'Soluções contratadas, arquitetura de ambientes, acessos, PRB e janela de GMUD.',
  },
  {
    num: '04',
    short: 'Complementos',
    title: 'Dados complementares',
    desc: 'Topologias, documentação prévia, restrições operacionais e anexos protegidos.',
  },
  {
    num: '05',
    short: 'Assinatura',
    title: 'Revisão e assinatura',
    desc: 'Conferência integral, Termo de Ciência versionado e assinatura eletrônica vinculada.',
  },
];

function useRevealInView(threshold = 0.16) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, visible };
}

export function LandingPage({ theme, onToggleTheme, onNavigate }: LandingPageProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeFlowStep, setActiveFlowStep] = useState(2);
  const [flowPaused, setFlowPaused] = useState(false);
  const [activeAuditRow, setActiveAuditRow] = useState(0);
  const [auditPaused, setAuditPaused] = useState(false);
  const tokenInputRef = useRef<HTMLInputElement>(null);
  const { openManager } = useCookieConsent();

  const produtoReveal = useRevealInView(0.12);
  const processoReveal = useRevealInView(0.12);
  const segurancaReveal = useRevealInView(0.14);
  const governancaReveal = useRevealInView(0.14);

  useEffect(() => {
    if (flowPaused) return;
    const timer = window.setInterval(() => {
      setActiveFlowStep((prev) => (prev + 1) % ONBOARDING_STAGES.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [flowPaused]);

  useEffect(() => {
    if (auditPaused) return;
    const timer = window.setInterval(() => {
      setActiveAuditRow((prev) => (prev + 1) % 3);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [auditPaused]);

  const handleOpenPortal = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = tokenInput.trim();
    if (!raw) {
      setTokenError('Cole o link completo ou o código de acesso enviado pela equipe responsável.');
      return;
    }

    let extracted = raw;
    try {
      if (raw.includes('/portal/')) {
        extracted = raw.split('/portal/')[1].split(/[?#]/)[0];
      }
    } catch {
      extracted = raw;
    }

    if (!extracted || extracted.length < 8) {
      setTokenError('Código de acesso inválido. Verifique o link recebido por e-mail.');
      return;
    }

    setTokenError('');
    onNavigate(`/portal/${extracted}`);
  };

  const scrollToTokenAccess = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      tokenInputRef.current?.focus();
    }, 260);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F3F8] dark:bg-[#0D1526] text-[#172033] dark:text-[#F4F5F9] transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#51449B] focus:text-white focus:text-xs focus:font-semibold"
      >
        Pular para o conteúdo principal
      </a>

      {/* Sticky 3-Zone Reference Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5E3EC]/85 dark:border-[#26334E]/85 bg-[#F4F3F8]/90 dark:bg-[#0D1526]/90 backdrop-blur-md">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 h-[76px] flex items-center justify-between gap-6">
          <BrandLogo
            size="md"
            title="Voltar ao início do Onboard360"
            onClick={() => {
              onNavigate('/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-8 text-[13px] font-bold text-[#667085] dark:text-[#A9B3C7]">
            <a href="#produto" className="hover:text-[#172033] dark:hover:text-[#F4F5F9] transition-colors whitespace-nowrap shrink-0">
              Produto
            </a>
            <a href="#processo" className="hover:text-[#172033] dark:hover:text-[#F4F5F9] transition-colors whitespace-nowrap shrink-0">
              Como funciona
            </a>
            <a href="#seguranca" className="hover:text-[#172033] dark:hover:text-[#F4F5F9] transition-colors whitespace-nowrap shrink-0">
              Segurança
            </a>
            <a href="#governanca" className="hover:text-[#172033] dark:hover:text-[#F4F5F9] transition-colors whitespace-nowrap shrink-0">
              Governança
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2.5">
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="inline-flex items-center justify-center h-[40px] px-4.5 rounded-[10px] text-[13px] font-extrabold text-white ic-gradient-bg ic-gradient-bg-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Painel Interno
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35] text-[#172033] dark:text-[#F4F5F9] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35] px-5 py-4 space-y-2 shadow-[var(--shadow-sm)]">
            {[
              { href: '#produto', label: 'Produto' },
              { href: '#processo', label: 'Como funciona' },
              { href: '#seguranca', label: 'Segurança' },
              { href: '#governanca', label: 'Governança' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 text-sm font-bold text-[#667085] dark:text-[#A9B3C7] hover:text-[#172033] dark:hover:text-white border-b border-[#E5E3EC] dark:border-[#26334E]"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-2 flex items-center gap-2.5">
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('/admin');
                }}
                className="flex-1 h-10 rounded-[10px] text-xs font-extrabold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
              >
                Painel Interno
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Full-Bleed Animated Background Hero + Portal Access */}
        <section className="ic-hero-section relative overflow-hidden min-h-[600px] lg:min-h-[650px] py-16 sm:py-20 lg:py-24 flex items-center bg-[#0C1426]">
          {/* Background Image with Slow Ambient Motion & Multi-Layer Atmospheric Scrim */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            <img
              src="/src/assets/images/onboard360_hero_bg_1798483337452.jpg"
              alt=""
              referrerPolicy="no-referrer"
              className="ic-hero-bg-motion w-full h-full object-cover object-center opacity-80"
            />
            <div className="ic-hero-scrim-main absolute inset-0 bg-gradient-to-r from-[#0B1324]/95 via-[#0F1930]/86 to-[#13203B]/58" />
            <div className="ic-hero-scrim-bottom absolute inset-0 bg-gradient-to-t from-[#0B1324]/88 via-transparent to-[#0B1324]/50" />
            <div className="absolute -right-24 top-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full bg-[radial-gradient(circle,rgba(101,86,189,0.28)_0%,rgba(85,121,199,0.1)_46%,transparent_72%)] ic-glow-breathe" />

            {/* Subtle Animated Architectural Rings over the Background */}
            <div className="hidden lg:flex items-center justify-center absolute right-[5%] top-1/2 -translate-y-1/2 w-[460px] h-[460px]">
              <div className="absolute inset-0 rounded-full border border-white/[0.08] ic-orbit-reverse" />
              <div className="absolute inset-10 rounded-full border border-dashed border-[#A99DEB]/25 ic-orbit-dashed" />
              <div className="absolute inset-20 rounded-full border border-white/[0.07]" />
              <span className="absolute top-[11%] right-[24%] w-2 h-2 rounded-full bg-[#A99DEB] shadow-[0_0_16px_rgba(169,157,235,0.85)]" />
              <span className="absolute bottom-[16%] left-[19%] w-2 h-2 rounded-full bg-[#6995DB] shadow-[0_0_14px_rgba(105,149,219,0.8)]" />
            </div>
          </div>

          <div className="relative z-10 w-full max-w-[1180px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-4">
                <h1
                  className="ic-fade-up font-display font-bold tracking-[-0.04em] text-white text-[clamp(2.25rem,4.3vw,3.5rem)] leading-[1.06] text-balance"
                  style={{ animationDelay: '0ms' }}
                >
                  Entrada estruturada, segura e auditável com o{' '}
                  <em className="not-italic text-[#B6ABF4]">Onboard360.</em>
                </h1>
                <p
                  className="ic-fade-up text-[15px] sm:text-[17px] text-[#CBD4E6] leading-[1.75] max-w-[540px]"
                  style={{ animationDelay: '170ms' }}
                >
                  Gestão completa do onboarding: centralize informações do cliente e formalize o início da operação.
                </p>
              </div>

              {/* Preserved Direct Link / Token Access Form */}
              <form
                onSubmit={handleOpenPortal}
                style={{ animationDelay: '250ms' }}
                className="ic-fade-up rounded-[16px] border border-white/25 dark:border-[#34415E] bg-white/95 dark:bg-[#141F35]/94 backdrop-blur-md p-5 sm:p-6 space-y-3 shadow-[0_24px_60px_rgba(5,10,24,0.4)] transition-shadow hover:shadow-[0_28px_70px_rgba(81,68,155,0.28)]"
              >
                <label htmlFor="portal-token-input" className="block text-sm font-bold text-[#172033] dark:text-[#F4F5F9]">
                  Recebeu um link individual de onboarding?
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={tokenInputRef}
                    id="portal-token-input"
                    type="text"
                    value={tokenInput}
                    aria-invalid={Boolean(tokenError)}
                    aria-describedby={tokenError ? 'portal-token-error' : 'portal-token-hint'}
                    onChange={(e) => {
                      setTokenInput(e.target.value);
                      if (tokenError) setTokenError('');
                    }}
                    placeholder="Cole seu link ou código de acesso exclusivo"
                    className="ic-input flex-1 h-12"
                  />
                  <button
                    type="submit"
                    className="group inline-flex items-center justify-center gap-2 h-12 px-5 rounded-[10px] text-[13px] font-extrabold text-white ic-gradient-bg ic-gradient-bg-hover whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Acessar Portal
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
                {tokenError && (
                  <p id="portal-token-error" role="alert" className="text-xs font-semibold text-[#B42318] dark:text-[#F69D96]">
                    {tokenError}
                  </p>
                )}
                <p id="portal-token-hint" className="text-xs text-[#667085] dark:text-[#A9B3C7]">
                  Não é necessário criar conta ou senha para o cliente. Cada link possui token exclusivo e validade controlada.
                </p>
              </form>
            </div>

            {/* Ambient Translucent Floating Callout Over Full-Bleed Background */}
            <div className="hidden lg:flex lg:col-span-5 flex-col items-end justify-center gap-4 pointer-events-none">
              <div
                className="ic-hero-callout ic-fade-up ic-float-card max-w-[330px] rounded-[16px] border border-white/15 bg-[#0F182D]/68 backdrop-blur-md p-6 text-white shadow-[0_24px_60px_rgba(3,7,18,0.42)] space-y-3"
                style={{ animationDelay: '320ms' }}
              >
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="ic-node-ping absolute inline-flex h-full w-full rounded-full bg-[#A99DEB]" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#B6ABF4]" />
                  </span>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-[#C8BFF6]">
                    Operação Assistida e Gestão Contínua
                  </p>
                </div>
                <p className="font-display text-[17px] font-bold leading-snug text-[#F4F5F9]">
                  Dimensionamento técnico alinhado ao escopo contratado desde o primeiro dia.
                </p>
                <div className="pt-1 flex items-center gap-1.5">
                  {ONBOARDING_STAGES.map((stage, idx) => (
                    <span
                      key={stage.num}
                      className={`h-1 rounded-full transition-all duration-500 ${
                        idx === activeFlowStep
                          ? 'w-8 bg-[#A99DEB]'
                          : idx < activeFlowStep
                            ? 'w-4 bg-[#6556BD]'
                            : 'w-4 bg-white/20'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Product Section */}
        <section id="produto" className="py-20 lg:py-24 bg-[#F4F3F8] dark:bg-[#0D1526]">
          <div
            ref={produtoReveal.ref}
            className={`max-w-[1180px] mx-auto px-4 sm:px-6 transition-all duration-700 ease-out ${
              produtoReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-16 items-end mb-12">
              <div className="lg:col-span-7">
                <h2 className="font-display font-bold tracking-[-0.03em] text-[#172033] dark:text-[#F4F5F9] text-[clamp(1.85rem,3.3vw,2.85rem)] leading-[1.12]">
                  Menos esforço para organizar. Mais clareza para decidir.
                </h2>
              </div>
              <p className="lg:col-span-5 text-[15px] text-[#667085] dark:text-[#A9B3C7] leading-[1.8]">
                O Onboard360 substitui planilhas dispersas por uma interface objetiva, com informação estruturada para equipes operacionais, analistas e governança.
              </p>
            </div>

            {/* Interactive Animated Onboarding Flow Card */}
            <div className="rounded-[16px] border border-[#E2DDF3] dark:border-[#2B2845] bg-white dark:bg-[#141420] p-7 sm:p-8 grid lg:grid-cols-12 gap-8 items-center shadow-[var(--shadow-sm)]">
              <div className="lg:col-span-5">
                <span className="w-11 h-11 rounded-[11px] border border-[#D9D4F4] dark:border-[#3A3765] bg-[#EEEBFA] dark:bg-[#28264C] text-[#51449B] dark:text-[#C8BFF6] inline-flex items-center justify-center mb-5">
                  <Activity className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                </span>
                <h3 className="font-display text-[21px] font-bold tracking-[-0.02em] text-[#172033] dark:text-[#F4F5F9] leading-snug">
                  Cada etapa no lugar certo
                </h3>
                <p className="mt-2.5 text-[13px] text-[#667085] dark:text-[#A9B3C7] leading-[1.75]">
                  Do link exclusivo ao aceite final, acompanhe o preenchimento em tempo real.
                </p>
              </div>

              <div
                onMouseEnter={() => setFlowPaused(true)}
                onMouseLeave={() => setFlowPaused(false)}
                className="lg:col-span-7 rounded-[13px] border border-[#DFDAF3] dark:border-[#2E294D] bg-[#FAF9FE] dark:bg-[#12111D] p-6"
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold text-[#172033] dark:text-[#F4F5F9]">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#6556BD] dark:bg-[#A99DEB] animate-pulse" aria-hidden="true" />
                    Fluxo de onboarding
                  </span>
                  <span className="text-[10px] font-semibold text-[#667085] dark:text-[#A9B3C7]">
                    Etapa {ONBOARDING_STAGES[activeFlowStep].num} de 05
                  </span>
                </div>

                <div className="mt-7 flex items-center">
                  {ONBOARDING_STAGES.map((stage, idx) => {
                    const isDone = idx < activeFlowStep;
                    const isCurrent = idx === activeFlowStep;
                    return (
                      <React.Fragment key={stage.num}>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFlowStep(idx);
                            setFlowPaused(true);
                          }}
                          aria-label={`Visualizar etapa ${stage.num}: ${stage.title}`}
                          className={`relative w-8 h-8 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold shrink-0 transition-all duration-300 cursor-pointer ${
                            isDone
                              ? 'bg-[#51449B] text-white border border-[#51449B]'
                              : isCurrent
                                ? 'bg-[#51449B] text-white ring-4 ring-[#D9D4F4] dark:ring-[#3A3765] scale-110'
                                : 'bg-white dark:bg-[#141420] text-[#667085] dark:text-[#A9B3C7] border border-[#D9D4EC] dark:border-[#2E2A4A] hover:border-[#7668C7]'
                          }`}
                        >
                          {isCurrent && (
                            <span
                              className="ic-node-ping absolute inset-0 rounded-full border-2 border-[#7668C7] pointer-events-none"
                              aria-hidden="true"
                            />
                          )}
                          {isDone ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" /> : stage.num}
                        </button>
                        {idx < ONBOARDING_STAGES.length - 1 && (
                          <span
                            className="relative flex-1 h-0.5 bg-[#E6E2F3] dark:bg-[#282442] overflow-hidden"
                            aria-hidden="true"
                          >
                            <span
                              className={`absolute inset-y-0 left-0 bg-[#6556BD] dark:bg-[#8B7CE0] transition-all duration-500 ease-out ${
                                isDone ? 'w-full' : isCurrent ? 'w-1/2' : 'w-0'
                              }`}
                            />
                            {isCurrent && (
                              <span className="ic-beam-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#C8BFF6] to-transparent" />
                            )}
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="mt-3 grid grid-cols-5 gap-1 text-[10px] font-semibold text-center">
                  {ONBOARDING_STAGES.map((stage, idx) => (
                    <button
                      type="button"
                      key={stage.num}
                      onClick={() => {
                        setActiveFlowStep(idx);
                        setFlowPaused(true);
                      }}
                      className={`transition-colors cursor-pointer ${
                        idx === activeFlowStep
                          ? 'text-[#51449B] dark:text-[#C8BFF6] font-extrabold'
                          : 'text-[#667085] dark:text-[#A9B3C7] hover:text-[#172033] dark:hover:text-white'
                      } ${
                        idx === 0
                          ? 'text-left'
                          : idx === ONBOARDING_STAGES.length - 1
                            ? 'text-right'
                            : 'text-center'
                      }`}
                    >
                      {stage.short}
                    </button>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-[#E6E2F3] dark:border-[#282442] flex items-start justify-between gap-3">
                  <div className="min-h-[42px] transition-opacity duration-300">
                    <p className="text-xs font-extrabold text-[#51449B] dark:text-[#B6ABF4]">
                      {ONBOARDING_STAGES[activeFlowStep].num} · {ONBOARDING_STAGES[activeFlowStep].title}
                    </p>
                    <p className="text-[11px] text-[#667085] dark:text-[#A9B3C7] mt-0.5 leading-relaxed">
                      {ONBOARDING_STAGES[activeFlowStep].desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5-Stage Process Section */}
        <section id="processo" className="border-t border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35] py-20 lg:py-24">
          <div ref={processoReveal.ref} className="max-w-[1180px] mx-auto px-4 sm:px-6">
            <div
              className={`max-w-2xl mx-auto text-center mb-10 space-y-2.5 transition-all duration-700 ease-out ${
                processoReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
              }`}
            >
              <span className="block text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#51449B] dark:text-[#A99DEB]">
                Como funciona na prática
              </span>
              <h2 className="font-display font-bold tracking-[-0.03em] text-[#172033] dark:text-[#F4F5F9] text-[clamp(1.85rem,3.3vw,2.75rem)] leading-[1.14]">
                Cinco etapas objetivas até a formalização
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {ONBOARDING_STAGES.map((step, idx) => (
                <div
                  key={step.num}
                  style={{ transitionDelay: processoReveal.visible ? `${idx * 75}ms` : '0ms' }}
                  className={`group relative overflow-hidden p-6 rounded-[15px] border border-[#D4CCF2] dark:border-[#3D3570] bg-[#FAF9FE] dark:bg-[#12111D] hover:border-[#6556BD] dark:hover:border-[#8B7CE0] hover:bg-white dark:hover:bg-[#181628] hover:shadow-[var(--shadow-sm)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between ${
                    processoReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  }`}
                >
                  <span
                    className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#51449B] via-[#7668C7] to-[#5579C7] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="block mb-3.5 font-display text-xl font-extrabold tracking-tight text-[#6556BD] dark:text-[#A99DEB] tabular-nums leading-none transition-transform duration-300 group-hover:translate-x-0.5">
                      {step.num}
                    </span>
                    <h3 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#172033] dark:text-[#F4F5F9]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-xs leading-[1.7] text-[#667085] dark:text-[#A9B3C7]">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dark Navy Orbital Security Section */}
        <section id="seguranca" className="ic-security-section overflow-hidden bg-[#111A2E] dark:bg-[#0C1426] py-20 lg:py-24 text-white">
          <div
            ref={segurancaReveal.ref}
            className={`max-w-[1180px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center transition-all duration-700 ease-out ${
              segurancaReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="lg:col-span-6 relative flex items-center justify-center h-[340px] sm:h-[380px]">
              <div className="w-[300px] sm:w-[330px] h-[300px] sm:h-[330px] rounded-full border border-[#31405D] absolute ic-orbit-reverse" aria-hidden="true">
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#6995DB]" />
              </div>
              <div className="w-[210px] sm:w-[220px] h-[210px] sm:h-[220px] rounded-full border border-dashed border-[#3B4C6D] absolute ic-orbit-dashed" aria-hidden="true" />
              <div className="w-[150px] h-[150px] rounded-full bg-[#6556BD]/15 blur-xl absolute ic-glow-breathe" aria-hidden="true" />
              <div className="w-[104px] h-[104px] rounded-[30px] border border-[#7668C7] bg-[#211F47] shadow-[0_0_60px_rgba(118,104,199,0.26)] flex items-center justify-center text-[#C6BDF7] rotate-6">
                <ShieldCheck className="w-10 h-10 -rotate-6" strokeWidth={1.75} aria-hidden="true" />
              </div>

              <div className="ic-float-surface ic-float-card absolute top-10 right-2 sm:right-6 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[11px] border border-[#34415E] bg-[#18243B]/95 backdrop-blur-sm shadow-[0_16px_40px_rgba(2,6,14,0.28)] text-[#B6ABF4]">
                <Lock className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <div className="leading-tight">
                  <strong className="block text-[11px] text-[#F1F3F8]">Tokens não sequenciais</strong>
                  <small className="text-[10px] text-[#8F9AB0]">Expiração e revogação sob demanda</small>
                </div>
              </div>

              <div className="ic-float-surface ic-float-card-delayed absolute bottom-8 left-2 sm:left-4 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[11px] border border-[#34415E] bg-[#18243B]/95 backdrop-blur-sm shadow-[0_16px_40px_rgba(2,6,14,0.28)] text-[#5DBB95]">
                <History className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <div className="leading-tight">
                  <strong className="block text-[11px] text-[#F1F3F8]">Trilha encadeada SHA-256</strong>
                  <small className="text-[10px] text-[#8F9AB0]">Logs íntegros sem alteração</small>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <span className="block text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#A99DEB]">
                Segurança & LGPD
              </span>
              <h2 className="font-display font-bold tracking-[-0.03em] text-white text-[clamp(1.85rem,3.3vw,2.75rem)] leading-[1.14]">
                Governança de ponta a ponta desde a entrada dos dados.
              </h2>
              <p className="text-[15px] text-[#AEB8CA] leading-[1.8]">
                Isolamento rigoroso entre o portal externo do cliente e o console administrativo do Onboard360, com controles técnicos auditáveis em cada camada.
              </p>
              <ul className="space-y-3 pt-1">
                {[
                  'Observações internas e checklists técnicos ficam restritos à equipe autenticada.',
                  'Autenticação em duas etapas (MFA TOTP) e controle RBAC validado no servidor.',
                  'Criptografia AES-256-GCM para dados sensíveis e anexos operacionais.',
                  'Portal de privacidade, gestão de cookies e registro de solicitações LGPD (Art. 18).',
                ].map((item, idx) => (
                  <li
                    key={item}
                    style={{ transitionDelay: segurancaReveal.visible ? `${idx * 70}ms` : '0ms' }}
                    className={`flex items-start gap-3 text-[13px] font-semibold text-[#DCE1EB] transition-all duration-500 ${
                      segurancaReveal.visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-3'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-[7px] border border-[#4D497E] bg-[#242249] text-[#B6ABF4] inline-flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Governance Split Section */}
        <section id="governanca" className="py-20 lg:py-24 bg-[#F4F3F8] dark:bg-[#0D1526]">
          <div
            ref={governancaReveal.ref}
            className={`max-w-[1180px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center transition-all duration-700 ease-out ${
              governancaReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="lg:col-span-5 space-y-5">
              <span className="block text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#51449B] dark:text-[#A99DEB]">
                Aceite e rastreabilidade
              </span>
              <h2 className="font-display font-bold tracking-[-0.03em] text-[#172033] dark:text-[#F4F5F9] text-[clamp(1.85rem,3.2vw,2.65rem)] leading-[1.14]">
                Formalização com trilha de evidências verificável.
              </h2>
              <p className="text-[15px] text-[#667085] dark:text-[#A9B3C7] leading-[1.8]">
                Cada envio vincula a assinatura capturada na tela, dados do signatário, versão exata do Termo de Ciência aceito, horário UTC e resumo SHA-256 dos registros.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="group inline-flex items-center gap-2 text-xs font-extrabold text-[#51449B] dark:text-[#B6ABF4] hover:underline cursor-pointer"
                >
                  Acessar Painel Interno
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.25} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/privacidade')}
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#667085] dark:text-[#A9B3C7] hover:text-[#172033] dark:hover:text-white cursor-pointer"
                >
                  Política de Privacidade
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div
                onMouseEnter={() => setAuditPaused(true)}
                onMouseLeave={() => setAuditPaused(false)}
                className="relative rounded-[18px] border border-[#C8BFF2] dark:border-[#4D3F96] bg-white dark:bg-[#141322] shadow-[0_18px_46px_rgba(81,68,155,0.13)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.45)] overflow-hidden transition-all duration-300 hover:border-[#6556BD] dark:hover:border-[#7B6CD9]"
              >
                {/* Animated Violet Accent Ribbon */}
                <div className="relative h-[3px] w-full bg-gradient-to-r from-[#49358F] via-[#7668C7] to-[#51449B] overflow-hidden" aria-hidden="true">
                  <span className="ic-beam-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/75 to-transparent" />
                </div>

                <div className="ic-audit-header px-6 py-5 border-b border-[#DFD8F5] dark:border-[#312A5C] bg-gradient-to-r from-[#F5F2FC] via-[#FAF9FE] to-white dark:from-[#1D1938] dark:via-[#16142A] dark:to-[#141322] flex items-center justify-between gap-4">
                  <div>
                    <small className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#51449B] dark:text-[#B6ABF4]">
                      Registro estruturado
                    </small>
                    <strong className="font-display text-base font-bold text-[#172033] dark:text-[#F4F5F9]">
                      Termo de Ciência e Trilha de Auditoria
                    </strong>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#C8BFF2] dark:border-[#5D4EB8] bg-[#EEEBFA] dark:bg-[#2A2356] text-[#51449B] dark:text-[#D5CEFA] text-[10px] font-extrabold shadow-[0_4px_14px_rgba(81,68,155,0.16)] shrink-0">
                    <span className="relative flex h-2 w-2" aria-hidden="true">
                      <span className="ic-node-ping absolute inline-flex h-full w-full rounded-full bg-[#6556BD] dark:bg-[#A99DEB]" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#51449B] dark:bg-[#C8BFF6]" />
                    </span>
                    SHA-256 ativo
                  </span>
                </div>

                <div className="divide-y divide-[#EDE9F7] dark:divide-[#262242]">
                  {[
                    {
                      initials: '01',
                      title: 'Assinatura capturada e versão do termo vinculadas',
                      sub: 'Registro de data UTC, IP, User-Agent e integridade do payload',
                    },
                    {
                      initials: '02',
                      title: 'Preservação integral de versões anteriores',
                      sub: 'Complementações solicitadas mantêm o histórico completo para revisão',
                    },
                    {
                      initials: '03',
                      title: 'Exportação imediata do dossiê em PDF formal',
                      sub: 'Documento pronto para arquivo contratual e passagem de bastão operacional',
                    },
                  ].map((row, idx) => {
                    const isHighlighted = activeAuditRow === idx;
                    return (
                      <div
                        key={row.initials}
                        onMouseEnter={() => {
                          setActiveAuditRow(idx);
                          setAuditPaused(true);
                        }}
                        style={{ transitionDelay: governancaReveal.visible ? `${idx * 85}ms` : '0ms' }}
                        className={`relative px-6 py-4.5 flex items-center gap-3.5 transition-all duration-300 cursor-default ${
                          isHighlighted
                            ? 'bg-[#F5F2FC] dark:bg-[#211C42]/70'
                            : 'hover:bg-[#FAF8FE] dark:hover:bg-[#19172E]/60'
                        } ${governancaReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}
                      >
                        <span
                          className={`absolute left-0 inset-y-2 w-[3px] rounded-r-full bg-[#6556BD] dark:bg-[#9D8FEF] transition-all duration-300 ${
                            isHighlighted ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0'
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center text-[11px] font-extrabold shrink-0 transition-all duration-300 ${
                            isHighlighted
                              ? 'bg-[#51449B] text-white shadow-[0_6px_18px_rgba(81,68,155,0.34)] scale-105'
                              : 'border border-[#D4CCF2] dark:border-[#453A82] bg-[#EEEBFA] dark:bg-[#251F4B] text-[#51449B] dark:text-[#C8BFF6]'
                          }`}
                        >
                          {isHighlighted && (
                            <span
                              className="ic-node-ping absolute inset-0 rounded-full border-2 border-[#7668C7] pointer-events-none"
                              aria-hidden="true"
                            />
                          )}
                          {row.initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <strong
                            className={`block text-xs font-bold truncate transition-colors duration-200 ${
                              isHighlighted
                                ? 'text-[#3F3385] dark:text-white'
                                : 'text-[#172033] dark:text-[#F4F5F9]'
                            }`}
                          >
                            {row.title}
                          </strong>
                          <small className="block text-[11px] text-[#667085] dark:text-[#A9B3C7] mt-0.5">
                            {row.sub}
                          </small>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-[7px] inline-flex items-center justify-center shrink-0 transition-all duration-300 ${
                            isHighlighted
                              ? 'bg-[#51449B] text-white shadow-[0_4px_12px_rgba(81,68,155,0.28)]'
                              : 'border border-[#D9D4F4] dark:border-[#3A3765] bg-[#EEEBFA] dark:bg-[#28264C] text-[#51449B] dark:text-[#C8BFF6]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Violet Callout Banner */}
        <section className="pb-20 bg-[#F4F3F8] dark:bg-[#0D1526]">
          <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
            <div className="rounded-[20px] bg-[#51449B] text-white p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 shadow-[var(--shadow-sm)]">
              <div className="max-w-2xl space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#DED9F7]">
                  Onboard360 · Gestão completa do onboarding
                </p>
                <h2 className="font-display font-bold tracking-[-0.03em] text-[clamp(1.75rem,3.2vw,2.65rem)] leading-[1.15]">
                  Pronto para iniciar ou acompanhar um onboarding?
                </h2>
                <p className="text-sm text-[#DED9F7] leading-relaxed">
                  Clientes acessam diretamente pelo link exclusivo recebido por e-mail; a equipe interna gerencia cadastros, aprovações e auditoria pelo painel administrativo.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={scrollToTokenAccess}
                  className="h-12 px-5 rounded-[10px] bg-white text-[#111A2E] text-[13px] font-extrabold hover:bg-[#F4F3F8] transition-colors cursor-pointer"
                >
                  Informar código do portal
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="h-12 px-5 rounded-[10px] border border-white/25 bg-white/10 text-white text-[13px] font-bold hover:bg-white/15 transition-colors cursor-pointer"
                >
                  Acesso da equipe
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Reference Footer Preserving All Legal & Cookie Routes */}
      <footer className="border-t border-[#E5E3EC] dark:border-[#26334E] bg-white dark:bg-[#141F35]">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-12 flex flex-col md:flex-row md:items-start md:justify-between gap-10">
          <div className="max-w-xs space-y-3">
            <BrandLogo
              size="sm"
              title="Voltar ao topo"
              onClick={() => {
                onNavigate('/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
            <p className="text-xs text-[#667085] dark:text-[#A9B3C7] leading-relaxed">
              Onboard360 — Gestão completa do onboarding. Plataforma independente para entrada estruturada, validação técnica e formalização auditável de clientes.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 text-xs">
            <div className="space-y-2.5">
              <strong className="block text-[11px] font-extrabold uppercase tracking-wider text-[#172033] dark:text-[#F4F5F9]">
                Plataforma
              </strong>
              <a href="#produto" className="block text-[#667085] dark:text-[#A9B3C7] hover:text-[#51449B] dark:hover:text-[#A99DEB]">
                Visão do produto
              </a>
              <a href="#processo" className="block text-[#667085] dark:text-[#A9B3C7] hover:text-[#51449B] dark:hover:text-[#A99DEB]">
                Etapas do fluxo
              </a>
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="block text-left font-bold text-[#51449B] dark:text-[#A99DEB] hover:underline cursor-pointer"
              >
                Painel Interno Onboard360
              </button>
            </div>

            <div className="space-y-2.5">
              <strong className="block text-[11px] font-extrabold uppercase tracking-wider text-[#172033] dark:text-[#F4F5F9]">
                Privacidade & Legal
              </strong>
              <button
                type="button"
                onClick={() => onNavigate('/privacidade')}
                className="block text-left text-[#667085] dark:text-[#A9B3C7] hover:text-[#51449B] dark:hover:text-[#A99DEB] cursor-pointer"
              >
                Política de Privacidade
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/termos')}
                className="block text-left text-[#667085] dark:text-[#A9B3C7] hover:text-[#51449B] dark:hover:text-[#A99DEB] cursor-pointer"
              >
                Termos de Uso
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/cookies')}
                className="block text-left text-[#667085] dark:text-[#A9B3C7] hover:text-[#51449B] dark:hover:text-[#A99DEB] cursor-pointer"
              >
                Política de Cookies
              </button>
            </div>

            <div className="space-y-2.5">
              <strong className="block text-[11px] font-extrabold uppercase tracking-wider text-[#172033] dark:text-[#F4F5F9]">
                Preferências
              </strong>
              <button
                type="button"
                onClick={openManager}
                className="block text-left font-bold text-[#51449B] dark:text-[#A99DEB] hover:underline cursor-pointer"
              >
                Gerenciar cookies
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme()}
                className="block text-left text-[#667085] dark:text-[#A9B3C7] hover:text-[#51449B] dark:hover:text-[#A99DEB] cursor-pointer"
              >
                Tema: {theme === 'light' ? 'Claro' : theme === 'dark' ? 'Noturno' : 'Dark'} · Alternar
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
