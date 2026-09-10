"use strict";
// ============================================================
// services/meta.service.ts — Comunicação com a Meta Cloud API
// ============================================================
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendTextMessage = sendTextMessage;
exports.sendInteractiveButtons = sendInteractiveButtons;
exports.sendInteractiveList = sendInteractiveList;
exports.sendDocumentToClinic = sendDocumentToClinic;
exports.sendClinicNotification = sendClinicNotification;
const axios_1 = __importDefault(require("axios"));
const fs_1 = __importDefault(require("fs"));
const form_data_1 = __importDefault(require("form-data"));
const env_1 = require("../config/env");
/**
 * Cria e retorna uma instância do Axios pré-configurada com o
 * base URL e os headers de autorização da Meta Cloud API.
 */
function createMetaApiClient() {
    return axios_1.default.create({
        baseURL: `${env_1.env.META_API_URL}/${env_1.env.PHONE_NUMBER_ID}`,
        headers: {
            Authorization: `Bearer ${env_1.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
        },
        timeout: 15000,
    });
}
const metaClient = createMetaApiClient();
/**
 * Envia uma mensagem de texto simples para um número de telefone.
 *
 * @param to     - Número de destino no formato internacional (ex: "5511999999999")
 * @param text   - Conteúdo da mensagem a ser enviada
 * @returns      - Objeto de resposta da Meta API
 */
async function sendTextMessage(to, text) {
    const body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: {
            preview_url: false,
            body: text,
        },
    };
    try {
        const response = await metaClient.post('/messages', body);
        return response.data;
    }
    catch (error) {
        const message = axios_1.default.isAxiosError(error)
            ? JSON.stringify(error.response?.data ?? error.message)
            : String(error);
        console.error(`Falha ao enviar mensagem de texto para ${to}: ${message}`);
        throw error;
    }
}
/**
 * Envia uma mensagem com botões interativos para um número de telefone.
 *
 * @param to       - Número de destino
 * @param bodyText - Texto principal da mensagem
 * @param buttons  - Array de strings (títulos dos botões, máx 20 chars, máx 3 botões)
 */
async function sendInteractiveButtons(to, bodyText, buttons) {
    const actionButtons = buttons.slice(0, 3).map((title, index) => ({
        type: 'reply',
        reply: {
            id: `btn_${index}_${title.replace(/\s+/g, '').substring(0, 10)}`,
            title: title.substring(0, 20),
        },
    }));
    const body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'interactive',
        interactive: {
            type: 'button',
            body: { text: bodyText },
            action: { buttons: actionButtons },
        },
    };
    try {
        const response = await metaClient.post('/messages', body);
        return response.data;
    }
    catch (error) {
        const message = axios_1.default.isAxiosError(error)
            ? JSON.stringify(error.response?.data ?? error.message)
            : String(error);
        throw error;
    }
}
/**
 * Envia uma mensagem com lista interativa para um número de telefone.
 *
 * @param to         - Número de destino
 * @param bodyText   - Texto principal da mensagem
 * @param buttonText - Texto do botão que abre a lista
 * @param rows       - Opções da lista (ID e Título)
 */
async function sendInteractiveList(to, bodyText, buttonText, rows) {
    const body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'interactive',
        interactive: {
            type: 'list',
            body: { text: bodyText },
            action: {
                button: buttonText.substring(0, 20),
                sections: [
                    {
                        title: 'Opções',
                        rows: rows.map(r => ({ id: r.id, title: r.title.substring(0, 24) })),
                    },
                ],
            },
        },
    };
    try {
        const response = await metaClient.post('/messages', body);
        return response.data;
    }
    catch (error) {
        const message = axios_1.default.isAxiosError(error)
            ? JSON.stringify(error.response?.data ?? error.message)
            : String(error);
        throw error;
    }
}
/**
 * Realiza o upload de um arquivo de mídia para a Meta Cloud API.
 * Retorna o ID de mídia que pode ser usado para envio posterior.
 *
 * @param filePath  - Caminho absoluto do arquivo a ser enviado
 * @param mimeType  - MIME type do arquivo (ex: "application/pdf")
 * @returns         - ID de mídia retornado pela Meta API
 */
async function uploadMedia(filePath, mimeType) {
    const form = new form_data_1.default();
    form.append('file', fs_1.default.createReadStream(filePath), {
        contentType: mimeType,
        filename: filePath.split(/[\\/]/).pop() ?? 'file',
    });
    form.append('type', mimeType);
    form.append('messaging_product', 'whatsapp');
    try {
        const response = await axios_1.default.post(`${env_1.env.META_API_URL}/${env_1.env.PHONE_NUMBER_ID}/media`, form, {
            headers: {
                Authorization: `Bearer ${env_1.env.WHATSAPP_TOKEN}`,
                ...form.getHeaders(),
            },
            timeout: 30000,
        });
        return response.data.id;
    }
    catch (error) {
        const message = axios_1.default.isAxiosError(error)
            ? JSON.stringify(error.response?.data ?? error.message)
            : String(error);
        throw error;
    }
}
/**
 * Envia um documento PDF para o número da clínica.
 * Realiza primeiramente o upload do arquivo para a Meta e, em seguida,
 * envia a mensagem com o documento usando o ID de mídia obtido.
 *
 * @param pdfPath        - Caminho absoluto do arquivo PDF gerado
 * @param patientName    - Nome do paciente para exibir na legenda
 */
async function sendDocumentToClinic(pdfPath, patientName) {
    const to = env_1.env.CLINIC_PHONE_NUMBER;
    // 1. Faz upload do PDF e obtém o ID de mídia
    const mediaId = await uploadMedia(pdfPath, 'application/pdf');
    // 2. Envia o documento para a clínica usando o ID de mídia
    const body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'document',
        document: {
            id: mediaId,
            caption: `📋 Nova Ficha de Anamnese — Paciente: *${patientName}*\n\nRecebida em: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
            filename: `anamnese_${patientName.replace(/\s+/g, '_').toLowerCase()}.pdf`,
        },
    };
    try {
        await metaClient.post('/messages', body);
        console.log(`[MetaService] ✅ PDF enviado para a clínica (${to})`);
    }
    catch (error) {
        const message = axios_1.default.isAxiosError(error)
            ? JSON.stringify(error.response?.data ?? error.message)
            : String(error);
        console.error(`[MetaService] ❌ Falha ao enviar documento para a clínica: ${message}`);
        throw error;
    }
}
/**
 * Envia uma mensagem de texto de aviso para a clínica informando sobre
 * uma nova anamnese recebida, como fallback caso o envio do PDF falhe.
 *
 * @param patientName  - Nome do paciente
 * @param summary      - Resumo textual dos dados coletados
 */
async function sendClinicNotification(patientName, summary) {
    const message = `🏥 *Dycom — Nova Anamnese Recebida*\n\n` +
        `👤 *Paciente:* ${patientName}\n` +
        `🕐 *Horário:* ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}\n\n` +
        `📋 *Resumo dos Dados:*\n${summary}\n\n` +
        `_O PDF completo está sendo enviado em seguida._`;
    await sendTextMessage(env_1.env.CLINIC_PHONE_NUMBER, message);
}
//# sourceMappingURL=meta.service.js.map