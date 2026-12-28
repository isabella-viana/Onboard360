export type OnboardingStatus =
  | 'link_gerado'
  | 'aguardando_preenchimento'
  | 'em_preenchimento'
  | 'enviado_pelo_cliente'
  | 'em_analise_interna'
  | 'aguardando_complementacao'
  | 'aprovado'
  | 'concluido'
  | 'cancelado';

export const ONBOARDING_STATUS_ORDER: OnboardingStatus[] = [
  'link_gerado',
  'aguardando_preenchimento',
  'em_preenchimento',
  'enviado_pelo_cliente',
  'em_analise_interna',
  'aguardando_complementacao',
  'aprovado',
  'concluido',
  'cancelado',
];

export const ONBOARDING_STATUS_META: Record<
  OnboardingStatus,
  { label: string; shortLabel: string; description: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'brand' }
> = {
  link_gerado: {
    label: 'Link gerado',
    shortLabel: 'Link gerado',
    description: 'Link exclusivo emitido para envio ao cliente.',
    tone: 'neutral',
  },
  aguardando_preenchimento: {
    label: 'Aguardando preenchimento',
    shortLabel: 'Aguardando',
    description: 'Cliente acessou o portal e ainda não salvou dados.',
    tone: 'info',
  },
  em_preenchimento: {
    label: 'Em preenchimento',
    shortLabel: 'Em preenchimento',
    description: 'Rascunho iniciado e salvo pelo cliente.',
    tone: 'brand',
  },
  enviado_pelo_cliente: {
    label: 'Enviado pelo cliente',
    shortLabel: 'Enviado',
    description: 'Formulário formalizado com aceite e assinatura eletrônica.',
    tone: 'info',
  },
  em_analise_interna: {
    label: 'Em análise interna',
    shortLabel: 'Em análise',
    description: 'Equipe responsável está revisando os dados e anexos.',
    tone: 'brand',
  },
  aguardando_complementacao: {
    label: 'Aguardando complementação',
    shortLabel: 'Com pendências',
    description: 'Ajustes ou informações adicionais solicitados ao cliente.',
    tone: 'warning',
  },
  aprovado: {
    label: 'Aprovado',
    shortLabel: 'Aprovado',
    description: 'Dados validados e onboarding aprovado pela equipe.',
    tone: 'success',
  },
  concluido: {
    label: 'Concluído',
    shortLabel: 'Concluído',
    description: 'Processo de onboarding finalizado e entregue à operação.',
    tone: 'success',
  },
  cancelado: {
    label: 'Cancelado',
    shortLabel: 'Cancelado',
    description: 'Onboarding encerrado ou cancelado.',
    tone: 'danger',
  },
};

export interface ServiceCatalogItem {
  code: string;
  name: string;
}

export interface ServiceCatalogGroup {
  id: string;
  title: string;
  subtitle: string;
  items: ServiceCatalogItem[];
}

export const CATALOGO_SERVICOS_GRUPOS: ServiceCatalogGroup[] = [
  {
    id: 'operacoes',
    title: 'Operações e Serviços Gerenciados',
    subtitle: 'Operação contínua, SRE, DevOps, dados e segurança.',
    items: [
      { code: 'OPS', name: 'SERVIÇOS GERENCIADOS' },
      { code: 'SRE', name: 'MONITORAÇÃO SRE' },
      { code: 'DVO', name: 'DEVOPS' },
      { code: 'INT', name: 'INTEGRAÇÕES' },
      { code: 'FIN', name: 'FINOPS' },
      { code: 'DTB', name: 'BANCO DE DADOS' },
      { code: 'CSI', name: 'CIBERSECURITY' },
    ],
  },
  {
    id: 'infraestrutura',
    title: 'Plataformas e Infraestrutura',
    subtitle: 'Especialidades técnicas de nuvem, redes, sistemas e backup.',
    items: [
      { code: 'CLD', name: 'MULTICLOUD' },
      { code: 'NET', name: 'NETWORK' },
      { code: 'MCS', name: 'MICROSOFT' },
      { code: 'LNX', name: 'LINUX' },
      { code: 'STG', name: 'STORAGE' },
      { code: 'BKP', name: 'BACKUP' },
      { code: 'VTL', name: 'VIRTUALIZAÇÃO' },
    ],
  },
  {
    id: 'entrega',
    title: 'Modelos de Entrega e Governança',
    subtitle: 'Alocação, projetos, governança operacional e service delivery.',
    items: [
      { code: 'BCH', name: 'BANCO DE HORAS' },
      { code: 'BSH', name: 'BODYSHOP' },
      { code: 'LPU', name: 'LPU' },
      { code: 'PRJ', name: 'PROJETO' },
      { code: 'GOV', name: 'GOVERNANÇA' },
      { code: 'SDM', name: 'SERVICE DELIVERY' },
    ],
  },
];

