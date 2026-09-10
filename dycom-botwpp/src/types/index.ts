// ============================================================
// types/index.ts — Definições de tipos e interfaces do sistema
// ============================================================

/**
 * Etapas do fluxo de conversa de anamnese.
 * Cada valor representa o estado atual da sessão do usuário.
 * Ordem alinhada às seções da ficha_correta.pdf (Dycom):
 * 1. Sintomas e Dor | 2. Histórico Odontológico e Médico |
 * 3. Aparelhos, Próteses e Implantes | 4. Informações Importantes
 * para o Exame | Observações e Declaração.
 */
export enum UserStep {
  START = 'START',

  // Dados pessoais / profissional solicitante
  AWAITING_NAME = 'AWAITING_NAME',
  AWAITING_PHOTO = 'AWAITING_PHOTO',
  AWAITING_PHONE = 'AWAITING_PHONE',
  AWAITING_ADDRESS = 'AWAITING_ADDRESS',
  AWAITING_EMAIL = 'AWAITING_EMAIL',
  AWAITING_CPF = 'AWAITING_CPF',
  AWAITING_DOB = 'AWAITING_DOB',
  AWAITING_DENTIST = 'AWAITING_DENTIST',

  // 1. Sintomas e Dor
  AWAITING_PAIN = 'AWAITING_PAIN',
  AWAITING_PAIN_INTENSITY = 'AWAITING_PAIN_INTENSITY',
  AWAITING_PAIN_LOCATION = 'AWAITING_PAIN_LOCATION',
  AWAITING_TOOTH_SENSITIVITY = 'AWAITING_TOOTH_SENSITIVITY',
  AWAITING_JOINT_SOUNDS = 'AWAITING_JOINT_SOUNDS',

  // 2. Histórico Odontológico e Médico
  AWAITING_ROOT_CANAL = 'AWAITING_ROOT_CANAL',
  AWAITING_EXTRACTION = 'AWAITING_EXTRACTION',
  AWAITING_TRAUMA = 'AWAITING_TRAUMA',
  AWAITING_FACIAL_SURGERY = 'AWAITING_FACIAL_SURGERY',
  AWAITING_RADIOTHERAPY = 'AWAITING_RADIOTHERAPY',
  AWAITING_BONE_MEDICATION = 'AWAITING_BONE_MEDICATION',
  AWAITING_MEDICATIONS = 'AWAITING_MEDICATIONS',
  AWAITING_ALLERGIES = 'AWAITING_ALLERGIES',
  AWAITING_ALLERGIES_DETAILS = 'AWAITING_ALLERGIES_DETAILS',

  // 3. Aparelhos, Próteses e Implantes
  AWAITING_ORTHODONTIC_APPLIANCE = 'AWAITING_ORTHODONTIC_APPLIANCE',
  AWAITING_DENTURE = 'AWAITING_DENTURE',
  AWAITING_IMPLANTS = 'AWAITING_IMPLANTS',
  AWAITING_CROWNS = 'AWAITING_CROWNS',
  AWAITING_METAL_PLATES = 'AWAITING_METAL_PLATES',

  // 4. Informações Importantes para o Exame
  AWAITING_PREGNANCY = 'AWAITING_PREGNANCY',
  AWAITING_GAG_REFLEX = 'AWAITING_GAG_REFLEX',
  AWAITING_MOUTH_OPENING = 'AWAITING_MOUTH_OPENING',
  AWAITING_IMMOBILITY = 'AWAITING_IMMOBILITY',
  AWAITING_TREMORS = 'AWAITING_TREMORS',
  AWAITING_CLAUSTROPHOBIA = 'AWAITING_CLAUSTROPHOBIA',
  AWAITING_LOCOMOTION = 'AWAITING_LOCOMOTION',
  AWAITING_SPECIAL_NEEDS = 'AWAITING_SPECIAL_NEEDS',
  AWAITING_OTHER_INFO = 'AWAITING_OTHER_INFO',

  // Observações finais e encerramento
  AWAITING_CLINICAL_NOTES = 'AWAITING_CLINICAL_NOTES',
  AWAITING_AGREEMENT = 'AWAITING_AGREEMENT',
  DONE = 'DONE',
}

/**
 * Dados coletados durante o fluxo de anamnese.
 * Os campos são opcionais pois são preenchidos progressivamente.
 * Campos e agrupamento espelham as perguntas da ficha_correta.pdf.
 */
