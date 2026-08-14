// ============================================================
// types/index.ts — Definições de tipos e interfaces do sistema
// ============================================================

/**
 * Etapas do fluxo de conversa de anamnese.
 * Cada valor representa o estado atual da sessão do usuário.
 */
export enum UserStep {
  /** Estado inicial: usuário enviou a primeira mensagem */
  START = 'START',

  /** Aguardando o usuário informar o nome completo */
  AWAITING_NAME = 'AWAITING_NAME',

  /** Aguardando o usuário informar a data de nascimento / idade */
  AWAITING_AGE = 'AWAITING_AGE',

  /** Aguardando o usuário descrever seus sintomas / queixa principal */
  AWAITING_SYMPTOMS = 'AWAITING_SYMPTOMS',

  /** Aguardando o usuário informar histórico de doenças, alergias e medicamentos */
  AWAITING_HISTORY = 'AWAITING_HISTORY',

  /** Fluxo concluído — sessão será encerrada após o processamento */
  DONE = 'DONE',
}

/**
 * Dados coletados durante o fluxo de anamnese.
 * Os campos são opcionais pois são preenchidos progressivamente.
 */
export interface AnamnesisData {
  /** Nome completo do paciente */
  fullName?: string;

  /** Data de nascimento ou idade informada pelo paciente */
  age?: string;

  /** Sintoma principal / queixa atual descrita pelo paciente */
  symptoms?: string;

  /** Histórico de doenças, alergias e uso contínuo de medicamentos */
  medicalHistory?: string;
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