export interface AmbienteItem {
  id: string;
  nomeAmbiente: string;
  modeloAmbiente: string;
  provedoresUso: string[];
  qtdServidores: string;
  qtdEstacoes: string;
  criticidade: string;
  observacoesAmbiente: string;
}

export function createEmptyAmbiente(index = 1): AmbienteItem {
  return {
    id: `amb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    nomeAmbiente: index === 1 ? 'Ambiente Principal (Produção)' : `Ambiente ${index}`,
    modeloAmbiente: '',
    provedoresUso: [],
    qtdServidores: '',
    qtdEstacoes: '',
    criticidade: '',
    observacoesAmbiente: '',
  };
}

export interface OnboardingFormData {
  // Etapa 1: Identificação do cliente (1.1, 1.2)
  etapa1: {
    razaoSocial: string;
    nomeFantasia: string;
    cnpj: string;
    inscricaoEstadualMunicipal: string;
    website: string;
    segmento: string;
    colaboradoresFaixa: string;
    cep: string;
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    uf: string;
    horarioOperacao: string;
    possuiFiliais: 'Sim' | 'Não' | '';
    detalhesFiliais: string;
  };
  // Etapa 2: Responsáveis e contatos (2.1, 2.1.1, 2.2, 2.3)
  etapa2: {
    principalNome: string;
    principalCargo: string;
    principalEmail: string;
    principalTelefone: string;
    tecnicoMesmoQuePrincipal: 'Sim' | 'Não' | '';
    tecnicoNome: string;
    tecnicoCargo: string;
    tecnicoEmail: string;
    tecnicoTelefone: string;
    canaisPreferenciais: string[];
    adminMesmoQuePrincipal: 'Sim' | 'Não' | '';
    adminNome: string;
    adminCargo: string;
    adminEmail: string;
    adminTelefone: string;
    possuiEscalonamento: 'Sim' | 'Não' | '';
    contatosEscalonamento: string;
  };
  // Etapa 3: Serviços, Detalhamento Técnico, Ambientes de Sustentação & Governança (3.1, 3.1.1, 3.2, 3.3, 3.4)
  etapa3: {
    servicosContratados: string[];
    outroServico: string;
    detalhesTecnicosServicos: {
      ferramentasMonitoramento: string;
      tecnologiasCloudRedes: string;
      bancosDadosAplicacoes: string;
      politicaBackupRetencao: string;
      ferramentasSeguranca: string;
    };
    clienteSustentacao: 'Sim' | 'Não' | '';
    ambientes: AmbienteItem[];
    // Legacy compatibility fields (auto-synced from first environment)
    modeloAmbiente?: string;
    provedoresUso?: string[];
    qtdServidores?: string;
    qtdEstacoes?: string;
    possuiVpn: 'Sim' | 'Não' | '';
    detalhesVpn: string;
    possuiJanelaManutencao: 'Sim' | 'Não' | '';
    janelaManutencaoDescricao: string;
    observacoesTecnicas: string;
    governanca: {
      chamado: {
        origemPortal: string;
        nomeFerramentaCliente: string;
        criteriosPrioridade: string;
        exigeRelatorioSla: 'Sim' | 'Não' | '';
        periodicidadeRelatorio: string;
      };
      requisicao: {
        fluxoAprovacao: string;
        aprovadoresRequisicao: string;
        tiposRecorrentes: string;
      };
      prb: {
        possuiGestaoPrb: 'Sim' | 'Não' | '';
        criterioAberturaPrb: string;
        participantesRca: string;
      };
      gmud: {
        exigeGmudFormal: 'Sim' | 'Não' | '';
        aprovadoresGmud: string;
        antecedenciaMinima: string;
        janelaMudancas: string;
      };
    };
  };
  // Etapa 4: Informações complementares e anexos (4.1, 4.2)
  etapa4: {
    possuiDocumentacaoPrevia: 'Sim' | 'Não' | '';
    descricaoDocumentacao: string;
    possuiRestricoes: 'Sim' | 'Não' | '';
    detalhesRestricoes: string;
    dataInicioDesejada: string;
    observacoesGerais: string;
  };
}

export function createEmptyFormData(prefill?: {
  clientName?: string;
  tradeName?: string;
  cnpj?: string;
  contactName?: string;
  contactEmail?: string;
}): OnboardingFormData {
  return {
    etapa1: {
      razaoSocial: prefill?.clientName ?? '',
      nomeFantasia: prefill?.tradeName ?? '',
      cnpj: prefill?.cnpj ?? '',
      inscricaoEstadualMunicipal: '',
      website: '',
      segmento: '',
      colaboradoresFaixa: '',
      cep: '',
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      uf: '',
      horarioOperacao: '',
      possuiFiliais: '',
      detalhesFiliais: '',
    },
    etapa2: {
      principalNome: prefill?.contactName ?? '',
      principalCargo: '',
      principalEmail: prefill?.contactEmail ?? '',
      principalTelefone: '',
      tecnicoMesmoQuePrincipal: '',
      tecnicoNome: '',
      tecnicoCargo: '',
      tecnicoEmail: '',
      tecnicoTelefone: '',
      canaisPreferenciais: [],
      adminMesmoQuePrincipal: '',
      adminNome: '',
      adminCargo: '',
      adminEmail: '',
      adminTelefone: '',
      possuiEscalonamento: '',
      contatosEscalonamento: '',
    },
    etapa3: {
      servicosContratados: [],
      outroServico: '',
      detalhesTecnicosServicos: {
        ferramentasMonitoramento: '',
        tecnologiasCloudRedes: '',
        bancosDadosAplicacoes: '',
        politicaBackupRetencao: '',
        ferramentasSeguranca: '',
      },
      clienteSustentacao: '',
      ambientes: [createEmptyAmbiente(1)],
      possuiVpn: '',
      detalhesVpn: '',
      possuiJanelaManutencao: '',
      janelaManutencaoDescricao: '',
      observacoesTecnicas: '',
      governanca: {
        chamado: {
          origemPortal: '',
          nomeFerramentaCliente: '',
          criteriosPrioridade: '',
          exigeRelatorioSla: '',
          periodicidadeRelatorio: '',
        },
        requisicao: {
          fluxoAprovacao: '',
          aprovadoresRequisicao: '',
          tiposRecorrentes: '',
        },
        prb: {
          possuiGestaoPrb: '',
          criterioAberturaPrb: '',
          participantesRca: '',
        },
        gmud: {
          exigeGmudFormal: '',
          aprovadoresGmud: '',
          antecedenciaMinima: '',
          janelaMudancas: '',
        },
      },
    },
    etapa4: {
      possuiDocumentacaoPrevia: '',
      descricaoDocumentacao: '',
      possuiRestricoes: '',
      detalhesRestricoes: '',
      dataInicioDesejada: '',
      observacoesGerais: '',
    },
  };
}

export function normalizeFormData(raw: unknown): OnboardingFormData {
  const base = createEmptyFormData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<OnboardingFormData>;

  const etapa3Raw = (r.etapa3 ?? {}) as Partial<OnboardingFormData['etapa3']>;
  const legacyAmb: AmbienteItem[] =
    Array.isArray(etapa3Raw.ambientes) && etapa3Raw.ambientes.length > 0
      ? etapa3Raw.ambientes.map((a, idx) => ({
          id: a.id || `amb_${idx + 1}`,
          nomeAmbiente: a.nomeAmbiente || `Ambiente ${idx + 1}`,
          modeloAmbiente: a.modeloAmbiente || '',
          provedoresUso: Array.isArray(a.provedoresUso) ? a.provedoresUso : [],
          qtdServidores: a.qtdServidores || '',
          qtdEstacoes: a.qtdEstacoes || '',
          criticidade: a.criticidade || '',
          observacoesAmbiente: a.observacoesAmbiente || '',
        }))
      : [
          {
            ...createEmptyAmbiente(1),
            modeloAmbiente: etapa3Raw.modeloAmbiente || '',
            provedoresUso: Array.isArray(etapa3Raw.provedoresUso) ? etapa3Raw.provedoresUso : [],
            qtdServidores: etapa3Raw.qtdServidores || '',
            qtdEstacoes: etapa3Raw.qtdEstacoes || '',
          },
        ];

  const govRaw = etapa3Raw.governanca ?? base.etapa3.governanca;

  return {
    etapa1: { ...base.etapa1, ...(r.etapa1 ?? {}) },
    etapa2: {
      ...base.etapa2,
      ...(r.etapa2 ?? {}),
      canaisPreferenciais: Array.isArray(r.etapa2?.canaisPreferenciais) ? r.etapa2.canaisPreferenciais : [],
    },
    etapa3: {
      ...base.etapa3,
      ...etapa3Raw,
      servicosContratados: Array.isArray(etapa3Raw.servicosContratados) ? etapa3Raw.servicosContratados : [],
      detalhesTecnicosServicos: {
        ...base.etapa3.detalhesTecnicosServicos,
        ...(etapa3Raw.detalhesTecnicosServicos ?? {}),
      },
      ambientes: legacyAmb,
      governanca: {
        chamado: { ...base.etapa3.governanca.chamado, ...(govRaw.chamado ?? {}) },
        requisicao: { ...base.etapa3.governanca.requisicao, ...(govRaw.requisicao ?? {}) },
        prb: { ...base.etapa3.governanca.prb, ...(govRaw.prb ?? {}) },
        gmud: { ...base.etapa3.governanca.gmud, ...(govRaw.gmud ?? {}) },
      },
    },
    etapa4: { ...base.etapa4, ...(r.etapa4 ?? {}) },
  };
}

export interface InternalChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_INTERNAL_CHECKLIST: InternalChecklistItem[] = [
  { id: 'ic_1', label: '1. Validação cadastral da empresa e conferência de CNPJ', completed: false },
  { id: 'ic_2', label: '2. Conferência de responsáveis técnico, administrativo e escalonamento', completed: false },
  { id: 'ic_3', label: '3. Revisão do escopo de serviços, ambientes de sustentação e governança (Chamado/PRB/GMUD)', completed: false },
  { id: 'ic_4', label: '4. Verificação dos documentos anexados e restrições operacionais', completed: false },
  { id: 'ic_5', label: '5. Conferência do Termo de Ciência, aceite e assinatura eletrônica', completed: false },
  { id: 'ic_6', label: '6. Liberação do cliente para início da operação assistida (NOC / Service Desk)', completed: false },
];

export const WELCOME_CONTENT_FROM_CSV = {
  headline: 'Bem-vindo ao Onboard360!',
  subheadline: 'Gestão completa do onboarding do início ao aceite formal.',
  body: 'Reunimos aqui as etapas essenciais para conhecer sua operação, dimensionar os recursos técnicos e estruturar o atendimento conforme o escopo contratado.',
  instruction: 'Clique nas etapas numeradas abaixo e responda ao questionário.',
};

export const COLABORADORES_OPCOES = [
  '1 a 20 colaboradores',
  '21 a 50 colaboradores',
  '51 a 200 colaboradores',
  '201 a 500 colaboradores',
  'Acima de 500 colaboradores',
];

export const HORARIOS_OPERACAO_OPCOES = [
  'Comercial (08h às 18h)',
  'Estendido (06h às 22h)',
  '24x7 (Operação ininterrupta)',
  'Personalizado / Turnos específicos',
];

export const CANAIS_ATENDIMENTO_OPCOES = [
  'Portal de Chamados',
  'E-mail corporativo',
  'Telefone / Central de Atendimento',
  'Microsoft Teams / Slack',
  'WhatsApp Corporativo',
];

export const MODELOS_AMBIENTE_OPCOES = [
  'On-Premises (Infraestrutura local)',
  'Cloud Pública',
  'Híbrido (Local + Cloud)',
  'Multi-Cloud',
];

export const CRITICIDADE_AMBIENTE_OPCOES = [
  'Crítica (24x7 / Missão crítica)',
  'Alta (Horário comercial estendido)',
  'Média (Suporte padrão)',
  'Baixa (Homologação / Dev / Testes)',
];

export const PROVEDORES_OPCOES = [
  'Microsoft Azure',
  'Amazon Web Services (AWS)',
  'Google Cloud Platform (GCP)',
  'Oracle Cloud (OCI)',
  'VMware / Hyper-V',
  'Linux / Bare Metal',
  'Datacenter / Provedor Regional',
];

export const PORTAL_CHAMADOS_OPCOES = [
  'Portal de Chamados da Plataforma',
  'Ferramenta ITSM própria do cliente',
  'Integrado (Plataforma + ITSM do cliente)',
];

export const PERIODICIDADE_RELATORIO_OPCOES = ['Semanal', 'Quinzenal', 'Mensal'];

export const FLUXO_APROVACAO_REQUISICAO_OPCOES = [
  'Não exige aprovação prévia do cliente',
  'Aprovação pelo Responsável Técnico',
  'Aprovação pela Gestão / Diretoria',
  'Aprovação por lista específica de aprovadores',
];

export const ANTECEDENCIA_GMUD_OPCOES = [
  '24 horas de antecedência',
  '48 horas de antecedência',
  '72 horas de antecedência',
  'Somente conforme calendário semanal / CAB',
];

export const UF_OPCOES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export interface OnboardingAttachment {
  id: string;
  onboardingId: string;
  stepKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface OnboardingAcceptance {
  id: string;
  onboardingId: string;
  versionNumber: number;
  signerName: string;
  signerRole: string;
  signerEmail: string;
  termsAccepted: boolean;
  termsVersion: string;
  termsSnapshot: string;
  signatureDataUrl: string;
  signatureMethod: string;
  acceptedAt: string;
  submittedAt: string;
  clientIp: string;
  userAgent: string;
  payloadSha256: string;
  signatureSha256: string;
}

export interface OnboardingHistoryEntry {
  id: string;
  onboardingId: string;
  actorType: 'client' | 'internal' | 'system';
  actorName: string;
  action: string;
  fromStatus: OnboardingStatus | null;
  toStatus: OnboardingStatus | null;
  details: string;
  createdAt: string;
}

export interface OnboardingInternalNote {
  id: string;
  onboardingId: string;
  authorId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface OnboardingVersionSnapshot {
  id: string;
  onboardingId: string;
  versionNumber: number;
  formData: OnboardingFormData;
  acceptance: OnboardingAcceptance | null;
  submittedAt: string;
  createdAt: string;
}

export interface TermsConfig {
  title: string;
  version: string;
  body: string;
  estimatedMinutes: number;
  lgpdRetentionDays: number;
}

export function formatCnpj(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export function isValidCnpj(cnpj: string): boolean {
  const digits = cnpj.replace(/\D/g, '');
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (slice: string, weights: number[]) => {
    const sum = slice.split('').reduce((acc, d, idx) => acc + Number(d) * weights[idx], 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === Number(digits[12]) && d2 === Number(digits[13]);
}

export function formatCep(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateStage(step: number, rawData: OnboardingFormData): Record<string, string> {
  const data = normalizeFormData(rawData);
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (!data.etapa1.razaoSocial.trim()) errors['etapa1.razaoSocial'] = 'Informe a razão social da empresa.';
    if (!data.etapa1.cnpj.trim()) {
      errors['etapa1.cnpj'] = 'Informe o CNPJ da empresa.';
    } else if (!isValidCnpj(data.etapa1.cnpj)) {
      errors['etapa1.cnpj'] = 'CNPJ inválido. Verifique os 14 dígitos informados.';
    }
    if (!data.etapa1.logradouro.trim()) errors['etapa1.logradouro'] = 'Informe o logradouro.';
    if (!data.etapa1.numero.trim()) errors['etapa1.numero'] = 'Informe o número.';
    if (!data.etapa1.cidade.trim()) errors['etapa1.cidade'] = 'Informe a cidade.';
    if (!data.etapa1.uf.trim()) errors['etapa1.uf'] = 'Selecione a UF.';
    if (data.etapa1.possuiFiliais === 'Sim' && !data.etapa1.detalhesFiliais.trim()) {
      errors['etapa1.detalhesFiliais'] = 'Descreva as filiais ou unidades remotas.';
    }
  }

  if (step === 2) {
    if (!data.etapa2.principalNome.trim()) errors['etapa2.principalNome'] = 'Informe o nome do responsável principal.';
    if (!data.etapa2.principalCargo.trim()) errors['etapa2.principalCargo'] = 'Informe o cargo ou função.';
    if (!data.etapa2.principalEmail.trim() || !isValidEmail(data.etapa2.principalEmail)) {
      errors['etapa2.principalEmail'] = 'Informe um e-mail corporativo válido.';
    }
    if (!data.etapa2.principalTelefone.trim()) errors['etapa2.principalTelefone'] = 'Informe o telefone de contato.';

    if (!data.etapa2.tecnicoMesmoQuePrincipal) {
      errors['etapa2.tecnicoMesmoQuePrincipal'] = 'Informe se o responsável técnico é o mesmo contato principal.';
    } else if (data.etapa2.tecnicoMesmoQuePrincipal === 'Não') {
      if (!data.etapa2.tecnicoNome.trim()) errors['etapa2.tecnicoNome'] = 'Informe o nome do responsável técnico.';
      if (!data.etapa2.tecnicoEmail.trim() || !isValidEmail(data.etapa2.tecnicoEmail)) {
        errors['etapa2.tecnicoEmail'] = 'Informe um e-mail válido para o responsável técnico.';
      }
      if (!data.etapa2.tecnicoTelefone.trim()) errors['etapa2.tecnicoTelefone'] = 'Informe o telefone do responsável técnico.';
    }

    if (!data.etapa2.adminMesmoQuePrincipal) {
      errors['etapa2.adminMesmoQuePrincipal'] = 'Informe se o responsável administrativo é o mesmo contato principal.';
    } else if (data.etapa2.adminMesmoQuePrincipal === 'Não') {
      if (!data.etapa2.adminNome.trim()) errors['etapa2.adminNome'] = 'Informe o nome do responsável administrativo.';
      if (!data.etapa2.adminEmail.trim() || !isValidEmail(data.etapa2.adminEmail)) {
        errors['etapa2.adminEmail'] = 'Informe um e-mail válido para o responsável administrativo.';
      }
    }

    if (data.etapa2.possuiEscalonamento === 'Sim' && !data.etapa2.contatosEscalonamento.trim()) {
      errors['etapa2.contatosEscalonamento'] = 'Informe os contatos de escalonamento para incidentes críticos.';
    }
  }

  if (step === 3) {
    if (data.etapa3.servicosContratados.length === 0 && !data.etapa3.outroServico.trim()) {
      errors['etapa3.servicosContratados'] = 'Selecione ao menos um serviço contratado no catálogo ou descreva outro serviço.';
    }
    if (!data.etapa3.clienteSustentacao) {
      errors['etapa3.clienteSustentacao'] = 'Informe se o contrato contempla sustentação de ambiente/infraestrutura.';
    } else if (data.etapa3.clienteSustentacao === 'Sim') {
      if (data.etapa3.ambientes.length === 0) {
        errors['etapa3.ambientes'] = 'Adicione ao menos um ambiente de sustentação.';
      } else {
        data.etapa3.ambientes.forEach((amb, idx) => {
          if (!amb.nomeAmbiente.trim()) {
            errors[`etapa3.ambientes.${idx}.nomeAmbiente`] = `Informe o nome do ambiente ${idx + 1}.`;
          }
          if (!amb.modeloAmbiente.trim()) {
            errors[`etapa3.ambientes.${idx}.modeloAmbiente`] = `Selecione o modelo do ambiente "${amb.nomeAmbiente || idx + 1}".`;
          }
        });
      }
    }

    if (data.etapa3.possuiVpn === 'Sim' && !data.etapa3.detalhesVpn.trim()) {
      errors['etapa3.detalhesVpn'] = 'Descreva o tipo de VPN ou acesso remoto disponível.';
    }
    if (data.etapa3.possuiJanelaManutencao === 'Sim' && !data.etapa3.janelaManutencaoDescricao.trim()) {
      errors['etapa3.janelaManutencaoDescricao'] = 'Informe os dias e horários da janela de manutenção.';
    }
    if (data.etapa3.governanca.chamado.origemPortal.includes('cliente') && !data.etapa3.governanca.chamado.nomeFerramentaCliente.trim()) {
      errors['etapa3.governanca.chamado.nomeFerramentaCliente'] = 'Informe o nome da ferramenta ITSM utilizada pelo cliente.';
    }
    if (data.etapa3.governanca.prb.possuiGestaoPrb === 'Sim' && !data.etapa3.governanca.prb.criterioAberturaPrb.trim()) {
      errors['etapa3.governanca.prb.criterioAberturaPrb'] = 'Informe o critério para abertura de PRB / análise de causa raiz.';
    }
    if (data.etapa3.governanca.gmud.exigeGmudFormal === 'Sim' && !data.etapa3.governanca.gmud.aprovadoresGmud.trim()) {
      errors['etapa3.governanca.gmud.aprovadoresGmud'] = 'Informe os aprovadores de GMUD.';
    }
  }

  if (step === 4) {
    if (data.etapa4.possuiDocumentacaoPrevia === 'Sim' && !data.etapa4.descricaoDocumentacao.trim()) {
      errors['etapa4.descricaoDocumentacao'] = 'Descreva a documentação prévia disponível.';
    }
    if (data.etapa4.possuiRestricoes === 'Sim' && !data.etapa4.detalhesRestricoes.trim()) {
      errors['etapa4.detalhesRestricoes'] = 'Detalhe as restrições operacionais ou regulatórias.';
    }
  }

  return errors;
}
