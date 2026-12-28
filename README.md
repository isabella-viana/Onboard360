# Onboard360 — Gestão completa do onboarding

Plataforma web independente para entrada estruturada, validação técnica, aceite eletrônico com integridade criptográfica e governança completa do onboarding de clientes.

---

## Visão geral

O **Onboard360** centraliza todo o ciclo de implantação de novos clientes — da emissão de um link individual exclusivo até a revisão interna, solicitação de complementações, assinatura eletrônica e geração do dossiê formal em PDF.

Projetado com foco em segurança, rastreabilidade e clareza operacional, o sistema separa rigorosamente o **portal externo do cliente** do **console administrativo interno**, operando com controle de acesso baseado em funções (RBAC), autenticação em duas etapas (MFA/TOTP) e trilha de auditoria encadeada com SHA-256.

---

## Principais funcionalidades

### Portal do Cliente (acesso por token exclusivo)
- Formulário guiado em **5 etapas**:
  1. Identificação da empresa e consulta automática de endereço via CEP.
  2. Matriz de responsáveis (principal, técnico, administrativo e escalonamento).
  3. Escopo de serviços, inventário de ambientes e governança (Chamados, Requisições, PRB e GMUD).
  4. Documentação complementar, anexos protegidos e restrições operacionais.
  5. Termo de Ciência, aceite formal e assinatura eletrônica (manuscrita ou acessível por teclado).
- Salvamento automático de rascunho durante o preenchimento.
- Preservação de versões anteriores quando complementações são solicitadas.
- Páginas dedicadas de **Política de Privacidade**, **Termos de Uso**, **Política de Cookies** e solicitação de direitos do titular (LGPD).

### Painel Administrativo Interno
- **Dashboard e gestão de registros**: indicadores, gráficos responsivos, filtros, busca e criação de novos onboardings.
- **Revisão operacional**: checklist interno, anotações privadas, atribuição de responsáveis, gestão de links/tokens (revogar, renovar ou reemitir) e histórico por versão.
- **Exportação em PDF**: geração imediata do dossiê formal completo da versão analisada.
- **Usuários e RBAC**: gestão granular de permissões por perfil (`superadmin`, `admin`, `manager`, `analyst`, `operational` e `auditor`).
- **Auditoria e logs**: registros imutáveis protegidos por triggers SQLite e encadeamento criptográfico SHA-256.
- **Governança e backups**: criação e verificação de integridade de backups criptografados (`PRAGMA integrity_check`), gestão de solicitações de privacidade (LGPD) e checklist de segurança do ambiente.
- **Temas**: modos **Claro**, **Noturno** e **Dark (preto puro)**.

---

## Segurança e privacidade

- **Senhas** com `crypto.scryptSync` e salt individual, com política mínima de complexidade.
- **MFA (TOTP — RFC 6238)** gerado e validado localmente, com códigos de recuperação de uso único.
- **Sessões no servidor** com expiração por inatividade, tempo absoluto e revogação imediata no logout.
- **Proteção contra força bruta** (bloqueio temporário após tentativas falhas), rate limiting por IP e validação CSRF de mesma origem.
- **Criptografia AES-256-GCM em repouso** para dados sensíveis, anexos, segredos MFA e backups (quando `ONBOARD360_ENCRYPTION_KEY` estiver configurada).
- **Trilha de auditoria imutável** com triggers `BEFORE UPDATE` / `BEFORE DELETE` e encadeamento SHA-256.

---

## Tecnologias utilizadas

- **Front-end**: React 19, TypeScript, Vite, Tailwind CSS 4, Lucide Icons, Motion.
- **Back-end**: Node.js (22.5+), Express, SQLite nativo (`node:sqlite`), `node:crypto`.
- **Documentos & MFA**: `jsPDF` (exportação de dossiê em PDF) e `qrcode` (geração offline de QR Code TOTP).

---

## Como executar localmente

### Pré-requisitos
- **Node.js >= 22.5** (necessário para o módulo nativo `node:sqlite`)
- **npm**

### Passos

```bash
# 1. Instale as dependências
npm install

# 2. (Opcional) Copie o arquivo de variáveis de ambiente e ajuste conforme necessário
cp .env.example .env

# 3. Inicie em modo desenvolvimento (porta 3000)
npm run dev
```

Acesse:
- **Página inicial**: `http://localhost:3000`
- **Painel administrativo**: `http://localhost:3000/admin`

No primeiro acesso a `/admin`, sem a variável `ONBOARD360_ADMIN_PASSCODE` definida, você poderá cadastrar a conta inicial de **Superadministrador** diretamente pela interface.

### Build de produção

```bash
npm run build
npm run lint
npm start
```

---

## Variáveis de ambiente

Consulte `.env.example` para a lista completa:

| Variável | Obrigatória | Descrição |
|---|---|---|
| `PORT` | Não | Porta HTTP do servidor (padrão: `3000`). |
| `APP_URL` | Não | URL base usada na validação de origem (CSRF). |
| `SESSION_SECRET` | Não | Segredo (mín. 16 caracteres) para assinatura de sessões. Se ausente, é gerado em memória. |
| `ONBOARD360_ENCRYPTION_KEY` | Não | Chave/frase-senha (mín. 16 caracteres) para criptografia AES-256-GCM em repouso. |
| `ONBOARD360_ADMIN_PASSCODE` | Não | Código opcional compartilhado para acesso administrativo de emergência. |

> **Importante:** nunca faça commit do arquivo `.env` nem da pasta local `data/` (banco SQLite, uploads e backups). Ambos já estão protegidos no `.gitignore`.

---

## Licença

Projeto independente para fins de portfólio e demonstração.