export interface AnamnesisData {
  // Dados pessoais / profissional
  fullName?: string;
  photoPath?: string;
  phone?: string;
  address?: string;
  email?: string;
  cpf?: string;
  dob?: string;
  dentist?: string;
  /** Canal de atendimento pelo qual a ficha foi preenchida (ex: "WhatsApp") */
  canalAtendimento?: string;

  // 1. Sintomas e Dor
  pain?: string;
  painIntensity?: string;
  /** Local da dor: Dente / Gengiva / Mandíbula-ATM / Outro */
  painLocation?: string;
  toothSensitivity?: string;
  jointSounds?: string;

  // 2. Histórico Odontológico e Médico
  rootCanal?: string;
  extraction?: string;
  trauma?: string;
  facialSurgery?: string;
  radiotherapy?: string;
  boneMedication?: string;
  medications?: string;
  allergies?: string;
  allergiesDetails?: string;

  // 3. Aparelhos, Próteses e Implantes
  orthodonticAppliance?: string;
  denture?: string;
  implants?: string;
  crowns?: string;
  metalPlates?: string;

  // 4. Informações Importantes para o Exame
  pregnancy?: string;
  gagReflex?: string;
  mouthOpening?: string;
  immobility?: string;
  tremors?: string;
  claustrophobia?: string;
  locomotion?: string;
  specialNeeds?: string;
  otherInfo?: string;

  // Observações finais e declaração
  clinicalNotes?: string;
  agreement?: string;
}

/**
 * Sessão de conversa de um usuário identificado pelo número de telefone.
 */
export interface UserSession {
  /** Número de telefone do usuário (chave do Map) */
  phoneNumber: string;

  /** Etapa atual do fluxo de conversa */
  step: UserStep;

  /** Dados de anamnese coletados até o momento */
  data: AnamnesisData;

  /** Timestamp da criação/última atualização da sessão */
  updatedAt: Date;
}

// ---------------------------------------------------------------
// Tipos que representam o payload de entrada do Webhook da Meta
// ---------------------------------------------------------------

/** Valor individual de um campo de mensagem (texto, imagem, etc.) */
export interface MetaMessageValue {
  messaging_product: string;
  metadata: {
    display_phone_number: string;
    phone_number_id: string;
  };
  contacts?: Array<{
    profile: { name: string };
    wa_id: string;
  }>;
  messages?: MetaInboundMessage[];
  statuses?: MetaStatus[];
}

/** Mensagem recebida de um usuário via WhatsApp */
export interface MetaInboundMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: {
    body: string;
  };
  image?: { id: string; mime_type: string };
  audio?: { id: string; mime_type: string };
  document?: { id: string; mime_type: string };
  interactive?: {
    type: string;
    button_reply?: {
      id: string;
      title: string;
    };
    list_reply?: {
      id: string;
      title: string;
      description?: string;
    };
  };
}

/** Status de mensagem enviada (lida, entregue, etc.) */
export interface MetaStatus {
  id: string;
  status: string;
  timestamp: string;
  recipient_id: string;
}

/** Objeto "change" dentro de uma entrada do payload da Meta */
export interface MetaChange {
  value: MetaMessageValue;
  field: string;
}

/** Uma "entry" do payload raiz do Webhook da Meta */
export interface MetaEntry {
  id: string;
  changes: MetaChange[];
}

/** Payload raiz recebido no POST do Webhook */
export interface MetaWebhookPayload {
  object: string;
  entry: MetaEntry[];
}

// ---------------------------------------------------------------
// Tipos auxiliares para respostas e envios via Meta Cloud API
// ---------------------------------------------------------------

/** Corpo da requisição para envio de mensagem de texto */
export interface MetaSendTextBody {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'text';
  text: {
    preview_url: boolean;
    body: string;
  };
}

export interface MetaSendInteractiveBody {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'interactive';
  interactive: any; // Utiliza any ou tipo mais complexo dependendo do botão/lista
}

/** Corpo da requisição para envio de documento */
export interface MetaSendDocumentBody {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'document';
  document: {
    id?: string;
    link?: string;
    caption?: string;
    filename?: string;
  };
}

/** Resposta da API da Meta ao fazer upload de mídia */
export interface MetaMediaUploadResponse {
  id: string;
}

/** Resposta genérica de envio de mensagem da Meta */
export interface MetaSendMessageResponse {
  messaging_product: string;
  contacts: Array<{ input: string; wa_id: string }>;
  messages: Array<{ id: string }>;
}