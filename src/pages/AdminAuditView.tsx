import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  History,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  DataTable,
  ExecutiveMetricCard,
  FilterBar,
  InitialsAvatar,
  Modal,
  ModuleBanner,
  SearchInput,
  Select,
  type DataTableColumn,
} from '../components/ui';

interface AuditLogEntry {
  id: string;
  eventType: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  clientName: string;
  result: 'success' | 'failure' | 'blocked';
  ip: string;
  justification: string;
  entryHash: string;
  createdAt: string;
}

export function AdminAuditView({
  authToken,
  onNavigateDashboard,
}: {
  authToken: string;
  onNavigateDashboard?: () => void;
}) {
  const [items, setItems] = useState<AuditLogEntry[]>([]);
  const [eventTypes, setEventTypes] = useState<string[]>([]);
  const [actors, setActors] = useState<Array<{ actorId: string; actorName: string }>>([]);
  const [chainIntegrity, setChainIntegrity] = useState<{
    valid: boolean;
    totalEntries: number;
    brokenAtId: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [actorId, setActorId] = useState('all');
  const [eventType, setEventType] = useState('all');
  const [result, setResult] = useState('all');
  const [client, setClient] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Detail modal
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (actorId !== 'all') params.set('actorId', actorId);
      if (eventType !== 'all') params.set('eventType', eventType);
      if (result !== 'all') params.set('result', result);
      if (client.trim()) params.set('client', client.trim());
      if (from) params.set('from', from);
      if (to) params.set('to', to);

      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const json = await res.json();
        setItems(json.items || []);
        setEventTypes(json.eventTypes || []);
        setActors(json.actors || []);
        setChainIntegrity(json.chainIntegrity || null);
      }
    } finally {
      setLoading(false);
    }
  }, [authToken, actorId, eventType, result, client, from, to]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const blockedOrFailedCount = useMemo(
    () => items.filter((i) => i.result === 'blocked' || i.result === 'failure').length,
    [items],
  );

  const hasFilters = Boolean(actorId !== 'all' || eventType !== 'all' || result !== 'all' || client || from || to);

  const clearFilters = () => {
    setActorId('all');
    setEventType('all');
    setResult('all');
    setClient('');
    setFrom('');
    setTo('');
  };

  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'createdAt',
      header: 'Data / Hora',
      sortValue: (log) => new Date(log.createdAt).getTime(),
      render: (log) => (
        <span className="font-mono text-xs tabular-nums whitespace-nowrap text-[#5C646C] dark:text-[#A4B5C7]">
          {new Date(log.createdAt).toLocaleString('pt-BR')}
        </span>
      ),
    },
    {
      key: 'actorName',
      header: 'Usuário / Perfil',
      sortValue: (log) => log.actorName,
      render: (log) => (
        <div className="flex items-center gap-2 min-w-[160px]">
          <InitialsAvatar name={log.actorName} tone="lavender" size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-[#30343B] dark:text-[#FFFFFF] truncate">{log.actorName}</p>
            <p className="font-mono text-[11px] text-[#5C646C] dark:text-[#A4B5C7] truncate">{log.actorRole}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Evento e ação',
      sortValue: (log) => log.action,
      render: (log) => (
        <div className="max-w-md">
          <p className="font-medium text-[#30343B] dark:text-[#E6EEF5]">{log.action}</p>
          <p className="font-mono text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">{log.eventType}</p>
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Registro / Cliente',
      sortValue: (log) => log.clientName || log.targetType,
      render: (log) => (
        <div>
          <p className="font-medium text-[#30343B] dark:text-[#FFFFFF]">
            {log.clientName || log.targetType}
          </p>
          <p className="font-mono text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
            {log.targetId.slice(0, 12)}
          </p>
        </div>
      ),
    },
    {
      key: 'result',
      header: 'Resultado',
      sortValue: (log) => log.result,
      render: (log) =>
        log.result === 'success' ? (
          <Badge tone="success">
            <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            Sucesso
          </Badge>
        ) : log.result === 'blocked' ? (
          <Badge tone="danger">
            <ShieldAlert className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            Bloqueado
          </Badge>
        ) : (
          <Badge tone="warning">
            <AlertCircle className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
            Falha
          </Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Detalhes',
      align: 'right',
      render: (log) => (
        <button
          type="button"
          onClick={() => setSelectedLog(log)}
          className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
          Inspecionar
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <ModuleBanner
        eyebrow="Auditoria e logs"
        title="Trilha de auditoria e rastreabilidade"
        description="Eventos imutáveis encadeados por SHA-256 para governança, segurança e conformidade LGPD."
        tagline="Rastreabilidade integral em cada ação."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {chainIntegrity && (
              <Badge tone={chainIntegrity.valid ? 'success' : 'danger'} className="h-9 px-3 text-xs">
                {chainIntegrity.valid ? (
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                {chainIntegrity.valid
                  ? `Cadeia íntegra (${chainIntegrity.totalEntries})`
                  : `Divergência (${chainIntegrity.brokenAtId})`}
              </Badge>
            )}
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-[8px] text-[12.5px] font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
              Atualizar
            </button>
          </div>
        }
      />

      {/* 3 Standardized Executive KPI Indicators */}
      <section aria-label="Resumo de auditoria" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ExecutiveMetricCard
          label="Eventos listados"
          value={items.length}
          hint={hasFilters ? 'Com filtros aplicados' : 'Registros mais recentes'}
          icon={History}
          tone="jade"
        />
        <ExecutiveMetricCard
          label="Integridade da trilha"
          value={chainIntegrity ? (chainIntegrity.valid ? 'Íntegra' : 'Divergente') : '—'}
          hint={chainIntegrity ? `${chainIntegrity.totalEntries} evento(s) encadeados` : 'Verificando'}
          icon={ShieldCheck}
          tone="blue"
        />
        <ExecutiveMetricCard
          label="Bloqueios e falhas"
          value={blockedOrFailedCount}
          hint="Tentativas negadas ou inválidas"
          icon={ShieldAlert}
          tone="amber"
          active={result === 'blocked' || result === 'failure'}
          onClick={() => setResult(result === 'blocked' ? 'all' : 'blocked')}
        />
      </section>

      <section className="ic-surface overflow-hidden">
        <FilterBar
          hasActiveFilters={hasFilters}
          onReset={clearFilters}
          summaryText={`${items.length} registro(s) encontrado(s)`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 w-full">
            <SearchInput
              value={client}
              onChange={setClient}
              placeholder="Cliente, ação ou descrição..."
              ariaLabel="Filtrar por cliente ou ação"
              className="lg:col-span-2"
            />
            <Select
              ariaLabel="Filtrar por usuário"
              value={actorId}
              onChange={setActorId}
              options={[
                { value: 'all', label: 'Todos os usuários' },
                ...actors.map((a) => ({ value: a.actorId, label: a.actorName })),
              ]}
            />
            <Select
              ariaLabel="Filtrar por tipo de evento"
              value={eventType}
              onChange={setEventType}
              options={[
                { value: 'all', label: 'Todos os eventos' },
                ...eventTypes.map((ev) => ({ value: ev, label: ev })),
              ]}
            />
            <Select
              ariaLabel="Filtrar por resultado"
              value={result}
              onChange={setResult}
              options={[
                { value: 'all', label: 'Todos os resultados' },
                { value: 'success', label: 'Sucesso' },
                { value: 'failure', label: 'Falha' },
                { value: 'blocked', label: 'Bloqueado' },
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="Data inicial"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="ic-input h-9 px-2 text-xs"
              />
              <input
                type="date"
                aria-label="Data final"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="ic-input h-9 px-2 text-xs"
              />
            </div>
          </div>
        </FilterBar>

        <DataTable
          rows={items}
          columns={columns}
          rowKey={(l) => l.id}
          loading={loading}
          loadingLabel="Carregando eventos de auditoria..."
          emptyIcon={History}
          emptyTitle="Nenhum evento encontrado"
          emptyDescription="Não há registros de auditoria correspondentes aos filtros informados."
          emptyAction={
            hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
              >
                Limpar filtros
              </button>
            ) : undefined
          }
          pageSize={15}
          initialSortKey="createdAt"
          initialSortDir="desc"
        />
      </section>

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Detalhes do evento de auditoria"
        subtitle={selectedLog ? selectedLog.eventType : undefined}
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setSelectedLog(null)}
            className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
          >
            Fechar
          </button>
        }
      >
        {selectedLog && (
          <dl className="grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Data / Hora</dt>
              <dd className="font-mono font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                {new Date(selectedLog.createdAt).toLocaleString('pt-BR')}
              </dd>
            </div>
            <div>
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Resultado</dt>
              <dd className="mt-0.5">
                <Badge
                  tone={
                    selectedLog.result === 'success'
                      ? 'success'
                      : selectedLog.result === 'blocked'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {selectedLog.result}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Ator</dt>
              <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-1 flex items-center gap-2">
                <InitialsAvatar name={selectedLog.actorName} tone="lavender" size="sm" />
                <span>{selectedLog.actorName} ({selectedLog.actorRole})</span>
              </dd>
            </div>
            <div>
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">IP de origem</dt>
              <dd className="font-mono text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{selectedLog.ip}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Ação executada</dt>
              <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{selectedLog.action}</dd>
            </div>
            <div>
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Alvo</dt>
              <dd className="font-mono text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                {selectedLog.targetType} · {selectedLog.targetId}
              </dd>
            </div>
            <div>
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Cliente relacionado</dt>
              <dd className="text-[#30343B] dark:text-[#FFFFFF] mt-0.5">
                {selectedLog.clientName || 'Não aplicável'}
              </dd>
            </div>
            {selectedLog.justification && (
              <div className="sm:col-span-2">
                <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Justificativa registrada</dt>
                <dd className="text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{selectedLog.justification}</dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Hash SHA-256 encadeado</dt>
              <dd className="font-mono text-[11px] break-all text-[#30343B] dark:text-[#FFFFFF] mt-1 p-2.5 rounded-[8px] bg-[#F7F5F0] dark:bg-[#121D31] border border-[#D4DFDA] dark:border-[#273957]">
                {selectedLog.entryHash}
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
