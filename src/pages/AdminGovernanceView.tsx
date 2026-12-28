import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  FileCheck2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Alert,
  Badge,
  DataTable,
  Drawer,
  FormField,
  LoadingState,
  PageHeader,
  StatCard,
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
}: {
  authToken: string;
  userPermissions: PermissionKey[];
  onNavigateDashboard?: () => void;
}) {
  const [data, setData] = useState<GovernancePayload | null>(null);
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [activeTab, setActiveTab] = useState<GovernanceTab>('indicators');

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
          <p className="font-mono font-medium text-[#29252D] dark:text-[#F3F0EA]">{b.fileName}</p>
          <p className="font-mono text-[11px] text-[#77716B] dark:text-[#A69FA0]">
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
        <span className="font-mono tabular-nums text-[#77716B] dark:text-[#A69FA0]">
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
            <p className="text-[11px] text-[#77716B] dark:text-[#A69FA0]">{b.restoreTestDetails}</p>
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
            className="h-7 px-2.5 rounded-[6px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#29252D] dark:text-[#EBE6DF] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] hover:border-[#D6CFC2] dark:hover:border-[#3B3447] transition-colors cursor-pointer"
          >
            Testar restauração
          </button>
        ) : (
          <span className="text-xs text-[#77716B] dark:text-[#A69FA0]">Somente leitura</span>
        ),
    },
  ];

  const privacyColumns: DataTableColumn<PrivacyRequestItem>[] = [
    {
      key: 'protocol',
      header: 'Protocolo',
      sortValue: (p) => p.protocol,
      render: (p) => (
        <span className="font-mono font-medium text-[#55449A] dark:text-[#B3A3EC]">{p.protocol}</span>
      ),
    },
    {
      key: 'requesterName',
      header: 'Titular / Solicitante',
      sortValue: (p) => p.requesterName,
      render: (p) => (
        <div>
          <p className="font-medium text-[#29252D] dark:text-[#F3F0EA]">{p.requesterName}</p>
          <p className="text-[11px] text-[#77716B] dark:text-[#A69FA0]">{p.requesterEmail}</p>
        </div>
      ),
    },
    {
      key: 'requestType',
      header: 'Tipo de direito',
      sortValue: (p) => p.requestType,
      render: (p) => (
        <span className="text-[#77716B] dark:text-[#A69FA0]">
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
        <span className="font-mono text-xs tabular-nums text-[#77716B] dark:text-[#A69FA0] whitespace-nowrap">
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
          className="h-7 px-2.5 rounded-[6px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#29252D] dark:text-[#EBE6DF] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] transition-colors cursor-pointer"
        >
          {canManagePrivacy ? 'Atender' : 'Visualizar'}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[
          { label: 'Onboard360', onClick: onNavigateDashboard },
          { label: 'Governança' },
          { label: 'Governança e indicadores' },
        ]}
        title="Governança e indicadores"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#29252D] dark:text-[#EBE6DF] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#77716B] dark:text-[#A69FA0]" strokeWidth={1.75} aria-hidden="true" />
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
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover transition-colors cursor-pointer disabled:opacity-50"
              >
                <DatabaseBackup className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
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
          {/* 3 Standardized Top KPI Indicators */}
          <section aria-label="Resumo executivo de governança" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <StatCard
              label="Onboardings concluídos"
              value={`${data.operational.completedOnboardings} / ${data.operational.totalOnboardings}`}
              hint={`Tempo médio: ${formatAvgTime(data.operational.avgCompletionHours)}`}
              icon={CheckCircle2}
              iconTone="emerald"
              active={activeTab === 'indicators'}
              onClick={() => setActiveTab('indicators')}
            />
            <StatCard
              label="Pendências de segurança"
              value={data.securityAndPrivacy.openFindingsCount}
              hint={`${data.securityAndPrivacy.blockedAccessAttempts} tentativa(s) bloqueada(s)`}
              icon={ShieldAlert}
              iconTone="amber"
              active={activeTab === 'backups'}
              onClick={() => setActiveTab('backups')}
            />
            <StatCard
              label="Solicitações LGPD abertas"
              value={data.securityAndPrivacy.openPrivacyRequests}
              hint={`${data.securityAndPrivacy.totalPrivacyRequests} registrada(s) no total`}
              icon={FileCheck2}
              iconTone="violet"
              active={activeTab === 'privacy'}
              onClick={() => setActiveTab('privacy')}
            />
          </section>

          {/* Flat Underline Tabs */}
          <div className="flex flex-wrap items-center gap-5 border-b border-[#E5E0D6] dark:border-[#2D2736]">
            {(
              [
                ['indicators', 'Indicadores e controles'],
                ['backups', `Backups (${backups.length})`],
                ['privacy', `Solicitações LGPD (${privacyRequests.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`pb-2.5 -mb-px text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === key
                    ? 'border-[#55449A] dark:border-[#B3A3EC] text-[#29252D] dark:text-[#F3F0EA]'
                    : 'border-transparent text-[#77716B] dark:text-[#A69FA0] hover:text-[#29252D] dark:hover:text-[#F3F0EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'indicators' && (
            <div className="space-y-5">
              {/* Structured Metrics Grid */}
              <section className="ic-surface overflow-hidden">
                <div className="px-5 py-3 border-b border-[#E5E0D6] dark:border-[#2D2736] bg-[#F7F5F0] dark:bg-[#18141D]">
                  <h2 className="font-display text-[13px] font-semibold text-[#29252D] dark:text-[#F3F0EA]">
                    Indicadores operacionais e técnicos
                  </h2>
                </div>
                <dl className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#ECE7DE] dark:divide-[#241F2C]">
                  {[
                    { label: 'Pendentes de conclusão', value: String(data.operational.pendingOnboardings) },
                    { label: 'Aguardando complementação', value: String(data.operational.pendingCorrectionsCount) },
                    { label: 'Documentos em análise', value: String(data.operational.documentsAwaitingAnalysis) },
                    { label: 'Eventos auditados', value: String(data.securityAndPrivacy.auditEventsCount) },
                  ].map((item) => (
                    <div key={item.label} className="px-5 py-4 space-y-1">
                      <dt className="text-xs font-normal text-[#77716B] dark:text-[#A69FA0]">{item.label}</dt>
                      <dd className="font-display text-xl font-semibold tabular-nums text-[#29252D] dark:text-[#F3F0EA]">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Real-time Security Checklist */}
              <section className="ic-surface overflow-hidden">
                <div className="px-5 py-3 border-b border-[#E5E0D6] dark:border-[#2D2736] bg-[#F7F5F0] dark:bg-[#18141D] flex items-center justify-between gap-3">
                  <h2 className="font-display text-[13px] font-semibold text-[#29252D] dark:text-[#F3F0EA]">
                    Verificação dos controles de segurança e privacidade
                  </h2>
                  <span className="font-mono text-[11px] text-[#77716B] dark:text-[#A69FA0] tabular-nums">
                    {data.securityAndPrivacy.securityChecks.length} controle(s)
                  </span>
                </div>
                <div className="divide-y divide-[#ECE7DE] dark:divide-[#241F2C]">
                  {data.securityAndPrivacy.securityChecks.map((chk) => (
                    <div key={chk.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-[#F7F5F0] dark:hover:bg-[#231E2A] transition-colors">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {chk.status === 'ok' ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        ) : chk.status === 'critical' ? (
                          <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        )}
                        <div className="space-y-0.5 min-w-0">
                          <p className="font-medium text-[#29252D] dark:text-[#F3F0EA]">{chk.label}</p>
                          <p className="font-normal text-[#77716B] dark:text-[#A69FA0]">{chk.detail}</p>
                        </div>
                      </div>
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
                            : 'Configuração pendente'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'backups' && (
            <section className="ic-surface overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5E0D6] dark:border-[#2D2736] bg-[#F7F5F0] dark:bg-[#18141D] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[13px] font-semibold text-[#29252D] dark:text-[#F3F0EA]">
                    Snapshots do banco SQLite e validação de restauração
                  </h2>
                  <p className="text-xs font-normal text-[#77716B] dark:text-[#A69FA0] mt-0.5">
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
                      className="h-8 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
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
              <div className="px-5 py-3.5 border-b border-[#E5E0D6] dark:border-[#2D2736] bg-[#F7F5F0] dark:bg-[#18141D]">
                <h2 className="font-display text-[13px] font-semibold text-[#29252D] dark:text-[#F3F0EA]">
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
                className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#77716B] dark:text-[#A69FA0] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] cursor-pointer"
              >
                Fechar
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleUpdatePrivacyRequest(selectedRequest.id, 'em_analise')}
                  className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#29252D] dark:text-[#EBE6DF] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] cursor-pointer"
                >
                  Marcar em análise
                </button>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleUpdatePrivacyRequest(selectedRequest.id, 'concluida')}
                  className="h-8 px-3 rounded-[8px] text-xs font-medium bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer"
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
            <dl className="grid grid-cols-2 gap-4 pb-4 border-b border-[#ECE7DE] dark:border-[#241F2C]">
              <div>
                <dt className="text-[#77716B] dark:text-[#A69FA0]">Tipo de solicitação</dt>
                <dd className="font-medium text-[#29252D] dark:text-[#F3F0EA] mt-0.5">
                  {DATA_SUBJECT_REQUEST_LABELS[selectedRequest.requestType] || selectedRequest.requestType}
                </dd>
              </div>
              <div>
                <dt className="text-[#77716B] dark:text-[#A69FA0]">Empresa vinculada</dt>
                <dd className="font-medium text-[#29252D] dark:text-[#F3F0EA] mt-0.5">
                  {selectedRequest.companyName || 'Não informada'}
                </dd>
              </div>
              <div>
                <dt className="text-[#77716B] dark:text-[#A69FA0]">Status atual</dt>
                <dd className="font-mono font-medium text-[#29252D] dark:text-[#F3F0EA] mt-0.5">
                  {selectedRequest.status}
                </dd>
              </div>
              <div>
                <dt className="text-[#77716B] dark:text-[#A69FA0]">Data de recebimento</dt>
                <dd className="font-mono text-[#29252D] dark:text-[#F3F0EA] mt-0.5">
                  {new Date(selectedRequest.createdAt).toLocaleString('pt-BR')}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <p className="font-medium text-[#29252D] dark:text-[#EBE6DF]">Descrição do titular</p>
              <div className="p-3.5 ic-surface-subtle text-[#77716B] dark:text-[#A69FA0] whitespace-pre-line leading-relaxed">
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
