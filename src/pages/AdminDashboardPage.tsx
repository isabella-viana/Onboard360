import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Bold,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  History,
  Italic,
  KeyRound,
  Layers,
  LayoutDashboard,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  Settings,
  Settings2,
  ShieldCheck,
  Trash2,
  Underline,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { BrandLogo, ThemeToggle, type ThemeMode } from '../components/BrandLogo';
import { DashboardCharts } from '../components/DashboardCharts';
import { StatusIndicator } from '../components/StatusIndicator';
import {
  Alert,
  Badge,
  ConfirmationDialog,
  DataTable,
  Dropdown,
  FilterBar,
  FormField,
  HighlightFeatureCard,
  HorizontalStepper,
  InitialsAvatar,
  MiniMetricCard,
  ModuleBanner,
  SearchInput,
  SectionCardHeader,
  SegmentedTabs,
  Select,
  Sidebar,
  Tooltip,
  Topbar,
  type BreadcrumbItem,
  type DataTableColumn,
  type SidebarNavItem,
} from '../components/ui';
import {
  DEFAULT_LEGAL_PRIVACY_CONFIG,
  type LegalAndPrivacyConfig,
  type SecurityPolicySettings,
  type SupplierProcessorInfo,
} from '../shared/legalSchema';
import {
  ONBOARDING_STATUS_META,
  ONBOARDING_STATUS_ORDER,
  formatCnpj,
  type OnboardingStatus,
  type TermsConfig,
} from '../shared/onboardingSchema';
import { ROLE_META, hasPermission, type InternalRole, type PermissionKey } from '../shared/rbac';
import { AdminAuditView } from './AdminAuditView';
import { AdminDetailDrawer } from './AdminDetailDrawer';
import { AdminGovernanceView } from './AdminGovernanceView';
import { AdminUsersPermissionsView } from './AdminUsersPermissionsView';

interface InternalUser {
  id: string;
  name: string;
  email: string;
  role: InternalRole;
  permissions: PermissionKey[];
  mfaEnabled: boolean;
}

interface OnboardingListItem {
  id: string;
  publicToken: string;
  tokenExpiresAt: string | null;
  tokenRevoked: boolean;
  clientName: string;
  clientTradeName: string;
  cnpj: string;
  contactName: string;
  contactEmail: string;
  status: OnboardingStatus;
  assignedToId: string | null;
  assignedToName: string;
  currentVersion: number;
  submittedAt: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AdminDashboardPageProps {
  theme: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
  onNavigate: (path: string) => void;
}

type AdminNavId = 'overview' | 'new' | 'governance' | 'audit' | 'settings' | 'users' | 'security';

export function AdminDashboardPage({ theme, onToggleTheme, onNavigate }: AdminDashboardPageProps) {
  // Auth state held strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<InternalUser | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    needsBootstrap: boolean;
    envPasscodeConfigured: boolean;
  }>({ loading: true, needsBootstrap: false, envPasscodeConfigured: false });

