import type { MetaSendMessageResponse } from '../types';
/**
 * Envia uma mensagem de texto simples para um número de telefone.
 *
 * @param to     - Número de destino no formato internacional (ex: "5511999999999")
 * @param text   - Conteúdo da mensagem a ser enviada
 * @returns      - Objeto de resposta da Meta API
 */
export declare function sendTextMessage(to: string, text: string): Promise<MetaSendMessageResponse>;
/**
 * Envia uma mensagem com botões interativos para um número de telefone.
 *
 * @param to       - Número de destino
 * @param bodyText - Texto principal da mensagem
 * @param buttons  - Array de strings (títulos dos botões, máx 20 chars, máx 3 botões)
 */
export declare function sendInteractiveButtons(to: string, bodyText: string, buttons: string[]): Promise<MetaSendMessageResponse>;
/**
 * Envia uma mensagem com lista interativa para um número de telefone.
 *
 * @param to         - Número de destino
 * @param bodyText   - Texto principal da mensagem
 * @param buttonText - Texto do botão que abre a lista
 * @param rows       - Opções da lista (ID e Título)
 */
export declare function sendInteractiveList(to: string, bodyText: string, buttonText: string, rows: {
    id: string;
    title: string;
}[]): Promise<MetaSendMessageResponse>;
/**
 * Envia um documento PDF para o número da clínica.
 * Realiza primeiramente o upload do arquivo para a Meta e, em seguida,
 * envia a mensagem com o documento usando o ID de mídia obtido.
 *
 * @param pdfPath        - Caminho absoluto do arquivo PDF gerado
 * @param patientName    - Nome do paciente para exibir na legenda
 */
export declare function sendDocumentToClinic(pdfPath: string, patientName: string): Promise<void>;
/**
 * Envia uma mensagem de texto de aviso para a clínica informando sobre
 * uma nova anamnese recebida, como fallback caso o envio do PDF falhe.
 *
 * @param patientName  - Nome do paciente
 * @param summary      - Resumo textual dos dados coletados
 */
export declare function sendClinicNotification(patientName: string, summary: string): Promise<void>;
//# sourceMappingURL=meta.service.d.ts.map