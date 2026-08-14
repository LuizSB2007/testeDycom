"use strict";
// ============================================================
// services/flow.service.ts — Máquina de Estados da Anamnese
// ============================================================
Object.defineProperty(exports, "__esModule", { value: true });
exports.processMessage = processMessage;
exports.getActiveSessionCount = getActiveSessionCount;
const types_1 = require("../types");
const meta_service_1 = require("./meta.service");
const pdf_service_1 = require("./pdf.service");
/**
 * Mapa em memória que armazena as sessões ativas dos usuários.
 * Chave: número de telefone do usuário (string)
 * Valor: objeto de sessão completo
 */
const sessions = new Map();
/**
 * Recupera a sessão de um usuário ou cria uma nova sessão inicial.
 *
 * @param phoneNumber - Número de telefone do usuário
 * @returns           - Sessão existente ou nova sessão criada
 */
function getOrCreateSession(phoneNumber) {
    const existing = sessions.get(phoneNumber);
    if (existing) {
        existing.updatedAt = new Date();
        return existing;
    }
    const newSession = {
        phoneNumber,
        step: types_1.UserStep.START,
        data: {},
        updatedAt: new Date(),
    };
    sessions.set(phoneNumber, newSession);
    console.log(`[FlowService] 🆕 Nova sessão criada para ${phoneNumber}`);
    return newSession;
}
/**
 * Encerra e remove a sessão de um usuário do mapa de sessões.
 *
 * @param phoneNumber - Número de telefone do usuário
 */
function destroySession(phoneNumber) {
    sessions.delete(phoneNumber);
    console.log(`[FlowService] 🗑️  Sessão encerrada para ${phoneNumber}`);
}
/**
 * Formata o resumo textual da anamnese para envio à clínica.
 *
 * @param data - Dados coletados do paciente
 * @returns    - String formatada com o resumo
 */
function formatSummary(data) {
    return (`• Nome: ${data.fullName ?? 'Não informado'}\n` +
        `• Idade/Nascimento: ${data.age ?? 'Não informado'}\n` +
        `• Sintomas: ${data.symptoms ?? 'Não informado'}\n` +
        `• Histórico/Alergias: ${data.medicalHistory ?? 'Não informado'}`);
}
/**
 * Processa a mensagem recebida de um usuário e avança o fluxo de anamnese.
 * Gerencia transições de estado, armazenamento de dados, e disparo de ações
 * ao final do fluxo (geração de PDF e notificação da clínica).
 *
 * @param phoneNumber - Número de telefone do remetente
 * @param messageText - Texto da mensagem recebida
 */
