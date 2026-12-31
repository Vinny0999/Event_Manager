const mongoose = require('mongoose');
const request = require('supertest');

/** Gives a test file its own database, seeded before every test, and helpers for calling the API. */
module.exports = () => {
  const context = {};

  beforeAll(async () => {
    // A database per worker keeps parallel test files apart.
    await mongoose.connect(process.env.TEST_MONGO_URI, { dbName: `test-${process.env.VITEST_POOL_ID}` });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    context.app = require('../app')();
  });

  beforeEach(async () => {
    await require('../seed')();
    const signIn = async (email, password) => {
      const response = await request(context.app).post('/api/auth/login').send({ email, password });
      return response.body.data.token;
    };
    [context.admin, context.organizer, context.user] = await Promise.all([
      signIn('admin@eventmanager.com', 'Admin123!'),
      signIn('organizer@eventmanager.com', 'Organizer123!'),
      signIn('user@eventmanager.com', 'User123!')
    ]);
  });

  afterAll(() => mongoose.disconnect());

  context.call = (method, path, { token, body } = {}) => {
    const call = request(context.app)[method](`/api${path}`);
    if (token) call.set('Authorization', `Bearer ${token}`);
    return body ? call.send(body) : call;
  };
  return context;
};
