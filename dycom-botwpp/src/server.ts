// ============================================================
// server.ts — Entry point da aplicação Dycom Bot
// ============================================================

import express, { Application, Request, Response, NextFunction } from 'express';
import { env } from './config/env';
import { verifyWebhook, receiveWebhook } from './controllers/webhook.controller';
import { generateAnamnesisPdf } from './services/pdf.service';

/**
 * Inicializa e configura a aplicação Express.
 */
function createApp(): Application {
  const app = express();

  // ----------------------------------------------------------
  // Middlewares globais
  // ----------------------------------------------------------

  // Parse de JSON para as requisições POST do Webhook
  app.use(express.json());

  // Parse de URL-encoded bodies (segurança adicional)
  app.use(express.urlencoded({ extended: true }));

  // Log de todas as requisições recebidas
  app.use((req: Request, _res: Response, next: NextFunction) => {
    console.log(
      `[Server] ${new Date().toISOString()} ${req.method} ${req.path} ` +
      `| IP: ${req.ip ?? 'desconhecido'}`
    );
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
  app.get('/', verifyWebhook);

  /**
   * POST /webhook
   * Endpoint principal que recebe todos os eventos do WhatsApp (mensagens,
   * status, etc.) enviados pela Meta em tempo real.
   */
  //app.post('/', tempGeneratePdf);
  app.post('/', receiveWebhook);

  // ----------------------------------------------------------
  // Rota de health check
  // ----------------------------------------------------------

  /**
   * GET /health
   * Retorna o status da aplicação. Útil para monitoramento e load balancers.
   */
  app.get('/health', (_req: Request, res: Response) => {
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
  app.get('/', (_req: Request, res: Response) => {
    res.status(200).json({
      message: 'Dycom Bot — Servidor ativo 🟢',
      webhook: '/webhook',
      health: '/health',
    });
  });

  // ----------------------------------------------------------
  // Handler para rotas não encontradas (404)
  // ----------------------------------------------------------
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: 'Rota não encontrada.',
    });
  });

  // ----------------------------------------------------------
  // Handler global de erros não tratados
  // ----------------------------------------------------------
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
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
async function bootstrap(): Promise<void> {
  console.log('');
  console.log('╔════════════════════════════════════════╗');
  console.log('║      DYCOM — WhatsApp Anamnese Bot     ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('');

  try {
    const app = createApp();

    app.listen(env.PORT, () => {
      console.log(`Servidor iniciado na porta ${env.PORT}`);
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Falha na inicialização: ${message}`);
    process.exit(1);
  }
}

// ----------------------------------------------------------
// Captura de sinais de encerramento (graceful shutdown)
// ----------------------------------------------------------

process.on('SIGTERM', () => {
  console.log('\n[Server] SIGTERM recebido — encerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n[Server] SIGINT recebido — encerrando servidor...');
  process.exit(0);
});

process.on('uncaughtException', (error: Error) => {
  console.error(`[Server] Exceção não capturada: ${error.message}`);
  console.error(error.stack);
  process.exit(1);
});

process.on('unhandledRejection', (reason: unknown) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error(`[Server] Promise rejeitada sem tratamento: ${message}`);
  process.exit(1);
});

// Inicia o servidor
void bootstrap();


// --- TEMPORÁRIO ---
// async function tempGeneratePdf(req: Request, res: Response) {
//   try {
//     const filePath = await generateAnamnesisPdf({
//       fullName: 'Teste Temporário',
//       dob: '01/01/2000',
//       dentist: 'Dr. Teste',
//       pain: 'Não'
//     });
//     console.log(`[Temp] PDF gerado em: ${filePath}`);
//     res.status(200).json({ message: 'PDF gerado temporariamente', path: filePath });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ error: String(error) });
//   }
// }
