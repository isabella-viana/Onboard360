import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  DatabaseBackup,
  FileCheck2,
  FileSearch,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Alert,
  Badge,
  DataTable,
  Drawer,
  ExecutiveMetricCard,
  FormField,
  LoadingState,
  MiniMetricCard,
  ModuleBanner,
  SegmentedTabs,
  type DataTableColumn,
} from '../components/ui';
import { DATA_SUBJECT_REQUEST_LABELS, type DataSubjectRequestType } from '../shared/legalSchema';
import { hasPermission, type PermissionKey } from '../shared/rbac';

interface GovernancePayload {
  operational: {
    totalOnboardings: number;
    pendingOnboardings: number;
    completedOnboardings: number;
    avgCompletionHours: number | null;
    pendingCorrectionsCount: number;
    documentsAwaitingAnalysis: number;
    activeUsersCount: number;
  };
  securityAndPrivacy: {
    blockedAccessAttempts: number;
    auditEventsCount: number;
    openPrivacyRequests: number;
    totalPrivacyRequests: number;
    latestBackup: {
      id: string;
      fileName: string;
      sizeBytes: number;
      sha256: string;
      encrypted: number;
      restoreTestedAt: string | null;
      restoreTestResult: string;
      restoreTestDetails: string;
      createdAt: string;
    } | null;
    openFindingsCount: number;
    securityChecks: Array<{
      id: string;
      label: string;
      status: 'ok' | 'warning' | 'pending_config' | 'critical';
      detail: string;
    }>;
  };
}

interface BackupItem {
  id: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  encrypted: number;
  status: string;
  restoreTestedAt: string | null;
  restoreTestResult: string;
  restoreTestDetails: string;
  createdByName: string;
  createdAt: string;
}

interface PrivacyRequestItem {
  id: string;
  protocol: string;
  requesterName: string;
  requesterEmail: string;
  companyName: string;
  requestType: DataSubjectRequestType;
  details: string;
  status: 'aberta' | 'em_analise' | 'concluida' | 'indeferida';
  resolutionNotes: string;
  handledByName: string;
  createdAt: string;
}

type GovernanceTab = 'indicators' | 'backups' | 'privacy';

