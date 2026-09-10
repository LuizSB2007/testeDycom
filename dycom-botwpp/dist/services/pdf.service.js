"use strict";
// ============================================================
// services/pdf.service.ts — Geração de PDF de Anamnese
// Layout baseado em: ficha_correta.pdf (Dycom - Anamnese Odontológica)
// Paleta: roxo (fundo/destaque) + laranja (secundária) + branco/preto (texto)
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
 */
const OUTPUT_DIR = process.platform === 'win32'
    ? path_1.default.resolve(process.cwd(), 'tmp')
    : '/tmp';
/**
 * Paleta de cores do documento.
 */
const COLORS = {
    purple: '#5B2A86',
    orange: '#F5821F',
    white: '#FFFFFF',
    black: '#1A1A1A',
    grayText: '#4A4A4A',
};
/**
 * Dados fixos da clínica, extraídos do cabeçalho da ficha_correta.pdf.
 */
const CLINIC_INFO = {
    nome: 'DYCOM',
    slogan: 'Diagnóstico Digital da Face',
    responsavelTecnico: 'Dra. Nídia Marinho — CRO ES 5104 / EPAO ES 3230',
    endereco: 'R. Atalides Moreira de Souza, 75 / Lojas 38 e 39 — Highline Mall, Enseada do Suá, Vitória - ES',
    horario: '2ªf. a 6ªf. 08:00 às 18:30 | Sáb. 09:00 às 13:00',
    instagram: '@dycom.radiologia',
    whatsappPacientes: '(27) 99759-5700',
    observacaoEstacionamento: 'Estacionamento gratuito para os pacientes durante a realização dos exames.',
};
const MARGIN = 50;
// ----------------------------------------------------------
// Utilitários de layout
// ----------------------------------------------------------
function ensureOutputDir() {
    if (!fs_1.default.existsSync(OUTPUT_DIR)) {
        fs_1.default.mkdirSync(OUTPUT_DIR, { recursive: true });
        console.log(`[PdfService] 📁 Diretório de saída criado: ${OUTPUT_DIR}`);
    }
}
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
function contentWidth(doc) {
    return doc.page.width - MARGIN * 2;
}
/**
 * Garante espaço suficiente antes de desenhar um bloco. Se não houver
 * espaço até a margem inferior, cria uma nova página.
 * É essa checagem — ausente na versão anterior — que evitava o
 * PDFKit criar páginas extras vazias por overflow descontrolado.
 */
function ensureSpace(doc, neededHeight) {
    const bottomLimit = doc.page.height - doc.page.margins.bottom;
    if (doc.y + neededHeight > bottomLimit) {
        doc.addPage();
    }
}
/**
 * Desenha uma linha divisória fina na cor secundária (laranja).
 */
function drawDivider(doc, color = COLORS.orange) {
    const y = doc.y;
    doc
        .moveTo(MARGIN, y)
        .lineTo(doc.page.width - MARGIN, y)
        .strokeColor(color)
        .lineWidth(1)
        .stroke();
    doc.y = y + 8;
}
/**
 * Desenha o título de uma seção numerada: barra de fundo roxa
 * com um pequeno acento laranja à esquerda e texto branco.
 */
function drawSectionTitle(doc, title) {
    const width = contentWidth(doc);
    const barHeight = 22;
    ensureSpace(doc, barHeight + 40);
    const y = doc.y;
    doc.rect(MARGIN, y, width, barHeight).fill(COLORS.purple);
    doc.rect(MARGIN, y, 5, barHeight).fill(COLORS.orange);
    doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(COLORS.white)
        .text(title.toUpperCase(), MARGIN + 14, y + 6, { width: width - 24 });
    // Posição definida de forma explícita (não relativa ao cursor pós-texto)
    // — essa era a causa da sobreposição na versão anterior.
    doc.y = y + barHeight + 10;
}
/**
 * Calcula a altura total (rótulo + resposta) de um bloco pergunta/resposta
 * para uma dada largura de coluna, sem desenhar nada na página.
 */
function heightOfQA(doc, question, answer, width) {
    doc.font('Helvetica-Bold').fontSize(9.5);
    const qHeight = doc.heightOfString(question, { width });
    doc.font('Helvetica').fontSize(10);
    const aHeight = doc.heightOfString(answer && answer.trim() ? answer : 'Não informado', { width });
    return qHeight + aHeight + 3;
}
/**
 * Renderiza uma pergunta/resposta em linha única (largura total).
 */
