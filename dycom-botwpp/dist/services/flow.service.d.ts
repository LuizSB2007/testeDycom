/**
 * Processa a mensagem recebida de um usuário e avança o fluxo de anamnese.
 * Gerencia transições de estado, armazenamento de dados, e disparo de ações
 * ao final do fluxo (geração de PDF e notificação da clínica).
 *
 * @param phoneNumber - Número de telefone do remetente
 * @param messageText - Texto da mensagem recebida
 */
export declare function processMessage(phoneNumber: string, messageText: string): Promise<void>;
/**
 * Retorna o número de sessões ativas (útil para monitoramento).
 */
export declare function getActiveSessionCount(): number;
//# sourceMappingURL=flow.service.d.ts.map