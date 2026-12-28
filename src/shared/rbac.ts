export type InternalRole =
  | 'superadmin'
  | 'admin'
  | 'manager'
  | 'analyst'
  | 'operational'
  | 'auditor';

export type AllPlatformRole = InternalRole | 'client';

export type PermissionKey =
  | 'onboardings.view_all'
  | 'onboardings.view_assigned'
  | 'onboardings.create'
  | 'onboardings.edit'
  | 'onboardings.assign'
  | 'onboardings.request_correction'
  | 'onboardings.approve'
  | 'onboardings.complete'
  | 'onboardings.links_manage'
  | 'checklist.update'
  | 'notes.create'
  | 'documents.view'
  | 'documents.download'
  | 'flows.configure'
  | 'governance.view'
  | 'users.view'
  | 'users.manage'
  | 'users.manage_admins'
  | 'permissions.manage'
  | 'audit.view'
  | 'security.backups'
  | 'privacy.requests_manage'
  | 'policies.configure';

export interface PermissionDefinition {
  key: PermissionKey;
  module: string;
  label: string;
  description: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  {
    key: 'onboardings.view_all',
    module: 'Onboardings',
    label: 'Consultar todos os onboardings',
    description: 'Visualizar qualquer registro de cliente na plataforma.',
  },
  {
    key: 'onboardings.view_assigned',
    module: 'Onboardings',
    label: 'Consultar onboardings atribuídos',
    description: 'Visualizar apenas registros atribuídos ao próprio usuário.',
  },
  {
    key: 'onboardings.create',
    module: 'Onboardings',
    label: 'Cadastrar clientes e criar onboardings',
    description: 'Iniciar novos processos e emitir links individuais.',
  },
  {
    key: 'onboardings.edit',
    module: 'Onboardings',
    label: 'Atualizar registros de onboarding',
    description: 'Alterar status operacionais e revisar informações cadastrais.',
  },
  {
    key: 'onboardings.assign',
    module: 'Onboardings',
    label: 'Distribuir atividades e responsáveis',
    description: 'Atribuir ou reatribuir responsáveis internos nos registros.',
  },
  {
    key: 'onboardings.request_correction',
    module: 'Onboardings',
    label: 'Solicitar complementações',
    description: 'Reabrir formulário para o cliente corrigir ou completar dados.',
  },
  {
    key: 'onboardings.approve',
    module: 'Onboardings',
    label: 'Aprovar onboardings',
    description: 'Conceder aprovação técnica ou gerencial ao onboarding.',
  },
  {
    key: 'onboardings.complete',
    module: 'Onboardings',
    label: 'Concluir ou cancelar onboardings',
    description: 'Finalizar processos aprovados ou encerrar registros.',
  },
  {
    key: 'onboardings.links_manage',
    module: 'Onboardings',
    label: 'Gerenciar links de acesso',
    description: 'Revogar, prorrogar validade ou regenerar tokens de clientes.',
  },
  {
    key: 'checklist.update',
    module: 'Operação e Documentos',
    label: 'Atualizar checklists operacionais',
    description: 'Marcar e desmarcar itens de verificação interna.',
  },
  {
    key: 'notes.create',
    module: 'Operação e Documentos',
    label: 'Incluir observações internas',
    description: 'Registrar notas técnicas e operacionais privadas.',
  },
  {
    key: 'documents.view',
    module: 'Operação e Documentos',
    label: 'Consultar metadados de documentos',
    description: 'Listar arquivos anexados pelos clientes.',
  },
  {
    key: 'documents.download',
    module: 'Operação e Documentos',
    label: 'Baixar documentos anexados',
    description: 'Realizar download dos arquivos enviados pelos clientes.',
  },
  {
    key: 'flows.configure',
    module: 'Configurações e Políticas',
    label: 'Configurar fluxos operacionais',
    description: 'Alterar parâmetros de tempo estimado e fluxo do termo de aceite.',
  },
  {
    key: 'policies.configure',
    module: 'Configurações e Políticas',
    label: 'Configurar políticas e parâmetros LGPD',
    description: 'Editar controlador, encarregado, fornecedores, retenção e termos legais.',
  },
  {
    key: 'privacy.requests_manage',
    module: 'Configurações e Políticas',
    label: 'Gerenciar solicitações de titulares',
    description: 'Consultar e responder pedidos de direitos previstos na LGPD.',
  },
  {
    key: 'governance.view',
    module: 'Governança e Auditoria',
    label: 'Consultar indicadores e relatórios',
    description: 'Acessar o painel de governança operacional e segurança.',
  },
  {
    key: 'audit.view',
    module: 'Governança e Auditoria',
    label: 'Consultar logs de auditoria',
    description: 'Visualizar eventos rastreáveis e integridade da trilha.',
  },
  {
    key: 'security.backups',
    module: 'Governança e Auditoria',
    label: 'Gerenciar backups e restauração',
    description: 'Executar cópias protegidas e testes de integridade/restauração.',
  },
  {
    key: 'users.view',
    module: 'Usuários e Permissões',
    label: 'Consultar usuários e permissões',
    description: 'Visualizar lista de usuários internos e matriz de acesso.',
  },
  {
    key: 'users.manage',
    module: 'Usuários e Permissões',
    label: 'Gerenciar usuários operacionais',
    description: 'Cadastrar analistas, gestores, operacionais e auditores ou revogar acessos.',
  },
  {
    key: 'users.manage_admins',
    module: 'Usuários e Permissões',
    label: 'Gerenciar administradores',
    description: 'Cadastrar ou alterar contas com perfil Administrador ou Superadministrador.',
  },
  {
    key: 'permissions.manage',
    module: 'Usuários e Permissões',
    label: 'Gerenciar permissões granulares',
    description: 'Personalizar permissões individuais por módulo e ação.',
  },
];