function drawQA(doc, question, answer) {
    const width = contentWidth(doc);
    const rowHeight = heightOfQA(doc, question, answer, width);
    ensureSpace(doc, rowHeight + 10);
    const startY = doc.y;
    doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.orange)
        .text(question, MARGIN, startY, { width });
    doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor(COLORS.black)
        .text(answer && answer.trim() ? answer : 'Não informado', MARGIN, doc.y, { width });
    doc.y = startY + rowHeight + 6;
}
/**
 * Renderiza duas perguntas lado a lado (2 colunas). A altura de ambas as
 * colunas é medida ANTES de desenhar, e o cursor final é definido de
 * forma explícita com base na coluna mais alta — isso é o que impede
 * a segunda linha de sobrepor o conteúdo desta.
 */
function drawQARow(doc, left, right) {
    const colWidth = (contentWidth(doc) - 16) / 2;
    const leftHeight = heightOfQA(doc, left.question, left.answer, colWidth);
    const rightHeight = heightOfQA(doc, right.question, right.answer, colWidth);
    const rowHeight = Math.max(leftHeight, rightHeight);
    ensureSpace(doc, rowHeight + 10);
    const startY = doc.y;
    const rightX = MARGIN + colWidth + 16;
    // Coluna esquerda
    doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.orange)
        .text(left.question, MARGIN, startY, { width: colWidth });
    doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor(COLORS.black)
        .text(left.answer && left.answer.trim() ? left.answer : 'Não informado', MARGIN, doc.y, {
        width: colWidth,
    });
    // Coluna direita — sempre parte do mesmo startY da esquerda
    doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.orange)
        .text(right.question, rightX, startY, { width: colWidth });
    doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor(COLORS.black)
        .text(right.answer && right.answer.trim() ? right.answer : 'Não informado', rightX, doc.y, {
        width: colWidth,
    });
    // Cursor final único, baseado na maior das duas colunas
    doc.y = startY + rowHeight + 8;
}
/**
 * Gera um arquivo PDF com os dados da anamnese do paciente,
 * seguindo o layout e as perguntas da ficha_correta.pdf da Dycom.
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
            margins: { top: 50, bottom: 60, left: MARGIN, right: MARGIN },
            bufferPages: true, // necessário para desenhar o rodapé em todas as páginas no final
            info: {
                Title: 'Anamnese Odontológica — Dycom',
                Author: 'Dycom Bot',
                Subject: `Anamnese de ${data.fullName ?? 'Paciente'}`,
                CreationDate: new Date(),
            },
        });
        const writeStream = fs_1.default.createWriteStream(filePath);
        doc.pipe(writeStream);
        const pageWidth = doc.page.width;
        const cw = contentWidth(doc);
        // ----------------------------------------------------------
        // CABEÇALHO DA CLÍNICA (fundo roxo, "DYCOM" em laranja)
        // ----------------------------------------------------------
        const headerHeight = 80;
        doc.rect(0, 0, pageWidth, headerHeight).fill(COLORS.purple);
        doc
            .font('Helvetica-Bold')
            .fontSize(20)
            .fillColor(COLORS.orange)
            .text(CLINIC_INFO.nome, MARGIN, 12, { continued: true })
            .font('Helvetica')
            .fontSize(12)
            .fillColor(COLORS.white)
            .text(`   ${CLINIC_INFO.slogan}`, { continued: false });
        doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor(COLORS.white)
            .text(CLINIC_INFO.responsavelTecnico, MARGIN, 36, { width: cw })
            .text(CLINIC_INFO.endereco, MARGIN, 48, { width: cw })
            .text(`${CLINIC_INFO.horario}   •   ${CLINIC_INFO.instagram}   •   WhatsApp: ${CLINIC_INFO.whatsappPacientes}`, MARGIN, 60, { width: cw });
        doc.y = headerHeight + 14;
        // ----------------------------------------------------------
        // TÍTULO DO DOCUMENTO + DATA DE PREENCHIMENTO
        // ----------------------------------------------------------
        doc
            .font('Helvetica-Bold')
            .fontSize(14)
            .fillColor(COLORS.purple)
            .text('ANAMNESE ODONTOLÓGICA', MARGIN, doc.y, { width: cw, align: 'center' });
        doc.y += 4;
        doc
            .font('Helvetica-Oblique')
            .fontSize(8.5)
            .fillColor(COLORS.grayText)
            .text(`Preenchido em: ${formatDateBR()}`, MARGIN, doc.y, {
            width: cw,
            align: 'center',
        });
        doc.y += 16;
        // ----------------------------------------------------------
        // BLOCO: PACIENTE / PROFISSIONAL
        // ----------------------------------------------------------
        drawQARow(doc, { question: 'PACIENTE — NOME', answer: data.fullName }, { question: 'DATA DE NASCIMENTO', answer: data.dob });
        drawQARow(doc, { question: 'DR.(A) SOLICITANTE', answer: data.dentist }, { question: 'CANAL DE ATENDIMENTO', answer: data.canalAtendimento ?? 'WhatsApp' });
        doc.y += 6;
        // ----------------------------------------------------------
        // 1. SINTOMAS E DOR
        // ----------------------------------------------------------
        drawSectionTitle(doc, '1. Sintomas e Dor');
        const dorAtual = data.pain === 'Sim' && data.painIntensity
            ? `Sim (Intensidade: ${data.painIntensity}/10)`
            : data.pain;
        drawQARow(doc, { question: 'Sente dor ou desconforto atualmente?', answer: dorAtual }, { question: 'Onde sente a dor?', answer: data.painLocation });
        drawQARow(doc, { question: 'Sente sensibilidade nos dentes?', answer: data.toothSensitivity }, { question: 'Sente estalos ou dor na articulação (ATM)?', answer: data.jointSounds });
        doc.y += 6;
        // ----------------------------------------------------------
        // 2. HISTÓRICO ODONTOLÓGICO E MÉDICO
        // ----------------------------------------------------------
        drawSectionTitle(doc, '2. Histórico Odontológico e Médico');
        drawQARow(doc, { question: 'Já fez tratamento de canal?', answer: data.rootCanal }, { question: 'Já fez extração de algum dente?', answer: data.extraction });
        drawQARow(doc, { question: 'Já sofreu trauma nos dentes ou na face?', answer: data.trauma }, { question: 'Já realizou cirurgia facial/boca/maxilares/ortognática?', answer: data.facialSurgery });
        drawQARow(doc, { question: 'Já realizou radioterapia em cabeça e pescoço?', answer: data.radiotherapy }, { question: 'Uso de medicamentos para doenças ósseas?', answer: data.boneMedication });
        const alergias = (data.allergies === 'Medicamentos' || data.allergies === 'Outras') && data.allergiesDetails
            ? `${data.allergies} — ${data.allergiesDetails}`
            : data.allergies;
        drawQARow(doc, { question: 'Possui alergias?', answer: alergias }, { question: 'Medicamentos em uso', answer: data.medications });
        doc.y += 6;
        // ----------------------------------------------------------
        // 3. APARELHOS, PRÓTESES E IMPLANTES
        // ----------------------------------------------------------
        drawSectionTitle(doc, '3. Aparelhos, Próteses e Implantes');
        drawQARow(doc, { question: 'Usa aparelho ortodôntico?', answer: data.orthodonticAppliance }, { question: 'Usa prótese dentária?', answer: data.denture });
        drawQARow(doc, { question: 'Possui implantes dentários?', answer: data.implants }, { question: 'Possui coroas, pontes ou facetas?', answer: data.crowns });
        drawQA(doc, 'Possui placas, parafusos ou outro material metálico na face?', data.metalPlates);
        doc.y += 6;
        // ----------------------------------------------------------
        // 4. INFORMAÇÕES IMPORTANTES PARA O EXAME
        // ----------------------------------------------------------
        drawSectionTitle(doc, '4. Informações Importantes para o Exame');
        drawQARow(doc, { question: 'Existe possibilidade de gravidez?', answer: data.pregnancy }, { question: 'Possui reflexo de vômito/ânsia durante exames?', answer: data.gagReflex });
        drawQARow(doc, { question: 'Dificuldade para abrir/manter a boca aberta?', answer: data.mouthOpening }, { question: 'Dificuldade para permanecer imóvel durante o exame?', answer: data.immobility });
        drawQARow(doc, { question: 'Possui tremores (Parkinson ou outra condição)?', answer: data.tremors }, { question: 'Possui claustrofobia ou medo de ambientes fechados?', answer: data.claustrophobia });
        drawQARow(doc, { question: 'Utiliza cadeira de rodas ou necessita de auxílio para locomoção?', answer: data.locomotion }, { question: 'Possui alguma necessidade especial (TEA, síndrome, etc.)?', answer: data.specialNeeds });
        drawQA(doc, 'Outra informação importante para nossa equipe?', data.otherInfo);
        doc.y += 6;
        // ----------------------------------------------------------
        // OBSERVAÇÕES ADICIONAIS / SUSPEITA CLÍNICA DIAGNÓSTICA
        // ----------------------------------------------------------
        drawSectionTitle(doc, 'Observações Adicionais / Suspeita Clínica Diagnóstica');
        const notesText = data.clinicalNotes && data.clinicalNotes.trim()
            ? data.clinicalNotes
            : 'Nenhuma observação registrada.';
        const notesHeight = doc.font('Helvetica').fontSize(10).heightOfString(notesText, { width: cw });
        ensureSpace(doc, notesHeight + 20);
        doc
            .font('Helvetica')
            .fontSize(10)
            .fillColor(COLORS.black)
            .text(notesText, MARGIN, doc.y, { width: cw });
        doc.y += 16;
        // ----------------------------------------------------------
        // DECLARAÇÃO
        // ----------------------------------------------------------
        const declaracao = 'Declaro que as informações acima são verdadeiras e completas, estando ciente de que a omissão de dados ' +
            '(como gravidez, medicamentos e cirurgias) poderá comprometer a segurança e a adequada realização do exame. ' +
            'O paciente aceitou este termo durante o preenchimento digital via WhatsApp.';
        const declaracaoHeight = doc.font('Helvetica-Oblique').fontSize(9).heightOfString(declaracao, { width: cw });
        ensureSpace(doc, declaracaoHeight + 70); // reserva espaço também para as assinaturas
        drawDivider(doc);
        doc
            .font('Helvetica-Oblique')
            .fontSize(9)
            .fillColor(COLORS.grayText)
            .text(declaracao, MARGIN, doc.y, { width: cw, align: 'justify' });
        doc.y += 30;
        // ----------------------------------------------------------
        // ASSINATURAS (Paciente / Profissional)
        // ----------------------------------------------------------
        ensureSpace(doc, 50);
        const sigY = doc.y;
        const sigColWidth = cw / 2 - 10;
        doc
            .moveTo(MARGIN, sigY)
            .lineTo(MARGIN + sigColWidth, sigY)
            .strokeColor(COLORS.orange)
            .lineWidth(1)
            .stroke();
        doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor(COLORS.grayText)
            .text('Assinatura do Paciente ou Responsável', MARGIN, sigY + 5, {
            width: sigColWidth,
            align: 'center',
        });
        const rightSigX = MARGIN + sigColWidth + 20;
        doc
            .moveTo(rightSigX, sigY)
            .lineTo(rightSigX + sigColWidth, sigY)
            .strokeColor(COLORS.orange)
            .lineWidth(1)
            .stroke();
        doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor(COLORS.grayText)
            .text('Carimbo e Assinatura do Profissional', rightSigX, sigY + 5, {
            width: sigColWidth,
            align: 'center',
        });
        // ----------------------------------------------------------
        // RODAPÉ — desenhado em todas as páginas realmente geradas,
        // ao final (bufferPages evita que isso crie páginas novas).
        //
        // IMPORTANTE: o rodapé fica posicionado dentro da margem inferior
        // da página (margins.bottom). Se desenharmos texto ali com a margem
        // "ativa", o PDFKit interpreta como estouro de área e cria
        // automaticamente uma página em branco para "continuar o fluxo".
        // Por isso zeramos margins.bottom temporariamente enquanto
        // desenhamos o rodapé, e restauramos o valor logo em seguida.
        // ----------------------------------------------------------
        const pageRange = doc.bufferedPageRange();
        const originalBottomMargin = doc.page.margins.bottom;
        for (let i = pageRange.start; i < pageRange.start + pageRange.count; i++) {
            doc.switchToPage(i);
            doc.page.margins.bottom = 0;
            const footerY = doc.page.height - 45;
            doc
                .moveTo(MARGIN, footerY)
                .lineTo(pageWidth - MARGIN, footerY)
                .strokeColor(COLORS.orange)
                .lineWidth(1)
                .stroke();
            doc
                .font('Helvetica')
                .fontSize(7.5)
                .fillColor(COLORS.grayText)
                .text(`Documento gerado automaticamente pelo sistema Dycom Bot via WhatsApp. ${CLINIC_INFO.observacaoEstacionamento}`, MARGIN, footerY + 6, { width: cw, align: 'center', lineBreak: false });
            doc
                .fontSize(7)
                .fillColor(COLORS.grayText)
                .text(`Página ${i + 1} de ${pageRange.count}`, MARGIN, doc.page.height - 22, {
                width: cw,
                align: 'center',
                lineBreak: false,
            });
            doc.page.margins.bottom = originalBottomMargin;
        }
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