export function AdminGovernanceView({
  authToken,
  userPermissions,
  onNavigateDashboard,
  onNavigateAudit,
}: {
  authToken: string;
  userPermissions: PermissionKey[];
  onNavigateDashboard?: () => void;
  onNavigateAudit?: () => void;
}) {
  const [data, setData] = useState<GovernancePayload | null>(null);
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [activeTab, setActiveTab] = useState<GovernanceTab>('indicators');
  const [expandedCheckId, setExpandedCheckId] = useState<string | null>(null);

  // Privacy request drawer
  const [selectedRequest, setSelectedRequest] = useState<PrivacyRequestItem | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const canManageBackups = hasPermission(userPermissions, 'security.backups');
  const canManagePrivacy = hasPermission(userPermissions, 'privacy.requests_manage');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [govRes, bakRes, privRes] = await Promise.all([
        fetch('/api/admin/governance', { headers }),
        fetch('/api/admin/security/backups', { headers }),
        fetch('/api/admin/privacy/requests', { headers }),
      ]);
      if (govRes.ok) setData(await govRes.json());
      if (bakRes.ok) {
        const bj = await bakRes.json();
        setBackups(bj.items || []);
      }
      if (privRes.ok) {
        const pj = await privRes.json();
        setPrivacyRequests(pj.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateBackup = async () => {
    setBusyAction(true);
    setFeedback('');
    try {
      const res = await fetch('/api/admin/security/backups', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || 'Erro ao gerar backup.');
        return;
      }
      setFeedback(`Backup "${json.fileName}" criado e verificado por SHA-256.`);
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleVerifyBackup = async (id: string) => {
    setBusyAction(true);
    setFeedback('');
    try {
      const res = await fetch(`/api/admin/security/backups/${id}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      setFeedback(json.details || (json.ok ? 'Teste de restauração aprovado.' : 'Teste de restauração reprovado.'));
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdatePrivacyRequest = async (id: string, status: PrivacyRequestItem['status']) => {
    setBusyAction(true);
    setFeedback('');
    try {
      const res = await fetch(`/api/admin/privacy/requests/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status, resolutionNotes: noteDraft }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || 'Erro ao atualizar solicitação.');
        return;
      }
      setFeedback('Solicitação de titular atualizada.');
      setSelectedRequest(null);
      await loadAll();
    } finally {
      setBusyAction(false);
    }
  };

  const formatAvgTime = (hours: number | null) => {
    if (hours === null) return 'Sem dados';
    if (hours < 24) return `${hours.toFixed(1)} h`;
    return `${(hours / 24).toFixed(1)} dias`;
  };

  const backupColumns: DataTableColumn<BackupItem>[] = [
    {
      key: 'fileName',
      header: 'Arquivo',
      sortValue: (b) => b.fileName,
      render: (b) => (
        <div>
          <p className="font-mono font-medium text-[#17243B] dark:text-[#FFFFFF]">{b.fileName}</p>
          <p className="font-mono text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
            SHA-256: {b.sha256.slice(0, 18)}...
          </p>
        </div>
      ),
    },
    {
      key: 'sizeBytes',
      header: 'Tamanho',
      sortValue: (b) => b.sizeBytes,
      render: (b) => (
        <span className="font-mono tabular-nums text-[#5C646C] dark:text-[#A4B5C7]">
          {(b.sizeBytes / 1024).toFixed(1)} KB
        </span>
      ),
    },
    {
      key: 'encrypted',
      header: 'Proteção',
      sortValue: (b) => b.encrypted,
      render: (b) => (
        <Badge tone={b.encrypted ? 'success' : 'neutral'}>
          {b.encrypted ? 'AES-256-GCM' : 'Sem cifra'}
        </Badge>
      ),
    },
    {
      key: 'restoreTestedAt',
      header: 'Teste de restauração',
      sortValue: (b) => b.restoreTestResult || '',
      render: (b) =>
        b.restoreTestedAt ? (
          <div className="space-y-0.5">
            <Badge tone={b.restoreTestResult === 'aprovado' ? 'success' : 'danger'}>
              <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              {b.restoreTestResult === 'aprovado' ? 'Aprovado' : 'Reprovado'}
            </Badge>
            <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">{b.restoreTestDetails}</p>
          </div>
        ) : (
          <Badge tone="warning">Não testado</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (b) =>
        canManageBackups ? (
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleVerifyBackup(b.id)}
            className="h-7 px-2.5 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
          >
            Testar restauração
          </button>
        ) : (
          <span className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">Somente leitura</span>
        ),
    },
  ];

  const privacyColumns: DataTableColumn<PrivacyRequestItem>[] = [
    {
      key: 'protocol',
      header: 'Protocolo',
      sortValue: (p) => p.protocol,
      render: (p) => (
        <span className="font-mono font-medium text-[#006E5E] dark:text-[#34D1B8]">{p.protocol}</span>
      ),
    },
    {
      key: 'requesterName',
      header: 'Titular / Solicitante',
      sortValue: (p) => p.requesterName,
      render: (p) => (
        <div>
          <p className="font-medium text-[#17243B] dark:text-[#FFFFFF]">{p.requesterName}</p>
          <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">{p.requesterEmail}</p>
        </div>
      ),
    },
    {
      key: 'requestType',
      header: 'Tipo de direito',
      sortValue: (p) => p.requestType,
      render: (p) => (
        <span className="text-[#5C646C] dark:text-[#A4B5C7]">
          {DATA_SUBJECT_REQUEST_LABELS[p.requestType] || p.requestType}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (p) => p.status,
      render: (p) => {
        const tone =
          p.status === 'concluida'
            ? 'success'
            : p.status === 'em_analise'
              ? 'info'
              : p.status === 'indeferida'
                ? 'danger'
                : 'warning';
        const label =
          p.status === 'concluida'
            ? 'Concluída'
            : p.status === 'em_analise'
              ? 'Em análise'
              : p.status === 'indeferida'
                ? 'Indeferida'
                : 'Aberta';
        return <Badge tone={tone}>{label}</Badge>;
      },
    },
    {
      key: 'createdAt',
      header: 'Recebida em',
      sortValue: (p) => new Date(p.createdAt).getTime(),
      render: (p) => (
        <span className="font-mono text-xs tabular-nums text-[#5C646C] dark:text-[#A4B5C7] whitespace-nowrap">
          {new Date(p.createdAt).toLocaleDateString('pt-BR')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (p) => (
        <button
          type="button"
          onClick={() => {
            setSelectedRequest(p);
            setNoteDraft(p.resolutionNotes || '');
          }}
          className="h-7 px-2.5 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#365FD6] dark:text-[#6E92F2] hover:bg-[#E8EEFA] dark:hover:bg-[#192A4F] transition-colors cursor-pointer"
        >
          {canManagePrivacy ? 'Atender' : 'Visualizar'}
        </button>
      ),
    },
  ];

  // Build real summary feed from actual live governance records (no invented timestamps/data)
  const realSummaryEntries = data
    ? [
        ...(data.securityAndPrivacy.latestBackup
          ? [
              {
                id: 'bak',
                title: `Último backup: ${data.securityAndPrivacy.latestBackup.fileName}`,
                meta: new Date(data.securityAndPrivacy.latestBackup.createdAt).toLocaleString('pt-BR'),
                tone: 'jade' as const,
              },
            ]
          : []),
        ...privacyRequests.slice(0, 2).map((pr) => ({
          id: pr.id,
          title: `Solicitação LGPD ${pr.protocol}`,
          meta: new Date(pr.createdAt).toLocaleDateString('pt-BR'),
          tone: 'blue' as const,
        })),
        {
          id: 'audit-total',
          title: `${data.securityAndPrivacy.auditEventsCount} evento(s) auditado(s) na trilha`,
          meta: `${data.operational.activeUsersCount} usuário(s) ativo(s)`,
          tone: 'jade' as const,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <ModuleBanner
        eyebrow="Governança e indicadores"
        title="Acompanhe a performance e mantenha a governança em dia."
        description="Visualize indicadores, monitore a segurança e gerencie os processos do Onboard360."
        tagline="Confiabilidade em cada etapa do onboarding."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-[8px] text-[12.5px] font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
              Atualizar
            </button>
            {canManageBackups && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => {
                  setActiveTab('backups');
                  void handleCreateBackup();
                }}
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-[8px] text-[12.5px] font-medium text-white bg-[#00A88F] hover:bg-[#008773] transition-colors cursor-pointer disabled:opacity-50"
              >
                <DatabaseBackup className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                Gerar backup
              </button>
            )}
          </div>
        }
      />

      {feedback && <Alert tone="info">{feedback}</Alert>}

      {loading || !data ? (
        <div className="ic-surface">
          <LoadingState rows={6} label="Carregando indicadores reais de governança..." />
        </div>
      ) : (
        <>
          {/* 3 Large Executive KPI Cards matching approved mockup */}
          <section aria-label="Resumo executivo de governança" className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <ExecutiveMetricCard
              label="Onboardings concluídos"
              value={`${data.operational.completedOnboardings} / ${data.operational.totalOnboardings}`}
              hint={`Tempo médio: ${formatAvgTime(data.operational.avgCompletionHours)}`}
              hintIcon={TrendingUp}
              icon={Check}
              tone="jade"
              active={activeTab === 'indicators'}
              onClick={() => setActiveTab('indicators')}
            />
            <ExecutiveMetricCard
              label="Pendências de segurança"
              value={data.securityAndPrivacy.openFindingsCount}
              hint={`${data.securityAndPrivacy.blockedAccessAttempts} tentativa(s) bloqueada(s)`}
              icon={ShieldCheck}
              tone="blue"
              active={activeTab === 'backups'}
              onClick={() => setActiveTab('backups')}
            />
            <ExecutiveMetricCard
              label="Solicitações LGPD abertas"
              value={data.securityAndPrivacy.openPrivacyRequests}
              hint={`${data.securityAndPrivacy.totalPrivacyRequests} registrada(s) no total`}
              icon={Lock}
              tone="navy"
              active={activeTab === 'privacy'}
              onClick={() => setActiveTab('privacy')}
            />
          </section>

          {/* Approved Segmented Tabs with Lucide icons */}
          <SegmentedTabs<GovernanceTab>
            ariaLabel="Seções de governança"
            activeId={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'indicators', label: 'Indicadores e controles', icon: BarChart3 },
              { id: 'backups', label: 'Backups', icon: DatabaseBackup, count: backups.length },
              { id: 'privacy', label: 'Solicitações LGPD', icon: ShieldCheck, count: privacyRequests.length },
            ]}
          />

          {activeTab === 'indicators' && (
            <div className="space-y-5">
              {/* 4 Secondary Operational Mini Cards */}
              <section aria-label="Indicadores operacionais" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <MiniMetricCard
                  label="Pendentes de conclusão"
                  value={data.operational.pendingOnboardings}
                  hint={data.operational.pendingOnboardings === 0 ? 'Nenhum item pendente' : 'Em andamento'}
                  icon={CheckCircle2}
                  tone="jade"
                  onClick={onNavigateDashboard}
                />
                <MiniMetricCard
                  label="Aguardando complementação"
                  value={data.operational.pendingCorrectionsCount}
                  hint="Aguardando retorno"
                  icon={Clock}
                  tone="blue"
                  onClick={onNavigateDashboard}
                />
                <MiniMetricCard
                  label="Documentos em análise"
                  value={data.operational.documentsAwaitingAnalysis}
                  hint="Em processamento"
                  icon={FileSearch}
                  tone="slate"
                  onClick={onNavigateDashboard}
                />
                <MiniMetricCard
                  label="Eventos auditados"
                  value={data.securityAndPrivacy.auditEventsCount}
                  hint="Trilha imutável SHA-256"
                  icon={Activity}
                  tone="neutral"
                  onClick={onNavigateAudit}
                />
              </section>

              {/* Main 2-column grid matching approved Governança layout */}
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
                {/* Security Controls Checklist Table */}
                <section className="ic-surface overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#C7DBD3] dark:border-[#273957] bg-[#F4F8F6] dark:bg-[#131F33] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-[8px] bg-[#C6E5DB] dark:bg-[#0D3834] text-[#006E5E] dark:text-[#34D1B8] inline-flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4.5 h-4.5" strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <h2 className="font-display text-[15px] font-semibold text-[#17243B] dark:text-[#FFFFFF] truncate">
                        Verificação dos controles de segurança e privacidade
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-[#006E5E] dark:text-[#34D1B8] whitespace-nowrap tabular-nums">
                      {data.securityAndPrivacy.securityChecks.length} controles
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse rounded-none text-xs">
                      <thead>
                        <tr className="border-b border-[#BFD4CC] dark:border-[#273957] bg-[#DCE9E4] dark:bg-[#122036] text-[#17243B] dark:text-[#E6EEF5]">
                          <th className="py-3 px-5 font-semibold text-[11.5px] tracking-[0.015em]">Controle</th>
                          <th className="py-3 px-4 font-semibold text-[11.5px] tracking-[0.015em]">Status</th>
                          <th className="py-3 px-5 font-semibold text-[11.5px] tracking-[0.015em] text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4ECE8] dark:divide-[#203049]">
                        {data.securityAndPrivacy.securityChecks.map((chk) => {
                          const isExpanded = expandedCheckId === chk.id;
                          return (
                            <React.Fragment key={chk.id}>
                              <tr className="odd:bg-[#FFFFFF] even:bg-[#F5F9F7]/75 dark:odd:bg-[#17243B] dark:even:bg-[#142034] hover:bg-[#E7F3EE] dark:hover:bg-[#1B2F4A] transition-colors">
                                <td className="py-3.5 px-5">
                                  <div className="flex items-center gap-2.5">
                                    {chk.status === 'ok' ? (
                                      <ShieldCheck className="w-4 h-4 text-[#00A88F] dark:text-[#34D1B8] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                                    ) : chk.status === 'critical' ? (
                                      <ShieldAlert className="w-4 h-4 text-[#A82C22] dark:text-[#EBA099] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                                    ) : (
                                      <AlertTriangle className="w-4 h-4 text-[#9A6314] dark:text-[#E5BE74] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                                    )}
                                    <span className="font-semibold text-[#17243B] dark:text-[#FFFFFF]">
                                      {chk.label}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <Badge
                                    tone={
                                      chk.status === 'ok'
                                        ? 'success'
                                        : chk.status === 'critical'
                                          ? 'danger'
                                          : 'warning'
                                    }
                                  >
                                    {chk.status === 'ok'
                                      ? 'Conforme'
                                      : chk.status === 'critical'
                                        ? 'Crítico'
                                        : 'Pendente'}
                                  </Badge>
                                </td>
                                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    aria-expanded={isExpanded}
                                    onClick={() => setExpandedCheckId(isExpanded ? null : chk.id)}
                                    className="inline-flex items-center gap-1 font-medium text-[#365FD6] dark:text-[#6E92F2] hover:underline cursor-pointer"
                                  >
                                    {isExpanded ? 'Ocultar' : 'Visualizar'}
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                                      strokeWidth={1.85}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-[#F7F5F0] dark:bg-[#121D31]">
                                  <td colSpan={3} className="px-5 py-3 text-xs text-[#5C646C] dark:text-[#A4B5C7] leading-relaxed">
                                    {chk.detail}
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Right Column: Navy Status Card + Real Activity Summary */}
                <aside className="space-y-4">
                  <div className="relative overflow-hidden rounded-[12px] bg-[#17243B] dark:bg-[#101A2C] border border-[#273957] p-5 text-white">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 220 120"
                      fill="none"
                      className="pointer-events-none select-none absolute -right-4 -bottom-4 w-40 h-auto opacity-65"
                    >
                      <path d="M20 120C65 78 130 50 220 42" stroke="#00A88F" strokeOpacity="0.35" strokeWidth="2" />
                      <path d="M70 120C106 86 154 68 220 62" stroke="#34D1B8" strokeOpacity="0.22" strokeWidth="1.5" />
                    </svg>
                    <div className="relative z-10 flex items-start gap-3.5">
                      <span className="w-11 h-11 rounded-full bg-[#00A88F]/20 border border-[#00A88F]/45 text-[#34D1B8] inline-flex items-center justify-center shrink-0">
                        {data.securityAndPrivacy.openFindingsCount === 0 ? (
                          <ShieldCheck className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                        ) : (
                          <ShieldAlert className="w-5 h-5 text-[#E5BE74]" strokeWidth={1.85} aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1 min-w-0">
                        <h3 className="font-display text-[14px] font-semibold leading-snug text-white">
                          {data.securityAndPrivacy.openFindingsCount === 0
                            ? 'Sistema seguro e em conformidade'
                            : `${data.securityAndPrivacy.openFindingsCount} pendência(s) de revisão`}
                        </h3>
                        <p className="text-[12px] text-[#B5C5D6] leading-relaxed">
                          {data.securityAndPrivacy.openFindingsCount === 0
                            ? 'Todos os controles monitorados estão alinhados às normas de segurança e LGPD.'
                            : 'Revise os controles marcados como pendentes na tabela ao lado.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[12px] border border-[#C7D3D9] dark:border-[#2C3F5E] bg-[#EEF3F5] dark:bg-[#162235] p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-[14px] font-semibold text-[#17243B] dark:text-[#FFFFFF]">
                        Resumo recente
                      </h3>
                      {onNavigateAudit && (
                        <button
                          type="button"
                          onClick={onNavigateAudit}
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#006E5E] dark:text-[#34D1B8] hover:underline cursor-pointer"
                        >
                          Ver todas
                          <ArrowRight className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <ul className="space-y-3">
                      {realSummaryEntries.map((entry, idx) => (
                        <li key={entry.id} className="relative pl-5 flex flex-col gap-0.5">
                          {idx < realSummaryEntries.length - 1 && (
                            <span
                              aria-hidden="true"
                              className="absolute left-[4.5px] top-3 bottom-[-12px] w-px bg-[#D4DFDA] dark:bg-[#273957]"
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className={`absolute left-0 top-1.5 w-2.5 h-2.5 rounded-full ${
                              entry.tone === 'blue' ? 'bg-[#365FD6]' : 'bg-[#00A88F]'
                            }`}
                          />
                          <p className="text-[12.5px] font-medium text-[#17243B] dark:text-[#E6EEF5] leading-snug break-words">
                            {entry.title}
                          </p>
                          <span className="font-mono text-[11px] text-[#7E868C] dark:text-[#758AA1] tabular-nums">
                            {entry.meta}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              </div>
            </div>
          )}

          {activeTab === 'backups' && (
            <section className="ic-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-[#C7DBD3] dark:border-[#273957] bg-[#F4F8F6] dark:bg-[#131F33] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[14px] font-semibold text-[#17243B] dark:text-[#FFFFFF]">
                    Snapshots do banco SQLite e validação de restauração
                  </h2>
                  <p className="text-xs font-normal text-[#5C646C] dark:text-[#A4B5C7] mt-0.5">
                    Cada cópia gera hash SHA-256 e pode passar por verificação isolada de leitura.
                  </p>
                </div>
              </div>
              <DataTable
                rows={backups}
                columns={backupColumns}
                rowKey={(b) => b.id}
                emptyIcon={DatabaseBackup}
                emptyTitle="Nenhum backup gerado"
                emptyDescription="Gere o primeiro snapshot consistente para validar a rotina de recuperação."
                emptyAction={
                  canManageBackups ? (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleCreateBackup()}
                      className="h-9 px-3.5 rounded-[8px] text-xs font-medium text-white bg-[#00A88F] hover:bg-[#008773] cursor-pointer"
                    >
                      Gerar backup agora
                    </button>
                  ) : undefined
                }
                pageSize={10}
              />
            </section>
          )}

          {activeTab === 'privacy' && (
            <section className="ic-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-[#C7DBD3] dark:border-[#273957] bg-[#F4F8F6] dark:bg-[#131F33]">
                <h2 className="font-display text-[14px] font-semibold text-[#17243B] dark:text-[#FFFFFF]">
                  Solicitações de titulares de dados (LGPD Art. 18)
                </h2>
              </div>
              <DataTable
                rows={privacyRequests}
                columns={privacyColumns}
                rowKey={(p) => p.id}
                emptyIcon={FileCheck2}
                emptyTitle="Nenhuma solicitação LGPD registrada"
                emptyDescription="Solicitações enviadas pelos titulares na página de privacidade aparecerão nesta fila."
                pageSize={10}
                initialSortKey="createdAt"
                initialSortDir="desc"
              />
            </section>
          )}
        </>
      )}

      {/* LGPD Request Drawer */}
      <Drawer
        open={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest ? `Solicitação ${selectedRequest.protocol}` : 'Solicitação LGPD'}
        subtitle={selectedRequest ? `${selectedRequest.requesterName} · ${selectedRequest.requesterEmail}` : undefined}
        size="md"
        footer={
          selectedRequest &&
          canManagePrivacy && (
            <>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="h-9 px-3.5 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#5C646C] dark:text-[#A4B5C7] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
              >
                Fechar
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleUpdatePrivacyRequest(selectedRequest.id, 'em_analise')}
                  className="h-9 px-3.5 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
                >
                  Marcar em análise
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleUpdatePrivacyRequest(selectedRequest.id, 'concluida')}
                  className="h-9 px-3.5 rounded-[8px] text-xs font-medium bg-[#00A88F] hover:bg-[#008773] text-white cursor-pointer"
                >
                  Concluir atendimento
                </button>
              </div>
            </>
          )
        }
      >
        {selectedRequest && (
          <div className="space-y-5 text-xs">
            <dl className="grid grid-cols-2 gap-4 pb-4 border-b border-[#E2EAE6] dark:border-[#203049]">
              <div>
                <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Tipo de solicitação</dt>
                <dd className="font-medium text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                  {DATA_SUBJECT_REQUEST_LABELS[selectedRequest.requestType] || selectedRequest.requestType}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Empresa vinculada</dt>
                <dd className="font-medium text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                  {selectedRequest.companyName || 'Não informada'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Status atual</dt>
                <dd className="font-mono font-medium text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                  {selectedRequest.status}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Data de recebimento</dt>
                <dd className="font-mono text-[#17243B] dark:text-[#FFFFFF] mt-0.5">
                  {new Date(selectedRequest.createdAt).toLocaleString('pt-BR')}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <p className="font-medium text-[#17243B] dark:text-[#E6EEF5]">Descrição do titular</p>
              <div className="p-3.5 ic-surface-subtle text-[#5C646C] dark:text-[#A4B5C7] whitespace-pre-line leading-relaxed">
                {selectedRequest.details}
              </div>
            </div>

            {canManagePrivacy && (
              <FormField label="Parecer / nota de atendimento ao titular" htmlFor="lgpd-resolution-notes">
                <textarea
                  id="lgpd-resolution-notes"
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Registre as providências adotadas ou justificativa de resposta..."
                  className="ic-input text-xs"
                />
              </FormField>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
