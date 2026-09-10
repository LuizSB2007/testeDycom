import type { AnamnesisData } from '../types';
/**
 * Gera um arquivo PDF com os dados da anamnese do paciente,
 * seguindo o layout e as perguntas da ficha_correta.pdf da Dycom.
 */
export declare function generateAnamnesisPdf(data: AnamnesisData): Promise<string>;
/**
 * Remove um arquivo PDF do disco após o envio bem-sucedido.
 */
export declare function cleanupPdf(filePath: string): void;
//# sourceMappingURL=pdf.service.d.ts.map