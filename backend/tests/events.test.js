const fs = require('fs');
const path = require('path');
const request = require('supertest');
const config = require('../config');
const api = require('./setup')();
const Category = require('../models/Category');
const Event = require('../models/Event');
const User = require('../models/User');

const draft = async (overrides = {}) => ({
  title: 'Test event',
  description: 'A long enough description',
  category: (await Category.findOne()).id,
  venue: { name: 'Hall', address: { city: 'Paris', country: 'France' } },
  dateTime: { start: '2090-01-01T18:00:00Z', end: '2090-01-01T20:00:00Z', timezone: 'Europe/Paris' },
  ticketTypes: [{ name: 'Standard', price: 10, quantity: 5 }],
  status: 'published',
  ...overrides
});
const create = async (overrides, token = api.organizer) =>
  api.call('post', '/events', { token, body: await draft(overrides) });
const titles = (response) => response.body.data.events.map((event) => event.title);

test('lists upcoming public events with availability, and no drafts or past events', async () => {
  const response = await api.call('get', '/events?status=draft');
  expect(response.status).toBe(200);
  expect(titles(response)).not.toEqual(expect.arrayContaining(['Spring Print Fair']));
  expect(titles(response)).not.toEqual(expect.arrayContaining(['Winter Jazz Session']));
  const soldOut = response.body.data.events.find((event) => event.title === 'Ceramics for Beginners');
  expect(soldOut).toMatchObject({ isSoldOut: true, ticketsRemaining: 0, minPrice: 58 });
  expect(response.body.data.events[0].organizer).not.toHaveProperty('email');
});

test('filters by partial words, city, price and category, and treats symbols literally', async () => {
  expect(titles(await api.call('get', '/events?search=candle'))).toEqual(['Strings by Candlelight']);
  expect(titles(await api.call('get', '/events?city=lyon'))).toEqual(['Natural Wine Fair']);
  expect(titles(await api.call('get', '/events?maxPrice=0')).sort()).toEqual(['An Evening with the Stars', 'Open Studio Weekend']);
  const symbols = await api.call('get', '/events?city=(&search=%5B');
  expect(symbols.status).toBe(200);
  expect(titles(symbols)).toEqual([]);
  const music = await Category.findOne({ icon: 'music' });
  expect((await api.call('get', `/events?category=${music.id}`)).body.data.pagination.total).toBe(2);
});

test('private events stay out of lists, even for signed-in people', async () => {
  const { body } = await create({ title: 'Secret supper', visibility: 'private' });
  expect(titles(await api.call('get', '/events?search=secret', { token: api.user }))).toEqual([]);
  expect((await api.call('get', `/events/${body.data.event._id}`, { token: api.user })).status).toBe(404);
  expect((await api.call('get', `/events/${body.data.event._id}`, { token: api.organizer })).status).toBe(200);
});

test('drafts are only visible to their owner', async () => {
  const { id } = await Event.findOne({ status: 'draft' });
  expect((await api.call('get', `/events/${id}`)).status).toBe(404);
  expect((await api.call('get', `/events/${id}`, { token: api.organizer })).status).toBe(200);
});

test('malformed ids are a client error, not a crash', async () => {
  expect((await api.call('get', '/events/not-an-id')).status).toBe(400);
});

test('organizers can create events; attendees cannot', async () => {
  expect((await create()).status).toBe(201);
  expect((await create({}, api.user)).status).toBe(403);
  expect((await api.call('post', '/events', { body: await draft() })).status).toBe(401);
});

test('ignores fields an organizer must not control', async () => {
  const admin = await User.findOne({ role: 'admin' });
  const { body } = await create({
    organizer: admin.id, analytics: { views: 9999 }, ticketTypes: [{ name: 'A', price: 1, quantity: 5, sold: 4 }]
  });
  expect(body.data.event.organizer.email).toBe('organizer@eventmanager.com');
  expect(body.data.event.analytics.views).toBe(0);
  expect(body.data.event.ticketTypes[0].sold).toBe(0);
});

test('accepts a multipart form with images, and removes the files when it is invalid', async () => {
  const dir = path.join(config.uploads.dir, 'events');
  const files = () => fs.readdirSync(dir).filter((file) => file.startsWith('event-'));
  const before = files();
  const post = async (overrides) => {
    const event = await draft(overrides);
    const call = request(api.app).post('/api/events').set('Authorization', `Bearer ${api.organizer}`);
    for (const [key, value] of Object.entries(event)) {
      call.field(key, typeof value === 'object' ? JSON.stringify(value) : value);
    }
    return call.attach('images', Buffer.from('fake'), { filename: 'photo.html', contentType: 'image/png' });
  };

  expect((await post({ title: 'x' })).status).toBe(400);
  expect(files()).toEqual(before);

  const { status, body } = await post();
  expect(status).toBe(201);
  expect(body.data.event.images[0]).toMatchObject({ isPrimary: true, url: expect.stringMatching(/\.png$/) });
  fs.unlinkSync(path.join(config.uploads.dir, body.data.event.images[0].url.replace('/uploads/', '')));
});

test('editing keeps sales counts and refuses impossible changes', async () => {
  const event = await Event.findOne({ title: 'Strings by Candlelight' });
  const update = (body) => api.call('put', `/events/${event.id}`, { token: api.organizer, body });
  const types = JSON.parse(JSON.stringify(event.ticketTypes));

  const renamed = await update({ ticketTypes: types.map((type) => ({ ...type, name: `${type.name}!`, sold: 0 })) });
  expect(renamed.body.data.event.ticketTypes.map((type) => type.sold)).toEqual([164, 20]);
  expect((await update({ ticketTypes: [types[1]] })).status).toBe(400);
  expect((await update({ ticketTypes: types.map((type) => ({ ...type, quantity: 1 })) })).status).toBe(400);
  expect((await update({ dateTime: { start: '2090-01-02T00:00:00Z', end: '2090-01-01T00:00:00Z' } })).status).toBe(400);
});

test('events with ticket holders cannot be deleted', async () => {
  const held = await Event.findOne({ title: 'Strings by Candlelight' });
  const free = await Event.findOne({ title: 'Design Systems Day' });
  expect((await api.call('delete', `/events/${held.id}`, { token: api.organizer })).status).toBe(400);
  expect((await api.call('delete', `/events/${free.id}`, { token: api.organizer })).status).toBe(200);
});

test('admins manage categories, and used ones cannot be deleted', async () => {
  const made = await api.call('post', '/categories', { token: api.admin, body: { name: 'Film & Théâtre' } });
  expect(made.body.data.category.slug).toBe('film-theatre');
  const used = await Category.findOne({ icon: 'music' });
  expect((await api.call('delete', `/categories/${used.id}`, { token: api.admin })).status).toBe(400);
  expect((await api.call('delete', `/categories/${made.body.data.category._id}`, { token: api.admin })).status).toBe(200);
  expect((await api.call('post', '/categories', { token: api.organizer, body: { name: 'Nope' } })).status).toBe(403);
});

test('saving an event twice counts once', async () => {
  const { id } = await Event.findOne({ title: 'Design Systems Day' });
  const save = () => api.call('put', `/users/favorites/${id}`, { token: api.user });
  await save();
  expect((await save()).body.data.favorites).toEqual([id]);
  expect((await Event.findById(id)).analytics.favorites).toBe(1);
  await api.call('delete', `/users/favorites/${id}`, { token: api.user });
  expect((await Event.findById(id)).analytics.favorites).toBe(0);
});
