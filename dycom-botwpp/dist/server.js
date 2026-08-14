"use strict";
// ============================================================
// server.ts — Entry point da aplicação Dycom Bot
// ============================================================
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const env_1 = require("./config/env");
const webhook_controller_1 = require("./controllers/webhook.controller");
/**
 * Inicializa e configura a aplicação Express.
 */
function createApp() {
    const app = (0, express_1.default)();
    // ----------------------------------------------------------
    // Middlewares globais
    // ----------------------------------------------------------
    // Parse de JSON para as requisições POST do Webhook
    app.use(express_1.default.json());
    // Parse de URL-encoded bodies (segurança adicional)
    app.use(express_1.default.urlencoded({ extended: true }));
    // Log de todas as requisições recebidas
    app.use((req, _res, next) => {
        console.log(`[Server] ${new Date().toISOString()} ${req.method} ${req.path} ` +
            `| IP: ${req.ip ?? 'desconhecido'}`);
        next();
    });
    // ----------------------------------------------------------
    // Rotas do Webhook
    // ----------------------------------------------------------
    /**
     * GET /webhook
     * Endpoint de verificação do Webhook pela Meta.
     * Chamado uma única vez durante a configuração no painel de desenvolvedor.
     */
    app.get('/webhook', webhook_controller_1.verifyWebhook);
    /**
     * POST /webhook
     * Endpoint principal que recebe todos os eventos do WhatsApp (mensagens,
     * status, etc.) enviados pela Meta em tempo real.
     */
    app.post('/webhook', webhook_controller_1.receiveWebhook);
    // ----------------------------------------------------------
    // Rota de health check
    // ----------------------------------------------------------
    /**
     * GET /health
     * Retorna o status da aplicação. Útil para monitoramento e load balancers.
     */
    app.get('/health', (_req, res) => {
        res.status(200).json({
            status: 'ok',
            service: 'Dycom WhatsApp Bot',
            version: '1.0.0',
            timestamp: new Date().toISOString(),
            uptime: `${Math.floor(process.uptime())}s`,
        });
    });
    // ----------------------------------------------------------
    // Rota raiz (informativa)
    // ----------------------------------------------------------
    app.get('/', (_req, res) => {
        res.status(200).json({
            message: 'Dycom Bot — Servidor ativo 🟢',
            webhook: '/webhook',
            health: '/health',
        });
    });
    // ----------------------------------------------------------
    // Handler para rotas não encontradas (404)
    // ----------------------------------------------------------
    app.use((_req, res) => {
        res.status(404).json({
            error: 'Rota não encontrada.',
        });
    });
    // ----------------------------------------------------------
    // Handler global de erros não tratados
    // ----------------------------------------------------------
    app.use((err, _req, res, _next) => {
        console.error(`[Server] ❌ Erro não tratado: ${err.message}`);
        console.error(err.stack);
        res.status(500).json({
            error: 'Erro interno do servidor.',
        });
    });
    return app;
}
/**
 * Inicia o servidor HTTP na porta configurada.
 */
async function bootstrap() {
    console.log('');
    console.log('╔══════════════════════════════════════════╗');
    console.log('║      🏥 DYCOM — WhatsApp Anamnese Bot    ║');
    console.log('╚══════════════════════════════════════════╝');
    console.log('');
    try {
        const app = createApp();
        app.listen(env_1.env.PORT, () => {
            console.log(`[Server] ✅ Servidor iniciado na porta ${env_1.env.PORT}`);
            console.log(`[Server] 🔗 Webhook endpoint: POST http://localhost:${env_1.env.PORT}/webhook`);
            console.log(`[Server] 🔍 Verify endpoint:  GET  http://localhost:${env_1.env.PORT}/webhook`);
            console.log(`[Server] 💚 Health check:     GET  http://localhost:${env_1.env.PORT}/health`);
            console.log('');
            console.log('[Server] 📱 Aguardando mensagens do WhatsApp...');
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[Server] 💥 Falha crítica na inicialização: ${message}`);
        process.exit(1);
    }
}
// ----------------------------------------------------------
// Captura de sinais de encerramento (graceful shutdown)
// ----------------------------------------------------------
process.on('SIGTERM', () => {
    console.log('\n[Server] 🛑 SIGTERM recebido — encerrando servidor...');
    process.exit(0);
});
process.on('SIGINT', () => {
    console.log('\n[Server] 🛑 SIGINT recebido — encerrando servidor...');
    process.exit(0);
});
process.on('uncaughtException', (error) => {
    console.error(`[Server] 💥 Exceção não capturada: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
});
process.on('unhandledRejection', (reason) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    console.error(`[Server] 💥 Promise rejeitada sem tratamento: ${message}`);
    process.exit(1);
});
// Inicia o servidor
void bootstrap();
//# sourceMappingURL=server.js.map