// ============================================================
// controllers/webhook.controller.ts — Controlador do Webhook
// ============================================================

import { Request, Response } from 'express';
import { env } from '../config/env';
import type { MetaWebhookPayload, MetaInboundMessage } from '../types';
import { processMessage, getActiveSessionCount } from '../services/flow.service';

/**
 * Tipo auxiliar para o corpo de requisição POST do Webhook.
 * Usa unknown para garantir validação segura antes de uso.
 */
type WebhookBody = unknown;

// ------------------------------------------------------------------
// GET /webhook — Verificação do endpoint pela Meta (handshake)
// ------------------------------------------------------------------

/**
 * Valida a assinatura do Webhook durante o processo de configuração
 * no painel da Meta (Facebook Developers).
 *
 * A Meta faz uma requisição GET com três query params:
 * - hub.mode         = "subscribe"
 * - hub.verify_token = token configurado no painel
 * - hub.challenge    = string aleatória que deve ser retornada
 *
 * Se o token coincidir, responde com hub.challenge e status 200.
 * Caso contrário, responde com status 403.
 */
export function verifyWebhook(req: Request, res: Response): void {
  const mode = req.query['hub.mode'] as string | undefined;
  const token = req.query['hub.verify_token'] as string | undefined;
  const challenge = req.query['hub.challenge'] as string | undefined;

  if (mode === 'subscribe' && token === env.WEBHOOK_VERIFY_TOKEN) {
    res.status(200).send(challenge);
    return;
  }

  res.sendStatus(403);
}

// ------------------------------------------------------------------
// POST /webhook — Recebimento de mensagens
// ------------------------------------------------------------------

/**
 * Recebe e processa os eventos enviados pela Meta via POST.
 *
 * Fluxo de processamento:
 * 1. Valida se o payload é do tipo "whatsapp_business_account"
 * 2. Itera sobre as entradas e mudanças do payload
 * 3. Filtra apenas mensagens de texto enviadas por usuários (type === "text")
 * 4. Descarta status de entrega e outros eventos não acionáveis
 * 5. Encaminha para o serviço de fluxo para processamento assíncrono
 *
 * Responde sempre com 200 OK para a Meta imediatamente (requisito da plataforma),
 * independentemente do processamento interno.
 */
export async function receiveWebhook(req: Request, res: Response): Promise<void> {
  // Responde imediatamente com 200 para a Meta (SLA da plataforma)
  res.sendStatus(200);

  const body = req.body as WebhookBody;

  // Validação básica: verifica se o payload tem a estrutura esperada
  if (!isValidMetaPayload(body)) {
    res.send('Payload recebido não é um evento WhatsApp válido. Ignorado.');
    return;
  }

  const payload = body as MetaWebhookPayload;

  // Itera sobre todas as entradas do payload
  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      // Só processa eventos do campo "messages"
      if (change.field !== 'messages') {
        continue;
      }

      const value = change.value;

      // Verifica se há mensagens de entrada na mudança
      if (!value.messages || value.messages.length === 0) {
        // Pode ser um evento de status (entregue, lido, etc.) — descarta silenciosamente
        continue;
      }

      for (const message of value.messages) {
        if (!isUserTextMessage(message)) {
          continue;
        }

        const from = message.from;
        const text = extractMessageText(message);
        const imageId = message.image?.id;

        // Processa a mensagem de forma assíncrona sem bloquear o loop
        processMessage(from, text, imageId).catch((error: unknown) => {
          const msg = error instanceof Error ? error.message : String(error);
          console.error(`[Webhook] Erro ao processar mensagem: ${msg}`);
        });
      }
    }
  }
}

// ------------------------------------------------------------------
// Funções auxiliares de validação de payload
// ------------------------------------------------------------------

/**
 * Type guard que verifica se o corpo da requisição é um payload
 * válido da Meta para o produto WhatsApp Business.
 *
 * @param body - Corpo da requisição (tipo unknown)
 * @returns    - true se for um payload válido da Meta
 */
function isValidMetaPayload(body: unknown): body is MetaWebhookPayload {
  if (typeof body !== 'object' || body === null) {
    return false;
  }

  const obj = body as Record<string, unknown>;

  if (obj['object'] !== 'whatsapp_business_account') {
    return false;
  }

  if (!Array.isArray(obj['entry']) || obj['entry'].length === 0) {
    return false;
  }

  return true;
}

/**
 * Type guard que verifica se uma mensagem recebida é uma mensagem
 * de texto válida enviada por um usuário (não um eco ou status).
 *
 * @param message - Objeto de mensagem do payload da Meta
 * @returns       - true se for uma mensagem de texto válida de usuário
 */
function isUserTextMessage(
  message: MetaInboundMessage
): message is MetaInboundMessage & { text?: { body: string }; interactive?: any; image?: { id: string; mime_type: string } } {
  if (message.type === 'text') {
    return typeof message.text?.body === 'string' && message.text.body.trim().length > 0;
  }
  if (message.type === 'interactive') {
    return true;
  }
  if (message.type === 'image') {
    return !!message.image?.id;
  }
  return false;
}

/**
 * Extrai o texto da mensagem, seja ela de texto simples ou interativa.
 */
function extractMessageText(message: MetaInboundMessage): string {
  if (message.type === 'text' && message.text) {
    return message.text.body.trim();
  }

  if (message.type === 'interactive' && message.interactive) {
    if (message.interactive.type === 'button_reply') {
      return message.interactive.button_reply?.title?.trim() ?? '';
    }
    if (message.interactive.type === 'list_reply') {
      return message.interactive.list_reply?.title?.trim() ?? '';
    }
  }

  return '';
}