export const ALL_PERMISSIONS: PermissionKey[] = PERMISSION_CATALOG.map((p) => p.key);

export const ROLE_META: Record<
  AllPlatformRole,
  {
    label: string;
    description: string;
    requiresMfa: boolean;
    isReadOnly: boolean;
  }
> = {
  superadmin: {
    label: 'Superadministrador',
    description: 'Acesso completo à plataforma, gestão de administradores, permissões, políticas e auditoria.',
    requiresMfa: true,
    isReadOnly: false,
  },
  admin: {
    label: 'Administrador',
    description: 'Gestão de usuários, clientes, onboardings, documentos, fluxos operacionais e relatórios.',
    requiresMfa: true,
    isReadOnly: false,
  },
  manager: {
    label: 'Gestor',
    description: 'Acompanhamento de onboardings, distribuição de atividades, equipe, indicadores e aprovações.',
    requiresMfa: false,
    isReadOnly: false,
  },
  analyst: {
    label: 'Analista',
    description: 'Análise cadastral, solicitação de complementações, atualização e aprovação conforme alçada.',
    requiresMfa: false,
    isReadOnly: false,
  },
  operational: {
    label: 'Operacional',
    description: 'Consulta de registros atribuídos, atualização de checklists e inclusão de notas operacionais.',
    requiresMfa: false,
    isReadOnly: false,
  },
  auditor: {
    label: 'Auditor',
    description: 'Consulta somente leitura de registros, logs de auditoria, documentos e históricos.',
    requiresMfa: false,
    isReadOnly: true,
  },
  client: {
    label: 'Cliente',
    description: 'Acesso exclusivo ao próprio onboarding por link individual, envio de anexos e aceite.',
    requiresMfa: false,
    isReadOnly: false,
  },
};

export const ROLE_DEFAULT_PERMISSIONS: Record<InternalRole, PermissionKey[]> = {
  superadmin: [...ALL_PERMISSIONS],
  admin: [
    'onboardings.view_all',
    'onboardings.create',
    'onboardings.edit',
    'onboardings.assign',
    'onboardings.request_correction',
    'onboardings.approve',
    'onboardings.complete',
    'onboardings.links_manage',
    'checklist.update',
    'notes.create',
    'documents.view',
    'documents.download',
    'flows.configure',
    'policies.configure',
    'privacy.requests_manage',
    'governance.view',
    'users.view',
    'users.manage',
    'audit.view',
  ],
  manager: [
    'onboardings.view_all',
    'onboardings.assign',
    'onboardings.approve',
    'checklist.update',
    'notes.create',
    'documents.view',
    'documents.download',
    'governance.view',
    'users.view',
  ],
  analyst: [
    'onboardings.view_all',
    'onboardings.edit',
    'onboardings.request_correction',
    'onboardings.approve',
    'checklist.update',
    'notes.create',
    'documents.view',
    'documents.download',
  ],
  operational: [
    'onboardings.view_assigned',
    'checklist.update',
    'notes.create',
    'documents.view',
  ],
  auditor: [
    'onboardings.view_all',
    'documents.view',
    'audit.view',
    'governance.view',
    'users.view',
  ],
};

export const INTERNAL_ROLES: InternalRole[] = [
  'superadmin',
  'admin',
  'manager',
  'analyst',
  'operational',
  'auditor',
];

export function normalizeInternalRole(raw: string | undefined | null): InternalRole {
  if (raw === 'superadmin') return 'superadmin';
  if (raw === 'admin') return 'admin';
  if (raw === 'manager') return 'manager';
  if (raw === 'operational') return 'operational';
  if (raw === 'auditor') return 'auditor';
  return 'analyst';
}

export function sanitizePermissions(list: unknown, fallbackRole: InternalRole): PermissionKey[] {
  if (!Array.isArray(list)) {
    return [...ROLE_DEFAULT_PERMISSIONS[fallbackRole]];
  }
  const validSet = new Set<PermissionKey>();
  for (const item of list) {
    if (typeof item === 'string' && (ALL_PERMISSIONS as string[]).includes(item)) {
      validSet.add(item as PermissionKey);
    }
  }
  return Array.from(validSet);
}

export function hasPermission(userPermissions: readonly string[] | undefined, permission: PermissionKey): boolean {
  if (!userPermissions) return false;
  return userPermissions.includes(permission);
}
