"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Carrega variáveis do arquivo .env localizado na raiz do projeto
dotenv_1.default.config({ path: path_1.default.resolve(process.cwd(), '.env') });
/**
 * Recupera uma variável de ambiente obrigatória.
 * Lança um erro em tempo de inicialização caso a variável não esteja definida,
 * impedindo que o servidor suba com configuração incompleta.
 */
function requireEnv(key) {
    const value = process.env[key];
    if (!value || value.trim() === '') {
        throw new Error(`[Config] Variável de ambiente obrigatória ausente ou vazia: "${key}". ` +
            `Verifique o arquivo .env na raiz do projeto.`);
    }
    return value.trim();
}
/**
 * Objeto centralizado com todas as configurações do ambiente.
 * Todas as propriedades são validadas na inicialização.
 */
exports.env = {
    /** Porta em que o servidor Express irá escutar */
    PORT: parseInt(process.env['PORT'] ?? '3000', 10),
    /** Token secreto para verificação do Webhook pela Meta */
    WEBHOOK_VERIFY_TOKEN: requireEnv('WEBHOOK_VERIFY_TOKEN'),
    /** Bearer token de acesso à Meta Cloud API (WhatsApp Business API) */
    WHATSAPP_TOKEN: requireEnv('WHATSAPP_TOKEN'),
    /** ID do número de telefone do WhatsApp Business registrado na Meta */
    PHONE_NUMBER_ID: requireEnv('PHONE_NUMBER_ID'),
    /** Número da clínica que receberá a ficha de anamnese (formato: 5511999999999) */
    CLINIC_PHONE_NUMBER: requireEnv('CLINIC_PHONE_NUMBER'),
    /** URL base da Meta Graph API */
    META_API_URL: 'https://graph.facebook.com/v18.0',
};
//# sourceMappingURL=env.js.map