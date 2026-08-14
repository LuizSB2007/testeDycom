/**
 * Objeto centralizado com todas as configurações do ambiente.
 * Todas as propriedades são validadas na inicialização.
 */
export declare const env: {
    /** Porta em que o servidor Express irá escutar */
    readonly PORT: number;
    /** Token secreto para verificação do Webhook pela Meta */
    readonly WEBHOOK_VERIFY_TOKEN: string;
    /** Bearer token de acesso à Meta Cloud API (WhatsApp Business API) */
    readonly WHATSAPP_TOKEN: string;
    /** ID do número de telefone do WhatsApp Business registrado na Meta */
    readonly PHONE_NUMBER_ID: string;
    /** Número da clínica que receberá a ficha de anamnese (formato: 5511999999999) */
    readonly CLINIC_PHONE_NUMBER: string;
    /** URL base da Meta Graph API */
    readonly META_API_URL: "https://graph.facebook.com/v18.0";
};
export type Env = typeof env;
//# sourceMappingURL=env.d.ts.map