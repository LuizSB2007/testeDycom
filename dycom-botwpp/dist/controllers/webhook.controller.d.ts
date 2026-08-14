import { Request, Response } from 'express';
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
export declare function verifyWebhook(req: Request, res: Response): void;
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
export declare function receiveWebhook(req: Request, res: Response): Promise<void>;
//# sourceMappingURL=webhook.controller.d.ts.map