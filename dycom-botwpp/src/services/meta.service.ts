// ============================================================
// services/meta.service.ts — Comunicação com a Meta Cloud API
// ============================================================

import axios, { AxiosInstance } from 'axios';
import fs from 'fs';
import FormData from 'form-data';
import { env } from '../config/env';
import type {
  MetaSendTextBody,
  MetaSendMessageResponse,
  MetaMediaUploadResponse,
} from '../types';

/**
 * Cria e retorna uma instância do Axios pré-configurada com o
 * base URL e os headers de autorização da Meta Cloud API.
 */
function createMetaApiClient(): AxiosInstance {
  return axios.create({
    baseURL: `${env.META_API_URL}/${env.PHONE_NUMBER_ID}`,
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    timeout: 15_000,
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
export async function sendTextMessage(
  to: string,
  text: string
): Promise<MetaSendMessageResponse> {
  const body: MetaSendTextBody = {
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
    const response = await metaClient.post<MetaSendMessageResponse>(
      '/messages',
      body
    );
    console.log(`[MetaService] ✅ Mensagem de texto enviada para ${to}`);
    return response.data;
  } catch (error: unknown) {
    const message =
      axios.isAxiosError(error)
        ? JSON.stringify(error.response?.data ?? error.message)
        : String(error);
    console.error(`[MetaService] ❌ Falha ao enviar mensagem de texto para ${to}: ${message}`);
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
async function uploadMedia(
  filePath: string,
  mimeType: string
): Promise<string> {
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath), {
    contentType: mimeType,
    filename: filePath.split(/[\\/]/).pop() ?? 'file',
  });
  form.append('type', mimeType);
  form.append('messaging_product', 'whatsapp');

  try {
    const response = await axios.post<MetaMediaUploadResponse>(
      `${env.META_API_URL}/${env.PHONE_NUMBER_ID}/media`,
      form,
      {
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
          ...form.getHeaders(),
        },
        timeout: 30_000,
      }
    );
    console.log(`[MetaService] ✅ Mídia enviada — ID: ${response.data.id}`);
    return response.data.id;
  } catch (error: unknown) {
    const message =
      axios.isAxiosError(error)
        ? JSON.stringify(error.response?.data ?? error.message)
        : String(error);
    console.error(`[MetaService] ❌ Falha no upload de mídia: ${message}`);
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
export async function sendDocumentToClinic(
  pdfPath: string,
  patientName: string
): Promise<void> {
  const to = env.CLINIC_PHONE_NUMBER;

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
    await metaClient.post<MetaSendMessageResponse>('/messages', body);
    console.log(`[MetaService] ✅ PDF enviado para a clínica (${to})`);
  } catch (error: unknown) {
    const message =
      axios.isAxiosError(error)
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
export async function sendClinicNotification(
  patientName: string,
  summary: string
): Promise<void> {
  const message =
    `🏥 *Dycom — Nova Anamnese Recebida*\n\n` +
    `👤 *Paciente:* ${patientName}\n` +
    `🕐 *Horário:* ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}\n\n` +
    `📋 *Resumo dos Dados:*\n${summary}\n\n` +
    `_O PDF completo está sendo enviado em seguida._`;

  await sendTextMessage(env.CLINIC_PHONE_NUMBER, message);
}
