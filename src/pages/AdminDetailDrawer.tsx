import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  History,
  Link2,
  Lock,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { StatusIndicator } from '../components/StatusIndicator';
import { Alert, ConfirmationDialog, Drawer, InitialsAvatar, Select } from '../components/ui';
import {
  type InternalChecklistItem,
  type OnboardingAcceptance,
  type OnboardingAttachment,
  type OnboardingFormData,
  type OnboardingHistoryEntry,
  type OnboardingInternalNote,
  type OnboardingStatus,
  type OnboardingVersionSnapshot,
} from '../shared/onboardingSchema';
import { hasPermission, type PermissionKey } from '../shared/rbac';
import { exportOnboardingToPdf } from '../utils/pdfExport';

export interface OnboardingDetail {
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
  correctionRequestNotes: string;
  submittedAt: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  formData: OnboardingFormData;
  internalChecklist: InternalChecklistItem[];
  attachments: OnboardingAttachment[];
  acceptances: OnboardingAcceptance[];
  versions: OnboardingVersionSnapshot[];
  internalNotes: OnboardingInternalNote[];
  history: OnboardingHistoryEntry[];
}

interface InternalUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AdminDetailDrawerProps {
  onboardingId: string;
  authToken: string;
  userPermissions: PermissionKey[];
  internalUsers: InternalUserSummary[];
  onClose: () => void;
  onUpdated: () => void;
  onNavigate: (path: string) => void;
}

