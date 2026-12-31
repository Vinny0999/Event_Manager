/** Runs the API on a temporary in-memory database with sample data. Nothing is kept after it stops. */
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const database = await MongoMemoryServer.create();
  process.env.MONGODB_URI = database.getUri('event-management');

  // Loaded late, because the configuration reads the address set above.
  const start = require('../server');
  await start();
  const { users } = await require('../seed')();

  console.log('\nDemo data is ready. Sign in with:');
  for (const { role, email, password } of users) console.log(`  ${role.padEnd(10)} ${email} / ${password}`);
})().catch((error) => {
  console.error('Could not start the demo:', error.message);
  process.exit(1);
});
