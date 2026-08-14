import type { AnamnesisData } from '../types';
/**
 * Gera um arquivo PDF com os dados da anamnese do paciente.
 * Retorna o caminho absoluto do arquivo gerado.
 *
 * @param data - Dados coletados durante o fluxo de conversa
 * @returns    - Caminho absoluto do PDF salvo
 */
export declare function generateAnamnesisPdf(data: AnamnesisData): Promise<string>;
/**
 * Remove um arquivo PDF do disco após o envio bem-sucedido.
 * Não lança erro caso o arquivo não exista.
 *
 * @param filePath - Caminho absoluto do arquivo a remover
 */
export declare function cleanupPdf(filePath: string): void;
//# sourceMappingURL=pdf.service.d.ts.map