export function AdminDetailDrawer({
  onboardingId,
  authToken,
  userPermissions,
  internalUsers,
  onClose,
  onUpdated,
  onNavigate,
}: AdminDetailDrawerProps) {
  const canManageLinks = hasPermission(userPermissions, 'onboardings.links_manage');
  const canAssign = hasPermission(userPermissions, 'onboardings.assign');
  const canEditStatus = hasPermission(userPermissions, 'onboardings.edit');
  const canRequestCorrection = hasPermission(userPermissions, 'onboardings.request_correction');
  const canApprove = hasPermission(userPermissions, 'onboardings.approve');
  const canComplete = hasPermission(userPermissions, 'onboardings.complete');
  const canChecklist = hasPermission(userPermissions, 'checklist.update');
  const canNotes = hasPermission(userPermissions, 'notes.create');
  const canDownload = hasPermission(userPermissions, 'documents.download');
  const canExport =
    hasPermission(userPermissions, 'documents.download') ||
    hasPermission(userPermissions, 'onboardings.view_all');

  const [detail, setDetail] = useState<OnboardingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'respostas' | 'aceite' | 'interno' | 'historico'>('respostas');
  const [selectedVersion, setSelectedVersion] = useState<number | 'current'>('current');

  const [copiedLink, setCopiedLink] = useState(false);
  const [showCorrectionBox, setShowCorrectionBox] = useState(false);
  const [correctionText, setCorrectionText] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    }),
    [authToken],
  );

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/onboardings/${onboardingId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Erro ao carregar detalhes do onboarding.');
        return;
      }
      setDetail(json as OnboardingDetail);
    } catch {
      setError('Falha de comunicação ao carregar registro.');
    } finally {
      setLoading(false);
    }
  }, [onboardingId, authToken]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const showToast = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(''), 3500);
  };

  const handleStatusChange = async (status: OnboardingStatus, correctionRequestNotes?: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/onboardings/${onboardingId}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status, correctionRequestNotes }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Não foi possível alterar o status.');
        return;
      }
      setShowCorrectionBox(false);
      setCorrectionText('');
      setConfirmCancelOpen(false);
      await loadDetail();
      onUpdated();
      showToast('Status atualizado com sucesso.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignChange = async (userId: string) => {
    if (!userId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/onboardings/${onboardingId}/assign`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ assignedToId: userId }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Sem permissão para atribuir responsável.');
        return;
      }
      await loadDetail();
      onUpdated();
      showToast('Responsável interno atualizado.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleChecklist = async (itemId: string, completed: boolean) => {
    const res = await fetch(`/api/admin/onboardings/${onboardingId}/checklist`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ itemId, completed }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(json.error || 'Não foi possível atualizar o checklist.');
      return;
    }
    setDetail((prev) => (prev ? { ...prev, internalChecklist: json.internalChecklist } : prev));
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (noteInput.trim().length < 2) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/onboardings/${onboardingId}/notes`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ note: noteInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Não foi possível registrar observação.');
        return;
      }
      setNoteInput('');
      await loadDetail();
      showToast('Observação interna registrada.');
    } finally {
      setBusy(false);
    }
  };

  const handleLinkAction = async (action: 'revoke' | 'restore' | 'extend' | 'regenerate') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/onboardings/${onboardingId}/link`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action, days: 30 }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Não foi possível atualizar o link.');
        return;
      }
      await loadDetail();
      onUpdated();
      showToast(
        action === 'revoke'
          ? 'Link revogado com sucesso.'
          : action === 'restore'
            ? 'Link reativado.'
            : action === 'extend'
              ? 'Validade prorrogada por +30 dias.'
              : 'Novo token gerado com segurança.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAttachment = async (att: OnboardingAttachment) => {
    const res = await fetch(`/api/admin/onboardings/${onboardingId}/attachments/${att.id}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) {
      showToast('Não foi possível baixar o arquivo.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.originalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyPublicLink = async () => {
    if (!detail) return;
    const fullUrl = `${window.location.origin}/portal/${detail.publicToken}`;
    await navigator.clipboard.writeText(fullUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const displayedFormData =
    selectedVersion === 'current'
      ? detail?.formData
      : detail?.versions.find((v) => v.versionNumber === selectedVersion)?.formData ?? detail?.formData;

  const displayedAcceptance =
    selectedVersion === 'current'
      ? detail?.acceptances[0] ?? null
      : detail?.versions.find((v) => v.versionNumber === selectedVersion)?.acceptance ?? null;

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={detail ? detail.clientName : 'Carregando registro...'}
        subtitle={
          detail
            ? `${detail.cnpj || 'CNPJ não informado'} · Versão v${detail.currentVersion} · ID ${detail.id.slice(0, 8)}`
            : undefined
        }
        headerExtra={detail && <StatusIndicator status={detail.status} />}
        size="xl"
        footer={
          detail && canExport ? (
            <div className="w-full flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#5C646C] dark:text-[#A4B5C7] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() =>
                  exportOnboardingToPdf({
                    id: detail.id,
                    clientName: detail.clientName,
                    clientTradeName: detail.clientTradeName,
                    cnpj: detail.cnpj,
                    status: detail.status,
                    currentVersion: detail.currentVersion,
                    assignedToName: detail.assignedToName,
                    createdAt: detail.createdAt,
                    submittedAt: detail.submittedAt,
                    formData: displayedFormData ?? detail.formData,
                    attachments: detail.attachments,
                    acceptance: displayedAcceptance,
                  })
                }
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                Exportar PDF
              </button>
            </div>
          ) : undefined
        }
      >
        {loading && <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">Carregando dados do onboarding...</p>}
        {error && <Alert tone="danger">{error}</Alert>}
        {actionMsg && <Alert tone="info">{actionMsg}</Alert>}

        {detail && displayedFormData && (
          <div className="space-y-5">
            {/* Onboarding Stage Progress + Link & Workflow Controls */}
            <div className="p-4.5 rounded-[12px] border border-[#BDD9D0] dark:border-[#1B574E] bg-[#E5F2EE] dark:bg-[#0D2B27] space-y-4">
              {/* Real Onboarding Progress Steps */}
              <div className="pb-3.5 border-b border-[#C6E5DB] dark:border-[#1B574E]">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#006E5E] dark:text-[#4ADBC3]">
                    Progresso do onboarding
                  </span>
                  <span className="text-[11px] font-medium text-[#3B625B] dark:text-[#A4C6C0] tabular-nums">
                    {detail.status === 'cancelado'
                      ? 'Processo cancelado'
                      : `Etapa ${getOnboardingStageIndex(detail.status) + 1} de 5`}
                  </span>
                </div>
                <ol className="grid grid-cols-5 gap-1.5" aria-label="Progresso das etapas do onboarding">
                  {['Link gerado', 'Preenchimento', 'Enviado', 'Em análise', 'Concluído'].map((stepLabel, idx) => {
                    const currentIdx = getOnboardingStageIndex(detail.status);
                    const isCancelled = detail.status === 'cancelado';
                    const isDone = !isCancelled && idx < currentIdx;
                    const isActive = !isCancelled && idx === currentIdx;
                    return (
                      <li key={stepLabel} className="space-y-1.5 min-w-0">
                        <div
                          className={`h-1.5 rounded-full transition-colors ${
                            isCancelled
                              ? 'bg-[#ECCDCB] dark:bg-[#52272D]'
                              : isDone || isActive
                                ? 'bg-[#00A88F] dark:bg-[#34D1B8]'
                                : 'bg-[#C6E5DB] dark:bg-[#163D37]'
                          }`}
                        />
                        <p
                          className={`text-[10.5px] leading-tight truncate ${
                            isActive
                              ? 'font-semibold text-[#17243B] dark:text-[#FFFFFF]'
                              : isDone
                                ? 'font-medium text-[#006E5E] dark:text-[#4ADBC3]'
                                : 'text-[#4B6B65] dark:text-[#7E9E98]'
                          }`}
                        >
                          {stepLabel}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-semibold text-[#17243B] dark:text-[#FFFFFF] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#00A88F] dark:text-[#23C9AF]" strokeWidth={1.75} />
                    Link exclusivo do cliente
                    {detail.tokenRevoked && (
                      <span className="text-red-700 dark:text-red-400 font-medium">(Revogado)</span>
                    )}
                  </p>
                  <p className="font-mono text-xs text-[#5C646C] dark:text-[#A4B5C7] truncate">
                    {detail.publicToken
                      ? `${window.location.origin}/portal/${detail.publicToken}`
                      : 'Link exclusivo restrito ao perfil de gestão de links'}
                  </p>
                  <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
                    Validade:{' '}
                    {detail.tokenExpiresAt
                      ? new Date(detail.tokenExpiresAt).toLocaleDateString('pt-BR')
                      : 'Sem expiração'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {detail.publicToken && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCopyPublicLink()}
                        className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} />}
                        {copiedLink ? 'Copiado' : 'Copiar link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/portal/${detail.publicToken}`)}
                        className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] transition-colors cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
                        Abrir portal
                      </button>
                    </>
                  )}
                  {canManageLinks && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLinkAction('extend')}
                        className="h-7 px-2.5 rounded-[6px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
                      >
                        +30 dias
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLinkAction('regenerate')}
                        className="h-7 inline-flex items-center gap-1 px-2.5 rounded-[6px] text-xs font-medium border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] dark:bg-[#17243B] text-[#30343B] dark:text-[#E6EEF5] hover:bg-[#EBF2EF] dark:hover:bg-[#1F304D] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
                        Novo token
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLinkAction(detail.tokenRevoked ? 'restore' : 'revoke')}
                        className="h-7 px-2.5 rounded-[6px] text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/70 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        {detail.tokenRevoked ? 'Reativar' : 'Revogar'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Owner + Status Transition Actions */}
              <div className="pt-3 border-t border-[#D4DFDA] dark:border-[#273957] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
                  <label htmlFor="assign-select" className="text-xs font-medium text-[#5C646C] dark:text-[#A4B5C7] whitespace-nowrap">
                    Responsável interno:
                  </label>
                  <Select
                    id="assign-select"
                    disabled={!canAssign || busy}
                    value={detail.assignedToId || ''}
                    onChange={(val) => void handleAssignChange(val)}
                    className="w-auto h-8 text-xs"
                    options={[
                      { value: '', label: detail.assignedToName || 'Selecionar...' },
                      ...internalUsers.map((u) => ({ value: u.id, label: u.name })),
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canEditStatus && detail.status !== 'em_analise_interna' && detail.status !== 'concluido' && detail.status !== 'cancelado' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStatusChange('em_analise_interna')}
                      className="h-8 px-3 rounded-lg text-xs font-semibold bg-[#365FD6] hover:bg-[#365FD6] text-white cursor-pointer"
                    >
                      Iniciar análise
                    </button>
                  )}
                  {canRequestCorrection && detail.status !== 'concluido' && detail.status !== 'cancelado' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setShowCorrectionBox((v) => !v)}
                      className="h-8 px-3 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-500/25 cursor-pointer"
                    >
                      Solicitar complementação
                    </button>
                  )}
                  {canApprove && detail.status !== 'aprovado' && detail.status !== 'concluido' && detail.status !== 'cancelado' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStatusChange('aprovado')}
                      className="h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      Aprovar
                    </button>
                  )}
                  {canComplete && detail.status !== 'concluido' && detail.status !== 'cancelado' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStatusChange('concluido')}
                      className="h-8 px-3 rounded-lg text-xs font-semibold text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
                    >
                      Concluir
                    </button>
                  )}
                  {canComplete && detail.status !== 'cancelado' && detail.status !== 'concluido' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmCancelOpen(true)}
                      className="h-8 px-3 rounded-lg text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </div>

              {showCorrectionBox && (
                <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 space-y-3">
                  <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" strokeWidth={1.75} />
                    Descreva as correções ou complementações solicitadas (visível ao cliente no portal):
                  </p>
                  <textarea
                    rows={3}
                    value={correctionText}
                    onChange={(e) => setCorrectionText(e.target.value)}
                    placeholder="Ex.: Por favor, anexar o diagrama de topologia atualizado e confirmar os contatos de escalonamento."
                    className="ic-input text-xs"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCorrectionBox(false)}
                      className="h-8 px-3 rounded-lg text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={busy || correctionText.trim().length < 5}
                      onClick={() => void handleStatusChange('aguardando_complementacao', correctionText)}
                      className="h-8 px-4 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                    >
                      Reabrir para o cliente
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Flat Underline Tabs & Version Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4DFDA] dark:border-[#273957]">
              <div className="flex flex-wrap items-center gap-5">
                {(
                  [
                    ['respostas', 'Dados e anexos'],
                    ['aceite', 'Termo e assinatura'],
                    ['interno', 'Checklist e notas'],
                    ['historico', 'Histórico'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`pb-2.5 -mb-px text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === key
                        ? 'border-[#00A88F] dark:border-[#23C9AF] text-[#30343B] dark:text-[#FFFFFF]'
                        : 'border-transparent text-[#5C646C] dark:text-[#A4B5C7] hover:text-[#30343B] dark:hover:text-[#FFFFFF]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {detail.versions.length > 0 && (
                <div className="flex items-center gap-2 text-xs pb-2">
                  <span className="text-[#5C646C] dark:text-[#A4B5C7]">Versão:</span>
                  <Select
                    value={String(selectedVersion)}
                    onChange={(val) => setSelectedVersion(val === 'current' ? 'current' : Number(val))}
                    className="w-auto h-7 font-mono text-xs"
                    options={[
                      { value: 'current', label: `Atual (v${detail.currentVersion})` },
                      ...detail.versions.map((v) => ({
                        value: String(v.versionNumber),
                        label: `Enviada v${v.versionNumber} (${new Date(v.submittedAt).toLocaleDateString('pt-BR')})`,
                      })),
                    ]}
                  />
                </div>
              )}
            </div>

            {/* TAB 1: RESPOSTAS & ANEXOS */}
            {activeTab === 'respostas' && (
              <div className="space-y-5">
                <DetailSection
                  title="Etapa 1: Identificação do cliente"
                  icon={Building2}
                  tone="jade"
                  items={[
                    ['1.1 Razão social', displayedFormData.etapa1.razaoSocial],
                    ['1.1 Nome fantasia', displayedFormData.etapa1.nomeFantasia],
                    ['1.1 CNPJ', displayedFormData.etapa1.cnpj],
                    ['1.1 Inscrição Estadual / Municipal', displayedFormData.etapa1.inscricaoEstadualMunicipal],
                    ['1.1 Website', displayedFormData.etapa1.website],
                    ['1.1 Segmento', displayedFormData.etapa1.segmento],
                    ['1.1 Porte', displayedFormData.etapa1.colaboradoresFaixa],
                    [
                      '1.2 Endereço',
                      `${displayedFormData.etapa1.logradouro}, ${displayedFormData.etapa1.numero}${
                        displayedFormData.etapa1.complemento ? ` - ${displayedFormData.etapa1.complemento}` : ''
                      } · ${displayedFormData.etapa1.bairro} · ${displayedFormData.etapa1.cidade}/${displayedFormData.etapa1.uf} (CEP ${displayedFormData.etapa1.cep})`,
                    ],
                    ['1.2 Horário de operação', displayedFormData.etapa1.horarioOperacao],
                    ['1.2 Possui filiais?', displayedFormData.etapa1.possuiFiliais],
                    ...(displayedFormData.etapa1.possuiFiliais === 'Sim'
                      ? ([['1.2 Detalhes das filiais', displayedFormData.etapa1.detalhesFiliais]] as Array<[string, string]>)
                      : []),
                  ]}
                />

                <DetailSection
                  title="Etapa 2: Responsáveis e contatos"
                  icon={Users}
                  tone="blue"
                  items={[
                    [
                      '2.1 Responsável principal',
                      `${displayedFormData.etapa2.principalNome} · ${displayedFormData.etapa2.principalCargo} · ${displayedFormData.etapa2.principalEmail} · ${displayedFormData.etapa2.principalTelefone}`,
                    ],
                    ['2.1.1 Técnico é o mesmo?', displayedFormData.etapa2.tecnicoMesmoQuePrincipal],
                    ...(displayedFormData.etapa2.tecnicoMesmoQuePrincipal === 'Não'
                      ? ([
                          [
                            '2.1.1 Responsável técnico',
                            `${displayedFormData.etapa2.tecnicoNome} · ${displayedFormData.etapa2.tecnicoCargo} · ${displayedFormData.etapa2.tecnicoEmail} · ${displayedFormData.etapa2.tecnicoTelefone}`,
                          ],
                        ] as Array<[string, string]>)
                      : []),
                    ['2.1.1 Canais preferenciais', displayedFormData.etapa2.canaisPreferenciais.join(', ')],
                    ['2.2 Administrativo é o mesmo?', displayedFormData.etapa2.adminMesmoQuePrincipal],
                    ...(displayedFormData.etapa2.adminMesmoQuePrincipal === 'Não'
                      ? ([
                          [
                            '2.2 Responsável administrativo',
                            `${displayedFormData.etapa2.adminNome} · ${displayedFormData.etapa2.adminCargo} · ${displayedFormData.etapa2.adminEmail} · ${displayedFormData.etapa2.adminTelefone}`,
                          ],
                        ] as Array<[string, string]>)
                      : []),
                    ['2.3 Escalonamento crítico?', displayedFormData.etapa2.possuiEscalonamento],
                    ...(displayedFormData.etapa2.possuiEscalonamento === 'Sim'
                      ? ([['2.3 Contatos de escalonamento', displayedFormData.etapa2.contatosEscalonamento]] as Array<[string, string]>)
                      : []),
                  ]}
                />

                <DetailSection
                  title="Etapa 3: Serviços, Sustentação, Ambiente e Governança"
                  icon={Server}
                  tone="slate"
                  items={[
                    ['3.1 Serviços contratados', displayedFormData.etapa3.servicosContratados.join(', ')],
                    ['3.1 Outro serviço', displayedFormData.etapa3.outroServico],
                    ['3.1.1 Monitoração / SRE', displayedFormData.etapa3.detalhesTecnicosServicos.ferramentasMonitoramento],
                    ['3.1.1 Cloud / Redes', displayedFormData.etapa3.detalhesTecnicosServicos.tecnologiasCloudRedes],
                    ['3.1.1 Bancos de Dados / Middleware', displayedFormData.etapa3.detalhesTecnicosServicos.bancosDadosAplicacoes],
                    ['3.1.1 Backup / Retenção', displayedFormData.etapa3.detalhesTecnicosServicos.politicaBackupRetencao],
                    ['3.1.1 Cibersegurança / SOC', displayedFormData.etapa3.detalhesTecnicosServicos.ferramentasSeguranca],
                    ['3.2 Cliente é sustentação?', displayedFormData.etapa3.clienteSustentacao],
                    ...(displayedFormData.etapa3.clienteSustentacao === 'Sim'
                      ? displayedFormData.etapa3.ambientes.map(
                          (amb, idx): [string, string] => [
                            `3.2 Ambiente #${idx + 1} (${amb.nomeAmbiente})`,
                            `${amb.modeloAmbiente || 'Não informado'} · Criticidade: ${amb.criticidade || 'Não informado'} · Servidores: ${
                              amb.qtdServidores || '0'
                            } · Estações: ${amb.qtdEstacoes || '0'} · Provedores: ${
                              amb.provedoresUso.join(', ') || 'Não informado'
                            }${amb.observacoesAmbiente ? ` · Obs.: ${amb.observacoesAmbiente}` : ''}`,
                          ],
                        )
                      : []),
                    ['3.3 Possui VPN?', displayedFormData.etapa3.possuiVpn],
                    ...(displayedFormData.etapa3.possuiVpn === 'Sim'
                      ? ([['3.3 Detalhes VPN', displayedFormData.etapa3.detalhesVpn]] as Array<[string, string]>)
                      : []),
                    ['3.3 Janela de manutenção?', displayedFormData.etapa3.possuiJanelaManutencao],
                    ...(displayedFormData.etapa3.possuiJanelaManutencao === 'Sim'
                      ? ([['3.3 Horários da janela', displayedFormData.etapa3.janelaManutencaoDescricao]] as Array<[string, string]>)
                      : []),
                    ['3.3 Observações técnicas', displayedFormData.etapa3.observacoesTecnicas],
                    [
                      '3.4.1 Chamados (Origem)',
                      `${displayedFormData.etapa3.governanca.chamado.origemPortal || 'Não informado'}${
                        displayedFormData.etapa3.governanca.chamado.nomeFerramentaCliente
                          ? ` (${displayedFormData.etapa3.governanca.chamado.nomeFerramentaCliente})`
                          : ''
                      }`,
                    ],
                    [
                      '3.4.1 Critérios de prioridade / SLA',
                      `${displayedFormData.etapa3.governanca.chamado.criteriosPrioridade || 'Não informado'} · Relatório SLA: ${
                        displayedFormData.etapa3.governanca.chamado.exigeRelatorioSla || 'Não informado'
                      }${
                        displayedFormData.etapa3.governanca.chamado.periodicidadeRelatorio
                          ? ` (${displayedFormData.etapa3.governanca.chamado.periodicidadeRelatorio})`
                          : ''
                      }`,
                    ],
                    [
                      '3.4.2 Requisições (Aprovação)',
                      `${displayedFormData.etapa3.governanca.requisicao.fluxoAprovacao || 'Não informado'}${
                        displayedFormData.etapa3.governanca.requisicao.aprovadoresRequisicao
                          ? ` · Aprovadores: ${displayedFormData.etapa3.governanca.requisicao.aprovadoresRequisicao}`
                          : ''
                      }`,
                    ],
                    ['3.4.2 Requisições recorrentes', displayedFormData.etapa3.governanca.requisicao.tiposRecorrentes],
                    [
                      '3.4.3 Gestão de Problemas (PRB)',
                      displayedFormData.etapa3.governanca.prb.possuiGestaoPrb === 'Sim'
                        ? `Sim · Critério: ${displayedFormData.etapa3.governanca.prb.criterioAberturaPrb} · Participantes: ${
                            displayedFormData.etapa3.governanca.prb.participantesRca || 'Não informado'
                          }`
                        : displayedFormData.etapa3.governanca.prb.possuiGestaoPrb || 'Não informado',
                    ],
                    [
                      '3.4.4 Gestão de Mudanças (GMUD)',
                      displayedFormData.etapa3.governanca.gmud.exigeGmudFormal === 'Sim'
                        ? `Sim · Aprovadores: ${displayedFormData.etapa3.governanca.gmud.aprovadoresGmud} · Antecedência: ${
                            displayedFormData.etapa3.governanca.gmud.antecedenciaMinima || 'Não informado'
                          } · Janela: ${displayedFormData.etapa3.governanca.gmud.janelaMudancas || 'Não informado'}`
                        : displayedFormData.etapa3.governanca.gmud.exigeGmudFormal || 'Não informado',
                    ],
                  ]}
                />

                <DetailSection
                  title="Etapa 4: Informações complementares"
                  icon={FileText}
                  tone="neutral"
                  items={[
                    ['4.1 Documentação prévia?', displayedFormData.etapa4.possuiDocumentacaoPrevia],
                    ...(displayedFormData.etapa4.possuiDocumentacaoPrevia === 'Sim'
                      ? ([['4.1 Descrição documentação', displayedFormData.etapa4.descricaoDocumentacao]] as Array<[string, string]>)
                      : []),
                    ['4.2 Restrições operacionais?', displayedFormData.etapa4.possuiRestricoes],
                    ...(displayedFormData.etapa4.possuiRestricoes === 'Sim'
                      ? ([['4.2 Detalhes restrições', displayedFormData.etapa4.detalhesRestricoes]] as Array<[string, string]>)
                      : []),
                    ['4.2 Data desejada de início', displayedFormData.etapa4.dataInicioDesejada],
                    ['4.2 Observações gerais', displayedFormData.etapa4.observacoesGerais],
                  ]}
                />

                <div className="border border-[#BDD9D0] dark:border-[#1B574E] rounded-[12px] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#DCE9E4] dark:bg-[#122036] border-b border-[#BDD9D0] dark:border-[#1B574E] flex items-center gap-2">
                    <Paperclip className="w-3.5 h-3.5 text-[#006E5E] dark:text-[#34D1B8]" strokeWidth={2} aria-hidden="true" />
                    <h3 className="font-display text-xs font-semibold text-[#17243B] dark:text-[#FFFFFF]">
                      Documentos anexados ({detail.attachments.length})
                    </h3>
                  </div>
                  {detail.attachments.length === 0 ? (
                    <p className="p-4 text-xs text-[#5C646C] dark:text-[#A4B5C7]">Nenhum anexo enviado pelo cliente.</p>
                  ) : (
                    <ul className="divide-y divide-[#E2EAE6] dark:divide-[#203049] bg-[#FFFFFF] dark:bg-[#17243B]">
                      {detail.attachments.map((att) => (
                        <li key={att.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Paperclip className="w-3.5 h-3.5 text-[#00A88F] dark:text-[#23C9AF] shrink-0" strokeWidth={1.75} />
                            <span className="font-medium truncate text-[#30343B] dark:text-[#FFFFFF]">{att.originalName}</span>
                            <span className="font-mono text-[#5C646C] dark:text-[#A4B5C7]">{(att.sizeBytes / 1024).toFixed(1)} KB</span>
                          </div>
                          {canDownload && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadAttachment(att)}
                              className="inline-flex items-center gap-1 text-[#00A88F] dark:text-[#23C9AF] font-medium hover:underline cursor-pointer shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                              Baixar
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: ACEITE & ASSINATURA */}
            {activeTab === 'aceite' && (
              <div className="space-y-5">
                {!displayedAcceptance ? (
                  <Alert tone="info">O cliente ainda não formalizou o aceite eletrônico e a assinatura.</Alert>
                ) : (
                  <div className="border border-[#BDD9D0] dark:border-[#1B574E] rounded-[12px] overflow-hidden bg-[#FFFFFF] dark:bg-[#17243B]">
                    <div className="px-5 py-3 bg-[#E5F2EE] dark:bg-[#0D2B27] border-b border-[#C6E5DB] dark:border-[#1B574E] flex items-center gap-2 text-[#006E5E] dark:text-[#4ADBC3] font-semibold text-xs">
                      <ShieldCheck className="w-4 h-4" strokeWidth={2} />
                      Formalização eletrônica registrada (Versão v{displayedAcceptance.versionNumber})
                    </div>
                    <div className="p-5 space-y-5">

                    <dl className="grid sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Nome do signatário</dt>
                        <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{displayedAcceptance.signerName}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Cargo / Função</dt>
                        <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{displayedAcceptance.signerRole}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">E-mail confirmado</dt>
                        <dd className="font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{displayedAcceptance.signerEmail}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Versão do Termo aceito</dt>
                        <dd className="font-mono font-medium text-[#30343B] dark:text-[#FFFFFF] mt-0.5">v{displayedAcceptance.termsVersion}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Data/hora do aceite</dt>
                        <dd className="font-mono text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{new Date(displayedAcceptance.acceptedAt).toLocaleString('pt-BR')}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Data/hora do envio</dt>
                        <dd className="font-mono text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{new Date(displayedAcceptance.submittedAt).toLocaleString('pt-BR')}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">IP de origem</dt>
                        <dd className="font-mono text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{displayedAcceptance.clientIp}</dd>
                      </div>
                      <div>
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">Agente do navegador</dt>
                        <dd className="font-mono truncate text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{displayedAcceptance.userAgent}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-[#5C646C] dark:text-[#A4B5C7]">SHA-256 dos dados submetidos</dt>
                        <dd className="font-mono text-[11px] break-all text-[#30343B] dark:text-[#FFFFFF] mt-0.5">{displayedAcceptance.payloadSha256}</dd>
                      </div>
                    </dl>

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#5C646C] dark:text-[#A4B5C7]">Assinatura capturada:</p>
                      <div className="max-w-md rounded-[8px] border border-[#D4DFDA] dark:border-[#273957] bg-[#FFFFFF] p-3">
                        <img
                          src={displayedAcceptance.signatureDataUrl}
                          alt="Assinatura capturada"
                          className="w-full h-32 object-contain"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#5C646C] dark:text-[#A4B5C7]">
                        Snapshot do Termo de Ciência aceito:
                      </p>
                      <div className="p-4 ic-surface-subtle text-xs leading-relaxed whitespace-pre-line max-h-48 overflow-y-auto text-[#5C646C] dark:text-[#A4B5C7]">
                        {displayedAcceptance.termsSnapshot}
                      </div>
                    </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CHECKLIST & OBSERVAÇÕES INTERNAS (PRIVATE) */}
            {activeTab === 'interno' && (
              <div className="space-y-6">
                <Alert tone="info">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    Área exclusiva da equipe interna. Nenhuma marcação de checklist ou observação registrada aqui fica visível para o cliente.
                  </span>
                </Alert>

                <div className="space-y-2.5">
                  <h3 className="font-display text-[13px] font-semibold text-[#30343B] dark:text-[#FFFFFF]">
                    Checklist interno de conferência
                  </h3>
                  <div className="border border-[#D4DFDA] dark:border-[#273957] rounded-[8px] divide-y divide-[#E2EAE6] dark:divide-[#203049] bg-[#FFFFFF] dark:bg-[#17243B] overflow-hidden">
                    {detail.internalChecklist.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!canChecklist}
                        onClick={() => void handleToggleChecklist(item.id, !item.completed)}
                        className="w-full flex items-start gap-3 px-4 py-2.5 hover:bg-[#F7F5F0] dark:hover:bg-[#1F304D] text-left transition-colors cursor-pointer disabled:opacity-75 disabled:cursor-default"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded-[4px] flex items-center justify-center border shrink-0 ${
                            item.completed
                              ? 'ic-gradient-bg border-transparent text-white'
                              : 'border-[#BCCBC5] dark:border-[#364D73]'
                          }`}
                        >
                          {item.completed && <Check className="w-3 h-3" strokeWidth={2.25} aria-hidden="true" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-medium ${
                              item.completed ? 'line-through text-[#7E868C] dark:text-[#758AA1]' : 'text-[#30343B] dark:text-[#FFFFFF]'
                            }`}
                          >
                            {item.label}
                          </p>
                          {item.updatedBy && item.updatedAt && (
                            <p className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7] mt-0.5">
                              {item.completed ? 'Concluído' : 'Atualizado'} por {item.updatedBy} em{' '}
                              {new Date(item.updatedAt).toLocaleString('pt-BR')}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-display text-[13px] font-semibold text-[#30343B] dark:text-[#FFFFFF] flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#5C646C] dark:text-[#A4B5C7]" strokeWidth={1.75} aria-hidden="true" />
                    Observações internas da equipe
                  </h3>

                  {canNotes && (
                    <form onSubmit={handleAddNote} className="space-y-2">
                      <textarea
                        rows={3}
                        aria-label="Nova observação interna"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Registre observações técnicas, riscos mapeados ou alinhamentos internos..."
                        className="ic-input text-xs"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={busy || noteInput.trim().length < 2}
                          className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover disabled:opacity-50 cursor-pointer"
                        >
                          <MessageSquarePlus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Registrar observação
                        </button>
                      </div>
                    </form>
                  )}

                  {detail.internalNotes.length === 0 ? (
                    <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">Nenhuma observação interna registrada ainda.</p>
                  ) : (
                    <ul className="divide-y divide-[#E2EAE6] dark:divide-[#203049] border border-[#D4DFDA] dark:border-[#273957] rounded-[8px] overflow-hidden">
                      {detail.internalNotes.map((n) => (
                        <li key={n.id} className="p-3.5 space-y-1.5 bg-[#FFFFFF] dark:bg-[#17243B]">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <InitialsAvatar name={n.authorName} tone="lavender" size="sm" />
                              <span className="font-medium text-[#30343B] dark:text-[#FFFFFF] truncate">{n.authorName}</span>
                            </span>
                            <span className="font-mono shrink-0">{new Date(n.createdAt).toLocaleString('pt-BR')}</span>
                          </div>
                          <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7] whitespace-pre-line pl-9">{n.note}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: HISTÓRICO */}
            {activeTab === 'historico' && (
              <div className="border border-[#D4DFDA] dark:border-[#273957] rounded-[8px] divide-y divide-[#E2EAE6] dark:divide-[#203049] overflow-hidden bg-[#FFFFFF] dark:bg-[#17243B]">
                {detail.history.map((h) => (
                  <div key={h.id} className="px-4 py-3 flex items-start gap-2.5">
                    <History className="w-3.5 h-3.5 text-[#5C646C] dark:text-[#A4B5C7] mt-0.5 shrink-0" strokeWidth={1.75} />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#30343B] dark:text-[#FFFFFF]">{h.action}</p>
                        <span className="font-mono text-[11px] text-[#5C646C] dark:text-[#A4B5C7]">
                          {new Date(h.createdAt).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C646C] dark:text-[#A4B5C7]">{h.details}</p>
                      <p className="text-[11px] text-[#7E868C] dark:text-[#758AA1]">
                        Por: {h.actorName} ({h.actorType === 'client' ? 'Cliente' : 'Equipe Interna'})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmationDialog
        open={confirmCancelOpen}
        title="Cancelar processo de onboarding"
        description={
          detail
            ? `Ao cancelar o onboarding de "${detail.clientName}", o portal do cliente deixará de aceitar alterações. Confirma o cancelamento?`
            : ''
        }
        confirmLabel="Confirmar cancelamento"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => void handleStatusChange('cancelado')}
      />
    </>
  );
}

function getOnboardingStageIndex(status: OnboardingStatus): number {
  switch (status) {
    case 'link_gerado':
    case 'aguardando_preenchimento':
      return 0;
    case 'em_preenchimento':
      return 1;
    case 'enviado_pelo_cliente':
      return 2;
    case 'em_analise_interna':
    case 'aguardando_complementacao':
      return 3;
    case 'aprovado':
    case 'concluido':
      return 4;
    default:
      return 0;
  }
}

function DetailSection({
  title,
  items,
  icon: Icon,
  tone = 'neutral',
}: {
  title: string;
  items: Array<[string, string]>;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  tone?: 'jade' | 'blue' | 'slate' | 'neutral';
}) {
  const palette = {
    jade: {
      border: 'border-[#BDD9D0] dark:border-[#1B574E]',
      header: 'bg-[#DCEEE8] dark:bg-[#0D2B27] border-[#BDD9D0] dark:border-[#1B574E]',
      icon: 'bg-[#C6E5DB] dark:bg-[#133F39] text-[#006E5E] dark:text-[#4ADBC3]',
      body: 'bg-[#F6FBF9] dark:bg-[#122026]',
    },
    blue: {
      border: 'border-[#C5D5F3] dark:border-[#264173]',
      header: 'bg-[#E2ECFA] dark:bg-[#132340] border-[#C5D5F3] dark:border-[#264173]',
      icon: 'bg-[#CFE0FA] dark:bg-[#1D335C] text-[#2448AD] dark:text-[#8FB0F7]',
      body: 'bg-[#F6F9FE] dark:bg-[#121D32]',
    },
    slate: {
      border: 'border-[#C7D3D9] dark:border-[#2C3F5E]',
      header: 'bg-[#E2E9EC] dark:bg-[#162235] border-[#C7D3D9] dark:border-[#2C3F5E]',
      icon: 'bg-[#D0DCE2] dark:bg-[#223450] text-[#17243B] dark:text-[#C4D3E3]',
      body: 'bg-[#F5F8F9] dark:bg-[#131C2A]',
    },
    neutral: {
      border: 'border-[#D8D4CB] dark:border-[#2C384B]',
      header: 'bg-[#EEECE6] dark:bg-[#1A2433] border-[#D8D4CB] dark:border-[#2C384B]',
      icon: 'bg-[#E0DCD2] dark:bg-[#253246] text-[#30343B] dark:text-[#C5CFD9]',
      body: 'bg-[#FAF9F6] dark:bg-[#151D28]',
    },
  }[tone];

  return (
    <div className={`border ${palette.border} rounded-[12px] overflow-hidden`}>
      <div className={`px-4 py-2.5 border-b ${palette.header} flex items-center gap-2`}>
        {Icon && (
          <span
            aria-hidden="true"
            className={`w-6 h-6 rounded-[6px] ${palette.icon} inline-flex items-center justify-center shrink-0`}
          >
            <Icon className="w-3.5 h-3.5" strokeWidth={2} />
          </span>
        )}
        <h3 className="font-display text-xs font-semibold text-[#17243B] dark:text-[#FFFFFF]">{title}</h3>
      </div>
      <dl className={`grid sm:grid-cols-2 gap-x-6 gap-y-3.5 p-4 text-xs ${palette.body}`}>
        {items.map(([label, val]) => (
          <div key={label} className="space-y-0.5">
            <dt className="text-[11px] text-[#5C646C] dark:text-[#A4B5C7] font-medium">{label}</dt>
            <dd className="font-semibold text-[#17243B] dark:text-[#FFFFFF] break-words">
              {val && val.trim() ? val : 'Não informado'}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

