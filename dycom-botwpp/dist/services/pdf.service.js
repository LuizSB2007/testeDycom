"use strict";
// ============================================================
// services/pdf.service.ts — Geração de PDF de Anamnese
// ============================================================
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAnamnesisPdf = generateAnamnesisPdf;
exports.cleanupPdf = cleanupPdf;
const pdfkit_1 = __importDefault(require("pdfkit"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * Diretório onde os PDFs gerados serão armazenados temporariamente.
 * Usa /tmp em ambientes Linux/Mac ou uma pasta local "tmp" no projeto.
 */
const OUTPUT_DIR = process.platform === 'win32'
    ? path_1.default.resolve(process.cwd(), 'tmp')
    : '/tmp';
/**
 * Garante que o diretório de saída exista, criando-o caso necessário.
 */
function ensureOutputDir() {
    if (!fs_1.default.existsSync(OUTPUT_DIR)) {
        fs_1.default.mkdirSync(OUTPUT_DIR, { recursive: true });
        console.log(`[PdfService] 📁 Diretório de saída criado: ${OUTPUT_DIR}`);
    }
}
/**
 * Formata a data e hora atual no timezone de Brasília.
 */
function formatDateBR() {
    return new Date().toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}
/**
 * Desenha uma linha separadora horizontal no PDF.
 */
function drawDivider(doc, color = '#D0D0D0') {
    doc
        .moveTo(50, doc.y + 6)
        .lineTo(doc.page.width - 50, doc.y + 6)
        .strokeColor(color)
        .lineWidth(0.5)
        .stroke();
    doc.moveDown(0.8);
}
/**
 * Renderiza um bloco de campo com rótulo em negrito e valor abaixo.
 */
function drawField(doc, label, value) {
    doc
        .fontSize(10)
        .fillColor('#555555')
        .font('Helvetica-Bold')
        .text(label.toUpperCase(), { continued: false });
    doc
        .fontSize(12)
        .fillColor('#1A1A1A')
        .font('Helvetica')
        .text(value || 'Não informado', {
        width: doc.page.width - 100,
        align: 'left',
    });
    doc.moveDown(0.8);
}
/**
 * Gera um arquivo PDF com os dados da anamnese do paciente.
 * Retorna o caminho absoluto do arquivo gerado.
 *
 * @param data - Dados coletados durante o fluxo de conversa
 * @returns    - Caminho absoluto do PDF salvo
 */
async function generateAnamnesisPdf(data) {
    ensureOutputDir();
    const timestamp = Date.now();
    const safeName = (data.fullName ?? 'paciente')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9_]/g, '')
        .toLowerCase();
    const fileName = `anamnese_${safeName}_${timestamp}.pdf`;
    const filePath = path_1.default.join(OUTPUT_DIR, fileName);
    return new Promise((resolve, reject) => {
        const doc = new pdfkit_1.default({
            size: 'A4',
            margins: { top: 50, bottom: 60, left: 50, right: 50 },
            info: {
                Title: 'Ficha de Anamnese Médica — Dycom',
                Author: 'Dycom Bot',
                Subject: `Anamnese de ${data.fullName ?? 'Paciente'}`,
                CreationDate: new Date(),
            },
        });
        const writeStream = fs_1.default.createWriteStream(filePath);
        doc.pipe(writeStream);
        // ----------------------------------------------------------
        // CABEÇALHO
        // ----------------------------------------------------------
        const pageWidth = doc.page.width;
        const margin = 50;
        const headerHeight = 70;
        // Fundo azul escuro no cabeçalho
        doc.rect(0, 0, pageWidth, headerHeight).fill('#1A3C5E');
        // Título principal
        doc
            .fontSize(20)
            .fillColor('#FFFFFF')
            .font('Helvetica-Bold')
            .text('DYCOM', margin, 18, { continued: true })
            .font('Helvetica')
            .fontSize(13)
            .fillColor('#A8C8E8')
            .text('  •  Ficha de Anamnese Médica', { align: 'left' });
        // Subtítulo
        doc
            .fontSize(9)
            .fillColor('#C8DCF0')
            .font('Helvetica')
            .text('Sistema de Coleta Digital de Anamnese via WhatsApp', margin, 44);
        doc.moveDown(3.5);
        // ----------------------------------------------------------
        // DATA E HORA DE PREENCHIMENTO
        // ----------------------------------------------------------
        const fillDate = formatDateBR();
        doc
            .rect(margin, doc.y, pageWidth - margin * 2, 28)
            .fill('#EBF3FA');
        doc
            .fontSize(9)
            .fillColor('#1A3C5E')
            .font('Helvetica-Bold')
            .text(`📅  Preenchido em: ${fillDate}`, margin + 10, doc.y - 22, { width: pageWidth - margin * 2 - 20 });
        doc.moveDown(1.8);
        // ----------------------------------------------------------
        // SEÇÃO: DADOS PESSOAIS
        // ----------------------------------------------------------
        doc
            .fontSize(13)
            .fillColor('#1A3C5E')
            .font('Helvetica-Bold')
            .text('1. DADOS PESSOAIS');
        drawDivider(doc, '#1A3C5E');
        drawField(doc, 'Nome Completo', data.fullName ?? 'Não informado');
        drawField(doc, 'Data de Nascimento / Idade', data.age ?? 'Não informado');
        doc.moveDown(0.5);
        // ----------------------------------------------------------
        // SEÇÃO: QUEIXA PRINCIPAL
        // ----------------------------------------------------------
        doc
            .fontSize(13)
            .fillColor('#1A3C5E')
            .font('Helvetica-Bold')
            .text('2. QUEIXA PRINCIPAL / SINTOMAS');
        drawDivider(doc, '#1A3C5E');
        drawField(doc, 'Sintomas e Queixa Atual', data.symptoms ?? 'Não informado');
        doc.moveDown(0.5);
        // ----------------------------------------------------------
        // SEÇÃO: HISTÓRICO MÉDICO
        // ----------------------------------------------------------
        doc
            .fontSize(13)
            .fillColor('#1A3C5E')
            .font('Helvetica-Bold')
            .text('3. HISTÓRICO MÉDICO E ALERGIAS');
        drawDivider(doc, '#1A3C5E');
        drawField(doc, 'Doenças Pré-existentes, Alergias e Medicamentos de Uso Contínuo', data.medicalHistory ?? 'Não informado');
        doc.moveDown(1);
        // ----------------------------------------------------------
        // RODAPÉ
        // ----------------------------------------------------------
        const footerY = doc.page.height - 55;
        doc
            .moveTo(margin, footerY)
            .lineTo(pageWidth - margin, footerY)
            .strokeColor('#1A3C5E')
            .lineWidth(1)
            .stroke();
        doc
            .fontSize(8)
            .fillColor('#888888')
            .font('Helvetica')
            .text('Este documento foi gerado automaticamente pelo sistema Dycom Bot via WhatsApp.\n' +
            'As informações contidas nesta ficha foram fornecidas pelo próprio paciente e devem ser verificadas pelo profissional de saúde.', margin, footerY + 8, { width: pageWidth - margin * 2, align: 'center' });
        // ----------------------------------------------------------
        // FINALIZAÇÃO
        // ----------------------------------------------------------
        doc.end();
        writeStream.on('finish', () => {
            console.log(`[PdfService] ✅ PDF gerado com sucesso: ${filePath}`);
            resolve(filePath);
        });
        writeStream.on('error', (err) => {
            console.error(`[PdfService] ❌ Erro ao escrever PDF: ${err.message}`);
            reject(err);
        });
        doc.on('error', (err) => {
            console.error(`[PdfService] ❌ Erro no PDFDocument: ${err.message}`);
            reject(err);
        });
    });
}
/**
 * Remove um arquivo PDF do disco após o envio bem-sucedido.
 * Não lança erro caso o arquivo não exista.
 *
 * @param filePath - Caminho absoluto do arquivo a remover
 */
function cleanupPdf(filePath) {
    try {
        if (fs_1.default.existsSync(filePath)) {
            fs_1.default.unlinkSync(filePath);
            console.log(`[PdfService] 🗑️  Arquivo temporário removido: ${filePath}`);
        }
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`[PdfService] ⚠️  Não foi possível remover o arquivo ${filePath}: ${message}`);
    }
}
//# sourceMappingURL=pdf.service.js.map