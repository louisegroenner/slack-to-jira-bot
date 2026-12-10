const express = require('express');
const { WebClient } = require('@slack/web-api');
const axios = require('axios');
const crypto = require('crypto');
const app = express();

app.use(express.json());

// Configurações (adicione como variáveis de ambiente)
const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const SLACK_SIGNING_SECRET = process.env.SLACK_SIGNING_SECRET;
const JIRA_EMAIL = process.env.JIRA_EMAIL;
const JIRA_TOKEN = process.env.JIRA_TOKEN;
const JIRA_DOMAIN = 'ifood.atlassian.net';
const JIRA_PROJECT = 'SWSSISST';
const TARGET_CHANNEL_ID = 'C0CRH42L9R6';

const slack = new WebClient(SLACK_BOT_TOKEN);

// Verifica assinatura do Slack (segurança)
function verifySlackRequest(req) {
  const timestamp = req.headers['x-slack-request-timestamp'];
  const signature = req.headers['x-slack-signature'];

  if (!timestamp || !signature) return false;

  const time = Math.floor(Date.now() / 1000);
  if (Math.abs(time - timestamp) > 300) return false;

  const baseString = `v0:${timestamp}:${JSON.stringify(req.body)}`;
  const hash = `v0=${crypto.createHmac('sha256', SLACK_SIGNING_SECRET).update(baseString).digest('hex')}`;

  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(signature));
}

// Cria ticket no Jira
async function createJiraTicket(threadInfo) {
  const auth = Buffer.from(`${JIRA_EMAIL}:${JIRA_TOKEN}`).toString('base64');

  const description = {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: threadInfo.firstMessage }
        ]
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: '🔗 ' },
          {
            type: 'link',
            attrs: { href: threadInfo.threadUrl },
            content: [{ type: 'text', text: 'Ver thread no Slack' }]
          }
        ]
      }
    ]
  };

  try {
    const response = await axios.post(
      `https://${JIRA_DOMAIN}/rest/api/3/issues`,
      {
        fields: {
          project: { key: JIRA_PROJECT },
          issuetype: { name: 'Bug' },
          summary: threadInfo.summary,
          description: description,
          reporter: { name: JIRA_EMAIL }
        }
      },
      {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return response.data.key;
  } catch (error) {
    console.error('Erro ao criar ticket no Jira:', error.response?.data || error.message);
    throw error;
  }
}

// Pega informações da thread
async function getThreadInfo(channel, threadTs) {
  try {
    const result = await slack.conversations.replies({
      channel,
      ts: threadTs,
      limit: 1
    });

    const message = result.messages[0];
    const user = await slack.users.info({ user: message.user });

    return {
      summary: `[${user.user.real_name}] ${message.text.substring(0, 100)}`,
      firstMessage: message.text,
      userName: user.user.real_name,
      threadUrl: `https://ifood-global.enterprise.slack.com/archives/${channel}/p${threadTs.replace('.', '')}`
    };
  } catch (error) {
    console.error('Erro ao pegar info da thread:', error);
    throw error;
  }
}

// Envia resposta no Slack
async function replyToThread(channel, threadTs, ticketKey) {
  try {
    await slack.chat.postMessage({
      channel,
      thread_ts: threadTs,
      text: `✅ Ticket criado no Jira: *${ticketKey}*\n<https://${JIRA_DOMAIN}/browse/${ticketKey}|Ver no Jira>`
    });
  } catch (error) {
    console.error('Erro ao enviar resposta:', error);
  }
}

// Webhook do Slack
app.post('/slack/events', async (req, res) => {
  // Verifica autenticidade
  if (!verifySlackRequest(req)) {
    return res.status(401).send('Unauthorized');
  }

  const { type, challenge, event } = req.body;

  // Challenge do Slack (autenticação inicial)
  if (type === 'url_verification') {
    return res.send(challenge);
  }

  // Ignora eventos do próprio bot
  if (event.bot_id) {
    return res.send('OK');
  }

  // Processa só mensagens em thread no canal alvo
  if (type === 'event_callback' && event.type === 'message' && event.thread_ts && !event.subtype) {
    const { channel, thread_ts, user } = event;

    // Só processa threads do canal específico
    if (channel !== TARGET_CHANNEL_ID) {
      return res.send('OK');
    }

    // Verifica se é a primeira mensagem da thread
    if (thread_ts === event.ts) {
      try {
        const threadInfo = await getThreadInfo(channel, thread_ts);
        const ticketKey = await createJiraTicket(threadInfo);
        await replyToThread(channel, thread_ts, ticketKey);

        console.log(`✅ Ticket ${ticketKey} criado para thread ${thread_ts}`);
      } catch (error) {
        console.error('Erro ao processar thread:', error);
        await slack.chat.postMessage({
          channel,
          thread_ts,
          text: '❌ Erro ao criar ticket no Jira. Entre em contato com o admin.'
        });
      }
    }
  }

  res.send('OK');
});

// Health check
app.get('/health', (req, res) => {
  res.send('OK');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Bot rodando em porta ${PORT}`);
});
