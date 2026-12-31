const api = require('./setup')();
const User = require('../models/User');

const person = { firstName: 'Ada', lastName: 'Lovelace', email: 'Ada.L@example.technology', password: 'Analytic1' };

test('registers, hides secrets and accepts long top-level domains', async () => {
  const { status, body } = await api.call('post', '/auth/register', { body: person });
  expect(status).toBe(201);
  expect(body.data).toMatchObject({ token: expect.any(String), refreshToken: expect.any(String) });
  expect(body.data.user.email).toBe('ada.l@example.technology');
  for (const secret of ['password', 'verificationToken', 'tokenVersion']) expect(body.data.user).not.toHaveProperty(secret);
});

test('nobody can register as an administrator', async () => {
  const { status } = await api.call('post', '/auth/register', { body: { ...person, role: 'admin' } });
  expect(status).toBe(400);
});

test('a refresh token renews the session, and an access token cannot', async () => {
  const login = await api.call('post', '/auth/login', { body: { email: 'user@eventmanager.com', password: 'User123!' } });
  const renew = (refreshToken) => api.call('post', '/auth/refresh-token', { body: { refreshToken } });

  const renewed = await renew(login.body.data.refreshToken);
  expect(renewed.status).toBe(200);
  expect(renewed.body.data.user.email).toBe('user@eventmanager.com');
  expect((await renew(login.body.data.token)).status).toBe(401);
  // And the long-lived token does not work as an access token.
  expect((await api.call('get', '/users/profile', { token: login.body.data.refreshToken })).status).toBe(401);
});

test('changing the password checks its strength and ends other sessions', async () => {
  const change = (newPassword) =>
    api.call('post', '/users/change-password', { token: api.user, body: { currentPassword: 'User123!', newPassword } });

  expect((await change('abcdef')).status).toBe(400);
  const changed = await change('Stronger123');
  expect(changed.status).toBe(200);
  expect((await api.call('get', '/users/profile', { token: api.user })).status).toBe(401);
  expect((await api.call('get', '/users/profile', { token: changed.body.data.token })).status).toBe(200);
});

test('password reset gives the same answer for unknown emails, and works once', async () => {
  const forgot = (email) => api.call('post', '/auth/forgot-password', { body: { email } });
  const known = await forgot('user@eventmanager.com');
  const unknown = await forgot('nobody@example.com');
  expect(known.body).toEqual(unknown.body);

  const user = await User.findOne({ email: 'user@eventmanager.com' });
  const token = user.generatePasswordResetToken();
  await user.save();
  const reset = () => api.call('post', '/auth/reset-password', { body: { token, password: 'Brandnew1' } });
  expect((await reset()).status).toBe(200);
  expect((await reset()).status).toBe(400);
  const login = await api.call('post', '/auth/login', { body: { email: 'user@eventmanager.com', password: 'Brandnew1' } });
  expect(login.status).toBe(200);
});

test('administrators cannot lock themselves out', async () => {
  const admin = await User.findOne({ role: 'admin' });
  const { status } = await api.call('put', `/admin/users/${admin.id}`, { token: api.admin, body: { role: 'user' } });
  expect(status).toBe(400);
});

test('updating only a role leaves the account active', async () => {
  const user = await User.findOne({ email: 'user@eventmanager.com' });
  const { body } = await api.call('put', `/admin/users/${user.id}`, { token: api.admin, body: { role: 'organizer' } });
  expect(body.data.user).toMatchObject({ role: 'organizer', isActive: true });
});
