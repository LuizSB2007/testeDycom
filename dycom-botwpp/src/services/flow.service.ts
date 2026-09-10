// ============================================================
// services/flow.service.ts — Máquina de Estados da Anamnese
// ============================================================

import fs from 'fs';
import { UserStep } from '../types';
import type { UserSession, AnamnesisData } from '../types';
import {
  sendTextMessage,
  sendClinicNotification,
  sendDocumentToClinic,
  sendInteractiveButtons,
  sendInteractiveList,
  downloadMedia,
} from './meta.service';
import { generateAnamnesisPdf, cleanupPdf } from './pdf.service';

/**
 * Mapa em memória que armazena as sessões ativas dos usuários.
 * Chave: número de telefone do usuário (string)
 * Valor: objeto de sessão completo
 */
const sessions = new Map<string, UserSession>();

/**
 * Recupera a sessão de um usuário ou cria uma nova sessão inicial.
 *
 * @param phoneNumber - Número de telefone do usuário
 * @returns           - Sessão existente ou nova sessão criada
 */
function getOrCreateSession(phoneNumber: string): UserSession {
  const existing = sessions.get(phoneNumber);
  if (existing) {
    existing.updatedAt = new Date();
    return existing;
  }

  const newSession: UserSession = {
    phoneNumber,
    step: UserStep.START,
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
function destroySession(phoneNumber: string): void {
  sessions.delete(phoneNumber);
  console.log(`[FlowService]  Sessão encerrada para ${phoneNumber}`);
}

/**
 * Formata o resumo textual da anamnese para envio à clínica.
 *
 * @param data - Dados coletados do paciente
 * @returns    - String formatada com o resumo
 */
function formatSummary(data: AnamnesisData): string {
  return (
    `• Nome: ${data.fullName ?? 'Não informado'}\n` +
    `• Data de Nasc.: ${data.dob ?? 'Não informado'}\n` +
    `• Dentista: ${data.dentist ?? 'Não informado'}\n` +
    `• Gravidez: ${data.pregnancy ?? 'Não informado'}\n` +
    `• Dor Atual: ${data.pain ?? 'Não informado'}` +
    (data.pain === 'Sim' ? ` (Nível: ${data.painIntensity ?? 'Não informado'})` : '') + '\n' +
    `• Claustrofobia: ${data.claustrophobia ?? 'Não informado'}\n` +
    `• Cirurgia Facial: ${data.facialSurgery ?? 'Não informado'}\n` +
    `• Alergias: ${data.allergies ?? 'Não informado'}` +
    (data.allergies === 'Medicamentos' || data.allergies === 'Outras' ? ` (${data.allergiesDetails ?? ''})` : '')
  );
}

// ----------------------------------------------------------
// Validações simples para campos de texto aberto
// ----------------------------------------------------------

/** Apenas letras (com acentos) e espaços, mínimo 3 caracteres */
function isValidName(value: string): boolean {
  return /^[A-Za-zÀ-ÖØ-öø-ÿ\s]{6,}$/.test(value.trim());
}

/** 10 ou 11 dígitos (DDD + número) — aceita pontuação comum */
function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 11;
}

/** Formato básico de e-mail */
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** CPF com 11 dígitos — aceita pontuação (xxx.xxx.xxx-xx) */
function isValidCpf(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length === 11;
}

/** Data no formato DD/MM/AAAA */
function isValidDate(value: string): boolean {
  return /^\d{2}\/\d{2}\/\d{4}$/.test(value.trim());
}

/** Texto genérico, mínimo de N caracteres */
function isMinLength(value: string, min: number): boolean {
  return value.trim().length >= min;
}

/**
 * Processa a mensagem recebida de um usuário e avança o fluxo de anamnese.
 * Gerencia transições de estado, armazenamento de dados, e disparo de ações
 * ao final do fluxo (geração de PDF e notificação da clínica).
 *
 * @param phoneNumber - Número de telefone do remetente
 * @param messageText - Texto da mensagem recebida
 */
export async function processMessage(
  phoneNumber: string,
  messageText: string,
  imageId?: string
): Promise<void> {
  const session = getOrCreateSession(phoneNumber);
  const text = messageText.trim();

  console.log(
    `[FlowService] Mensagem de ${phoneNumber} | Etapa: ${session.step} | Texto: "${text}"`
  );

  switch (session.step) {
    case UserStep.START: {
      const greeting = `Olá! Bem-vindo(a) à DYCOM - Diagnóstico Digital da Face. Vamos preencher sua ficha de anamnese antes do exame. Para começar, qual o seu *Nome Completo*?`;
      await sendTextMessage(phoneNumber, greeting);
      session.step = UserStep.AWAITING_NAME;
      break;
    }

    case UserStep.AWAITING_NAME: {
      if (!isValidName(text)) {
        await sendTextMessage(phoneNumber, `Por favor, informe seu *nome completo* (apenas letras, mínimo 3 caracteres):`);
        break;
      }
      session.data.fullName = text;
      await sendTextMessage(
        phoneNumber,
        `Obrigado! Por favor, envie agora uma *foto do seu rosto limpo (selfie)* na vertical para identificação.\n\n_Esta foto é de uso exclusivo para sua identificação no exame._\n\nCaso não queira enviar, digite "Continue".`
      );
      session.step = UserStep.AWAITING_PHOTO;
      break;
    }

    case UserStep.AWAITING_PHOTO: {
      if (text.toLowerCase() === 'continue') {
        await sendTextMessage(phoneNumber, `Sem problemas. Agora, informe seu *número de celular* (com DDD):`);
        session.step = UserStep.AWAITING_PHONE;
        break;
      }

      if (!imageId) {
        await sendTextMessage(phoneNumber, `Por favor, envie uma foto ou digite "Continue".`);
        break;
      }

      try {
        const photoPath = await downloadMedia(imageId);
        session.data.photoPath = photoPath;
        await sendTextMessage(phoneNumber, `Foto recebida! Agora, informe seu *número de celular* (com DDD):`);
        session.step = UserStep.AWAITING_PHONE;
      } catch (err) {
        console.error('[FlowService] Erro ao baixar foto:', err);
        await sendTextMessage(phoneNumber, `Não foi possível baixar sua foto. Tente novamente ou digite "Continue".`);
      }
      break;
    }

    case UserStep.AWAITING_PHONE: {
      if (!isValidPhone(text)) {
        await sendTextMessage(phoneNumber, `Formato inválido. Informe seu *celular com DDD* (10 ou 11 dígitos). Exemplo: (27) 99999-0000`);
        break;
      }
      session.data.phone = text;
      await sendTextMessage(phoneNumber, `Obrigado! Agora, informe seu *endereço completo*:`);
      session.step = UserStep.AWAITING_ADDRESS;
      break;
    }

    case UserStep.AWAITING_ADDRESS: {
      if (!isMinLength(text, 5)) {
        await sendTextMessage(phoneNumber, `Endereço muito curto. Informe seu *endereço completo* (rua, número, bairro, cidade):`);
        break;
      }
      session.data.address = text;
      await sendTextMessage(phoneNumber, `Certo! Informe seu *e-mail*:`);
      session.step = UserStep.AWAITING_EMAIL;
      break;
    }

    case UserStep.AWAITING_EMAIL: {
      if (!isValidEmail(text)) {
        await sendTextMessage(phoneNumber, `E-mail inválido. Informe um *e-mail válido* (exemplo: nome@email.com):`);
        break;
      }
      session.data.email = text;
      await sendTextMessage(phoneNumber, `Agora, informe seu *CPF*:`);
      session.step = UserStep.AWAITING_CPF;
      break;
    }

    case UserStep.AWAITING_CPF: {
      if (!isValidCpf(text)) {
        await sendTextMessage(phoneNumber, `CPF inválido. Informe seu *CPF com 11 dígitos* (exemplo: 123.456.789-00):`);
        break;
      }
      session.data.cpf = text;
      await sendTextMessage(phoneNumber, `Anotado! Por favor, informe sua *Data de Nascimento* (Exemplo: DD/MM/AAAA):`);
      session.step = UserStep.AWAITING_DOB;
      break;
    }

    case UserStep.AWAITING_DOB: {
      if (!isValidDate(text)) {
        await sendTextMessage(phoneNumber, `Formato inválido. Informe sua *data de nascimento* no formato *DD/MM/AAAA* (exemplo: 15/03/1990):`);
        break;
      }
      session.data.dob = text;
      await sendTextMessage(phoneNumber, `Anotado. Qual o nome do *Dentista Solicitante*?`);
      session.step = UserStep.AWAITING_DENTIST;
      break;
    }

    case UserStep.AWAITING_DENTIST: {
      if (!isValidName(text)) {
        await sendTextMessage(phoneNumber, `Por favor, informe o *nome do dentista* (apenas letras, mínimo 3 caracteres):`);
        break;
      }
      session.data.dentist = text;
      await sendInteractiveButtons(phoneNumber, `Você está sentindo dor ou desconforto atualmente?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_PAIN;
      break;
    }

    // 1. Sintomas e Dor
    case UserStep.AWAITING_PAIN: {
      session.data.pain = text;
      if (text.toLowerCase() === 'sim') {
        // O WhatsApp aceita no máximo 10 itens em uma lista interativa.
        // Como o paciente já respondeu que sente dor, usamos a escala de 1 a 10.
        const rows = Array.from({ length: 10 }, (_, i) => ({
          id: `pain_${i + 1}`,
          title: String(i + 1),
        }));
        await sendInteractiveList(phoneNumber, `Qual a intensidade da sua dor? (1 = leve, 10 = pior dor)`, 'Selecionar', rows);
        session.step = UserStep.AWAITING_PAIN_INTENSITY;
      } else {
        await sendInteractiveButtons(phoneNumber, `Sente sensibilidade nos dentes?`, ['Sim', 'Não']);
        session.step = UserStep.AWAITING_TOOTH_SENSITIVITY;
      }
      break;
    }

    case UserStep.AWAITING_PAIN_INTENSITY: {
      session.data.painIntensity = text;
      const locRows = [
        { id: 'loc_tooth', title: 'Dente' },
        { id: 'loc_gum', title: 'Gengiva' },
        { id: 'loc_atm', title: 'Mandíbula/ATM' },
        { id: 'loc_other', title: 'Outro' }
      ];
      await sendInteractiveList(phoneNumber, `Onde sente a dor?`, 'Selecionar', locRows);
      session.step = UserStep.AWAITING_PAIN_LOCATION;
      break;
    }

    case UserStep.AWAITING_PAIN_LOCATION: {
      session.data.painLocation = text;
      await sendInteractiveButtons(phoneNumber, `Sente sensibilidade nos dentes?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_TOOTH_SENSITIVITY;
      break;
    }

    case UserStep.AWAITING_TOOTH_SENSITIVITY: {
      session.data.toothSensitivity = text;
      await sendInteractiveButtons(phoneNumber, `Sente estalos ou dor na articulação (ATM)?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_JOINT_SOUNDS;
      break;
    }

    case UserStep.AWAITING_JOINT_SOUNDS: {
      session.data.jointSounds = text;
      await sendInteractiveButtons(phoneNumber, `Já fez tratamento de canal?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_ROOT_CANAL;
      break;
    }

    // 2. Histórico Odontológico e Médico
    case UserStep.AWAITING_ROOT_CANAL: {
      session.data.rootCanal = text;
      await sendInteractiveButtons(phoneNumber, `Já fez extração de algum dente?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_EXTRACTION;
      break;
    }

    case UserStep.AWAITING_EXTRACTION: {
      session.data.extraction = text;
      await sendInteractiveButtons(phoneNumber, `Já sofreu trauma nos dentes ou na face?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_TRAUMA;
      break;
    }

    case UserStep.AWAITING_TRAUMA: {
      session.data.trauma = text;
      await sendInteractiveButtons(phoneNumber, `Já realizou cirurgia facial, boca, maxilares ou ortognática?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_FACIAL_SURGERY;
      break;
    }

    case UserStep.AWAITING_FACIAL_SURGERY: {
      session.data.facialSurgery = text;
      await sendInteractiveButtons(phoneNumber, `Já realizou radioterapia em cabeça e pescoço?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_RADIOTHERAPY;
      break;
    }

    case UserStep.AWAITING_RADIOTHERAPY: {
      session.data.radiotherapy = text;
      await sendInteractiveButtons(
        phoneNumber,
        `Faz ou já fez uso de medicamentos para doenças ósseas (ex: osteoporose)?`,
        ['Não', 'Uso atual', 'Uso anterior']
      );
      session.step = UserStep.AWAITING_BONE_MEDICATION;
      break;
    }

    case UserStep.AWAITING_BONE_MEDICATION: {
      session.data.boneMedication = text;
      await sendTextMessage(phoneNumber, `Quais medicamentos você utiliza atualmente? (Caso nenhum, digite 'Nenhum')`);
      session.step = UserStep.AWAITING_MEDICATIONS;
      break;
    }

    case UserStep.AWAITING_MEDICATIONS: {
      if (!isMinLength(text, 2)) {
        await sendTextMessage(phoneNumber, `Por favor, informe seus *medicamentos em uso* ou digite *Nenhum*:`);
        break;
      }
      session.data.medications = text;
      const allergiesRows = [
        { id: 'al_none', title: 'Nenhuma' },
        { id: 'al_latex', title: 'Látex' },
        { id: 'al_meds', title: 'Medicamentos' },
        { id: 'al_others', title: 'Outras' }
      ];
      await sendInteractiveList(phoneNumber, `Possui alergias?`, 'Selecionar', allergiesRows);
      session.step = UserStep.AWAITING_ALLERGIES;
      break;
    }

    case UserStep.AWAITING_ALLERGIES: {
      session.data.allergies = text;
      if (text === 'Medicamentos' || text === 'Outras') {
        await sendTextMessage(phoneNumber, `Por favor, digite os detalhes da sua alergia:`);
        session.step = UserStep.AWAITING_ALLERGIES_DETAILS;
      } else {
        await sendInteractiveButtons(phoneNumber, `Usa aparelho ortodôntico?`, ['Sim', 'Não']);
        session.step = UserStep.AWAITING_ORTHODONTIC_APPLIANCE;
      }
      break;
    }

    case UserStep.AWAITING_ALLERGIES_DETAILS: {
      if (!isMinLength(text, 2)) {
        await sendTextMessage(phoneNumber, `Por favor, descreva os *detalhes da sua alergia*:`);
        break;
      }
      session.data.allergiesDetails = text;
      await sendInteractiveButtons(phoneNumber, `Usa aparelho ortodôntico?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_ORTHODONTIC_APPLIANCE;
      break;
    }

    // 3. Aparelhos, Próteses e Implantes
    case UserStep.AWAITING_ORTHODONTIC_APPLIANCE: {
      session.data.orthodonticAppliance = text;
      await sendInteractiveButtons(phoneNumber, `Usa prótese dentária?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_DENTURE;
      break;
    }

    case UserStep.AWAITING_DENTURE: {
      session.data.denture = text;
      await sendInteractiveButtons(phoneNumber, `Possui implantes dentários?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_IMPLANTS;
      break;
    }

    case UserStep.AWAITING_IMPLANTS: {
      session.data.implants = text;
      await sendInteractiveButtons(phoneNumber, `Possui coroas, pontes ou facetas?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_CROWNS;
      break;
    }

    case UserStep.AWAITING_CROWNS: {
      session.data.crowns = text;
      await sendInteractiveButtons(phoneNumber, `Possui placas, parafusos ou outro material metálico na face?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_METAL_PLATES;
      break;
    }

    // 4. Informações Importantes para o Exame
    case UserStep.AWAITING_METAL_PLATES: {
      session.data.metalPlates = text;
      await sendInteractiveButtons(phoneNumber, `Existe possibilidade de gravidez?`, ['Sim', 'Não', 'Não se aplica']);
      session.step = UserStep.AWAITING_PREGNANCY;
      break;
    }

    case UserStep.AWAITING_PREGNANCY: {
      session.data.pregnancy = text;
      if (text.toLowerCase() === 'sim') {
        await sendTextMessage(phoneNumber, `*Importante:* Em caso de gestação confirmada ou suspeita, informe nossa equipe antes da realização do exame.`);
      }
      await sendInteractiveButtons(phoneNumber, `Possui reflexo de vômito/ânsia durante exames?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_GAG_REFLEX;
      break;
    }

    case UserStep.AWAITING_GAG_REFLEX: {
      session.data.gagReflex = text;
      await sendInteractiveButtons(phoneNumber, `Possui dificuldade para abrir ou manter a boca aberta?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_MOUTH_OPENING;
      break;
    }

    case UserStep.AWAITING_MOUTH_OPENING: {
      session.data.mouthOpening = text;
      await sendInteractiveButtons(phoneNumber, `Possui dificuldade para permanecer imóvel durante o exame?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_IMMOBILITY;
      break;
    }

    case UserStep.AWAITING_IMMOBILITY: {
      session.data.immobility = text;
      await sendInteractiveButtons(phoneNumber, `Possui tremores (Parkinson ou outra condição)?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_TREMORS;
      break;
    }

    case UserStep.AWAITING_TREMORS: {
      session.data.tremors = text;
      await sendInteractiveButtons(phoneNumber, `Possui claustrofobia ou medo de ambientes fechados?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_CLAUSTROPHOBIA;
      break;
    }

    case UserStep.AWAITING_CLAUSTROPHOBIA: {
      session.data.claustrophobia = text;
      await sendInteractiveButtons(phoneNumber, `Utiliza cadeira de rodas ou necessita de auxílio para locomoção?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_LOCOMOTION;
      break;
    }

    case UserStep.AWAITING_LOCOMOTION: {
      session.data.locomotion = text;
      await sendInteractiveButtons(phoneNumber, `Possui alguma necessidade especial (TEA, síndrome, etc.)?`, ['Sim', 'Não']);
      session.step = UserStep.AWAITING_SPECIAL_NEEDS;
      break;
    }

    case UserStep.AWAITING_SPECIAL_NEEDS: {
      session.data.specialNeeds = text;
      await sendTextMessage(phoneNumber, `Há alguma outra informação importante para nossa equipe? (Caso nenhuma, digite 'Não')`);
      session.step = UserStep.AWAITING_OTHER_INFO;
      break;
    }

    case UserStep.AWAITING_OTHER_INFO: {
      if (!isMinLength(text, 2)) {
        await sendTextMessage(phoneNumber, `Por favor, informe alguma *informação adicional* ou digite *Não*:`);
        break;
      }
      session.data.otherInfo = text;
      await sendTextMessage(phoneNumber, `Possui alguma observação adicional ou suspeita clínica (caso repassada pelo dentista)? (Caso nenhuma, digite 'Não')`);
      session.step = UserStep.AWAITING_CLINICAL_NOTES;
      break;
    }

    case UserStep.AWAITING_CLINICAL_NOTES: {
      if (!isMinLength(text, 2)) {
        await sendTextMessage(phoneNumber, `Por favor, informe alguma *observação clínica* ou digite *Não*:`);
        break;
      }
      session.data.clinicalNotes = text;
      await sendInteractiveButtons(
        phoneNumber,
        `Declaro que as informações acima são verdadeiras e completas, estando ciente de que sua omissão poderá comprometer a segurança e a adequada realização do exame.`,
        ['Concordo e Assino', 'Não concordo']
      );
      session.step = UserStep.AWAITING_AGREEMENT;
      break;
    }

    case UserStep.AWAITING_AGREEMENT: {
      session.data.agreement = text;
      if (text === 'Não concordo') {
        await sendTextMessage(phoneNumber, `Entendemos. Caso mude de ideia ou deseje corrigir alguma informação, envie uma nova mensagem para recomeçar o preenchimento da anamnese.`);
        destroySession(phoneNumber);
        break;
      }

      session.step = UserStep.DONE;
      await sendTextMessage(
        phoneNumber,
        `Obrigado! Suas informações foram registradas com sucesso. Aguardamos você para a realização do exame.`
      );

      void finalizeAnamnesis(phoneNumber, session.data);
      destroySession(phoneNumber);
      break;
    }

    case UserStep.DONE: {
      destroySession(phoneNumber);
      await processMessage(phoneNumber, text);
      break;
    }

    default: {
      const _exhaustiveCheck: never = session.step;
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
async function finalizeAnamnesis(
  phoneNumber: string,
  data: AnamnesisData
): Promise<void> {
  console.log(`[FlowService]  Iniciando finalização da anamnese para ${phoneNumber}`);

  let pdfPath: string | null = null;

  try {
    // 1. Gera o PDF
    pdfPath = await generateAnamnesisPdf(data);

    // 2. Envia notificação textual à clínica
    await sendClinicNotification(
      data.fullName ?? 'Paciente',
      formatSummary(data)
    );

    // 3. Envia o PDF para a clínica
    await sendDocumentToClinic(pdfPath, data.fullName ?? 'Paciente');

    console.log(
      `[FlowService] ✅ Anamnese de "${data.fullName}" processada e enviada com sucesso.`
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      `[FlowService] ❌ Erro durante a finalização da anamnese de ${phoneNumber}: ${message}`
    );
  } finally {
    // 4. Remove o arquivo temporário do disco
    if (pdfPath) {
      cleanupPdf(pdfPath);
    }
    // 5. Remove a foto temporária do disco
    if (data.photoPath && fs.existsSync(data.photoPath)) {
      try {
        fs.unlinkSync(data.photoPath);
        console.log(`[FlowService] 🗑️  Foto temporária removida: ${data.photoPath}`);
      } catch (err) {
        console.warn(`[FlowService] ⚠️  Falha ao remover foto: ${err}`);
      }
    }
  }
}

/**
 * Retorna o número de sessões ativas (útil para monitoramento).
 */
export function getActiveSessionCount(): number {
  return sessions.size;
}
