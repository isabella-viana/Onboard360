export interface SupplierProcessorInfo {
  name: string;
  purpose: string;
  location: string;
  internationalTransfer: boolean;
}

export interface LegalAndPrivacyConfig {
  controllerLegalName: string;
  controllerTradeName: string;
  controllerCnpj: string;
  controllerAddress: string;
  privacyEmail: string;
  dpoName: string;
  dpoContact: string;
  storageLocation: string;
  retentionCriteria: string;
  suppliers: SupplierProcessorInfo[];
  privacyPolicyVersion: string;
  privacyPolicyPublishedAt: string;
  termsOfUseVersion: string;
  termsOfUsePublishedAt: string;
  cookiesPolicyVersion: string;
  cookiesPolicyPublishedAt: string;
  supportChannel: string;
}

export interface SecurityPolicySettings {
  requireAdminMfa: boolean;
  sessionIdleMinutes: number;
}

export const DEFAULT_LEGAL_PRIVACY_CONFIG: LegalAndPrivacyConfig = {
  controllerLegalName: '',
  controllerTradeName: 'Onboard360',
  controllerCnpj: '',
  controllerAddress: '',
  privacyEmail: '',
  dpoName: '',
  dpoContact: '',
  storageLocation: '',
  retentionCriteria: '',
  suppliers: [],
  privacyPolicyVersion: '1.0',
  privacyPolicyPublishedAt: '',
  termsOfUseVersion: '1.0',
  termsOfUsePublishedAt: '',
  cookiesPolicyVersion: '1.0',
  cookiesPolicyPublishedAt: '',
  supportChannel: '',
};

export interface CookiePreferences {
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  marketing: boolean;
  version: string;
  decidedAt: string | null;
  actionType?: 'accept_all' | 'reject_non_essential' | 'custom';
}

export type DataSubjectRequestType =
  | 'confirmacao_tratamento'
  | 'acesso'
  | 'correcao'
  | 'anonimizacao_eliminacao'
  | 'portabilidade'
  | 'revogacao_consentimento'
  | 'informacoes_compartilhamento';

export const DATA_SUBJECT_REQUEST_LABELS: Record<DataSubjectRequestType, string> = {
  confirmacao_tratamento: 'Confirmação da existência de tratamento',
  acesso: 'Acesso aos dados pessoais tratados',
  correcao: 'Correção de dados incompletos, inexatos ou desatualizados',
  anonimizacao_eliminacao: 'Anonimização, bloqueio ou eliminação de dados',
  portabilidade: 'Portabilidade de dados quando aplicável',
  revogacao_consentimento: 'Revogação de consentimento',
  informacoes_compartilhamento: 'Informações sobre compartilhamento com terceiros',
};

export const UNCONFIGURED_FIELD_LABEL = 'Pendente de configuração pelo Controlador';

export function formatConfigurableField(value: string | undefined | null): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : UNCONFIGURED_FIELD_LABEL;
}
