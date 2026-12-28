import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  KeyRound,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldOff,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Alert,
  Badge,
  ConfirmationDialog,
  DataTable,
  Drawer,
  FilterBar,
  FormField,
  InitialsAvatar,
  PageHeader,
  SearchInput,
  Select,
  StatCard,
  type DataTableColumn,
} from '../components/ui';
import {
  ALL_PERMISSIONS,
  INTERNAL_ROLES,
  PERMISSION_CATALOG,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_META,
  hasPermission,
  type InternalRole,
  type PermissionKey,
} from '../shared/rbac';

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: InternalRole;
  permissions: PermissionKey[];
  active: boolean;
  mfaEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

const CRITICAL_PERMISSIONS = new Set<PermissionKey>([
  'users.manage_admins',
  'permissions.manage',
  'security.backups',
  'policies.configure',
]);

function getRoleBadgeTone(role: InternalRole) {
  if (role === 'superadmin') return 'brand' as const;
  if (role === 'admin') return 'info' as const;
  if (role === 'auditor') return 'warning' as const;
  return 'neutral' as const;
}

export function AdminUsersPermissionsView({
  authToken,
  currentUserId,
  userPermissions,
  onUsersChanged,
  onNavigateDashboard,
}: {
  authToken: string;
  currentUserId: string;
  userPermissions: PermissionKey[];
  onUsersChanged: () => void;
  onNavigateDashboard?: () => void;
}) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Table search & filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Create Drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InternalRole>('analyst');
  const [password, setPassword] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit / Permissions Drawer
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editRole, setEditRole] = useState<InternalRole>('analyst');
  const [editPermissions, setEditPermissions] = useState<PermissionKey[]>([]);
  const [editJustification, setEditJustification] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Confirmation modal for critical actions
  const [confirmAction, setConfirmAction] = useState<{
    type: 'revoke' | 'reset_mfa';
    user: ManagedUser;
  } | null>(null);

  const canManageUsers = hasPermission(userPermissions, 'users.manage');
  const canManageAdmins = hasPermission(userPermissions, 'users.manage_admins');
  const canManagePermissions = hasPermission(userPermissions, 'permissions.manage');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const json = await res.json();
        setUsers(json.users || []);
      }
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const metrics = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.active).length;
    const admins = users.filter((u) => u.role === 'superadmin' || u.role === 'admin').length;
    return { total, active, admins };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const isLocked = Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now());
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (roleFilter !== 'all' && u.role !== roleFilter) {
        return false;
      }
      if (statusFilter === 'active' && !u.active) return false;
      if (statusFilter === 'revoked' && u.active) return false;
      if (statusFilter === 'locked' && !isLocked) return false;
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const passwordChecks = useMemo(
    () => ({
      length: password.length >= 10,
      upper: /[A-Z]/.test(password),
      lower: /[a-z]/.test(password),
      digit: /\d/.test(password),
    }),
    [password],
  );

  const openCreateDrawer = () => {
    setName('');
    setEmail('');
    setRole('analyst');
    setPassword('');
    setCreateError('');
    setCreateOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setFeedback('');
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ name, email, role, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json.error || 'Erro ao cadastrar usuário.');
        return;
      }
      setCreateOpen(false);
      setFeedback(`Usuário "${json.name}" cadastrado com perfil ${ROLE_META[json.role as InternalRole].label}.`);
      await loadUsers();
      onUsersChanged();
    } finally {
      setCreating(false);
    }
  };

  const openEditor = (u: ManagedUser) => {
    setEditingUser(u);
    setEditRole(u.role);
    setEditPermissions([...u.permissions]);
    setEditJustification('');
    setEditError('');
  };

  const togglePerm = (perm: PermissionKey) => {
    setEditPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const toggleModulePermissions = (mod: string, enable: boolean) => {
    const modKeys = PERMISSION_CATALOG.filter((p) => p.module === mod).map((p) => p.key);
    setEditPermissions((prev) => {
      if (enable) {
        return Array.from(new Set([...prev, ...modKeys]));
      }
      return prev.filter((k) => !modKeys.includes(k));
    });
  };

  const handleSaveEdit = async (extra?: { active?: boolean; unlockAccount?: boolean; resetMfa?: boolean }) => {
    if (!editingUser) return;
    setSavingEdit(true);
    setEditError('');
    setFeedback('');
    try {
      const body: Record<string, unknown> = {
        role: editRole,
        justification: editJustification,
        ...extra,
      };
      if (canManagePermissions) {
        body.permissions = editPermissions;
      }
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json.error || 'Não foi possível atualizar usuário.');
        return;
      }
      setFeedback(`Registro de acesso de "${editingUser.name}" atualizado com sucesso.`);
      setEditingUser(null);
      setConfirmAction(null);
      await loadUsers();
      onUsersChanged();
    } finally {
      setSavingEdit(false);
    }
  };

  const modules = useMemo(() => Array.from(new Set(PERMISSION_CATALOG.map((p) => p.module))), []);

  const columns: DataTableColumn<ManagedUser>[] = [
    {
      key: 'name',
      header: 'Nome',
      sortValue: (u) => u.name,
      render: (u) => (
        <div className="min-w-[190px] flex items-center gap-2.5">
          <InitialsAvatar
            name={u.name}
            tone={
              u.role === 'superadmin' || u.role === 'admin'
                ? 'violet'
                : u.role === 'manager' || u.role === 'analyst'
                  ? 'lavender'
                  : 'blue'
            }
            size="sm"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#29252D] dark:text-[#F3F0EA] truncate">{u.name}</span>
              {u.id === currentUserId && <Badge tone="brand">Você</Badge>}
            </div>
            <p className="text-[11px] font-normal text-[#77716B] dark:text-[#A69FA0] mt-0.5 tabular-nums">
              {u.permissions.length} de {ALL_PERMISSIONS.length} permissões
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'E-mail',
      sortValue: (u) => u.email,
      render: (u) => (
        <span className="text-[#77716B] dark:text-[#A69FA0] whitespace-nowrap">{u.email}</span>
      ),
    },
    {
      key: 'role',
      header: 'Perfil',
      sortValue: (u) => ROLE_META[u.role].label,
      render: (u) => <Badge tone={getRoleBadgeTone(u.role)}>{ROLE_META[u.role].label}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (u) => {
        const isLocked = Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now());
        if (!u.active) return 'revogado';
        if (isLocked) return 'bloqueado';
        return 'ativo';
      },
      render: (u) => {
        const isLocked = Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now());
        if (!u.active) return <Badge tone="danger">Revogado</Badge>;
        if (isLocked) return <Badge tone="warning">Bloqueado</Badge>;
        return <Badge tone="success">Ativo</Badge>;
      },
    },
    {
      key: 'mfa',
      header: 'MFA',
      sortValue: (u) => (u.mfaEnabled ? 1 : 0),
      render: (u) =>
        u.mfaEnabled ? (
          <Badge tone="success">Configurado</Badge>
        ) : (
          <Badge tone="neutral">Pendente</Badge>
        ),
    },
    {
      key: 'lastLoginAt',
      header: 'Último acesso',
      sortValue: (u) => (u.lastLoginAt ? new Date(u.lastLoginAt).getTime() : 0),
      render: (u) => (
        <span className="font-mono text-xs tabular-nums text-[#77716B] dark:text-[#A69FA0] whitespace-nowrap">
          {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('pt-BR') : 'Nunca acessou'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (u) => (
        <button
          type="button"
          onClick={() => openEditor(u)}
          className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#29252D] dark:text-[#EBE6DF] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] hover:border-[#D6CFC2] dark:hover:border-[#3B3447] transition-colors cursor-pointer whitespace-nowrap"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#77716B] dark:text-[#A69FA0]" strokeWidth={1.75} aria-hidden="true" />
          {canManageUsers ? 'Gerenciar acesso' : 'Ver permissões'}
        </button>
      ),
    },
  ];

  const hasFilters = Boolean(search.trim() || roleFilter !== 'all' || statusFilter !== 'all');

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[
          { label: 'Onboard360', onClick: onNavigateDashboard },
          { label: 'Governança' },
          { label: 'Usuários e permissões' },
        ]}
        title="Usuários e permissões"
        description="Gerencie contas da equipe interna, perfis RBAC, MFA e permissões por módulo."
        actions={
          canManageUsers ? (
            <button
              type="button"
              onClick={openCreateDrawer}
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Novo usuário
            </button>
          ) : undefined
        }
      />

      {feedback && <Alert tone="success">{feedback}</Alert>}
      {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}

      {/* 3 Standardized KPI Indicators */}
      <section aria-label="Resumo de usuários" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard
          label="Total de usuários"
          value={metrics.total}
          hint="Contas internas registradas"
          icon={Users}
          iconTone="violet"
          active={statusFilter === 'all' && roleFilter === 'all'}
          onClick={() => {
            setStatusFilter('all');
            setRoleFilter('all');
          }}
        />
        <StatCard
          label="Usuários ativos"
          value={metrics.active}
          hint={`${metrics.total - metrics.active} revogado(s)`}
          icon={Shield}
          iconTone="emerald"
          active={statusFilter === 'active'}
          onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')}
        />
        <StatCard
          label="Administradores"
          value={metrics.admins}
          hint="Superadministradores e Administradores"
          icon={KeyRound}
          iconTone="blue"
          active={roleFilter === 'superadmin' || roleFilter === 'admin'}
          onClick={() => setRoleFilter(roleFilter === 'admin' ? 'all' : 'admin')}
        />
      </section>

      {/* Main Table Surface */}
      <section className="ic-surface overflow-hidden">
        <FilterBar
          hasActiveFilters={hasFilters}
          summaryText={`${filteredUsers.length} usuário(s) exibido(s)`}
          onReset={() => {
            setSearch('');
            setRoleFilter('all');
            setStatusFilter('all');
          }}
        >
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Pesquisar por nome ou e-mail..."
            ariaLabel="Pesquisar usuários por nome ou e-mail"
            className="flex-1 min-w-[220px]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:w-[420px] shrink-0">
            <Select
              ariaLabel="Filtrar por perfil"
              value={roleFilter}
              onChange={setRoleFilter}
              options={[
                { value: 'all', label: 'Todos os perfis' },
                ...INTERNAL_ROLES.map((r) => ({ value: r, label: ROLE_META[r].label })),
              ]}
            />
            <Select
              ariaLabel="Filtrar por status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'Todos os status' },
                { value: 'active', label: 'Somente ativos' },
                { value: 'revoked', label: 'Acesso revogado' },
                { value: 'locked', label: 'Bloqueados por tentativas' },
              ]}
            />
          </div>
        </FilterBar>

        <DataTable
          rows={filteredUsers}
          columns={columns}
          rowKey={(u) => u.id}
          loading={loading}
          loadingLabel="Carregando usuários e permissões..."
          emptyIcon={Users}
          emptyTitle="Nenhum usuário encontrado"
          emptyDescription={
            hasFilters
              ? 'Ajuste ou limpe os filtros aplicados para visualizar os usuários cadastrados.'
              : 'Cadastre o primeiro membro da equipe interna para delegar análises e aprovações.'
          }
          emptyAction={
            hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setRoleFilter('all');
                  setStatusFilter('all');
                }}
                className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] cursor-pointer"
              >
                Limpar filtros
              </button>
            ) : canManageUsers ? (
              <button
                type="button"
                onClick={openCreateDrawer}
                className="h-8 px-3 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover cursor-pointer"
              >
                Cadastrar primeiro usuário
              </button>
            ) : undefined
          }
          pageSize={10}
          initialSortKey="name"
        />
      </section>

      {/* CREATE USER DRAWER */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Novo usuário interno"
        subtitle="Crie uma conta nominal vinculada a um perfil hierárquico de acesso."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#77716B] dark:text-[#A69FA0] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="create-internal-user-form"
              disabled={creating}
              className="h-8 px-3.5 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover transition-colors cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Cadastrando...' : 'Cadastrar usuário'}
            </button>
          </>
        }
      >
        <form id="create-internal-user-form" onSubmit={handleCreateUser} className="space-y-5">
          {createError && <Alert tone="danger">{createError}</Alert>}

          <FormField label="Nome completo" required htmlFor="new-user-name">
            <input
              id="new-user-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Mariana Oliveira"
              className="ic-input"
            />
          </FormField>

          <FormField label="E-mail corporativo" required htmlFor="new-user-email">
            <input
              id="new-user-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com.br"
              className="ic-input"
            />
          </FormField>

          <FormField
            label="Perfil de acesso"
            required
            htmlFor="new-user-role"
            hint={ROLE_META[role].description}
          >
            <Select
              id="new-user-role"
              value={role}
              onChange={(val) => setRole(val as InternalRole)}
              options={INTERNAL_ROLES.map((r) => {
                const restricted = (r === 'superadmin' || r === 'admin') && !canManageAdmins;
                return {
                  value: r,
                  label: restricted
                    ? `${ROLE_META[r].label} (requer permissão administrativa)`
                    : ROLE_META[r].label,
                  disabled: restricted,
                };
              })}
            />
          </FormField>

          {ROLE_META[role].requiresMfa && (
            <Alert tone="info">
              Perfis administrativos solicitam configuração de MFA (autenticador TOTP) no primeiro acesso conforme política de segurança.
            </Alert>
          )}

          <FormField label="Senha inicial" required htmlFor="new-user-password">
            <input
              id="new-user-password"
              type="password"
              required
              minLength={10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 10 caracteres"
              className="ic-input"
            />
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 text-[11px]">
              {[
                { ok: passwordChecks.length, text: 'Mínimo 10 caracteres' },
                { ok: passwordChecks.upper, text: 'Letra maiúscula (A–Z)' },
                { ok: passwordChecks.lower, text: 'Letra minúscula (a–z)' },
                { ok: passwordChecks.digit, text: 'Número (0–9)' },
              ].map((item) => (
                <div
                  key={item.text}
                  className={`flex items-center gap-1.5 ${
                    item.ok
                      ? 'text-emerald-700 dark:text-emerald-300 font-medium'
                      : 'text-[#77716B] dark:text-[#A69FA0]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </FormField>
        </form>
      </Drawer>

      {/* MANAGE ACCESS & GRANULAR PERMISSION MATRIX DRAWER */}
      <Drawer
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={editingUser ? `Permissões e acesso: ${editingUser.name}` : 'Permissões'}
        subtitle={editingUser?.email}
        headerExtra={
          editingUser && (
            <div className="flex items-center gap-2">
              <InitialsAvatar
                name={editingUser.name}
                tone={
                  editingUser.role === 'superadmin' || editingUser.role === 'admin'
                    ? 'violet'
                    : editingUser.role === 'manager' || editingUser.role === 'analyst'
                      ? 'lavender'
                      : 'blue'
                }
                size="sm"
              />
              <Badge tone={editingUser.active ? 'success' : 'danger'}>
                {editingUser.active ? 'Ativo' : 'Revogado'}
              </Badge>
              <Badge tone={editingUser.mfaEnabled ? 'success' : 'neutral'}>
                {editingUser.mfaEnabled ? 'MFA ativo' : 'Sem MFA'}
              </Badge>
            </div>
          )
        }
        size="xl"
        footer={
          editingUser &&
          canManageUsers && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {editingUser.active ? (
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => setConfirmAction({ type: 'revoke', user: editingUser })}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                  >
                    <ShieldOff className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Revogar acesso
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveEdit({ active: true })}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium border border-emerald-300 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Reativar acesso
                  </button>
                )}

                {editingUser.lockedUntil && (
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => void handleSaveEdit({ unlockAccount: true })}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[8px] text-xs font-medium border border-amber-300 dark:border-amber-800/70 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Desbloquear conta
                  </button>
                )}

                {editingUser.mfaEnabled && canManageAdmins && (
                  <button
                    type="button"
                    disabled={savingEdit}
                    onClick={() => setConfirmAction({ type: 'reset_mfa', user: editingUser })}
                    className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] text-[#77716B] dark:text-[#A69FA0] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] transition-colors cursor-pointer"
                  >
                    Redefinir MFA
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="h-8 px-3 rounded-[8px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] bg-[#FCFBF8] dark:bg-[#1C1821] text-[#77716B] dark:text-[#A69FA0] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => void handleSaveEdit()}
                  className="h-8 px-3.5 rounded-[8px] text-xs font-medium text-white ic-gradient-bg ic-gradient-bg-hover transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? 'Salvando...' : 'Salvar alterações'}
                </button>
              </div>
            </>
          )
        }
      >
        {editingUser && (
          <div className="space-y-5">
            {editError && <Alert tone="danger">{editError}</Alert>}

            {/* Base Role & Audit Justification */}
            <div className="grid sm:grid-cols-2 gap-4 pb-5 border-b border-[#ECE7DE] dark:border-[#241F2C]">
              <FormField
                label="Perfil base"
                htmlFor="edit-user-role"
                hint={ROLE_META[editRole].description}
              >
                <Select
                  id="edit-user-role"
                  disabled={!canManageUsers}
                  value={editRole}
                  onChange={(val) => {
                    const r = val as InternalRole;
                    setEditRole(r);
                    setEditPermissions([...ROLE_DEFAULT_PERMISSIONS[r]]);
                  }}
                  options={INTERNAL_ROLES.map((r) => ({
                    value: r,
                    label: ROLE_META[r].label,
                    disabled: (r === 'superadmin' || r === 'admin') && !canManageAdmins,
                  }))}
                />
              </FormField>

              <FormField
                label="Justificativa para auditoria"
                htmlFor="edit-user-justification"
                hint="Registrada na trilha imutável de auditoria ao salvar."
              >
                <input
                  id="edit-user-justification"
                  type="text"
                  disabled={!canManageUsers}
                  value={editJustification}
                  onChange={(e) => setEditJustification(e.target.value)}
                  placeholder="Ex.: Promoção operacional ou revisão trimestral"
                  className="ic-input"
                />
              </FormField>
            </div>

            {/* Module x Action Permission Matrix */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-[13px] font-semibold text-[#29252D] dark:text-[#F3F0EA]">
                    Matriz de permissões por módulo e ação
                  </h3>
                  <p className="text-xs font-normal text-[#77716B] dark:text-[#A69FA0] mt-0.5">
                    {editPermissions.length} de {ALL_PERMISSIONS.length} permissões selecionadas{' '}
                    {!canManagePermissions && '· Modo somente consulta'}
                  </p>
                </div>

                {canManagePermissions && (
                  <button
                    type="button"
                    onClick={() => setEditPermissions([...ROLE_DEFAULT_PERMISSIONS[editRole]])}
                    className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium border border-[#E5E0D6] dark:border-[#2D2736] text-[#29252D] dark:text-[#EBE6DF] hover:bg-[#F0EDE5] dark:hover:bg-[#231E2A] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 text-[#77716B] dark:text-[#A69FA0]" strokeWidth={1.75} aria-hidden="true" />
                    Restaurar padrão do perfil
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {modules.map((mod) => {
                  const modPerms = PERMISSION_CATALOG.filter((p) => p.module === mod);
                  const activeCount = modPerms.filter((p) => editPermissions.includes(p.key)).length;
                  const allChecked = activeCount === modPerms.length;

                  return (
                    <div
                      key={mod}
                      className="rounded-[8px] border border-[#E5E0D6] dark:border-[#2D2736] overflow-hidden"
                    >
                      <div className="px-4 py-2 bg-[#F7F5F0] dark:bg-[#18141D] border-b border-[#E5E0D6] dark:border-[#2D2736] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <h4 className="font-display text-xs font-semibold text-[#29252D] dark:text-[#F3F0EA]">
                            {mod}
                          </h4>
                          <span className="font-mono text-[11px] text-[#77716B] dark:text-[#A69FA0] tabular-nums">
                            {activeCount}/{modPerms.length}
                          </span>
                        </div>

                        {canManagePermissions && (
                          <button
                            type="button"
                            onClick={() => toggleModulePermissions(mod, !allChecked)}
                            className="text-[11px] font-medium text-[#55449A] dark:text-[#B3A3EC] hover:underline cursor-pointer"
                          >
                            {allChecked ? 'Desmarcar módulo' : 'Selecionar módulo'}
                          </button>
                        )}
                      </div>

                      <div className="divide-y divide-[#ECE7DE] dark:divide-[#241F2C] bg-[#FCFBF8] dark:bg-[#1C1821]">
                        {modPerms.map((perm) => {
                          const checked = editPermissions.includes(perm.key);
                          const isCritical = CRITICAL_PERMISSIONS.has(perm.key);

                          return (
                            <label
                              key={perm.key}
                              className={`px-4 py-2.5 flex items-start justify-between gap-4 transition-colors ${
                                canManagePermissions ? 'cursor-pointer hover:bg-[#F7F5F0] dark:hover:bg-[#231E2A]' : ''
                              } ${isCritical && checked ? 'bg-amber-50/35 dark:bg-amber-950/15' : ''}`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  disabled={!canManagePermissions}
                                  checked={checked}
                                  onChange={() => togglePerm(perm.key)}
                                  className="mt-0.5 w-3.5 h-3.5 accent-[#55449A] cursor-pointer disabled:opacity-60 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-medium text-[#29252D] dark:text-[#F3F0EA]">
                                      {perm.label}
                                    </span>
                                    {isCritical && (
                                      <Badge tone="warning">
                                        <ShieldAlert className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                                        Crítica
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[#77716B] dark:text-[#A69FA0] mt-0.5">
                                    {perm.description}
                                  </p>
                                </div>
                              </div>

                              <span className="hidden sm:inline-block font-mono text-[11px] text-[#96908A] dark:text-[#7B7479] shrink-0">
                                {perm.key}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* CONFIRMATION DIALOG FOR CRITICAL ACTIONS */}
      <ConfirmationDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'revoke'
            ? 'Revogar acesso do usuário'
            : 'Redefinir autenticação MFA'
        }
        description={
          confirmAction?.type === 'revoke'
            ? `O usuário "${confirmAction.user.name}" perderá imediatamente o acesso ao painel e todas as sessões ativas serão encerradas.`
            : `O segredo MFA atual de "${confirmAction?.user.name}" será removido. O usuário precisará configurar um novo aplicativo autenticador no próximo login.`
        }
        confirmLabel={confirmAction?.type === 'revoke' ? 'Revogar acesso' : 'Redefinir MFA'}
        tone={confirmAction?.type === 'revoke' ? 'danger' : 'warning'}
        busy={savingEdit}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return;
          if (confirmAction.type === 'revoke') {
            void handleSaveEdit({ active: false });
          } else {
            void handleSaveEdit({ resetMfa: true });
          }
        }}
      />
    </div>
  );
}
