import { MongoMemoryServer } from 'mongodb-memory-server';

let database;

/** One database server for the whole run. The first run downloads MongoDB, which can take a minute. */
export async function setup() {
  database = await MongoMemoryServer.create();
  process.env.TEST_MONGO_URI = database.getUri();
}

export const teardown = () => database.stop();