  // Login / Bootstrap / MFA challenge state
  const [authStep, setAuthStep] = useState<'credentials' | 'mfa_verify' | 'mfa_enroll' | 'mfa_recovery'>('credentials');
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginPasscode, setLoginPasscode] = useState('');
  const [mfaChallengeToken, setMfaChallengeToken] = useState('');
  const [mfaSetupToken, setMfaSetupToken] = useState('');
  const [mfaQrUrl, setMfaQrUrl] = useState('');
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [pendingToken, setPendingToken] = useState('');
  const [pendingUser, setPendingUser] = useState<InternalUser | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Workspace layout state
  const [activeNav, setActiveNav] = useState<AdminNavId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Dashboard data
  const [items, setItems] = useState<OnboardingListItem[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<OnboardingStatus, number>>({
    link_gerado: 0,
    aguardando_preenchimento: 0,
    em_preenchimento: 0,
    enviado_pelo_cliente: 0,
    em_analise_interna: 0,
    aguardando_complementacao: 0,
    aprovado: 0,
    concluido: 0,
    cancelado: 0,
  });
  const [totalCount, setTotalCount] = useState(0);
  const [internalUsers, setInternalUsers] = useState<Array<{ id: string; name: string; email: string; role: string }>>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [assignedFilter, setAssignedFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showStageBreakdown, setShowStageBreakdown] = useState(false);

  // Detail Drawer
  const [selectedOnboardingId, setSelectedOnboardingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New Onboarding Form (4-step interactive wizard matching approved reference)
  const [newStep, setNewStep] = useState<1 | 2 | 3 | 4>(1);
  const [newClientName, setNewClientName] = useState('');
  const [newTradeName, setNewTradeName] = useState('');
  const [newCnpj, setNewCnpj] = useState('');
  const [newContactName, setNewContactName] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newAssignedToId, setNewAssignedToId] = useState('');
  const [newExpiresDays, setNewExpiresDays] = useState('30');
  const [newError, setNewError] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdResult, setCreatedResult] = useState<{
    id: string;
    publicToken: string;
    clientName: string;
  } | null>(null);

  // Settings (Termo de Ciência + Política Legal/Privacidade/Segurança)
  const [settingsTab, setSettingsTab] = useState<'terms' | 'legal'>('terms');
  const [settings, setSettings] = useState<TermsConfig | null>(null);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');
  const [termExpanded, setTermExpanded] = useState(false);
  const termBodyRef = useRef<HTMLTextAreaElement | null>(null);
  const [legalConfig, setLegalConfig] = useState<LegalAndPrivacyConfig>(DEFAULT_LEGAL_PRIVACY_CONFIG);
  const [securityPolicy, setSecurityPolicy] = useState<SecurityPolicySettings>({
    requireAdminMfa: true,
    sessionIdleMinutes: 30,
  });
  const [legalSavedMsg, setLegalSavedMsg] = useState('');
  const [newSupplierName, setNewSupplierName] = useState('');
  const [newSupplierPurpose, setNewSupplierPurpose] = useState('');
  const [newSupplierLocation, setNewSupplierLocation] = useState('');
  const [newSupplierIntl, setNewSupplierIntl] = useState(false);

  // Personal MFA Management Tab
  const [selfMfaQr, setSelfMfaQr] = useState('');
  const [selfMfaSecret, setSelfMfaSecret] = useState('');
  const [selfMfaSetupToken, setSelfMfaSetupToken] = useState('');
  const [selfMfaCode, setSelfMfaCode] = useState('');
  const [selfMfaRecovery, setSelfMfaRecovery] = useState<string[]>([]);
  const [selfMfaPassword, setSelfMfaPassword] = useState('');
  const [selfMfaMsg, setSelfMfaMsg] = useState('');
  const [selfMfaErr, setSelfMfaErr] = useState('');
  const [confirmDisableMfa, setConfirmDisableMfa] = useState(false);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data) => {
        setAuthStatus({
          loading: false,
          needsBootstrap: Boolean(data.needsBootstrap),
          envPasscodeConfigured: Boolean(data.envPasscodeConfigured),
        });
      })
      .catch(() => {
        setAuthStatus({ loading: false, needsBootstrap: false, envPasscodeConfigured: false });
      });
  }, []);

  const userPermissions = currentUser?.permissions || [];
  const canViewOnboardings =
    hasPermission(userPermissions, 'onboardings.view_all') ||
    hasPermission(userPermissions, 'onboardings.view_assigned');

  const loadDashboard = useCallback(async () => {
    if (!authToken || !canViewOnboardings) return;
    setLoadingData(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (statusFilter !== 'all' && statusFilter !== 'group_waiting_client' && statusFilter !== 'group_in_review' && statusFilter !== 'group_finished') {
        params.set('status', statusFilter);
      }
      if (assignedFilter !== 'all') params.set('assignedTo', assignedFilter);
      if (dateFrom) params.set('from', dateFrom);
      if (dateTo) params.set('to', dateTo);

      const res = await fetch(`/api/admin/onboardings?${params.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setAuthToken('');
        setCurrentUser(null);
        setAuthStep('credentials');
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      setItems(json.items || []);
      setTotalCount(json.metrics?.total || 0);
      if (json.metrics?.byStatus) setStatusCounts(json.metrics.byStatus);
      setInternalUsers(json.internalUsers || []);
    } finally {
      setLoadingData(false);
    }
  }, [authToken, canViewOnboardings, searchQuery, statusFilter, assignedFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (authToken) {
      void loadDashboard();
    }
  }, [authToken, loadDashboard]);

  const loadSettings = useCallback(async () => {
    if (!authToken) return;
    const canFlows = hasPermission(userPermissions, 'flows.configure');
    const canPolicies = hasPermission(userPermissions, 'policies.configure') || hasPermission(userPermissions, 'governance.view');
    if (canFlows) {
      const res = await fetch('/api/admin/settings', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) setSettings(await res.json());
    } else if (canPolicies) {
      setSettingsTab('legal');
    }
    if (canPolicies) {
      const legalRes = await fetch('/api/admin/legal/config', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (legalRes.ok) {
        const lJson = await legalRes.json();
        if (lJson.legalConfig) setLegalConfig(lJson.legalConfig);
        if (lJson.securityPolicy) setSecurityPolicy(lJson.securityPolicy);
      }
    }
  }, [authToken, userPermissions]);

  useEffect(() => {
    if (authToken && activeNav === 'settings') {
      void loadSettings();
    }
  }, [authToken, activeNav, loadSettings]);

  const initiateMfaEnrollment = async (challengeToken: string) => {
    const setupRes = await fetch('/api/auth/mfa/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mfaChallengeToken: challengeToken }),
    });
    const setupJson = await setupRes.json();
    if (!setupRes.ok) {
      setAuthError(setupJson.error || 'Não foi possível iniciar a configuração do MFA.');
      return;
    }
    setMfaChallengeToken(challengeToken);
    setMfaQrUrl(setupJson.qrCodeDataUrl);
    setMfaSecret(setupJson.secret);
    setMfaSetupToken(setupJson.mfaSetupToken);
    setMfaCode('');
    setAuthStep('mfa_enroll');
  };

  const applyAuthenticatedUser = (token: string, user: InternalUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    setAuthStep('credentials');
    setAuthError('');
    setLoginPassword('');
    setLoginPasscode('');
    setMfaCode('');
    const userCanViewOnboardings =
      hasPermission(user.permissions, 'onboardings.view_all') ||
      hasPermission(user.permissions, 'onboardings.view_assigned');
    if (!userCanViewOnboardings && hasPermission(user.permissions, 'governance.view')) {
      setActiveNav('governance');
    } else {
      setActiveNav('overview');
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: loginName, email: loginEmail, password: loginPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Erro ao criar Superadministrador inicial.');
        return;
      }
      setAuthStatus((s) => ({ ...s, needsBootstrap: false }));
      if (json.mfaEnrollmentRequired && json.mfaChallengeToken) {
        await initiateMfaEnrollment(json.mfaChallengeToken);
        return;
      }
      applyAuthenticatedUser(json.token, json.user as InternalUser);
    } catch {
      setAuthError('Falha de comunicação com o servidor.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          authStatus.envPasscodeConfigured && loginPasscode
            ? { passcode: loginPasscode, name: loginName, email: loginEmail }
            : { email: loginEmail, password: loginPassword },
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Credenciais inválidas.');
        return;
      }
      if (json.mfaRequired && json.mfaChallengeToken) {
        setMfaChallengeToken(json.mfaChallengeToken);
        setMfaCode('');
        setAuthStep('mfa_verify');
        return;
      }
      if (json.mfaEnrollmentRequired && json.mfaChallengeToken) {
        await initiateMfaEnrollment(json.mfaChallengeToken);
        return;
      }
      applyAuthenticatedUser(json.token, json.user as InternalUser);
    } catch {
      setAuthError('Falha de comunicação com o servidor.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mfaChallengeToken, code: mfaCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Código MFA inválido.');
        return;
      }
      applyAuthenticatedUser(json.token, json.user as InternalUser);
    } catch {
      setAuthError('Falha de comunicação ao validar MFA.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleMfaEnrollConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/mfa/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mfaChallengeToken, mfaSetupToken, code: mfaCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Código inválido para ativação do MFA.');
        return;
      }
      if (Array.isArray(json.recoveryCodes) && json.recoveryCodes.length > 0 && json.token && json.user) {
        setRecoveryCodes(json.recoveryCodes);
        setPendingToken(json.token);
        setPendingUser(json.user as InternalUser);
        setAuthStep('mfa_recovery');
        return;
      }
      if (json.token && json.user) {
        applyAuthenticatedUser(json.token, json.user as InternalUser);
      }
    } catch {
      setAuthError('Falha de comunicação ao ativar MFA.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
    } finally {
      setAuthToken('');
      setCurrentUser(null);
      setAuthStep('credentials');
      setSelectedOnboardingId(null);
      setMobileMenuOpen(false);
    }
  };

  const handleCreateOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewError('');
    setCreating(true);
    try {
      const res = await fetch('/api/admin/onboardings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          clientName: newClientName,
          clientTradeName: newTradeName,
          cnpj: newCnpj,
          contactName: newContactName,
          contactEmail: newContactEmail,
          assignedToId: newAssignedToId,
          expiresInDays: Number(newExpiresDays || 30),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNewError(json.error || 'Erro ao gerar link de onboarding.');
        return;
      }
      setCreatedResult({
        id: json.id,
        publicToken: json.publicToken,
        clientName: json.clientName,
      });
      setNewClientName('');
      setNewTradeName('');
      setNewCnpj('');
      setNewContactName('');
      setNewContactEmail('');
      setNewStep(1);
      await loadDashboard();
    } catch {
      setNewError('Erro de conexão ao criar onboarding.');
    } finally {
      setCreating(false);
    }
  };

  const applyTermFormatting = (kind: 'bold' | 'italic' | 'underline' | 'ul' | 'ol' | 'link') => {
    if (!settings) return;
    const el = termBodyRef.current;
    const current = settings.body;
    const start = el ? el.selectionStart : current.length;
    const end = el ? el.selectionEnd : current.length;
    const selected = current.slice(start, end);
    let insertion = '';
    if (kind === 'bold') insertion = `**${selected || 'texto em destaque'}**`;
    else if (kind === 'italic') insertion = `*${selected || 'texto em itálico'}*`;
    else if (kind === 'underline') insertion = `<u>${selected || 'texto sublinhado'}</u>`;
    else if (kind === 'ul') insertion = `\n- ${selected || 'Item da lista'}`;
    else if (kind === 'ol') insertion = `\n1. ${selected || 'Item numerado'}`;
    else if (kind === 'link') insertion = `[${selected || 'texto do link'}](https://)`;

    const nextBody = current.slice(0, start) + insertion + current.slice(end);
    setSettings({ ...settings, body: nextBody });
    setTimeout(() => {
      if (termBodyRef.current) {
        termBodyRef.current.focus();
        const cursor = start + insertion.length;
        termBodyRef.current.setSelectionRange(cursor, cursor);
      }
    }, 0);
  };

  const handleCopyRowLink = async (id: string, publicToken: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/portal/${publicToken}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSettingsSavedMsg('');
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(settings),
    });
    const json = await res.json();
    if (!res.ok) {
      setSettingsSavedMsg(json.error || 'Erro ao salvar configurações.');
      return;
    }
    setSettings(json);
    setSettingsSavedMsg('Termo de Ciência e retenção base atualizados.');
  };

  const handleSaveLegalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setLegalSavedMsg('');
    const res = await fetch('/api/admin/legal/config', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ legalConfig, securityPolicy }),
    });
    const json = await res.json();
    if (!res.ok) {
      setLegalSavedMsg(json.error || 'Erro ao salvar parâmetros institucionais.');
      return;
    }
    if (json.legalConfig) setLegalConfig(json.legalConfig);
    if (json.securityPolicy) setSecurityPolicy(json.securityPolicy);
    setLegalSavedMsg('Dados do Controlador, DPO, políticas e parâmetros de segurança atualizados.');
  };

  const handleAddSupplier = () => {
    if (!newSupplierName.trim() || !newSupplierPurpose.trim()) return;
    const item: SupplierProcessorInfo = {
      name: newSupplierName.trim(),
      purpose: newSupplierPurpose.trim(),
      location: newSupplierLocation.trim(),
      internationalTransfer: newSupplierIntl,
    };
    setLegalConfig((prev) => ({ ...prev, suppliers: [...prev.suppliers, item] }));
    setNewSupplierName('');
    setNewSupplierPurpose('');
    setNewSupplierLocation('');
    setNewSupplierIntl(false);
  };

  const handleRemoveSupplier = (idx: number) => {
    setLegalConfig((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((_, i) => i !== idx),
    }));
  };

  const handleStartSelfMfa = async () => {
    setSelfMfaErr('');
    setSelfMfaMsg('');
    const res = await fetch('/api/auth/mfa/setup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
    });
    const json = await res.json();
    if (!res.ok) {
      setSelfMfaErr(json.error || 'Erro ao iniciar configuração MFA.');
      return;
    }
    setSelfMfaQr(json.qrCodeDataUrl);
    setSelfMfaSecret(json.secret);
    setSelfMfaSetupToken(json.mfaSetupToken);
    setSelfMfaCode('');
  };

  const handleConfirmSelfMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setSelfMfaErr('');
    setSelfMfaMsg('');
    const res = await fetch('/api/auth/mfa/confirm', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ mfaSetupToken: selfMfaSetupToken, code: selfMfaCode }),
    });
    const json = await res.json();
    if (!res.ok) {
      setSelfMfaErr(json.error || 'Código inválido.');
      return;
    }
    setCurrentUser((prev) => (prev ? { ...prev, mfaEnabled: true } : prev));
    setSelfMfaQr('');
    setSelfMfaSecret('');
    setSelfMfaSetupToken('');
    setSelfMfaCode('');
    setSelfMfaRecovery(json.recoveryCodes || []);
    setSelfMfaMsg('MFA ativado com sucesso. Guarde os códigos de recuperação em local seguro.');
  };

  const handleDisableSelfMfa = async () => {
    setSelfMfaErr('');
    setSelfMfaMsg('');
    const res = await fetch('/api/auth/mfa/disable', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ password: selfMfaPassword }),
    });
    const json = await res.json();
    setConfirmDisableMfa(false);
    if (!res.ok) {
      setSelfMfaErr(json.error || 'Não foi possível desativar o MFA.');
      return;
    }
    setCurrentUser((prev) => (prev ? { ...prev, mfaEnabled: false } : prev));
    setSelfMfaPassword('');
    setSelfMfaMsg('MFA desativado para sua conta.');
  };

  const displayedItems = useMemo(() => {
    if (statusFilter === 'group_waiting_client') {
      return items.filter(
        (i) => i.status === 'link_gerado' || i.status === 'aguardando_preenchimento' || i.status === 'em_preenchimento',
      );
    }
    if (statusFilter === 'group_in_review') {
      return items.filter(
        (i) => i.status === 'enviado_pelo_cliente' || i.status === 'em_analise_interna' || i.status === 'aguardando_complementacao',
      );
    }
    if (statusFilter === 'group_finished') {
      return items.filter((i) => i.status === 'aprovado' || i.status === 'concluido');
    }
    return items;
  }, [items, statusFilter]);

  // UNAUTHENTICATED SCREEN (BOOTSTRAP, LOGIN, MFA) — FULL-SCREEN 35% / 65% SPLIT (NO SCROLL)
  if (!authToken || !currentUser) {
    const authHeading =
      authStep === 'mfa_verify'
        ? 'Verificação em duas etapas'
        : authStep === 'mfa_enroll'
          ? 'Configuração obrigatória de MFA'
          : authStep === 'mfa_recovery'
            ? 'Códigos de recuperação MFA'
            : authStatus.needsBootstrap
              ? 'Configurar primeiro Superadministrador'
              : 'Acessar painel interno';

    const authSubtitle =
      authStep === 'mfa_verify'
        ? 'Informe o código de 6 dígitos do autenticador ou um código de recuperação.'
        : authStep === 'mfa_enroll'
          ? 'Leia o QR Code e confirme o código do aplicativo autenticador.'
          : authStep === 'mfa_recovery'
            ? 'Guarde estes códigos em local seguro para recuperar o acesso.'
            : authStatus.needsBootstrap
              ? 'Crie a conta inicial para gerenciar o Onboard360.'
              : 'Área restrita à equipe interna.';

    return (
      <div className="min-h-screen md:h-screen md:overflow-hidden w-full grid grid-cols-1 md:grid-cols-[44%_56%] lg:grid-cols-[36%_64%] bg-[#F7F5F0] dark:bg-[#0E1624] text-[#30343B] dark:text-[#FFFFFF]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5 focus:rounded-[8px] focus:bg-[#00A88F] focus:text-white focus:text-xs focus:font-medium"
        >
          Pular para o conteúdo principal
        </a>

        {/* Left Panel (36% desktop) — Warm Cream + Form, fits viewport without scroll */}
        <section className="flex flex-col justify-between min-h-screen md:min-h-0 md:h-full px-6 sm:px-9 xl:px-12 py-5 bg-[#F7F5F0] dark:bg-[#0E1624] md:border-r md:border-[#D4DFDA] dark:md:border-[#273957] overflow-y-auto md:overflow-hidden">
          <div className="flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 -ml-2.5 rounded-[8px] text-xs font-medium text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-[#FFFFFF] hover:bg-[#EBF2EF] dark:hover:bg-[#17243B] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Portal Inicial
            </button>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 flex flex-col justify-center py-4 focus:outline-none"
          >
            <div className="w-full max-w-[352px] mx-auto space-y-5">
              <div className="space-y-3.5">
                <div className="flex justify-center md:justify-start">
                  <BrandLogo size="lg" title="Ir para o início do Onboard360" onClick={() => onNavigate('/')} />
                </div>

                <div className="space-y-1 text-center md:text-left">
                  <h1 className="font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.03em] leading-[1.18] text-[#30343B] dark:text-[#FFFFFF]">
                    {authHeading}
                  </h1>
                  <p className="text-[13px] text-[#5C646C] dark:text-[#A4B5C7] leading-snug">
                    {authSubtitle}
                  </p>
                </div>
              </div>

              {authStatus.loading ? (
                <div className="py-4 space-y-3" aria-busy="true">
                  <div className="h-9 rounded-[8px] bg-[#E2EAE6] dark:bg-[#1F304D] animate-pulse" />
                  <div className="h-9 rounded-[8px] bg-[#E2EAE6] dark:bg-[#1F304D] animate-pulse" />
                  <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">Verificando estado de autenticação...</p>
                </div>
              ) : authStep === 'mfa_verify' ? (
                <form onSubmit={handleMfaVerify} className="space-y-3.5">
                  <FormField label="Código TOTP (6 dígitos) ou código de recuperação" required htmlFor="login-mfa-code">
                    <input
                      id="login-mfa-code"
                      type="text"
                      required
                      autoFocus
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="000000"
                      className="ic-input font-mono tracking-[0.14em]"
                    />
                  </FormField>
                  {authError && <Alert tone="danger">{authError}</Alert>}
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep('credentials');
                        setAuthError('');
                        setShowPassword(false);
                      }}
                      className="h-9 px-4 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                    >
                      Voltar
                    </button>
                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="flex-1 h-9 rounded-[8px] text-[13px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {authSubmitting ? 'Validando...' : 'Confirmar acesso'}
                    </button>
                  </div>
                </form>
              ) : authStep === 'mfa_enroll' ? (
                <form onSubmit={handleMfaEnrollConfirm} className="space-y-3.5">
                  {mfaQrUrl && (
                    <div className="p-3 rounded-[12px] bg-[#FFFFFF] border border-[#D4DFDA] flex flex-col items-center gap-2">
                      <img src={mfaQrUrl} alt="QR Code para aplicativo autenticador TOTP" className="w-36 h-36" />
                      <p className="text-[11px] text-[#5C646C] font-mono text-center break-all">
                        Chave manual: <strong className="text-[#30343B]">{mfaSecret}</strong>
                      </p>
                    </div>
                  )}
                  <FormField label="Código de 6 dígitos gerado pelo aplicativo" required htmlFor="enroll-mfa-code">
                    <input
                      id="enroll-mfa-code"
                      type="text"
                      required
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="000000"
                      className="ic-input font-mono tracking-[0.14em]"
                    />
                  </FormField>
                  {authError && <Alert tone="danger">{authError}</Alert>}
                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full h-9 rounded-[8px] text-[13px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {authSubmitting ? 'Validando...' : 'Ativar MFA e gerar códigos'}
                  </button>
                </form>
              ) : authStep === 'mfa_recovery' ? (
                <div className="space-y-3.5">
                  <div className="p-3 rounded-[12px] bg-[#EBF2EF] dark:bg-[#17243B] border border-[#D4DFDA] dark:border-[#273957] grid grid-cols-2 gap-2 font-mono text-xs">
                    {recoveryCodes.map((rc) => (
                      <div
                        key={rc}
                        className="py-1.5 px-2 rounded-[8px] bg-[#FFFFFF] dark:bg-[#0E1624] border border-[#D4DFDA] dark:border-[#273957] text-center font-medium text-[#30343B] dark:text-[#FFFFFF]"
                      >
                        {rc}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingToken && pendingUser) {
                        applyAuthenticatedUser(pendingToken, pendingUser);
                        setPendingToken('');
                        setPendingUser(null);
                        setRecoveryCodes([]);
                      }
                    }}
                    className="w-full h-9 rounded-[8px] text-[13px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer"
                  >
                    Armazenei os códigos, entrar no painel
                  </button>
                </div>
              ) : authStatus.needsBootstrap ? (
                <form onSubmit={handleBootstrap} className="space-y-3.5">
                  <FormField label="Nome completo" required htmlFor="bootstrap-name">
                    <input
                      id="bootstrap-name"
                      type="text"
                      required
                      value={loginName}
                      onChange={(e) => setLoginName(e.target.value)}
                      placeholder="Seu nome"
                      className="ic-input"
                    />
                  </FormField>
                  <FormField label="E-mail corporativo" required htmlFor="bootstrap-email">
                    <input
                      id="bootstrap-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nome@empresa.com.br"
                      className="ic-input"
                    />
                  </FormField>
                  <FormField
                    label="Senha inicial"
                    required
                    htmlFor="bootstrap-password"
                    hint="Mín. 10 caracteres (maiúscula, minúscula e número)."
                  >
                    <div className="relative">
                      <input
                        id="bootstrap-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={10}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••••"
                        className="ic-input pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[6px] text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </FormField>
                  {authError && <Alert tone="danger">{authError}</Alert>}
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="w-full h-10 rounded-[8px] text-[13px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {authSubmitting ? 'Salvando...' : 'Criar Superadministrador'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <FormField
                    label="E-mail corporativo"
                    required={!authStatus.envPasscodeConfigured}
                    htmlFor="login-email"
                  >
                    <input
                      id="login-email"
                      type="email"
                      required={!authStatus.envPasscodeConfigured}
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="equipe@empresa.com.br"
                      className="ic-input"
                    />
                  </FormField>
                  {authStatus.envPasscodeConfigured ? (
                    <FormField label="Senha ou código de acesso" htmlFor="login-passcode">
                      <div className="relative">
                        <input
                          id="login-passcode"
                          type={showPassword ? 'text' : 'password'}
                          value={loginPasscode || loginPassword}
                          onChange={(e) => {
                            setLoginPasscode(e.target.value);
                            setLoginPassword(e.target.value);
                          }}
                          placeholder="••••••••"
                          className="ic-input pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[6px] text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] transition-colors cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </FormField>
                  ) : (
                    <FormField label="Senha" required htmlFor="login-password">
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="ic-input pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[6px] text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#00A88F] dark:hover:text-[#23C9AF] transition-colors cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </FormField>
                  )}
                  {authError && <Alert tone="danger">{authError}</Alert>}
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={authSubmitting}
                      className="w-full h-10 rounded-[8px] text-[13px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] disabled:opacity-55 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {authSubmitting ? 'Autenticando...' : 'Entrar no painel'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </main>

          <footer className="flex items-center justify-between gap-3 pt-2 text-[11px] text-[#7E868C] dark:text-[#758AA1] shrink-0">
            <span>Onboard360</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/privacidade')}
                className="hover:text-[#365FD6] dark:hover:text-[#6E92F2] transition-colors cursor-pointer"
              >
                Privacidade
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/termos')}
                className="hover:text-[#365FD6] dark:hover:text-[#6E92F2] transition-colors cursor-pointer"
              >
                Termos
              </button>
            </div>
          </footer>
        </section>

        {/* Right Panel (64% desktop) — Clean Editorial Panel with Rotating 360 Cycle Arrows */}
        <aside
          aria-hidden="true"
          className="hidden md:flex relative h-full overflow-hidden bg-[#17243B] dark:bg-[#101A2C] flex-col justify-between p-10 lg:p-14"
        >
          {/* Subtle architectural hairline grid (flat, understated) */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #DCE9E4 1px, transparent 1px), linear-gradient(to bottom, #DCE9E4 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />

          {/* Top quiet label */}
          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#23C9AF]/25 bg-[#0E3333]/65 text-[11px] font-medium text-[#DCE9E4]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00A88F]" />
              Ciclo contínuo de onboarding
            </span>
            <span className="font-mono text-[11px] text-[#758AA1] tabular-nums">v1.0</span>
          </div>

          {/* Center Animated Brand Emblem + Headline */}
          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-10 max-w-2xl mx-auto w-full my-auto py-4">
            <div className="shrink-0 relative w-48 h-48 lg:w-56 lg:h-56 flex items-center justify-center">
              {/* Rotating outer track (circular indicator) */}
              <svg
                viewBox="0 0 220 220"
                fill="none"
                className="absolute inset-0 w-full h-full ic-orbit-dashed"
              >
                <circle
                  cx="110"
                  cy="110"
                  r="102"
                  stroke="#6E92F2"
                  strokeOpacity="0.22"
                  strokeWidth="1"
                  strokeDasharray="6 8"
                />
              </svg>

              {/* Main rotating 360 arrows around stationary upright 360 */}
              <svg
                viewBox="0 0 200 200"
                fill="none"
                className="w-40 h-40 lg:w-48 lg:h-48"
                xmlns="http://www.w3.org/2000/svg"
              >
                <g className="o360-spin-slow" style={{ transformOrigin: '100px 100px' }}>
                  {/* Primary sweeping cycle arrow — Jade vibrante */}
                  <path
                    d="M150 132A60 60 0 1 1 132 49"
                    stroke="#00A88F"
                    strokeWidth="11"
                    strokeLinecap="round"
                  />
                  <path
                    d="M124 33L151 50L121 63Z"
                    fill="#00A88F"
                  />
                  {/* Counter arc tail */}
                  <path
                    d="M159 102A60 60 0 0 1 142 141"
                    stroke="#23C9AF"
                    strokeOpacity="0.4"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </g>

                {/* Rising progress arrow — Electric Blue contrast */}
                <g className="o360-arrow-lift">
                  <path
                    d="M96 146C124 144 144 123 147 93L148 84"
                    stroke="#365FD6"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  <path
                    d="M131 89L149 62L164 91Z"
                    fill="#6E92F2"
                  />
                </g>

                {/* Upright centered 360 */}
                <text
                  x="96"
                  y="112"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontFamily="Poppins, system-ui, sans-serif"
                  fontSize="38"
                  fontWeight="700"
                  letterSpacing="-1.4"
                >
                  360
                </text>
              </svg>
            </div>

            <div className="space-y-3.5 text-center lg:text-left max-w-sm">
              <h2 className="font-display text-[30px] lg:text-[36px] font-semibold tracking-[-0.03em] leading-[1.12] text-[#FFFFFF]">
                Gestão completa
                <br />
                do <span className="text-[#23C9AF]">onboarding</span>
              </h2>
              <div className="w-12 h-px bg-[#00A88F]/60 mx-auto lg:mx-0" />
              <p className="text-[14px] text-[#B5C5D6] leading-relaxed">
                Mais controle, segurança e eficiência em um só lugar.
              </p>
            </div>
          </div>

          {/* Bottom structured horizontal stages strip (circular indicators) */}
          <div className="relative z-10 border-t border-white/10 pt-5 flex items-center justify-between gap-2 text-[11px] text-[#A4B5C7]">
            {[
              { n: '1', label: 'Cadastro' },
              { n: '2', label: 'Equipe' },
              { n: '3', label: 'Ambiente' },
              { n: '4', label: 'Documentos' },
              { n: '5', label: 'Aceite' },
            ].map((stage, idx) => (
              <div key={stage.n} className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[10px] font-mono font-semibold shrink-0 ${
                    idx === 0
                      ? 'bg-[#00A88F] text-white'
                      : 'border border-white/18 text-[#B5C5D6]'
                  }`}
                >
                  {stage.n}
                </span>
                <span className="hidden lg:inline truncate">{stage.label}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    );
  }

  // AUTHENTICATED ADMIN WORKSPACE
  const navItems: SidebarNavItem<AdminNavId>[] = [
    ...(canViewOnboardings
      ? [
          {
            id: 'overview' as const,
            group: 'Operação',
            label: 'Dashboard e registros',
            icon: LayoutDashboard,
            badgeCount: totalCount,
          },
        ]
      : []),
    ...(hasPermission(userPermissions, 'onboardings.create')
      ? [{ id: 'new' as const, group: 'Operação', label: 'Novo onboarding', icon: Plus }]
      : []),
    ...(hasPermission(userPermissions, 'governance.view')
      ? [{ id: 'governance' as const, group: 'Governança', label: 'Governança e indicadores', icon: Activity }]
      : []),
    ...(hasPermission(userPermissions, 'audit.view')
      ? [{ id: 'audit' as const, group: 'Governança', label: 'Auditoria e logs', icon: History }]
      : []),
    ...(hasPermission(userPermissions, 'flows.configure') || hasPermission(userPermissions, 'policies.configure')
      ? [{ id: 'settings' as const, group: 'Governança', label: 'Termos e políticas', icon: Settings }]
      : []),
    ...(hasPermission(userPermissions, 'users.view')
      ? [{ id: 'users' as const, group: 'Governança', label: 'Usuários e permissões', icon: Users }]
      : []),
    ...(currentUser.id !== 'env-admin'
      ? [{ id: 'security' as const, group: 'Conta', label: 'Minha segurança (MFA)', icon: KeyRound }]
      : []),
  ];

  const activeItemMeta = navItems.find((n) => n.id === activeNav);

  const handleAuthenticatedBrandClick = () => {
    const targetView: AdminNavId = canViewOnboardings
      ? 'overview'
      : navItems[0]?.id || activeNav;
    setActiveNav(targetView);
    setSelectedOnboardingId(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const topbarBreadcrumbs: BreadcrumbItem[] = [
    { label: 'Onboard360', onClick: handleAuthenticatedBrandClick },
    ...(activeItemMeta ? [{ label: activeItemMeta.label }] : [{ label: 'Painel' }]),
  ];

  const waitingClientCount =
    statusCounts.link_gerado + statusCounts.aguardando_preenchimento + statusCounts.em_preenchimento;
  const inReviewCount =
    statusCounts.enviado_pelo_cliente + statusCounts.em_analise_interna + statusCounts.aguardando_complementacao;
  const finishedCount = statusCounts.aprovado + statusCounts.concluido;

  const pendingAlerts = canViewOnboardings
    ? [
        ...(statusCounts.enviado_pelo_cliente > 0
          ? [
              {
                label: 'Onboardings enviados aguardando análise',
                count: statusCounts.enviado_pelo_cliente,
                filter: 'enviado_pelo_cliente' as const,
              },
            ]
          : []),
        ...(statusCounts.aguardando_complementacao > 0
          ? [
              {
                label: 'Cadastros aguardando complementação',
                count: statusCounts.aguardando_complementacao,
                filter: 'aguardando_complementacao' as const,
              },
            ]
          : []),
      ]
    : [];
  const totalAlertCount = pendingAlerts.reduce((acc, a) => acc + a.count, 0);

  const onboardingColumns: DataTableColumn<OnboardingListItem>[] = [
    {
      key: 'clientName',
      header: 'Cliente',
      sortValue: (r) => r.clientName,
      render: (r) => (
        <div className="min-w-[200px] flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-[8px] bg-[#E5F2EE] dark:bg-[#0D2B27] border border-[#C6E5DB] dark:border-[#1B574E] text-[#006E5E] dark:text-[#4ADBC3] inline-flex items-center justify-center shrink-0"
          >
            <Building2 className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-[#17243B] dark:text-[#FFFFFF] truncate">{r.clientName}</p>
            {r.clientTradeName && (
              <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7] truncate">{r.clientTradeName}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'cnpj',
      header: 'CNPJ',
      sortValue: (r) => r.cnpj || '',
      render: (r) => (
        <span className="font-mono text-xs tabular-nums text-[#5C646C] dark:text-[#A4B5C7] whitespace-nowrap">
          {r.cnpj || 'Não informado'}
        </span>
      ),
    },
    {
      key: 'contactName',
      header: 'Contato principal',
      sortValue: (r) => r.contactName || '',
      render: (r) => (
        <div>
          <p className="text-[#30343B] dark:text-[#E6EEF5]">{r.contactName || 'Não informado'}</p>
          {r.contactEmail && (
            <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">{r.contactEmail}</p>
          )}
        </div>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Envio',
      sortValue: (r) => (r.submittedAt ? new Date(r.submittedAt).getTime() : 0),
      render: (r) => (
        <span className="font-mono text-xs tabular-nums text-[#5C646C] dark:text-[#A4B5C7] whitespace-nowrap">
          {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString('pt-BR') : 'Pendente'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => ONBOARDING_STATUS_META[r.status].label,
      render: (r) => <StatusIndicator status={r.status} />,
    },
    {
      key: 'updatedAt',
      header: 'Atualização',
      sortValue: (r) => new Date(r.updatedAt).getTime(),
      render: (r) => (
        <span className="font-mono text-xs tabular-nums text-[#5C646C] dark:text-[#A4B5C7] whitespace-nowrap">
          {new Date(r.updatedAt).toLocaleDateString('pt-BR')}
        </span>
      ),
    },
    {
      key: 'assignedToName',
      header: 'Responsável',
      sortValue: (r) => r.assignedToName || '',
      render: (r) => {
        if (!r.assignedToName) {
          return <span className="text-[#7E868C] dark:text-[#758AA1] whitespace-nowrap">Não atribuído</span>;
        }
        const toneSeed = r.assignedToName.charCodeAt(0) % 3;
        const avatarTone = toneSeed === 0 ? 'violet' : toneSeed === 1 ? 'lavender' : 'blue';
        return (
          <div className="inline-flex items-center gap-2 whitespace-nowrap">
            <InitialsAvatar name={r.assignedToName} tone={avatarTone} size="sm" />
            <span className="text-[#30343B] dark:text-[#E6EEF5]">{r.assignedToName}</span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
          <Tooltip content={copiedId === r.id ? 'Link copiado' : 'Copiar link do cliente'}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleCopyRowLink(r.id, r.publicToken);
              }}
              aria-label={`Copiar link do cliente ${r.clientName}`}
              className="h-7.5 w-7.5 inline-flex items-center justify-center rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#4B5F66] dark:text-[#A4B5C7] hover:text-[#006E5E] dark:hover:text-[#34D1B8] hover:border-[#00A88F] dark:hover:border-[#34D1B8] hover:bg-[#E5F2EE] dark:hover:bg-[#0D2B27] transition-colors cursor-pointer"
            >
              {copiedId === r.id ? (
                <Check className="w-3.5 h-3.5 text-[#008773] dark:text-[#34D1B8]" strokeWidth={2.1} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
              )}
            </button>
          </Tooltip>
          <button
            type="button"
            onClick={() => setSelectedOnboardingId(r.id)}
            className="h-7.5 inline-flex items-center gap-1.5 px-2.5 rounded-[8px] text-xs font-semibold border border-[#BDD9D0] dark:border-[#1B574E] text-[#006E5E] dark:text-[#4ADBC3] bg-[#E5F2EE] dark:bg-[#0D2B27] hover:bg-[#D3EADF] dark:hover:bg-[#123B35] hover:border-[#00A88F] dark:hover:border-[#34D1B8] transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
            Detalhes
          </button>
        </div>
      ),
    },
  ];

  const hasOverviewFilters = Boolean(searchQuery || statusFilter !== 'all' || assignedFilter !== 'all' || dateFrom || dateTo);

  const resetOverviewFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setAssignedFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="min-h-screen flex bg-[#F7F5F0] dark:bg-[#0E1624] text-[#30343B] dark:text-[#FFFFFF] transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 py-1.5 focus:rounded-[6px] focus:bg-[#00A88F] focus:text-white focus:text-xs focus:font-medium"
      >
        Pular para o conteúdo principal
      </a>

      <Sidebar
        items={navItems}
        activeId={activeNav}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onSelect={setActiveNav}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogoClick={handleAuthenticatedBrandClick}
        userSummary={{
          name: currentUser.name,
          email: currentUser.email,
          roleLabel: ROLE_META[currentUser.role]?.label || currentUser.role,
        }}
        onLogout={() => void handleLogout()}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          breadcrumbs={topbarBreadcrumbs}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          rightSlot={
            <>
              {canViewOnboardings && (
                <Dropdown
                  open={notificationsOpen}
                  onToggle={() => setNotificationsOpen((v) => !v)}
                  onClose={() => setNotificationsOpen(false)}
                  trigger={
                    <button
                      type="button"
                      aria-label="Pendências de atenção imediata"
                      title="Pendências de atenção imediata"
                      className="relative inline-flex items-center justify-center w-8 h-8 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-[#FFFFFF] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                    >
                      <Bell className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      {totalAlertCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-[5px] bg-[#00A88F] text-white font-mono text-[10px] font-medium flex items-center justify-center">
                          {totalAlertCount}
                        </span>
                      )}
                    </button>
                  }
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between border-b border-[#E2EAE6] dark:border-[#203049] pb-2">
                      <span className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">Fila de atenção</span>
                      <span className="text-[11px] font-medium text-[#5C646C] dark:text-[#A4B5C7] tabular-nums">
                        {totalAlertCount} pendente(s)
                      </span>
                    </div>
                    {pendingAlerts.length === 0 ? (
                      <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7] py-2">
                        Nenhum envio aguardando triagem ou complementação no momento.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {pendingAlerts.map((item) => (
                          <button
                            key={item.filter}
                            type="button"
                            onClick={() => {
                              setActiveNav('overview');
                              setStatusFilter(item.filter);
                              setNotificationsOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-[6px] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                          >
                            <span className="text-[#5C646C] dark:text-[#A4B5C7]">{item.label}</span>
                            <span className="font-mono font-semibold text-[#00A88F] dark:text-[#23C9AF] tabular-nums">
                              {item.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </Dropdown>
              )}

              {hasPermission(userPermissions, 'onboardings.create') && (
                <button
                  type="button"
                  onClick={() => {
                    setNewStep(1);
                    setActiveNav('new');
                  }}
                  className="hidden sm:inline-flex h-9 items-center gap-1.5 px-3.5 rounded-[8px] text-[12.5px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  Novo onboarding
                </button>
              )}
            </>
          }
        />

        <main id="main-content" tabIndex={-1} className="flex-1 px-4 sm:px-6 lg:px-8 py-5 max-w-[1380px] w-full mx-auto space-y-6 focus:outline-none">
          {/* OVERVIEW VIEW */}
          {activeNav === 'overview' && canViewOnboardings && (
            <div className="space-y-6">
              <ModuleBanner
                eyebrow="Dashboard e registros"
                title="Gestão de onboardings"
                description="Acompanhe preenchimento, análise técnica e formalização dos clientes."
                tagline="Visão clara de cada etapa ativa."
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowStageBreakdown((v) => !v)}
                      className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-[8px] text-[12.5px] font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4 text-[#00A88F] dark:text-[#34D1B8]" strokeWidth={1.75} aria-hidden="true" />
                      {showStageBreakdown ? 'Ocultar gráficos' : 'Distribuição por etapa'}
                    </button>
                    {hasPermission(userPermissions, 'onboardings.create') && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewStep(1);
                          setActiveNav('new');
                        }}
                        className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-[8px] text-[12.5px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        Novo onboarding
                      </button>
                    )}
                  </div>
                }
              />

              {/* 4 Balanced KPI Indicators */}
              <section aria-label="Indicadores de onboarding" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <MiniMetricCard
                  label="Total de onboardings"
                  value={totalCount}
                  hint="Registros ativos e históricos"
                  icon={Layers}
                  tone="jade"
                  active={statusFilter === 'all'}
                  onClick={() => setStatusFilter('all')}
                />
                <MiniMetricCard
                  label="Aguardando cliente"
                  value={waitingClientCount}
                  hint={`${statusCounts.em_preenchimento} em preenchimento`}
                  icon={Clock}
                  tone="blue"
                  active={statusFilter === 'group_waiting_client'}
                  onClick={() =>
                    setStatusFilter(statusFilter === 'group_waiting_client' ? 'all' : 'group_waiting_client')
                  }
                />
                <MiniMetricCard
                  label="Em análise / triagem"
                  value={inReviewCount}
                  hint={`${statusCounts.aguardando_complementacao} com pendências`}
                  icon={Search}
                  tone="slate"
                  active={statusFilter === 'group_in_review'}
                  onClick={() =>
                    setStatusFilter(statusFilter === 'group_in_review' ? 'all' : 'group_in_review')
                  }
                />
                <MiniMetricCard
                  label="Aprovados e concluídos"
                  value={finishedCount}
                  hint={`${statusCounts.concluido} concluído(s)`}
                  icon={CheckCircle2}
                  tone="teal"
                  active={statusFilter === 'group_finished'}
                  onClick={() =>
                    setStatusFilter(statusFilter === 'group_finished' ? 'all' : 'group_finished')
                  }
                />
              </section>

              {/* Responsive Stage Distribution & Composition Donut */}
              {showStageBreakdown && (
                <DashboardCharts
                  statusCounts={statusCounts}
                  totalCount={totalCount}
                  waitingClientCount={waitingClientCount}
                  inReviewCount={inReviewCount}
                  finishedCount={finishedCount}
                  statusFilter={statusFilter}
                  onSelectFilter={(nextFilter) => setStatusFilter(nextFilter as typeof statusFilter)}
                />
              )}

              {/* Filters & DataTable */}
              <section className="ic-surface overflow-hidden">
                <FilterBar
                  hasActiveFilters={hasOverviewFilters}
                  onReset={resetOverviewFilters}
                  summaryText={`${displayedItems.length} registro(s) exibido(s)`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 w-full">
                    <SearchInput
                      value={searchQuery}
                      onChange={setSearchQuery}
                      placeholder="Buscar por cliente, CNPJ ou contato..."
                      ariaLabel="Buscar por cliente, CNPJ ou contato"
                      className="lg:col-span-2"
                    />
                    <Select
                      ariaLabel="Filtrar por status"
                      value={statusFilter}
                      onChange={setStatusFilter}
                      options={[
                        { value: 'all', label: 'Todos os status' },
                        { value: 'group_waiting_client', label: 'Grupo: Aguardando cliente' },
                        { value: 'group_in_review', label: 'Grupo: Em análise / triagem' },
                        { value: 'group_finished', label: 'Grupo: Aprovados e concluídos' },
                        ...ONBOARDING_STATUS_ORDER.map((st) => ({
                          value: st,
                          label: ONBOARDING_STATUS_META[st].label,
                        })),
                      ]}
                    />
                    <Select
                      ariaLabel="Filtrar por responsável interno"
                      value={assignedFilter}
                      onChange={setAssignedFilter}
                      options={[
                        { value: 'all', label: 'Todos os responsáveis' },
                        ...internalUsers.map((u) => ({ value: u.id, label: u.name })),
                      ]}
                    />
                    <div className="grid grid-cols-2 gap-2 lg:col-span-2">
                      <input
                        type="date"
                        aria-label="Data inicial"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="ic-input h-9 px-2.5 text-xs"
                      />
                      <input
                        type="date"
                        aria-label="Data final"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="ic-input h-9 px-2.5 text-xs"
                      />
                    </div>
                  </div>
                </FilterBar>

                <DataTable
                  rows={displayedItems}
                  columns={onboardingColumns}
                  rowKey={(r) => r.id}
                  loading={loadingData}
                  loadingLabel="Carregando onboardings..."
                  emptyIcon={LayoutDashboard}
                  emptyTitle="Nenhum onboarding encontrado"
                  emptyDescription={
                    hasOverviewFilters
                      ? 'Nenhum registro corresponde aos filtros atuais.'
                      : 'Crie o primeiro onboarding para gerar um link individual ao cliente.'
                  }
                  emptyAction={
                    hasOverviewFilters ? (
                      <button
                        type="button"
                        onClick={resetOverviewFilters}
                        className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
                      >
                        Limpar filtros
                      </button>
                    ) : hasPermission(userPermissions, 'onboardings.create') ? (
                      <button
                        type="button"
                        onClick={() => setActiveNav('new')}
                        className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                        Novo onboarding
                      </button>
                    ) : undefined
                  }
                  pageSize={10}
                  initialSortKey="updatedAt"
                  initialSortDir="desc"
                />
              </section>
            </div>
          )}

          {/* NEW ONBOARDING / 4-STEP INTERACTIVE WIZARD (exact approved mockup) */}
          {activeNav === 'new' && hasPermission(userPermissions, 'onboardings.create') && (
            <div className="space-y-6">
              <ModuleBanner
                eyebrow="Novo onboarding"
                title="Cadastre um novo cliente"
                description="Preencha as informações abaixo para iniciar o processo de onboarding."
                tagline="Conectando clientes, construindo parcerias."
              />

              <HorizontalStepper
                steps={[
                  {
                    id: 'company',
                    number: 1,
                    label: 'Dados da empresa',
                    status: newStep > 1 ? 'completed' : newStep === 1 ? 'current' : 'upcoming',
                    onClick: () => setNewStep(1),
                  },
                  {
                    id: 'contact',
                    number: 2,
                    label: 'Contato e responsáveis',
                    status: newStep > 2 ? 'completed' : newStep === 2 ? 'current' : 'upcoming',
                    onClick: () => {
                      if (!newClientName.trim()) {
                        setNewError('Informe a razão social ou nome do cliente antes de avançar.');
                        setNewStep(1);
                        return;
                      }
                      setNewError('');
                      setNewStep(2);
                    },
                  },
                  {
                    id: 'config',
                    number: 3,
                    label: 'Configuração',
                    status: newStep > 3 ? 'completed' : newStep === 3 ? 'current' : 'upcoming',
                    onClick: () => {
                      if (!newClientName.trim()) {
                        setNewError('Informe a razão social ou nome do cliente antes de avançar.');
                        setNewStep(1);
                        return;
                      }
                      setNewError('');
                      setNewStep(3);
                    },
                  },
                  {
                    id: 'review',
                    number: 4,
                    label: 'Revisão e geração',
                    status: newStep === 4 ? 'current' : 'upcoming',
                    onClick: () => {
                      if (!newClientName.trim()) {
                        setNewError('Informe a razão social ou nome do cliente antes de avançar.');
                        setNewStep(1);
                        return;
                      }
                      setNewError('');
                      setNewStep(4);
                    },
                  },
                ]}
              />

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-5 items-start">
                <form
                  onSubmit={(e) => {
                    if (newStep < 4) {
                      e.preventDefault();
                      if (newStep === 1 && !newClientName.trim()) {
                        setNewError('Informe a razão social ou nome do cliente.');
                        return;
                      }
                      setNewError('');
                      setNewStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : 4));
                      return;
                    }
                    void handleCreateOnboarding(e);
                  }}
                  className="ic-surface overflow-hidden"
                >
                  <div className="p-6 sm:p-7 space-y-6">
                    {newStep === 1 && (
                      <>
                        <SectionCardHeader
                          icon={Building2}
                          title="1. Dados da empresa"
                          subtitle="Informe as informações básicas da empresa ou cliente."
                          pillLabel="Etapa 1 de 4"
                        />
                        <div className="grid sm:grid-cols-2 gap-5">
                          <FormField label="Razão social / Cliente" required htmlFor="new-client-name">
                            <input
                              id="new-client-name"
                              type="text"
                              required
                              value={newClientName}
                              onChange={(e) => {
                                setNewClientName(e.target.value);
                                if (newError) setNewError('');
                              }}
                              placeholder="Digite a razão social"
                              className="ic-input h-10"
                            />
                          </FormField>
                          <FormField label="Nome fantasia" htmlFor="new-trade-name">
                            <input
                              id="new-trade-name"
                              type="text"
                              value={newTradeName}
                              onChange={(e) => setNewTradeName(e.target.value)}
                              placeholder="Digite o nome fantasia"
                              className="ic-input h-10"
                            />
                          </FormField>
                          <FormField label="CNPJ" htmlFor="new-cnpj" hint="Informe o CNPJ da empresa (opcional no pré-cadastro).">
                            <input
                              id="new-cnpj"
                              type="text"
                              value={newCnpj}
                              onChange={(e) => setNewCnpj(formatCnpj(e.target.value))}
                              placeholder="00.000.000/0000-00"
                              className="ic-input h-10 font-mono"
                            />
                          </FormField>
                          <FormField
                            label="Validade do link (dias)"
                            required
                            htmlFor="new-expires-days"
                            hint="Entre 1 e 365 dias a partir da emissão."
                          >
                            <input
                              id="new-expires-days"
                              type="number"
                              min={1}
                              max={365}
                              required
                              value={newExpiresDays}
                              onChange={(e) => setNewExpiresDays(e.target.value)}
                              className="ic-input h-10 font-mono"
                            />
                          </FormField>
                        </div>
                      </>
                    )}

                    {newStep === 2 && (
                      <>
                        <SectionCardHeader
                          icon={UserCheck}
                          title="2. Contato e responsáveis"
                          subtitle="Defina o ponto focal do cliente e o responsável interno."
                          pillLabel="Etapa 2 de 4"
                        />
                        <div className="grid sm:grid-cols-2 gap-5">
                          <FormField label="Nome do contato principal" htmlFor="new-contact-name">
                            <input
                              id="new-contact-name"
                              type="text"
                              value={newContactName}
                              onChange={(e) => setNewContactName(e.target.value)}
                              placeholder="Nome completo do contato"
                              className="ic-input h-10"
                            />
                          </FormField>
                          <FormField label="E-mail do contato" htmlFor="new-contact-email">
                            <input
                              id="new-contact-email"
                              type="email"
                              value={newContactEmail}
                              onChange={(e) => setNewContactEmail(e.target.value)}
                              placeholder="contato@empresa.com.br"
                              className="ic-input h-10"
                            />
                          </FormField>
                          <FormField
                            label="Responsável interno pelo acompanhamento"
                            htmlFor="new-assigned-to"
                            className="sm:col-span-2"
                          >
                            <Select
                              id="new-assigned-to"
                              value={newAssignedToId}
                              onChange={setNewAssignedToId}
                              options={[
                                { value: '', label: `${currentUser.name} (Eu)` },
                                ...internalUsers.map((u) => ({ value: u.id, label: `${u.name} (${u.email})` })),
                              ]}
                            />
                          </FormField>
                        </div>
                      </>
                    )}

                    {newStep === 3 && (
                      <>
                        <SectionCardHeader
                          icon={Settings2}
                          title="3. Configuração do acesso"
                          subtitle="Confira os parâmetros de validade e proteção do link exclusivo."
                          pillLabel="Etapa 3 de 4"
                        />
                        <div className="grid sm:grid-cols-2 gap-4 text-xs">
                          <div className="p-4.5 rounded-[12px] border border-[#BDD9D0] dark:border-[#1B574E] bg-[#E5F2EE] dark:bg-[#0D2B27] space-y-1.5">
                            <p className="font-semibold text-[#17243B] dark:text-[#FFFFFF] flex items-center gap-2">
                              <span className="w-7 h-7 rounded-[8px] bg-[#C6E5DB] dark:bg-[#133F39] text-[#006E5E] dark:text-[#4ADBC3] inline-flex items-center justify-center shrink-0">
                                <KeyRound className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                              </span>
                              Token criptográfico único
                            </p>
                            <p className="text-[#3B625B] dark:text-[#A4C6C0] leading-relaxed">
                              Identificador não sequencial gerado automaticamente pelo servidor para acesso sem senha.
                            </p>
                          </div>
                          <div className="p-4.5 rounded-[12px] border border-[#C5D5F3] dark:border-[#264173] bg-[#E9F0FC] dark:bg-[#132340] space-y-1.5">
                            <p className="font-semibold text-[#17243B] dark:text-[#FFFFFF] flex items-center gap-2">
                              <span className="w-7 h-7 rounded-[8px] bg-[#CFE0FA] dark:bg-[#1D335C] text-[#2448AD] dark:text-[#8FB0F7] inline-flex items-center justify-center shrink-0">
                                <Calendar className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                              </span>
                              Expiração em {newExpiresDays || 30} dia(s)
                            </p>
                            <p className="text-[#435883] dark:text-[#9FB4DB] leading-relaxed">
                              Você poderá renovar ou revogar o link a qualquer momento na ficha do onboarding.
                            </p>
                          </div>
                        </div>
                      </>
                    )}

                    {newStep === 4 && (
                      <>
                        <SectionCardHeader
                          icon={FileCheck2}
                          title="4. Revisão e geração"
                          subtitle="Confirme os dados antes de emitir o link individual."
                          pillLabel="Etapa 4 de 4"
                        />
                        <div className="space-y-3 text-xs">
                          <div className="p-4 rounded-[12px] border border-[#BDD9D0] dark:border-[#1B574E] bg-[#E5F2EE] dark:bg-[#0D2B27] space-y-3">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#006E5E] dark:text-[#4ADBC3] flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                              Identificação da empresa
                            </p>
                            <dl className="grid sm:grid-cols-3 gap-x-6 gap-y-3">
                              <div>
                                <dt className="text-[#3B625B] dark:text-[#A4C6C0]">Razão social / Cliente</dt>
                                <dd className="font-semibold text-[13.5px] text-[#17243B] dark:text-[#FFFFFF] mt-0.5">{newClientName || 'Não informado'}</dd>
                              </div>
                              <div>
                                <dt className="text-[#3B625B] dark:text-[#A4C6C0]">Nome fantasia</dt>
                                <dd className="font-semibold text-[#17243B] dark:text-[#FFFFFF] mt-0.5">{newTradeName || 'Não informado'}</dd>
                              </div>
                              <div>
                                <dt className="text-[#3B625B] dark:text-[#A4C6C0]">CNPJ</dt>
                                <dd className="font-mono font-semibold text-[#17243B] dark:text-[#FFFFFF] mt-0.5">{newCnpj || 'Opcional'}</dd>
                              </div>
                            </dl>
                          </div>

                          <div className="grid sm:grid-cols-2 gap-3">
                            <div className="p-4 rounded-[12px] border border-[#C5D5F3] dark:border-[#264173] bg-[#E9F0FC] dark:bg-[#132340] space-y-2.5">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#2448AD] dark:text-[#8FB0F7] flex items-center gap-1.5">
                                <UserCheck className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                Responsáveis
                              </p>
                              <dl className="space-y-2">
                                <div>
                                  <dt className="text-[#435883] dark:text-[#9FB4DB]">Contato principal</dt>
                                  <dd className="font-semibold text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                                    {newContactName || 'Não informado'}
                                    {newContactEmail ? ` · ${newContactEmail}` : ''}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-[#435883] dark:text-[#9FB4DB]">Responsável interno</dt>
                                  <dd className="font-semibold text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                                    {internalUsers.find((u) => u.id === newAssignedToId)?.name || `${currentUser.name} (Eu)`}
                                  </dd>
                                </div>
                              </dl>
                            </div>

                            <div className="p-4 rounded-[12px] border border-[#C7D3D9] dark:border-[#2C3F5E] bg-[#E6ECEF] dark:bg-[#162235] space-y-2.5">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#26384F] dark:text-[#C4D3E3] flex items-center gap-1.5">
                                <Link2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                Configuração do link
                              </p>
                              <dl className="space-y-2">
                                <div>
                                  <dt className="text-[#4A5A6C] dark:text-[#9DB0C4]">Validade do acesso</dt>
                                  <dd className="font-mono font-bold text-[15px] text-[#17243B] dark:text-[#FFFFFF] mt-0.5 tabular-nums">
                                    {newExpiresDays || 30} dia(s)
                                  </dd>
                                </div>
                                <div>
                                  <dt className="text-[#4A5A6C] dark:text-[#9DB0C4]">Modo de emissão</dt>
                                  <dd className="font-medium text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                                    Token individual criptográfico
                                  </dd>
                                </div>
                              </dl>
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {newError && <Alert tone="danger">{newError}</Alert>}
                  </div>

                  <div className="px-6 sm:px-7 py-4 border-t border-[#E2EAE6] dark:border-[#203049] flex flex-wrap items-center justify-between gap-3">
                    {newStep === 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (canViewOnboardings) setActiveNav('overview');
                        }}
                        className="h-9 px-3 rounded-[8px] text-[13px] font-medium text-[#17243B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setNewStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1))}
                        className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-[8px] text-[13px] font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                        Voltar
                      </button>
                    )}

                    {newStep < 4 ? (
                      <button
                        type="submit"
                        className="h-10 inline-flex items-center gap-2 px-5 rounded-[8px] text-[13px] font-semibold text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer"
                      >
                        Próximo passo
                        <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={creating}
                        className="h-10 inline-flex items-center gap-2 px-5 rounded-[8px] text-[13px] font-semibold text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Link2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        {creating ? 'Gerando link...' : 'Gerar link exclusivo'}
                      </button>
                    )}
                  </div>
                </form>

                {/* Right Soft Sage-Gray Trust Card matching Image 1 */}
                <aside className="relative overflow-hidden rounded-[12px] border border-[#C3DDD6] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#121D31] p-6 space-y-5">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 240 160"
                    fill="none"
                    className="w-full h-auto max-w-[200px] mx-auto"
                  >
                    <circle cx="120" cy="80" r="68" fill="#B5D8CF" fillOpacity="0.45" />
                    <rect x="44" y="34" width="142" height="92" rx="14" fill="#FFFFFF" stroke="#9CD1C6" strokeWidth="2" />
                    <circle cx="84" cy="72" r="18" fill="#DCE9E4" />
                    <circle cx="84" cy="67" r="6.5" fill="#17243B" />
                    <path d="M71 86C74 79 94 79 97 86" fill="#17243B" />
                    <rect x="116" y="58" width="52" height="7" rx="3.5" fill="#C3DDD6" />
                    <rect x="116" y="72" width="40" height="6" rx="3" fill="#DCE9E4" />
                    <rect x="66" y="102" width="102" height="6" rx="3" fill="#DCE9E4" />
                    <circle cx="182" cy="86" r="18" fill="#00A88F" />
                    <path d="M174 86L179.5 91.5L190 81" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-[17px] font-bold text-[#17243B] dark:text-[#FFFFFF] leading-snug">
                      Processo seguro e transparente
                    </h3>
                    <p className="text-[12.5px] text-[#4B5B63] dark:text-[#A4B5C7] leading-relaxed">
                      Todos os dados são protegidos conforme as diretrizes de LGPD.
                    </p>
                  </div>
                </aside>
              </div>

              {createdResult && (
                <Alert tone="success" title={`Link gerado com segurança para ${createdResult.clientName}`}>
                  <div className="flex flex-col sm:flex-row gap-2 mt-2">
                    <input
                      readOnly
                      aria-label="Link exclusivo gerado"
                      value={`${window.location.origin}/portal/${createdResult.publicToken}`}
                      className="flex-1 h-9 px-3 rounded-[8px] border border-[#9CD1C6] dark:border-[#1B665B] bg-[#FFFFFF] dark:bg-[#17243B] font-mono text-xs text-[#17243B] dark:text-[#FFFFFF]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyRowLink(createdResult.id, createdResult.publicToken)}
                      className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-[8px] text-xs font-medium bg-[#00A88F] text-white hover:bg-[#008773] cursor-pointer shrink-0"
                    >
                      {copiedId === createdResult.id ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      {copiedId === createdResult.id ? 'Copiado' : 'Copiar link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/portal/${createdResult.publicToken}`)}
                      className="h-9 px-3.5 rounded-[8px] text-xs font-medium border border-[#9CD1C6] dark:border-[#1B665B] bg-[#FFFFFF] dark:bg-[#17243B] text-[#17243B] dark:text-[#FFFFFF] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer shrink-0"
                    >
                      Abrir portal
                    </button>
                  </div>
                </Alert>
              )}

              {/* Bottom 3 highlight cards matching Image 1 */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                <HighlightFeatureCard
                  icon={ShieldCheck}
                  title="Segurança em primeiro lugar"
                  description="Seus dados são protegidos em todas as etapas."
                  tone="jade"
                />
                <HighlightFeatureCard
                  icon={Zap}
                  title="Onboarding rápido"
                  description="Agilidade para sua operação."
                  tone="blue"
                />
                <HighlightFeatureCard
                  icon={BarChart3}
                  title="Acompanhamento completo"
                  description="Monitore o progresso em tempo real."
                  tone="teal"
                />
              </div>
            </div>
          )}

          {/* GOVERNANCE & INDICATORS VIEW */}
          {activeNav === 'governance' && hasPermission(userPermissions, 'governance.view') && (
            <AdminGovernanceView
              authToken={authToken}
              userPermissions={userPermissions}
              onNavigateDashboard={canViewOnboardings ? () => setActiveNav('overview') : undefined}
              onNavigateAudit={hasPermission(userPermissions, 'audit.view') ? () => setActiveNav('audit') : undefined}
            />
          )}

          {/* AUDIT LOGS VIEW */}
          {activeNav === 'audit' && hasPermission(userPermissions, 'audit.view') && (
            <AdminAuditView
              authToken={authToken}
              onNavigateDashboard={canViewOnboardings ? () => setActiveNav('overview') : undefined}
            />
          )}

          {/* SETTINGS VIEW — APPROVED REFERENCE SCREEN (Termos e políticas) */}
          {activeNav === 'settings' && (
            <div className="space-y-6">
              <ModuleBanner
                eyebrow="Termos e políticas"
                title={settingsTab === 'terms' ? 'Configure o Termo de Ciência' : 'Controlador LGPD e Segurança'}
                description={
                  settingsTab === 'terms'
                    ? 'Personalize o texto e defina as configurações de exibição para o cliente.'
                    : 'Configure os dados jurídicos do Controlador, DPO, fornecedores e parâmetros de segurança.'
                }
                tagline="Transparência e segurança em todas as etapas."
              />

              {/* Approved 5-step horizontal progress indicator */}
              <HorizontalStepper
                steps={[
                  {
                    id: 's1',
                    number: 1,
                    label: 'Dados da empresa',
                    status: 'completed',
                    onClick: hasPermission(userPermissions, 'onboardings.create')
                      ? () => {
                          setNewStep(1);
                          setActiveNav('new');
                        }
                      : undefined,
                  },
                  {
                    id: 's2',
                    number: 2,
                    label: 'Contato e responsáveis',
                    status: 'completed',
                    onClick: hasPermission(userPermissions, 'onboardings.create')
                      ? () => {
                          setNewStep(2);
                          setActiveNav('new');
                        }
                      : undefined,
                  },
                  {
                    id: 's3',
                    number: 3,
                    label: 'Configuração',
                    status: 'completed',
                    onClick: hasPermission(userPermissions, 'onboardings.create')
                      ? () => {
                          setNewStep(3);
                          setActiveNav('new');
                        }
                      : undefined,
                  },
                  {
                    id: 's4',
                    number: 4,
                    label: 'Revisão e geração',
                    status: settingsTab === 'legal' ? 'current' : 'upcoming',
                    onClick: hasPermission(userPermissions, 'policies.configure')
                      ? () => setSettingsTab('legal')
                      : undefined,
                  },
                  {
                    id: 's5',
                    number: 5,
                    label: 'Termos e políticas',
                    status: settingsTab === 'terms' ? 'current' : 'upcoming',
                    onClick: hasPermission(userPermissions, 'flows.configure')
                      ? () => setSettingsTab('terms')
                      : undefined,
                  },
                ]}
              />

              {hasPermission(userPermissions, 'flows.configure') && hasPermission(userPermissions, 'policies.configure') && (
                <SegmentedTabs<'terms' | 'legal'>
                  ariaLabel="Configurações institucionais"
                  activeId={settingsTab}
                  onChange={setSettingsTab}
                  tabs={[
                    { id: 'terms', label: 'Termo de Ciência (Etapa 5)', icon: FileText },
                    { id: 'legal', label: 'Controlador LGPD e Segurança', icon: ShieldCheck },
                  ]}
                />
              )}

              {settingsTab === 'terms' && hasPermission(userPermissions, 'flows.configure') && settings && (
                <form onSubmit={handleSaveSettings} className="space-y-5">
                  <div className="relative overflow-hidden ic-surface p-6 sm:p-7 space-y-6">
                    {/* Subtle bottom-left jade corner wave matching Image 3 */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 80"
                      fill="none"
                      className="pointer-events-none select-none absolute left-0 bottom-0 w-28 h-auto opacity-55 dark:opacity-18"
                    >
                      <path d="M0 10C48 16 88 44 102 80H0V10Z" fill="#B5D8CF" fillOpacity="0.6" />
                      <path d="M0 32C32 38 60 56 72 80H0V32Z" fill="#00A88F" fillOpacity="0.3" />
                    </svg>

                    <div className="relative z-10 space-y-5">
                      <SectionCardHeader
                        icon={FileText}
                        title="Texto institucional e prazo de retenção"
                        subtitle="Versão exibida ao cliente antes da assinatura eletrônica."
                      />

                      <div className="grid sm:grid-cols-3 gap-5">
                        <FormField label="Título do termo" required htmlFor="term-title" className="sm:col-span-2">
                          <input
                            id="term-title"
                            type="text"
                            required
                            value={settings.title}
                            onChange={(e) => setSettings({ ...settings, title: e.target.value })}
                            className="ic-input h-10"
                          />
                        </FormField>
                        <FormField label="Versão" required htmlFor="term-version">
                          <input
                            id="term-version"
                            type="text"
                            required
                            value={settings.version}
                            onChange={(e) => setSettings({ ...settings, version: e.target.value })}
                            className="ic-input h-10 font-mono"
                          />
                        </FormField>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="term-body" className="block text-xs font-medium text-[#30343B] dark:text-[#E6EEF5]">
                          Conteúdo completo do termo <span className="text-[#00A88F] dark:text-[#34D1B8]" aria-hidden="true">*</span>
                        </label>
                        <div className="rounded-[8px] border border-[#00A88F]/38 dark:border-[#34D1B8]/32 bg-[#FFFFFF] dark:bg-[#101A2C] overflow-hidden focus-within:border-[#00A88F] dark:focus-within:border-[#34D1B8]">
                          <div className="px-2.5 py-2 border-b border-[#E2EAE6] dark:border-[#203049] bg-[#F7F5F0]/70 dark:bg-[#121D31] flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1">
                              {[
                                { id: 'bold', label: 'Negrito', Icon: Bold },
                                { id: 'italic', label: 'Itálico', Icon: Italic },
                                { id: 'underline', label: 'Sublinhado', Icon: Underline },
                                { id: 'ul', label: 'Lista com marcadores', Icon: List },
                                { id: 'ol', label: 'Lista numerada', Icon: ListOrdered },
                                { id: 'link', label: 'Inserir link', Icon: Link2 },
                              ].map(({ id, label, Icon }) => (
                                <button
                                  key={id}
                                  type="button"
                                  title={label}
                                  aria-label={label}
                                  onClick={() => applyTermFormatting(id as 'bold' | 'italic' | 'underline' | 'ul' | 'ol' | 'link')}
                                  className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[#30343B] dark:text-[#A4B5C7] hover:bg-[#DCE9E4] dark:hover:bg-[#1F304D] hover:text-[#17243B] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
                                >
                                  <Icon className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              title={termExpanded ? 'Recolher editor' : 'Expandir editor'}
                              aria-label={termExpanded ? 'Recolher editor' : 'Expandir editor'}
                              onClick={() => setTermExpanded((v) => !v)}
                              className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[#5C646C] dark:text-[#A4B5C7] hover:bg-[#DCE9E4] dark:hover:bg-[#1F304D] hover:text-[#17243B] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
                            >
                              {termExpanded ? (
                                <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                              ) : (
                                <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          <textarea
                            ref={termBodyRef}
                            id="term-body"
                            rows={termExpanded ? 18 : 10}
                            required
                            value={settings.body}
                            onChange={(e) => setSettings({ ...settings, body: e.target.value })}
                            className="w-full px-4 py-3 bg-transparent text-[13px] text-[#30343B] dark:text-[#FFFFFF] leading-relaxed focus:outline-none resize-y"
                          />
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-5 pt-1">
                        <div className="flex items-center gap-3.5">
                          <span
                            aria-hidden="true"
                            className="w-10 h-10 rounded-full bg-[#DCE9E4] dark:bg-[#0D3834] text-[#00A88F] dark:text-[#34D1B8] inline-flex items-center justify-center shrink-0"
                          >
                            <Clock className="w-4.5 h-4.5" strokeWidth={1.85} />
                          </span>
                          <FormField label="Tempo estimado exibido ao cliente (min)" htmlFor="term-minutes" className="flex-1 min-w-0">
                            <input
                              id="term-minutes"
                              type="number"
                              min={1}
                              max={180}
                              value={settings.estimatedMinutes}
                              onChange={(e) => setSettings({ ...settings, estimatedMinutes: Number(e.target.value) })}
                              className="ic-input h-10 font-mono"
                            />
                          </FormField>
                        </div>

                        <div className="flex items-center gap-3.5">
                          <span
                            aria-hidden="true"
                            className="w-10 h-10 rounded-full bg-[#DCE9E4] dark:bg-[#0D3834] text-[#00A88F] dark:text-[#34D1B8] inline-flex items-center justify-center shrink-0"
                          >
                            <Calendar className="w-4.5 h-4.5" strokeWidth={1.85} />
                          </span>
                          <FormField label="Política de retenção LGPD (dias)" htmlFor="term-retention" className="flex-1 min-w-0">
                            <input
                              id="term-retention"
                              type="number"
                              min={30}
                              max={3650}
                              value={settings.lgpdRetentionDays}
                              onChange={(e) => setSettings({ ...settings, lgpdRetentionDays: Number(e.target.value) })}
                              className="ic-input h-10 font-mono"
                            />
                          </FormField>
                        </div>
                      </div>

                      {settingsSavedMsg && <Alert tone="success">{settingsSavedMsg}</Alert>}
                    </div>
                  </div>

                  {/* Outside bottom action bar matching Image 3 */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (canViewOnboardings) setActiveNav('overview');
                      }}
                      className="h-10 inline-flex items-center gap-2 px-4 rounded-[8px] text-[13px] font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      Voltar
                    </button>
                    <button
                      type="submit"
                      className="h-10 inline-flex items-center gap-2 px-5 rounded-[8px] text-[13px] font-semibold text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      Salvar termo do fluxo
                    </button>
                  </div>
                </form>
              )}

              {settingsTab === 'legal' && hasPermission(userPermissions, 'policies.configure') && (
                <form onSubmit={handleSaveLegalConfig} className="space-y-5">
                  <div className="relative overflow-hidden ic-surface p-6 sm:p-7 space-y-6">
                    {/* Subsection 1: Controller */}
                    <div className="space-y-5">
                      <SectionCardHeader
                        icon={ShieldCheck}
                        title="Identificação jurídica do Controlador e Encarregado (DPO)"
                        subtitle="Campos em branco aparecem publicamente como pendentes de configuração."
                      />

                      <div className="grid sm:grid-cols-2 gap-4">
                        <FormField label="Razão social do Controlador" htmlFor="ctrl-name">
                          <input
                            id="ctrl-name"
                            type="text"
                            value={legalConfig.controllerLegalName}
                            onChange={(e) => setLegalConfig({ ...legalConfig, controllerLegalName: e.target.value })}
                            placeholder="Razão social oficial"
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="CNPJ do Controlador" htmlFor="ctrl-cnpj">
                          <input
                            id="ctrl-cnpj"
                            type="text"
                            value={legalConfig.controllerCnpj}
                            onChange={(e) => setLegalConfig({ ...legalConfig, controllerCnpj: formatCnpj(e.target.value) })}
                            placeholder="00.000.000/0000-00"
                            className="ic-input font-mono"
                          />
                        </FormField>
                        <FormField label="Endereço completo do Controlador" htmlFor="ctrl-addr" className="sm:col-span-2">
                          <input
                            id="ctrl-addr"
                            type="text"
                            value={legalConfig.controllerAddress}
                            onChange={(e) => setLegalConfig({ ...legalConfig, controllerAddress: e.target.value })}
                            placeholder="Endereço completo da sede"
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="E-mail de privacidade" htmlFor="ctrl-privacy-email">
                          <input
                            id="ctrl-privacy-email"
                            type="email"
                            value={legalConfig.privacyEmail}
                            onChange={(e) => setLegalConfig({ ...legalConfig, privacyEmail: e.target.value })}
                            placeholder="privacidade@suaempresa.com.br"
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="Canal de suporte dos Termos de Uso" htmlFor="ctrl-support">
                          <input
                            id="ctrl-support"
                            type="text"
                            value={legalConfig.supportChannel}
                            onChange={(e) => setLegalConfig({ ...legalConfig, supportChannel: e.target.value })}
                            placeholder="suporte@suaempresa.com.br"
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="Nome do Encarregado (DPO)" htmlFor="ctrl-dpo-name">
                          <input
                            id="ctrl-dpo-name"
                            type="text"
                            value={legalConfig.dpoName}
                            onChange={(e) => setLegalConfig({ ...legalConfig, dpoName: e.target.value })}
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="Contato do Encarregado (DPO)" htmlFor="ctrl-dpo-contact">
                          <input
                            id="ctrl-dpo-contact"
                            type="text"
                            value={legalConfig.dpoContact}
                            onChange={(e) => setLegalConfig({ ...legalConfig, dpoContact: e.target.value })}
                            placeholder="dpo@suaempresa.com.br"
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="Região / local de armazenamento" htmlFor="ctrl-storage">
                          <input
                            id="ctrl-storage"
                            type="text"
                            value={legalConfig.storageLocation}
                            onChange={(e) => setLegalConfig({ ...legalConfig, storageLocation: e.target.value })}
                            placeholder="Ex.: São Paulo, Brasil"
                            className="ic-input"
                          />
                        </FormField>
                        <FormField label="Critérios de retenção e eliminação" htmlFor="ctrl-retention">
                          <input
                            id="ctrl-retention"
                            type="text"
                            value={legalConfig.retentionCriteria}
                            onChange={(e) => setLegalConfig({ ...legalConfig, retentionCriteria: e.target.value })}
                            placeholder="Ex.: Vigência contratual + obrigação fiscal"
                            className="ic-input"
                          />
                        </FormField>
                      </div>
                    </div>

                    {/* Subsection 2: Versions */}
                    <div className="space-y-4">
                      <h3 className="font-display text-[13px] font-semibold text-[#30343B] dark:text-[#FFFFFF] border-b border-[#E2EAE6] dark:border-[#203049] pb-2">
                        2. Versionamento dos documentos públicos
                      </h3>
                      <div className="grid sm:grid-cols-3 gap-4">
                        <FormField label="Versão Política de Privacidade" htmlFor="ver-privacy">
                          <input
                            id="ver-privacy"
                            type="text"
                            value={legalConfig.privacyPolicyVersion}
                            onChange={(e) => setLegalConfig({ ...legalConfig, privacyPolicyVersion: e.target.value })}
                            className="ic-input font-mono text-xs"
                          />
                        </FormField>
                        <FormField label="Versão Termos de Uso" htmlFor="ver-terms">
                          <input
                            id="ver-terms"
                            type="text"
                            value={legalConfig.termsOfUseVersion}
                            onChange={(e) => setLegalConfig({ ...legalConfig, termsOfUseVersion: e.target.value })}
                            className="ic-input font-mono text-xs"
                          />
                        </FormField>
                        <FormField label="Versão Política de Cookies" htmlFor="ver-cookies">
                          <input
                            id="ver-cookies"
                            type="text"
                            value={legalConfig.cookiesPolicyVersion}
                            onChange={(e) => setLegalConfig({ ...legalConfig, cookiesPolicyVersion: e.target.value })}
                            className="ic-input font-mono text-xs"
                          />
                        </FormField>
                      </div>
                    </div>

                    {/* Subsection 3: Suppliers / Subprocessors */}
                    <div className="space-y-4">
                      <h3 className="font-display text-[13px] font-semibold text-[#30343B] dark:text-[#FFFFFF] border-b border-[#E2EAE6] dark:border-[#203049] pb-2">
                        3. Fornecedores e operadores de dados
                      </h3>
                      <div className="grid sm:grid-cols-12 gap-3 items-end">
                        <FormField label="Fornecedor" htmlFor="sup-name" className="sm:col-span-3">
                          <input
                            id="sup-name"
                            type="text"
                            value={newSupplierName}
                            onChange={(e) => setNewSupplierName(e.target.value)}
                            placeholder="Nome do operador"
                            className="ic-input text-xs"
                          />
                        </FormField>
                        <FormField label="Finalidade" htmlFor="sup-purpose" className="sm:col-span-4">
                          <input
                            id="sup-purpose"
                            type="text"
                            value={newSupplierPurpose}
                            onChange={(e) => setNewSupplierPurpose(e.target.value)}
                            placeholder="Finalidade do tratamento"
                            className="ic-input text-xs"
                          />
                        </FormField>
                        <FormField label="País / Região" htmlFor="sup-location" className="sm:col-span-3">
                          <input
                            id="sup-location"
                            type="text"
                            value={newSupplierLocation}
                            onChange={(e) => setNewSupplierLocation(e.target.value)}
                            placeholder="Ex.: Brasil"
                            className="ic-input text-xs"
                          />
                        </FormField>
                        <div className="sm:col-span-2 flex items-center justify-between gap-2 h-9">
                          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer text-[#5C646C] dark:text-[#A4B5C7]">
                            <input
                              type="checkbox"
                              checked={newSupplierIntl}
                              onChange={(e) => setNewSupplierIntl(e.target.checked)}
                              className="w-3.5 h-3.5 accent-[#00A88F]"
                            />
                            Intl.
                          </label>
                          <button
                            type="button"
                            onClick={handleAddSupplier}
                            className="h-9 px-3 rounded-[8px] text-xs font-medium bg-[#00A88F] hover:bg-[#008773] text-white cursor-pointer whitespace-nowrap"
                          >
                            Adicionar
                          </button>
                        </div>
                      </div>

                      {legalConfig.suppliers.length > 0 && (
                        <div className="border border-[#BFD4CC] dark:border-[#273957] rounded-none overflow-hidden">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-[#BFD4CC] dark:border-[#273957] bg-[#DCE9E4] dark:bg-[#122036] text-[#17243B] dark:text-[#E6EEF5]">
                                <th className="py-3 px-4 font-semibold text-[11.5px] tracking-[0.015em]">Fornecedor</th>
                                <th className="py-3 px-4 font-semibold text-[11.5px] tracking-[0.015em]">Finalidade</th>
                                <th className="py-3 px-4 font-semibold text-[11.5px] tracking-[0.015em]">Localidade</th>
                                <th className="py-3 px-4 font-semibold text-[11.5px] tracking-[0.015em]">Transferência</th>
                                <th className="py-3 px-4 font-semibold text-[11.5px] tracking-[0.015em] text-right">Ação</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E4ECE8] dark:divide-[#203049]">
                              {legalConfig.suppliers.map((s, idx) => (
                                <tr key={`${s.name}-${idx}`} className="odd:bg-[#FFFFFF] even:bg-[#F5F9F7]/75 dark:odd:bg-[#17243B] dark:even:bg-[#142034] hover:bg-[#E7F3EE] dark:hover:bg-[#1B2F4A] transition-colors">
                                  <td className="py-3 px-4 font-semibold text-[#17243B] dark:text-[#FFFFFF]">{s.name}</td>
                                  <td className="py-3 px-4 text-[#5C646C] dark:text-[#A4B5C7]">{s.purpose}</td>
                                  <td className="py-3 px-4 text-[#5C646C] dark:text-[#A4B5C7]">{s.location || 'Não informada'}</td>
                                  <td className="py-3 px-4">
                                    <Badge tone={s.internationalTransfer ? 'warning' : 'neutral'}>
                                      {s.internationalTransfer ? 'Internacional' : 'Nacional'}
                                    </Badge>
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveSupplier(idx)}
                                      aria-label={`Remover ${s.name}`}
                                      className="inline-flex items-center gap-1 font-medium text-[#9A2820] dark:text-[#F0A49D] hover:underline cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                                      Remover
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Subsection 4: Security Policy */}
                    <div className="space-y-4">
                      <h3 className="font-display text-[13px] font-semibold text-[#30343B] dark:text-[#FFFFFF] border-b border-[#E2EAE6] dark:border-[#203049] pb-2">
                        4. Política de segurança de acesso
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-4 items-start">
                        <label className="flex items-start gap-3 p-3.5 rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#F7F5F0] dark:bg-[#121D31] hover:border-[#BCCBC5] dark:hover:border-[#364D73] cursor-pointer text-xs text-[#30343B] dark:text-[#E6EEF5] transition-colors">
                          <input
                            type="checkbox"
                            checked={securityPolicy.requireAdminMfa}
                            onChange={(e) =>
                              setSecurityPolicy({ ...securityPolicy, requireAdminMfa: e.target.checked })
                            }
                            className="mt-0.5 w-3.5 h-3.5 accent-[#00A88F] shrink-0"
                          />
                          <span>
                            <strong className="block font-medium">MFA obrigatório para perfis administrativos</strong>
                            <span className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
                              Exige autenticador TOTP para Administrador e Superadministrador.
                            </span>
                          </span>
                        </label>
                        <FormField
                          label="Expiração de sessão por inatividade (minutos)"
                          htmlFor="sec-idle-minutes"
                          hint="Intervalo permitido: 5 a 240 minutos."
                        >
                          <input
                            id="sec-idle-minutes"
                            type="number"
                            min={5}
                            max={240}
                            value={securityPolicy.sessionIdleMinutes}
                            onChange={(e) =>
                              setSecurityPolicy({ ...securityPolicy, sessionIdleMinutes: Number(e.target.value) })
                            }
                            className="ic-input font-mono"
                          />
                        </FormField>
                      </div>
                    </div>

                    {legalSavedMsg && <Alert tone="success">{legalSavedMsg}</Alert>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (canViewOnboardings) setActiveNav('overview');
                      }}
                      className="h-10 inline-flex items-center gap-2 px-4 rounded-[8px] text-[13px] font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      Voltar
                    </button>
                    <button
                      type="submit"
                      className="h-10 inline-flex items-center gap-2 px-5 rounded-[8px] text-[13px] font-semibold text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" strokeWidth={2.25} aria-hidden="true" />
                      Salvar políticas e segurança
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* USERS & RBAC VIEW */}
          {activeNav === 'users' && hasPermission(userPermissions, 'users.view') && (
            <AdminUsersPermissionsView
              authToken={authToken}
              currentUserId={currentUser.id}
              userPermissions={userPermissions}
              onUsersChanged={() => void loadDashboard()}
              onNavigateDashboard={canViewOnboardings ? () => setActiveNav('overview') : undefined}
            />
          )}

          {/* PERSONAL MFA SECURITY TAB */}
          {activeNav === 'security' && currentUser.id !== 'env-admin' && (
            <div className="space-y-6">
              <ModuleBanner
                eyebrow="Minha segurança"
                title="Autenticação em duas etapas (MFA)"
                description="Proteja o acesso ao painel interno utilizando aplicativo autenticador TOTP e códigos de contingência."
                tagline="Camada adicional de proteção."
                actions={
                  <Badge tone={currentUser.mfaEnabled ? 'success' : 'warning'} className="h-9 px-3.5 text-xs">
                    {currentUser.mfaEnabled ? 'MFA TOTP ativo' : 'MFA não ativado'}
                  </Badge>
                }
              />

              <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-5 items-start">
              <div className="ic-surface p-6 sm:p-7 space-y-5">
                {selfMfaMsg && <Alert tone="success">{selfMfaMsg}</Alert>}
                {selfMfaErr && <Alert tone="danger">{selfMfaErr}</Alert>}

                {selfMfaRecovery.length > 0 && (
                  <Alert tone="warning" title="Códigos de recuperação de uso único (salve agora)">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono mt-2">
                      {selfMfaRecovery.map((c) => (
                        <div key={c} className="py-1.5 px-2 rounded-[6px] bg-[#FFFFFF] dark:bg-[#17243B] border border-amber-200 dark:border-amber-800/70 text-center font-medium">
                          {c}
                        </div>
                      ))}
                    </div>
                  </Alert>
                )}

                {!currentUser.mfaEnabled ? (
                  selfMfaQr ? (
                    <form onSubmit={handleConfirmSelfMfa} className="grid md:grid-cols-2 gap-6 items-start">
                      <div className="p-4 rounded-[8px] bg-[#FFFFFF] border border-[#D4DFDA] flex flex-col items-center gap-2.5">
                        <img src={selfMfaQr} alt="QR Code MFA TOTP" className="w-40 h-40" />
                        <p className="text-[11px] font-mono text-[#5C646C] text-center break-all">
                          Chave manual: <strong className="text-[#30343B]">{selfMfaSecret}</strong>
                        </p>
                      </div>
                      <div className="space-y-4">
                        <FormField
                          label="Código de 6 dígitos do autenticador"
                          required
                          htmlFor="self-mfa-code"
                          hint="Após escanear o QR Code, informe o código atual exibido no aplicativo."
                        >
                          <input
                            id="self-mfa-code"
                            type="text"
                            required
                            value={selfMfaCode}
                            onChange={(e) => setSelfMfaCode(e.target.value)}
                            placeholder="000000"
                            className="ic-input font-mono"
                          />
                        </FormField>
                        <button
                          type="submit"
                          className="h-8 px-3.5 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
                        >
                          Confirmar e ativar MFA
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <h2 className="font-display text-[13px] font-semibold text-[#30343B] dark:text-[#FFFFFF]">
                          Aplicativo autenticador TOTP
                        </h2>
                        <p className="text-xs font-normal text-[#5C646C] dark:text-[#A4B5C7]">
                          Gere um QR Code exclusivo e códigos de recuperação de contingência.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleStartSelfMfa()}
                        className="h-8 px-3.5 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer shrink-0"
                      >
                        Configurar autenticador
                      </button>
                    </div>
                  )
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setConfirmDisableMfa(true);
                    }}
                    className="space-y-4"
                  >
                    <FormField
                      label="Confirmar senha atual para desativar o MFA"
                      required
                      htmlFor="disable-mfa-pwd"
                      hint="Perfis Administrador e Superadministrador só podem desativar quando a política global permitir."
                    >
                      <input
                        id="disable-mfa-pwd"
                        type="password"
                        required
                        value={selfMfaPassword}
                        onChange={(e) => setSelfMfaPassword(e.target.value)}
                        className="ic-input max-w-md"
                      />
                    </FormField>
                    <button
                      type="submit"
                      className="h-8 px-3.5 rounded-[8px] text-xs font-medium border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      Desativar MFA
                    </button>
                  </form>
                )}
              </div>

                <aside className="rounded-[12px] border border-[#C3DDD6] dark:border-[#1C665C] bg-[#DCE9E4] dark:bg-[#121D31] p-6 space-y-3">
                  <span className="w-10 h-10 rounded-full bg-[#00A88F] text-white inline-flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-[16px] font-semibold text-[#17243B] dark:text-[#FFFFFF] leading-snug">
                    Proteção nominal da conta
                  </h3>
                  <p className="text-[12.5px] text-[#4B5B63] dark:text-[#A4B5C7] leading-relaxed">
                    Guarde seus códigos de recuperação em local seguro. Eles permitem retomar o acesso caso o dispositivo autenticador não esteja disponível.
                  </p>
                </aside>
              </div>

              <ConfirmationDialog
                open={confirmDisableMfa}
                title="Desativar verificação em duas etapas"
                description="Sua conta passará a autenticar apenas com e-mail e senha. Confirme para prosseguir."
                confirmLabel="Desativar MFA"
                tone="warning"
                onCancel={() => setConfirmDisableMfa(false)}
                onConfirm={() => void handleDisableSelfMfa()}
              />
            </div>
          )}
        </main>
      </div>

      {/* Onboarding Detail Drawer */}
      {selectedOnboardingId && (
        <AdminDetailDrawer
          onboardingId={selectedOnboardingId}
          authToken={authToken}
          userPermissions={userPermissions}
          internalUsers={internalUsers}
          onClose={() => setSelectedOnboardingId(null)}
          onUpdated={() => void loadDashboard()}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
