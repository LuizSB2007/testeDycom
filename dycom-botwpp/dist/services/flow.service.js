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
    console.log(`[FlowService]  Sessão encerrada para ${phoneNumber}`);
}
/**
 * Formata o resumo textual da anamnese para envio à clínica.
 *
 * @param data - Dados coletados do paciente
 * @returns    - String formatada com o resumo
 */
function formatSummary(data) {
    return (`• Nome: ${data.fullName ?? 'Não informado'}\n` +
        `• Data de Nasc.: ${data.dob ?? 'Não informado'}\n` +
        `• Dentista: ${data.dentist ?? 'Não informado'}\n` +
        `• Gravidez: ${data.pregnancy ?? 'Não informado'}\n` +
        `• Dor Atual: ${data.pain ?? 'Não informado'}` +
        (data.pain === 'Sim' ? ` (Nível: ${data.painIntensity ?? 'Não informado'})` : '') + '\n' +
        `• Claustrofobia: ${data.claustrophobia ?? 'Não informado'}\n` +
        `• Cirurgia Facial: ${data.facialSurgery ?? 'Não informado'}\n` +
        `• Alergias: ${data.allergies ?? 'Não informado'}` +
        (data.allergies === 'Medicamentos' || data.allergies === 'Outras' ? ` (${data.allergiesDetails ?? ''})` : ''));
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
        case types_1.UserStep.START: {
            const greeting = `Olá! Bem-vindo(a) à DYCOM - Diagnóstico Digital da Face. Vamos preencher sua ficha de anamnese antes do exame. Para começar, qual o seu *Nome Completo*?`;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, greeting);
            session.step = types_1.UserStep.AWAITING_NAME;
            break;
        }
        case types_1.UserStep.AWAITING_NAME: {
            session.data.fullName = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Obrigado! Por favor, informe sua *Data de Nascimento* (Exemplo: DD/MM/AAAA):`);
            session.step = types_1.UserStep.AWAITING_DOB;
            break;
        }
        case types_1.UserStep.AWAITING_DOB: {
            session.data.dob = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Anotado. Qual o nome do *Dentista Solicitante*?`);
            session.step = types_1.UserStep.AWAITING_DENTIST;
            break;
        }
        case types_1.UserStep.AWAITING_DENTIST: {
            session.data.dentist = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Você está sentindo dor ou desconforto atualmente?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_PAIN;
            break;
        }
        // 1. Sintomas e Dor
        case types_1.UserStep.AWAITING_PAIN: {
            session.data.pain = text;
            if (text.toLowerCase() === 'sim') {
                const rows = Array.from({ length: 11 }, (_, i) => ({
                    id: `pain_${i}`,
                    title: String(i),
                }));
                await (0, meta_service_1.sendInteractiveList)(phoneNumber, `Qual a intensidade da sua dor? (0 = sem dor, 10 = pior dor)`, 'Selecionar', rows);
                session.step = types_1.UserStep.AWAITING_PAIN_INTENSITY;
            }
            else {
                await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Sente sensibilidade nos dentes?`, ['Sim', 'Não']);
                session.step = types_1.UserStep.AWAITING_TOOTH_SENSITIVITY;
            }
            break;
        }
        case types_1.UserStep.AWAITING_PAIN_INTENSITY: {
            session.data.painIntensity = text;
            const locRows = [
                { id: 'loc_tooth', title: 'Dente' },
                { id: 'loc_gum', title: 'Gengiva' },
                { id: 'loc_atm', title: 'Mandíbula/ATM' },
                { id: 'loc_other', title: 'Outro' }
            ];
            await (0, meta_service_1.sendInteractiveList)(phoneNumber, `Onde sente a dor?`, 'Selecionar', locRows);
            session.step = types_1.UserStep.AWAITING_PAIN_LOCATION;
            break;
        }
        case types_1.UserStep.AWAITING_PAIN_LOCATION: {
            session.data.painLocation = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Sente sensibilidade nos dentes?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_TOOTH_SENSITIVITY;
            break;
        }
        case types_1.UserStep.AWAITING_TOOTH_SENSITIVITY: {
            session.data.toothSensitivity = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Sente estalos ou dor na articulação (ATM)?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_JOINT_SOUNDS;
            break;
        }
        case types_1.UserStep.AWAITING_JOINT_SOUNDS: {
            session.data.jointSounds = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Já fez tratamento de canal?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_ROOT_CANAL;
            break;
        }
        // 2. Histórico Odontológico e Médico
        case types_1.UserStep.AWAITING_ROOT_CANAL: {
            session.data.rootCanal = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Já fez extração de algum dente?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_EXTRACTION;
            break;
        }
        case types_1.UserStep.AWAITING_EXTRACTION: {
            session.data.extraction = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Já sofreu trauma nos dentes ou na face?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_TRAUMA;
            break;
        }
        case types_1.UserStep.AWAITING_TRAUMA: {
            session.data.trauma = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Já realizou cirurgia facial, boca, maxilares ou ortognática?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_FACIAL_SURGERY;
            break;
        }
        case types_1.UserStep.AWAITING_FACIAL_SURGERY: {
            session.data.facialSurgery = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Já realizou radioterapia em cabeça e pescoço?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_RADIOTHERAPY;
            break;
        }
        case types_1.UserStep.AWAITING_RADIOTHERAPY: {
            session.data.radiotherapy = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Faz ou já fez uso de medicamentos para doenças ósseas (ex: osteoporose)?`, ['Não', 'Uso atual', 'Uso anterior']);
            session.step = types_1.UserStep.AWAITING_BONE_MEDICATION;
            break;
        }
        case types_1.UserStep.AWAITING_BONE_MEDICATION: {
            session.data.boneMedication = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Quais medicamentos você utiliza atualmente? (Caso nenhum, digite 'Nenhum')`);
            session.step = types_1.UserStep.AWAITING_MEDICATIONS;
            break;
        }
        case types_1.UserStep.AWAITING_MEDICATIONS: {
            session.data.medications = text;
            const allergiesRows = [
                { id: 'al_none', title: 'Nenhuma' },
                { id: 'al_latex', title: 'Látex' },
                { id: 'al_meds', title: 'Medicamentos' },
                { id: 'al_others', title: 'Outras' }
            ];
            await (0, meta_service_1.sendInteractiveList)(phoneNumber, `Possui alergias?`, 'Selecionar', allergiesRows);
            session.step = types_1.UserStep.AWAITING_ALLERGIES;
            break;
        }
        case types_1.UserStep.AWAITING_ALLERGIES: {
            session.data.allergies = text;
            if (text === 'Medicamentos' || text === 'Outras') {
                await (0, meta_service_1.sendTextMessage)(phoneNumber, `Por favor, digite os detalhes da sua alergia:`);
                session.step = types_1.UserStep.AWAITING_ALLERGIES_DETAILS;
            }
            else {
                await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Usa aparelho ortodôntico?`, ['Sim', 'Não']);
                session.step = types_1.UserStep.AWAITING_ORTHODONTIC_APPLIANCE;
            }
            break;
        }
        case types_1.UserStep.AWAITING_ALLERGIES_DETAILS: {
            session.data.allergiesDetails = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Usa aparelho ortodôntico?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_ORTHODONTIC_APPLIANCE;
            break;
        }
        // 3. Aparelhos, Próteses e Implantes
        case types_1.UserStep.AWAITING_ORTHODONTIC_APPLIANCE: {
            session.data.orthodonticAppliance = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Usa prótese dentária?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_DENTURE;
            break;
        }
        case types_1.UserStep.AWAITING_DENTURE: {
            session.data.denture = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui implantes dentários?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_IMPLANTS;
            break;
        }
        case types_1.UserStep.AWAITING_IMPLANTS: {
            session.data.implants = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui coroas, pontes ou facetas?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_CROWNS;
            break;
        }
        case types_1.UserStep.AWAITING_CROWNS: {
            session.data.crowns = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui placas, parafusos ou outro material metálico na face?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_METAL_PLATES;
            break;
        }
        // 4. Informações Importantes para o Exame
        case types_1.UserStep.AWAITING_METAL_PLATES: {
            session.data.metalPlates = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Existe possibilidade de gravidez?`, ['Sim', 'Não', 'Não se aplica']);
            session.step = types_1.UserStep.AWAITING_PREGNANCY;
            break;
        }
        case types_1.UserStep.AWAITING_PREGNANCY: {
            session.data.pregnancy = text;
            if (text.toLowerCase() === 'sim') {
                await (0, meta_service_1.sendTextMessage)(phoneNumber, `*Importante:* Em caso de gestação confirmada ou suspeita, informe nossa equipe antes da realização do exame.`);
            }
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui reflexo de vômito/ânsia durante exames?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_GAG_REFLEX;
            break;
        }
        case types_1.UserStep.AWAITING_GAG_REFLEX: {
            session.data.gagReflex = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui dificuldade para abrir ou manter a boca aberta?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_MOUTH_OPENING;
            break;
        }
        case types_1.UserStep.AWAITING_MOUTH_OPENING: {
            session.data.mouthOpening = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui dificuldade para permanecer imóvel durante o exame?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_IMMOBILITY;
            break;
        }
        case types_1.UserStep.AWAITING_IMMOBILITY: {
            session.data.immobility = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui tremores (Parkinson ou outra condição)?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_TREMORS;
            break;
        }
        case types_1.UserStep.AWAITING_TREMORS: {
            session.data.tremors = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui claustrofobia ou medo de ambientes fechados?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_CLAUSTROPHOBIA;
            break;
        }
        case types_1.UserStep.AWAITING_CLAUSTROPHOBIA: {
            session.data.claustrophobia = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Utiliza cadeira de rodas ou necessita de auxílio para locomoção?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_LOCOMOTION;
            break;
        }
        case types_1.UserStep.AWAITING_LOCOMOTION: {
            session.data.locomotion = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Possui alguma necessidade especial (TEA, síndrome, etc.)?`, ['Sim', 'Não']);
            session.step = types_1.UserStep.AWAITING_SPECIAL_NEEDS;
            break;
        }
        case types_1.UserStep.AWAITING_SPECIAL_NEEDS: {
            session.data.specialNeeds = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Há alguma outra informação importante para nossa equipe? (Caso nenhuma, digite 'Não')`);
            session.step = types_1.UserStep.AWAITING_OTHER_INFO;
            break;
        }
        case types_1.UserStep.AWAITING_OTHER_INFO: {
            session.data.otherInfo = text;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Possui alguma observação adicional ou suspeita clínica (caso repassada pelo dentista)? (Caso nenhuma, digite 'Não')`);
            session.step = types_1.UserStep.AWAITING_CLINICAL_NOTES;
            break;
        }
        case types_1.UserStep.AWAITING_CLINICAL_NOTES: {
            session.data.clinicalNotes = text;
            await (0, meta_service_1.sendInteractiveButtons)(phoneNumber, `Declaro que as informações acima são verdadeiras e completas, estando ciente de que sua omissão poderá comprometer a segurança e a adequada realização do exame.`, ['Concordo e Assino', 'Não concordo']);
            session.step = types_1.UserStep.AWAITING_AGREEMENT;
            break;
        }
        case types_1.UserStep.AWAITING_AGREEMENT: {
            session.data.agreement = text;
            if (text === 'Não concordo') {
                await (0, meta_service_1.sendTextMessage)(phoneNumber, `Entendemos. Caso mude de ideia ou deseje corrigir alguma informação, envie uma nova mensagem para recomeçar o preenchimento da anamnese.`);
                destroySession(phoneNumber);
                break;
            }
            session.step = types_1.UserStep.DONE;
            await (0, meta_service_1.sendTextMessage)(phoneNumber, `Obrigado! Suas informações foram registradas com sucesso. Aguardamos você para a realização do exame.`);
            void finalizeAnamnesis(phoneNumber, session.data);
            destroySession(phoneNumber);
            break;
        }
        case types_1.UserStep.DONE: {
            destroySession(phoneNumber);
            await processMessage(phoneNumber, text);
            break;
        }
        default: {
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