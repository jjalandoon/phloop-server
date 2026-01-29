import { buildApp } from './app.js';
import { config } from './config/index.js';

async function start() {
  try {
    const app = await buildApp();

    await app.listen({
      port: config.server.port,
      host: config.server.host,
    });

    // Start vote cycle with error handling
    try {
      app.voteService.startCycle();
      app.log.info('Vote cycle started successfully');
    } catch (err) {
      app.log.error({ err }, 'Failed to start vote cycle');
      throw err;
    }

    console.info(`
╔══════════════════════════════════════╗
║  Phloop Server Started Successfully  ║
╚══════════════════════════════════════╝
    `);
    console.info(
      `🚀 Server running at: http://${config.server.host}:${config.server.port}`
    );
    console.info(`📝 Environment: ${config.server.env}`);
    console.info(`📊 Log level: ${config.logger.level}\n`);
  } catch (err) {
    console.error('Error starting server:', err);
    process.exit(1);
  }
}

start();
