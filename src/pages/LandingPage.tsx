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
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] dark:bg-[#0E1624] text-[#30343B] dark:text-[#FFFFFF] transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#00A88F] focus:text-white focus:text-xs focus:font-semibold"
      >
        Pular para o conteúdo principal
      </a>

      {/* Sticky 3-Zone Reference Header */}
      <header className="sticky top-0 z-40 border-b border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#0E1624]">
        <div className="max-w-[1180px] mx-auto px-4 sm:px-6 h-[76px] flex items-center justify-between gap-6">
          <BrandLogo
            size="md"
            title="Voltar ao início do Onboard360"
            onClick={() => {
              onNavigate('/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-8 text-[13px] font-bold text-[#5C646C] dark:text-[#A4B5C7]">
            <a href="#produto" className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0">
              Produto
            </a>
            <a href="#processo" className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0">
              Como funciona
            </a>
            <a href="#seguranca" className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0">
              Segurança
            </a>
            <a href="#governanca" className="hover:text-[#30343B] dark:hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0">
              Governança
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2.5">
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="inline-flex items-center justify-center h-[40px] px-4.5 rounded-[12px] text-[13px] font-extrabold text-white ic-gradient-bg ic-gradient-bg-hover whitespace-nowrap shrink-0 cursor-pointer"
              >
                Painel Interno
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-[12px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#FFFFFF] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] px-5 py-4 space-y-2 shadow-[var(--shadow-sm)]">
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
                className="block py-2.5 text-sm font-bold text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-white border-b border-[#D4DFDA] dark:border-[#273957]"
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
                className="flex-1 h-10 rounded-[12px] text-xs font-extrabold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
              >
                Painel Interno
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Full-Bleed Animated Background Hero + Portal Access */}
        <section className="ic-hero-section relative overflow-hidden min-h-[600px] lg:min-h-[650px] py-16 sm:py-20 lg:py-24 flex items-center bg-[#0E1624]">
          {/* Background Image with Slow Ambient Motion & Multi-Layer Atmospheric Scrim */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            <img
              src="/src/assets/images/onboard360_hero_bg_1798483337452.jpg"
              alt=""
              referrerPolicy="no-referrer"
              className="ic-hero-bg-motion w-full h-full object-cover object-center opacity-80"
            />
            <div className="ic-hero-scrim-main absolute inset-0 bg-[#17243B]/84" />
            <div className="ic-hero-scrim-bottom absolute inset-0 bg-[#101A2C]/30" />

            {/* Subtle Flat Architectural Rings over the Background */}
            <div className="hidden lg:flex items-center justify-center absolute right-[5%] top-1/2 -translate-y-1/2 w-[460px] h-[460px]">
              <div className="absolute inset-0 rounded-full border border-white/[0.08] ic-orbit-reverse" />
              <div className="absolute inset-10 rounded-full border border-dashed border-[#23C9AF]/22 ic-orbit-dashed" />
              <div className="absolute inset-20 rounded-full border border-white/[0.07]" />
              <span className="absolute top-[11%] right-[24%] w-2 h-2 rounded-full bg-[#23C9AF]" />
              <span className="absolute bottom-[16%] left-[19%] w-2 h-2 rounded-full bg-[#6E92F2]" />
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
                  <em className="not-italic text-[#34D1B8]">Onboard360.</em>
                </h1>
                <p
                  className="ic-fade-up text-[15px] sm:text-[17px] text-[#CBD8E8] leading-[1.75] max-w-[540px]"
                  style={{ animationDelay: '170ms' }}
                >
                  Gestão completa do onboarding: centralize informações do cliente e formalize o início da operação.
                </p>
              </div>

              {/* Preserved Direct Link / Token Access Form */}
              <form
                onSubmit={handleOpenPortal}
                style={{ animationDelay: '250ms' }}
                className="ic-fade-up rounded-[12px] border border-[#D4DFDA] dark:border-[#364D73] bg-[#FFFFFF] dark:bg-[#17243B] p-5 sm:p-6 space-y-3"
              >
                <label htmlFor="portal-token-input" className="block text-sm font-bold text-[#30343B] dark:text-[#FFFFFF]">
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
                    className="group inline-flex items-center justify-center gap-2 h-12 px-5 rounded-[12px] text-[13px] font-extrabold text-white ic-gradient-bg ic-gradient-bg-hover whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Acessar Portal
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
                {tokenError && (
                  <p id="portal-token-error" role="alert" className="text-xs font-semibold text-[#A82C22] dark:text-[#F69D96]">
                    {tokenError}
                  </p>
                )}
                <p id="portal-token-hint" className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">
                  Não é necessário criar conta ou senha para o cliente. Cada link possui token exclusivo e validade controlada.
                </p>
              </form>
            </div>

            {/* Ambient Translucent Floating Callout Over Full-Bleed Background */}
            <div className="hidden lg:flex lg:col-span-5 flex-col items-end justify-center gap-4 pointer-events-none">
              <div
                className="ic-hero-callout ic-fade-up ic-float-card max-w-[330px] rounded-[12px] border border-white/15 bg-[#17243B]/92 p-6 text-white space-y-3"
                style={{ animationDelay: '320ms' }}
              >
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="ic-node-ping absolute inline-flex h-full w-full rounded-full bg-[#23C9AF]" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#34D1B8]" />
                  </span>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-[#34D1B8]">
                    Operação Assistida e Gestão Contínua
                  </p>
                </div>
                <p className="font-display text-[17px] font-bold leading-snug text-[#FFFFFF]">
                  Dimensionamento técnico alinhado ao escopo contratado desde o primeiro dia.
                </p>
                <div className="pt-1 flex items-center gap-1.5">
                  {ONBOARDING_STAGES.map((stage, idx) => (
                    <span
                      key={stage.num}
                      className={`h-1 rounded-full transition-all duration-500 ${
                        idx === activeFlowStep
                          ? 'w-8 bg-[#23C9AF]'
                          : idx < activeFlowStep
                            ? 'w-4 bg-[#00A88F]'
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
        <section id="produto" className="py-20 lg:py-24 bg-[#F7F5F0] dark:bg-[#0E1624]">
          <div
            ref={produtoReveal.ref}
            className={`max-w-[1180px] mx-auto px-4 sm:px-6 transition-all duration-700 ease-out ${
              produtoReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-16 items-end mb-12">
              <div className="lg:col-span-7">
                <h2 className="font-display font-bold tracking-[-0.03em] text-[#30343B] dark:text-[#FFFFFF] text-[clamp(1.85rem,3.3vw,2.85rem)] leading-[1.12]">
                  Menos esforço para organizar. Mais clareza para decidir.
                </h2>
              </div>
              <p className="lg:col-span-5 text-[15px] text-[#5C646C] dark:text-[#A4B5C7] leading-[1.8]">
                O Onboard360 substitui planilhas dispersas por uma interface objetiva, com informação estruturada para equipes operacionais, analistas e governança.
              </p>
            </div>

            {/* Interactive Animated Onboarding Flow Card */}
            <div className="rounded-[16px] border border-[#C3DDD6] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] p-7 sm:p-8 grid lg:grid-cols-12 gap-8 items-center shadow-[var(--shadow-sm)]">
              <div className="lg:col-span-5">
                <span className="w-11 h-11 rounded-[11px] border border-[#B5D8CF] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#0E3333] text-[#00A88F] dark:text-[#34D1B8] inline-flex items-center justify-center mb-5">
                  <Activity className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                </span>
                <h3 className="font-display text-[21px] font-bold tracking-[-0.02em] text-[#30343B] dark:text-[#FFFFFF] leading-snug">
                  Cada etapa no lugar certo
                </h3>
                <p className="mt-2.5 text-[13px] text-[#5C646C] dark:text-[#A4B5C7] leading-[1.75]">
                  Do link exclusivo ao aceite final, acompanhe o preenchimento em tempo real.
                </p>
              </div>

              <div
                onMouseEnter={() => setFlowPaused(true)}
                onMouseLeave={() => setFlowPaused(false)}
                className="lg:col-span-7 rounded-[13px] border border-[#B5D8CF] dark:border-[#1D324A] bg-[#F7F5F0] dark:bg-[#121D31] p-6"
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold text-[#30343B] dark:text-[#FFFFFF]">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#00A88F] dark:bg-[#23C9AF] animate-pulse" aria-hidden="true" />
                    Fluxo de onboarding
                  </span>
                  <span className="text-[10px] font-semibold text-[#5C646C] dark:text-[#A4B5C7]">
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
                              ? 'bg-[#00A88F] text-white border border-[#00A88F]'
                              : isCurrent
                                ? 'bg-[#00A88F] text-white ring-4 ring-[#B5D8CF] dark:ring-[#1C665C] scale-110'
                                : 'bg-[#FFFFFF] dark:bg-[#17243B] text-[#5C646C] dark:text-[#A4B5C7] border border-[#C3DDD6] dark:border-[#1D324A] hover:border-[#00A88F]'
                          }`}
                        >
                          {isCurrent && (
                            <span
                              className="ic-node-ping absolute inset-0 rounded-full border-2 border-[#00A88F] pointer-events-none"
                              aria-hidden="true"
                            />
                          )}
                          {isDone ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" /> : stage.num}
                        </button>
                        {idx < ONBOARDING_STAGES.length - 1 && (
                          <span
                            className="relative flex-1 h-0.5 bg-[#D4E5E0] dark:bg-[#1D324A] overflow-hidden"
                            aria-hidden="true"
                          >
                            <span
                              className={`absolute inset-y-0 left-0 bg-[#00A88F] dark:bg-[#00A88F] transition-all duration-500 ease-out ${
                                isDone ? 'w-full' : isCurrent ? 'w-1/2' : 'w-0'
                              }`}
                            />
                            {isCurrent && (
                              <span className="ic-beam-sweep absolute inset-y-0 w-1/3 bg-[#23C9AF]/35" />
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
                          ? 'text-[#00A88F] dark:text-[#34D1B8] font-extrabold'
                          : 'text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-white'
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

                <div className="mt-5 pt-4 border-t border-[#D4E5E0] dark:border-[#1D324A] flex items-start justify-between gap-3">
                  <div className="min-h-[42px] transition-opacity duration-300">
                    <p className="text-xs font-extrabold text-[#00A88F] dark:text-[#34D1B8]">
                      {ONBOARDING_STAGES[activeFlowStep].num} · {ONBOARDING_STAGES[activeFlowStep].title}
                    </p>
                    <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7] mt-0.5 leading-relaxed">
                      {ONBOARDING_STAGES[activeFlowStep].desc}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5-Stage Process Section */}
        <section id="processo" className="border-t border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] py-20 lg:py-24">
          <div ref={processoReveal.ref} className="max-w-[1180px] mx-auto px-4 sm:px-6">
            <div
              className={`max-w-2xl mx-auto text-center mb-10 space-y-2.5 transition-all duration-700 ease-out ${
                processoReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
              }`}
            >
              <span className="block text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#00A88F] dark:text-[#23C9AF]">
                Como funciona na prática
              </span>
              <h2 className="font-display font-bold tracking-[-0.03em] text-[#30343B] dark:text-[#FFFFFF] text-[clamp(1.85rem,3.3vw,2.75rem)] leading-[1.14]">
                Cinco etapas objetivas até a formalização
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {ONBOARDING_STAGES.map((step, idx) => (
                <div
                  key={step.num}
                  style={{ transitionDelay: processoReveal.visible ? `${idx * 75}ms` : '0ms' }}
                  className={`group relative overflow-hidden p-6 rounded-[12px] border border-[#B5D8CF] dark:border-[#1C665C] bg-[#FFFFFF] dark:bg-[#17243B] hover:border-[#00A88F] dark:hover:border-[#23C9AF] transition-all duration-200 flex flex-col justify-between ${
                    processoReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  }`}
                >
                  <span
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#00A88F] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="block mb-3.5 font-display text-xl font-extrabold tracking-tight text-[#00A88F] dark:text-[#23C9AF] tabular-nums leading-none transition-transform duration-300 group-hover:translate-x-0.5">
                      {step.num}
                    </span>
                    <h3 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#30343B] dark:text-[#FFFFFF]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-xs leading-[1.7] text-[#5C646C] dark:text-[#A4B5C7]">
                      {step.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dark Navy Orbital Security Section */}
        <section id="seguranca" className="ic-security-section overflow-hidden bg-[#17243B] dark:bg-[#0E1624] py-20 lg:py-24 text-[#FFFFFF]">
          <div
            ref={segurancaReveal.ref}
            className={`max-w-[1180px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center transition-all duration-700 ease-out ${
              segurancaReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="lg:col-span-6 relative flex items-center justify-center h-[340px] sm:h-[380px]">
              <div className="w-[300px] sm:w-[330px] h-[300px] sm:h-[330px] rounded-full border border-[#1C665C] absolute ic-orbit-reverse" aria-hidden="true">
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#23C9AF]" />
              </div>
              <div className="w-[210px] sm:w-[220px] h-[210px] sm:h-[220px] rounded-full border border-dashed border-[#246B66] absolute ic-orbit-dashed" aria-hidden="true" />
              <div className="w-[104px] h-[104px] rounded-[24px] border border-[#00A88F] bg-[#0E3333] flex items-center justify-center text-[#34D1B8] rotate-6">
                <ShieldCheck className="w-10 h-10 -rotate-6" strokeWidth={1.75} aria-hidden="true" />
              </div>

              <div className="ic-float-surface ic-float-card absolute top-10 right-2 sm:right-6 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] border border-[#1C665C] bg-[#1F304D] text-[#34D1B8]">
                <Lock className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <div className="leading-tight">
                  <strong className="block text-[11px] text-[#FFFFFF]">Tokens não sequenciais</strong>
                  <small className="text-[10px] text-[#A4B5C7]">Expiração e revogação sob demanda</small>
                </div>
              </div>

              <div className="ic-float-surface ic-float-card-delayed absolute bottom-8 left-2 sm:left-4 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[12px] border border-[#1C665C] bg-[#1F304D] text-[#6BC9A3]">
                <History className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <div className="leading-tight">
                  <strong className="block text-[11px] text-[#FFFFFF]">Trilha encadeada SHA-256</strong>
                  <small className="text-[10px] text-[#A4B5C7]">Logs íntegros sem alteração</small>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5">
              <span className="block text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#23C9AF]">
                Segurança & LGPD
              </span>
              <h2 className="font-display font-bold tracking-[-0.03em] text-white text-[clamp(1.85rem,3.3vw,2.75rem)] leading-[1.14]">
                Governança de ponta a ponta desde a entrada dos dados.
              </h2>
              <p className="text-[15px] text-[#A4B5C7] leading-[1.8]">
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
                    className={`flex items-start gap-3 text-[13px] font-semibold text-[#DCE6F2] transition-all duration-500 ${
                      segurancaReveal.visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-3'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-[8px] border border-[#246B66] bg-[#0E3333] text-[#34D1B8] inline-flex items-center justify-center shrink-0 mt-0.5">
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
        <section id="governanca" className="py-20 lg:py-24 bg-[#F7F5F0] dark:bg-[#0E1624]">
          <div
            ref={governancaReveal.ref}
            className={`max-w-[1180px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center transition-all duration-700 ease-out ${
              governancaReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <div className="lg:col-span-5 space-y-5">
              <span className="block text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#00A88F] dark:text-[#23C9AF]">
                Aceite e rastreabilidade
              </span>
              <h2 className="font-display font-bold tracking-[-0.03em] text-[#30343B] dark:text-[#FFFFFF] text-[clamp(1.85rem,3.2vw,2.65rem)] leading-[1.14]">
                Formalização com trilha de evidências verificável.
              </h2>
              <p className="text-[15px] text-[#5C646C] dark:text-[#A4B5C7] leading-[1.8]">
                Cada envio vincula a assinatura capturada na tela, dados do signatário, versão exata do Termo de Ciência aceito, horário UTC e resumo SHA-256 dos registros.
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="group inline-flex items-center gap-2 text-xs font-extrabold text-[#365FD6] dark:text-[#6E92F2] hover:underline cursor-pointer"
                >
                  Acessar Painel Interno
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.25} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/privacidade')}
                  className="inline-flex items-center gap-2 text-xs font-bold text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-white cursor-pointer"
                >
                  Política de Privacidade
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div
                onMouseEnter={() => setAuditPaused(true)}
                onMouseLeave={() => setAuditPaused(false)}
                className="relative rounded-[14px] border border-[#9CD1C6] dark:border-[#1C665C] bg-[#FFFFFF] dark:bg-[#17243B] overflow-hidden transition-colors duration-200 hover:border-[#00A88F] dark:hover:border-[#23C9AF]"
              >
                <div className="h-[3px] w-full bg-[#00A88F]" aria-hidden="true" />

                <div className="ic-audit-header px-6 py-5 border-b border-[#B5D8CF] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#0E3333] flex items-center justify-between gap-4">
                  <div>
                    <small className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#006E5E] dark:text-[#23C9AF]">
                      Registro estruturado
                    </small>
                    <strong className="font-display text-base font-bold text-[#30343B] dark:text-[#FFFFFF]">
                      Termo de Ciência e Trilha de Auditoria
                    </strong>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#9CD1C6] dark:border-[#00A88F] bg-[#FFFFFF] dark:bg-[#17243B] text-[#006E5E] dark:text-[#23C9AF] text-[10px] font-semibold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00A88F] dark:bg-[#23C9AF]" aria-hidden="true" />
                    SHA-256 ativo
                  </span>
                </div>

                <div className="divide-y divide-[#DCE9E4] dark:divide-[#203049]">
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
                            ? 'bg-[#DCE9E4] dark:bg-[#0E3333]/70'
                            : 'hover:bg-[#EBF2EF] dark:hover:bg-[#121D31]/60'
                        } ${governancaReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}
                      >
                        <span
                          className={`absolute left-0 inset-y-2 w-[3px] rounded-r-full bg-[#00A88F] dark:bg-[#00A88F] transition-all duration-300 ${
                            isHighlighted ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0'
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center text-[11px] font-semibold shrink-0 transition-colors duration-200 ${
                            isHighlighted
                              ? 'bg-[#00A88F] text-white'
                              : 'border border-[#B5D8CF] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#0E3333] text-[#00A88F] dark:text-[#34D1B8]'
                          }`}
                        >
                          {row.initials}
                        </span>
                        <div className="min-w-0 flex-1">
                          <strong
                            className={`block text-xs font-bold truncate transition-colors duration-200 ${
                              isHighlighted
                                ? 'text-[#008773] dark:text-white'
                                : 'text-[#30343B] dark:text-[#FFFFFF]'
                            }`}
                          >
                            {row.title}
                          </strong>
                          <small className="block text-[11px] text-[#5C646C] dark:text-[#A4B5C7] mt-0.5">
                            {row.sub}
                          </small>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-[8px] inline-flex items-center justify-center shrink-0 transition-colors duration-200 ${
                            isHighlighted
                              ? 'bg-[#00A88F] text-white'
                              : 'border border-[#B5D8CF] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#0E3333] text-[#00A88F] dark:text-[#34D1B8]'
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

        {/* Navy Callout Banner with Jade Primary CTA */}
        <section className="pb-20 bg-[#F7F5F0] dark:bg-[#0E1624]">
          <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
            <div className="rounded-[12px] bg-[#17243B] dark:bg-[#101A2C] border border-[#273957] text-white p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
              <div className="max-w-2xl space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#23C9AF]">
                  Onboard360 · Gestão completa do onboarding
                </p>
                <h2 className="font-display font-bold tracking-[-0.03em] text-[clamp(1.75rem,3.2vw,2.65rem)] leading-[1.15]">
                  Pronto para iniciar ou acompanhar um onboarding?
                </h2>
                <p className="text-sm text-[#B5C5D6] leading-relaxed">
                  Clientes acessam diretamente pelo link exclusivo recebido por e-mail; a equipe interna gerencia cadastros, aprovações e auditoria pelo painel administrativo.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={scrollToTokenAccess}
                  className="h-12 px-5 rounded-[8px] bg-[#00A88F] hover:bg-[#008773] text-white text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Informar código do portal
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  className="h-12 px-5 rounded-[8px] border border-white/25 bg-white/8 text-white text-[13px] font-semibold hover:bg-white/14 transition-colors cursor-pointer"
                >
                  Acesso da equipe
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Reference Footer Preserving All Legal & Cookie Routes */}
      <footer className="border-t border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B]">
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
            <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
              Onboard360 — Gestão completa do onboarding. Plataforma independente para entrada estruturada, validação técnica e formalização auditável de clientes.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-10 text-xs">
            <div className="space-y-2.5">
              <strong className="block text-[11px] font-extrabold uppercase tracking-wider text-[#30343B] dark:text-[#FFFFFF]">
                Plataforma
              </strong>
              <a href="#produto" className="block text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF]">
                Visão do produto
              </a>
              <a href="#processo" className="block text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF]">
                Etapas do fluxo
              </a>
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="block text-left font-bold text-[#00A88F] dark:text-[#23C9AF] hover:underline cursor-pointer"
              >
                Painel Interno Onboard360
              </button>
            </div>

            <div className="space-y-2.5">
              <strong className="block text-[11px] font-extrabold uppercase tracking-wider text-[#30343B] dark:text-[#FFFFFF]">
                Privacidade & Legal
              </strong>
              <button
                type="button"
                onClick={() => onNavigate('/privacidade')}
                className="block text-left text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] cursor-pointer"
              >
                Política de Privacidade
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/termos')}
                className="block text-left text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] cursor-pointer"
              >
                Termos de Uso
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/cookies')}
                className="block text-left text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] cursor-pointer"
              >
                Política de Cookies
              </button>
            </div>

            <div className="space-y-2.5">
              <strong className="block text-[11px] font-extrabold uppercase tracking-wider text-[#30343B] dark:text-[#FFFFFF]">
                Preferências
              </strong>
              <button
                type="button"
                onClick={openManager}
                className="block text-left font-bold text-[#00A88F] dark:text-[#23C9AF] hover:underline cursor-pointer"
              >
                Gerenciar cookies
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme()}
                className="block text-left text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] cursor-pointer"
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
