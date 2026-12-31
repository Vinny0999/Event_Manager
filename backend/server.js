const mongoose = require('mongoose');
const config = require('./config');
const createApp = require('./app');
const { releaseExpired } = require('./services/payments');

const start = async () => {
  await mongoose.connect(config.mongoUri);
  console.log('Connected to MongoDB');

  const server = createApp().listen(config.port, () => {
    console.log(`API running on http://localhost:${config.port} (${config.env}, payments: ${config.paymentMode})`);
  });

  const sweep = setInterval(() => {
    releaseExpired().catch((error) => console.error('Could not release expired reservations:', error));
  }, 60 * 1000);

  const stop = () => {
    clearInterval(sweep);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  return server;
};

module.exports = start;

if (require.main === module) {
  start().catch((error) => {
    console.error('Could not start the API:', error.message);
    process.exit(1);
  });
}
