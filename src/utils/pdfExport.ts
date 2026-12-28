import { jsPDF } from 'jspdf';
import {
  ONBOARDING_STATUS_META,
  type OnboardingAcceptance,
  type OnboardingAttachment,
  type OnboardingFormData,
  type OnboardingStatus,
} from '../shared/onboardingSchema';

export interface PdfExportPayload {
  id: string;
  clientName: string;
  clientTradeName: string;
  cnpj: string;
  status: OnboardingStatus;
  currentVersion: number;
  assignedToName?: string;
  createdAt: string;
  submittedAt: string | null;
  formData: OnboardingFormData;
  attachments: OnboardingAttachment[];
  acceptance: OnboardingAcceptance | null;
}

export function exportOnboardingToPdf(data: PdfExportPayload) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed = 16) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionTitle = (title: string) => {
    ensureSpace(16);
    y += 4;
    doc.setFillColor(243, 245, 250);
    doc.rect(margin, y - 5, maxWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(73, 53, 143);
    doc.text(title, margin + 2.5, y + 0.5);
    y += 8;
  };

  const addField = (label: string, value: string | string[] | undefined) => {
    const formatted = Array.isArray(value)
      ? value.length > 0
        ? value.join(', ')
        : 'Não informado'
      : value && value.trim()
        ? value.trim()
        : 'Não informado';

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    const labelLines = doc.splitTextToSize(`${label}:`, maxWidth);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(16, 24, 43);
    const valLines = doc.splitTextToSize(formatted, maxWidth - 2);

    ensureSpace((labelLines.length + valLines.length) * 4.6 + 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text(labelLines, margin, y);
    y += labelLines.length * 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(16, 24, 43);
    doc.text(valLines, margin + 1.5, y);
    y += valLines.length * 4.6 + 2.5;
  };

  // Header Banner
  doc.setFillColor(16, 24, 43);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(101, 84, 192);
  doc.rect(0, 28.5, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('Onboard360', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Registro Formal de Entrada e Caracterização Operacional do Cliente', margin, 20);

  doc.setFontSize(8.5);
  doc.text(`Versão v${data.currentVersion}  |  ID: ${data.id.slice(0, 8)}`, pageWidth - margin, 13, {
    align: 'right',
  });
  doc.text(`Status: ${ONBOARDING_STATUS_META[data.status].label}`, pageWidth - margin, 20, { align: 'right' });

  y = 38;

  // Summary block
  addField('Cliente / Razão Social', data.clientName);
  addField('CNPJ', data.cnpj);
  addField('Data de Criação', new Date(data.createdAt).toLocaleString('pt-BR'));
  addField('Data de Envio / Formalização', data.submittedAt ? new Date(data.submittedAt).toLocaleString('pt-BR') : 'Ainda não enviado');
  if (data.assignedToName) addField('Responsável Interno', data.assignedToName);

  // Etapa 1
  const e1 = data.formData.etapa1;
  addSectionTitle('Etapa 1: Identificação do Cliente');
  addField('1.1 Razão Social', e1.razaoSocial);
  addField('1.1 Nome Fantasia', e1.nomeFantasia);
  addField('1.1 CNPJ', e1.cnpj);
  addField('1.1 Inscrição Estadual / Municipal', e1.inscricaoEstadualMunicipal);
  addField('1.1 Site Institucional', e1.website);
  addField('1.1 Segmento de Atuação', e1.segmento);
  addField('1.1 Porte / Colaboradores', e1.colaboradoresFaixa);
  addField(
    '1.2 Endereço Completo',
    `${e1.logradouro}, ${e1.numero}${e1.complemento ? ` - ${e1.complemento}` : ''} | ${e1.bairro}, ${e1.cidade}/${e1.uf} (CEP ${e1.cep})`,
  );
  addField('1.2 Horário de Operação', e1.horarioOperacao);
  addField('1.2 Possui filiais ou unidades remotas?', e1.possuiFiliais);
  if (e1.possuiFiliais === 'Sim') addField('1.2 Detalhes das filiais', e1.detalhesFiliais);

  // Etapa 2
  const e2 = data.formData.etapa2;
  addSectionTitle('Etapa 2: Responsáveis e Contatos');
  addField('2.1 Responsável Principal', `${e2.principalNome} (${e2.principalCargo}) | ${e2.principalEmail} | ${e2.principalTelefone}`);
  addField('2.1.1 Responsável Técnico é o mesmo que o principal?', e2.tecnicoMesmoQuePrincipal);
  if (e2.tecnicoMesmoQuePrincipal === 'Não') {
    addField('2.1.1 Responsável Técnico', `${e2.tecnicoNome} (${e2.tecnicoCargo}) | ${e2.tecnicoEmail} | ${e2.tecnicoTelefone}`);
  }
  addField('2.1.1 Canais Preferenciais de Atendimento', e2.canaisPreferenciais);
  addField('2.2 Responsável Administrativo é o mesmo que o principal?', e2.adminMesmoQuePrincipal);
  if (e2.adminMesmoQuePrincipal === 'Não') {
    addField('2.2 Responsável Administrativo', `${e2.adminNome} (${e2.adminCargo}) | ${e2.adminEmail} | ${e2.adminTelefone}`);
  }
  addField('2.3 Possui matriz de escalonamento crítico?', e2.possuiEscalonamento);
  if (e2.possuiEscalonamento === 'Sim') addField('2.3 Contatos de Escalonamento', e2.contatosEscalonamento);

  // Etapa 3
  const e3 = data.formData.etapa3;
  addSectionTitle('Etapa 3: Serviços, Sustentação, Ambiente e Governança');
  addField('3.1 Serviços Contratados', e3.servicosContratados);
  if (e3.outroServico) addField('3.1 Outro Serviço no Escopo', e3.outroServico);
  addField('3.1.1 Monitoração / SRE', e3.detalhesTecnicosServicos?.ferramentasMonitoramento);
  addField('3.1.1 Cloud / Redes', e3.detalhesTecnicosServicos?.tecnologiasCloudRedes);
  addField('3.1.1 Bancos de Dados / Middleware', e3.detalhesTecnicosServicos?.bancosDadosAplicacoes);
  addField('3.1.1 Backup / Retenção', e3.detalhesTecnicosServicos?.politicaBackupRetencao);
  addField('3.1.1 Cibersegurança / SOC', e3.detalhesTecnicosServicos?.ferramentasSeguranca);

  addField('3.2 Cliente contempla escopo de sustentação?', e3.clienteSustentacao);
  if (e3.clienteSustentacao === 'Sim' && Array.isArray(e3.ambientes)) {
    e3.ambientes.forEach((amb, idx) => {
      addField(
        `3.2 Ambiente #${idx + 1}: ${amb.nomeAmbiente}`,
        `Modelo: ${amb.modeloAmbiente || 'Não informado'} | Criticidade: ${
          amb.criticidade || 'Não informada'
        } | Servidores/VMs: ${amb.qtdServidores || '0'} | Estações: ${amb.qtdEstacoes || '0'} | Provedores: ${
          amb.provedoresUso.join(', ') || 'Não informado'
        }${amb.observacoesAmbiente ? ` | Obs.: ${amb.observacoesAmbiente}` : ''}`,
      );
    });
  }

  addField('3.3 Possui VPN ou acesso remoto dedicado?', e3.possuiVpn);
  if (e3.possuiVpn === 'Sim') addField('3.3 Detalhes de VPN / Acesso', e3.detalhesVpn);
  addField('3.3 Possui janela preferencial de manutenção?', e3.possuiJanelaManutencao);
  if (e3.possuiJanelaManutencao === 'Sim') addField('3.3 Janela de Manutenção', e3.janelaManutencaoDescricao);
  addField('3.3 Observações Técnicas Gerais', e3.observacoesTecnicas);

  addField(
    '3.4.1 Gestão de Chamados / Incidentes',
    `Portal: ${e3.governanca?.chamado?.origemPortal || 'Não informado'}${
      e3.governanca?.chamado?.nomeFerramentaCliente ? ` (${e3.governanca.chamado.nomeFerramentaCliente})` : ''
    } | Prioridade: ${e3.governanca?.chamado?.criteriosPrioridade || 'Padrão'} | Relatório SLA: ${
      e3.governanca?.chamado?.exigeRelatorioSla || 'Não informado'
    }${e3.governanca?.chamado?.periodicidadeRelatorio ? ` (${e3.governanca.chamado.periodicidadeRelatorio})` : ''}`,
  );
  addField(
    '3.4.2 Gestão de Requisições',
    `Fluxo: ${e3.governanca?.requisicao?.fluxoAprovacao || 'Não informado'} | Aprovadores: ${
      e3.governanca?.requisicao?.aprovadoresRequisicao || 'Não informado'
    } | Recorrentes: ${e3.governanca?.requisicao?.tiposRecorrentes || 'Não informado'}`,
  );
  addField(
    '3.4.3 Gestão de Problemas (PRB)',
    e3.governanca?.prb?.possuiGestaoPrb === 'Sim'
      ? `Sim | Critério: ${e3.governanca.prb.criterioAberturaPrb} | Participantes RCA: ${
          e3.governanca.prb.participantesRca || 'Não informado'
        }`
      : e3.governanca?.prb?.possuiGestaoPrb || 'Não informado',
  );
  addField(
    '3.4.4 Gestão de Mudanças (GMUD)',
    e3.governanca?.gmud?.exigeGmudFormal === 'Sim'
      ? `Sim | Aprovadores: ${e3.governanca.gmud.aprovadoresGmud} | Antecedência: ${
          e3.governanca.gmud.antecedenciaMinima || 'Não informado'
        } | Janela: ${e3.governanca.gmud.janelaMudancas || 'Não informado'}`
      : e3.governanca?.gmud?.exigeGmudFormal || 'Não informado',
  );

  // Etapa 4
  const e4 = data.formData.etapa4;
  addSectionTitle('Etapa 4: Informações Complementares e Anexos');
  addField('4.1 Possui documentação prévia / topologia?', e4.possuiDocumentacaoPrevia);
  if (e4.possuiDocumentacaoPrevia === 'Sim') addField('4.1 Descrição da Documentação', e4.descricaoDocumentacao);
  addField(
    '4.1 Arquivos Anexados',
    data.attachments.map((a) => `${a.originalName} (${(a.sizeBytes / 1024).toFixed(1)} KB)`),
  );
  addField('4.2 Existem restrições operacionais ou regulatórias?', e4.possuiRestricoes);
  if (e4.possuiRestricoes === 'Sim') addField('4.2 Detalhes das Restrições', e4.detalhesRestricoes);
  addField('4.2 Data Desejada para Início Assistido', e4.dataInicioDesejada);
  addField('4.2 Observações Adicionais', e4.observacoesGerais);

  // Etapa 5: Acceptance & Signature
  addSectionTitle('Etapa 5: Termo de Ciência, Aceite e Assinatura Eletrônica');
  if (data.acceptance) {
    addField('Versão do Termo Aceito', `v${data.acceptance.termsVersion}`);
    addField('Texto do Termo Aceito', data.acceptance.termsSnapshot);
    addField('Signatário', `${data.acceptance.signerName} (${data.acceptance.signerRole})`);
    addField('E-mail do Signatário', data.acceptance.signerEmail);
    addField('Data e Horário do Aceite', new Date(data.acceptance.acceptedAt).toLocaleString('pt-BR'));
    addField('Data e Horário do Envio', new Date(data.acceptance.submittedAt).toLocaleString('pt-BR'));
    addField('IP de Origem / Dispositivo', `${data.acceptance.clientIp} | ${data.acceptance.userAgent}`);
    addField('Hash SHA-256 dos Dados Submetidos', data.acceptance.payloadSha256);
    addField('Hash SHA-256 da Assinatura', data.acceptance.signatureSha256);

    ensureSpace(46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Assinatura Capturada:', margin, y);
    y += 3;
    doc.setDrawColor(232, 236, 243);
    doc.rect(margin, y, 82, 26);
    if (data.acceptance.signatureDataUrl.startsWith('data:image/png')) {
      doc.addImage(data.acceptance.signatureDataUrl, 'PNG', margin + 2, y + 1.5, 78, 23);
    }
    y += 30;
  } else {
    addField('Formalização', 'Aceite eletrônico e assinatura ainda não realizados pelo cliente.');
  }

  // Footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Onboard360 · Gestão completa do onboarding · Documento gerado em ${new Date().toLocaleString('pt-BR')} · Página ${i} de ${totalPages}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' },
    );
  }

  const safeSlug = data.clientName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'cliente';
  doc.save(`Onboard360_${safeSlug}_v${data.currentVersion}.pdf`);
}