async function processMessage(phoneNumber, messageText) {
    const session = getOrCreateSession(phoneNumber);
    const text = messageText.trim();
    console.log(`[FlowService] 📨 Mensagem de ${phoneNumber} | Etapa: ${session.step} | Texto: "${text}"`);
    switch (session.step) {
        // ----------------------------------------------------------
        // ETAPA: START — Primeira mensagem recebida
        // ----------------------------------------------------------
        case types_1.UserStep.START: {
            const greeting = `Olá! 👋 Bem-vindo(a) ao sistema de Anamnese Digital da *Dycom*.\n\n` +
                `Sou o assistente virtual da clínica e vou coletar algumas informações ` +
                `para preparar sua ficha antes da consulta. 📋\n\n` +
                `Isso levará apenas alguns minutos. Vamos começar?\n\n` +
                `*Por favor, informe seu Nome Completo:*`;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, greeting);
            session.step = types_1.UserStep.AWAITING_NAME;
            break;
        }
        // ----------------------------------------------------------
        // ETAPA: AWAITING_NAME — Aguardando nome completo
        // ----------------------------------------------------------
        case types_1.UserStep.AWAITING_NAME: {
            if (text.length < 3) {
                await (0, meta_service_1.sendTextMessage)(phoneNumber, '⚠️ O nome informado parece muito curto. Por favor, informe seu *Nome Completo*:');
                break;
            }
            session.data.fullName = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Obrigado, *${session.data.fullName}*! 😊\n\n` +
                `Agora, por favor, informe sua *Data de Nascimento* ou sua *Idade*:\n\n` +
                `_Exemplo: 15/04/1985 ou 38 anos_`);
            session.step = types_1.UserStep.AWAITING_AGE;
            break;
        }
        // ----------------------------------------------------------
        // ETAPA: AWAITING_AGE — Aguardando data de nascimento / idade
        // ----------------------------------------------------------
        case types_1.UserStep.AWAITING_AGE: {
            if (text.length < 1) {
                await (0, meta_service_1.sendTextMessage)(phoneNumber, '⚠️ Por favor, informe sua *Data de Nascimento* ou *Idade*:');
                break;
            }
            session.data.age = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Anotado! ✅\n\n` +
                `Agora, descreva seu *Sintoma Principal* ou *Queixa Atual*. ` +
                `O que motivou a sua consulta?\n\n` +
                `_Exemplo: Dor de cabeça frequente há 3 dias, tonturas ao se levantar._`);
            session.step = types_1.UserStep.AWAITING_SYMPTOMS;
            break;
        }
        // ----------------------------------------------------------
        // ETAPA: AWAITING_SYMPTOMS — Aguardando sintomas
        // ----------------------------------------------------------
        case types_1.UserStep.AWAITING_SYMPTOMS: {
            if (text.length < 3) {
                await (0, meta_service_1.sendTextMessage)(phoneNumber, '⚠️ Por favor, descreva com mais detalhes seu *Sintoma Principal* ou *Queixa Atual*:');
                break;
            }
            session.data.symptoms = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Entendido! 📝\n\n` +
                `Por último, nos conte sobre seu *Histórico de Saúde*:\n\n` +
                `• Possui alguma doença diagnosticada? (Diabetes, Hipertensão, etc.)\n` +
                `• Tem alguma *alergia* (medicamentos, alimentos, etc.)?\n` +
                `• Faz uso de algum *medicamento de forma contínua*?\n\n` +
                `_Se não houver nenhum item acima, responda "Não possuo"._`);
            session.step = types_1.UserStep.AWAITING_HISTORY;
            break;
        }
        // ----------------------------------------------------------
        // ETAPA: AWAITING_HISTORY — Aguardando histórico médico (etapa final)
        // ----------------------------------------------------------
        case types_1.UserStep.AWAITING_HISTORY: {
            session.data.medicalHistory = text;
            session.step = types_1.UserStep.DONE;
            // Envia mensagem de encerramento ao paciente
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Perfeito! 🎉 Suas informações foram registradas com sucesso.\n\n` +
                `Obrigado por preencher sua ficha de anamnese, *${session.data.fullName ?? 'paciente'}*! ` +
                `Nossa equipe já recebeu seus dados e estará preparada para te atender. 🏥\n\n` +
                `_Até breve!_ 👋`);
            // Processa a finalização em background (não bloqueia a resposta ao usuário)
            void finalizeAnamnesis(phoneNumber, session.data);
            // Encerra a sessão
            destroySession(phoneNumber);
            break;
        }
        // ----------------------------------------------------------
        // ESTADO INVÁLIDO: sessão marcada como DONE mas não removida
        // ----------------------------------------------------------
        case types_1.UserStep.DONE: {
            destroySession(phoneNumber);
            // Recria a sessão e processa como nova mensagem inicial
            await processMessage(phoneNumber, text);
            break;
        }
        default: {
            // TypeScript exhaustiveness check
            const _exhaustiveCheck = session.step;
            console.error(`[FlowService] ❌ Estado desconhecido: ${String(_exhaustiveCheck)}`);
        }
    }
}
/**
 * Executa as ações assíncronas de finalização da anamnese:
 * 1. Gera o PDF com os dados coletados
 * 2. Envia notificação textual à clínica
 * 3. Envia o PDF para a clínica
 * 4. Remove o arquivo PDF temporário do disco
 *
 * @param phoneNumber - Número do paciente (para logs)
 * @param data        - Dados de anamnese coletados
 */
async function finalizeAnamnesis(phoneNumber, data) {
    console.log(`[FlowService] ⚙️  Iniciando finalização da anamnese para ${phoneNumber}`);
    let pdfPath = null;
    try {
        // 1. Gera o PDF
        pdfPath = await (0, pdf_service_1.generateAnamnesisPdf)(data);
        // 2. Envia notificação textual à clínica
        await (0, meta_service_1.sendClinicNotification)(data.fullName ?? 'Paciente', formatSummary(data));
        // 3. Envia o PDF para a clínica
        await (0, meta_service_1.sendDocumentToClinic)(pdfPath, data.fullName ?? 'Paciente');
        console.log(`[FlowService] ✅ Anamnese de "${data.fullName}" processada e enviada com sucesso.`);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[FlowService] ❌ Erro durante a finalização da anamnese de ${phoneNumber}: ${message}`);
    }
    finally {
        // 4. Remove o arquivo temporário do disco
        if (pdfPath) {
            (0, pdf_service_1.cleanupPdf)(pdfPath);
        }
    }
}
/**
 * Retorna o número de sessões ativas (útil para monitoramento).
 */
function getActiveSessionCount() {
    return sessions.size;
}
//# sourceMappingURL=flow.service.js.map