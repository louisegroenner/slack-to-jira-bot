# Slack → Jira Bot

Bot que cria automaticamente tickets no Jira quando threads são abertas no Slack.

## Como funciona

1. Alguém abre uma **primeira mensagem em thread** no canal `#C0CRH42L9R6`
2. O bot **captura a mensagem** e cria um ticket do tipo **Bug** no projeto **SWSSISST**
3. O bot **responde na thread** com o link do ticket

## Setup

### 1. Criar Slack App

1. Vai em https://api.slack.com/apps
2. Clica em **"Create New App"** → **"From scratch"**
3. Nome: `Slack to Jira Bot`
4. Workspace: seu workspace do Slack

### 2. Configurar permissões (OAuth Scopes)

No painel esquerdo, vai em **OAuth & Permissions** e adiciona esses scopes:
- `chat:write`
- `channels:history`
- `users:read`

### 3. Instalar no workspace

Clica em **"Install to Workspace"** e autoriza.

Vai ficar com um **Bot User OAuth Token** (começa com `xoxb-...`). **Guarda isso**.

### 4. Configurar webhooks (Event Subscriptions)

No painel esquerdo, vai em **Event Subscriptions**:
1. Ativa o toggle **"Enable Events"**
2. Em **Request URL**, coloca: `https://seu-dominio.com/slack/events`
   - Substitui `seu-dominio.com` pelo domínio onde o bot vai rodar (Vercel, Railway, etc)
3. Em **Subscribe to bot events**, adiciona:
   - `message.channels`

Salva as mudanças.

### 5. Variáveis de ambiente

Cria um arquivo `.env` na raiz do projeto:

```env
SLACK_BOT_TOKEN=xoxb-... (do passo 3)
SLACK_SIGNING_SECRET=... (em Settings → Basic Information, é o "Signing Secret")
JIRA_EMAIL=louise.groenner@ifood.com.br
JIRA_TOKEN=ATATT3xFfGF0... (aquele que você criou)
PORT=3000
```

### 6. Deploy

Escolhe uma plataforma grátis:

#### Opção A: Vercel (recomendado)
```bash
npm i -g vercel
vercel deploy
```

#### Opção B: Railway
1. Vai em https://railway.app
2. Clica em "New Project"
3. Conecta seu GitHub (ou upload direto)
4. Adiciona variáveis de ambiente
5. Deploy automático

#### Opção C: Render
1. Vai em https://render.com
2. "New" → "Web Service"
3. Conecta o repositório
4. Adiciona variáveis
5. Deploy

### 7. Testar

1. Vai no canal do Slack
2. Abre uma nova thread (responde uma mensagem)
3. O bot deveria responder com o link do ticket

## Manutenção

### Adicionar um novo canal

Muda a constante no código:

```js
const TARGET_CHANNEL_ID = 'C0CRH42L9R6'; // Troca pelo ID do canal
```

Pega o ID do canal clicando com botão direito no Slack → "Copy Channel ID".

### Mudar tipo de ticket

No método `createJiraTicket()`, muda:
```js
issuetype: { name: 'Bug' } // Troca por 'Tarefa', 'História', etc
```

### Ver logs

No painel da plataforma onde você fez deploy, abre os logs em tempo real.

## Troubleshooting

### "Erro de autenticação do Jira"
- Verifica se o token está correto
- Revoga e cria um novo em https://id.atlassian.com/manage-profile/security/api-tokens

### "Bot não responde"
- Verifica se o URL do webhook está correto em Event Subscriptions
- Vê os logs da plataforma

### "Erro de assinatura do Slack"
- Verifica se o `SLACK_SIGNING_SECRET` está correto

## Arquitetura

```
Slack (thread aberta)
       ↓
  Bot (Node.js/Express)
       ↓
Jira (cria ticket)
       ↓
Slack (responde na thread)
```

## Variáveis importantes

| Variável | Onde encontrar |
|----------|---------------|
| `SLACK_BOT_TOKEN` | https://api.slack.com/apps → seu app → OAuth & Permissions |
| `SLACK_SIGNING_SECRET` | https://api.slack.com/apps → seu app → Settings → Basic Information |
| `JIRA_EMAIL` | louise.groenner@ifood.com.br |
| `JIRA_TOKEN` | https://id.atlassian.com/manage-profile/security/api-tokens |

## Suporte

Se tiver problemas, fala comigo ou com alguém do time!
