const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function start() {
  await connectDB();
  console.log('MongoDB connected'); // eslint-disable-line no-console

  const server = createApp().listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port} (${config.env})`); // eslint-disable-line no-console
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`); // eslint-disable-line no-console
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message); // eslint-disable-line no-console
  process.exit(1);
});
