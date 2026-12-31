const api = require('./setup')();
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const { releaseExpired } = require('../services/payments');

const attendeeInfo = { firstName: 'Jane', lastName: 'User', email: 'jane@example.com' };
const find = (title) => Event.findOne({ title });
const buy = (event, index, quantity, token = api.user) =>
  api.call('post', '/tickets/purchase', {
    token, body: { eventId: event.id, ticketTypeId: event.ticketTypes[index].id, quantity, attendeeInfo }
  });
const sold = async (event, index = 0) => (await Event.findById(event.id)).ticketTypes[index].sold;
const pay = (ticketId) => api.call('post', '/payments/demo-confirm', { token: api.user, body: { ticketId } });
const cancel = (id, token = api.user) => api.call('post', `/tickets/${id}/cancel`, { token });

test('a free ticket is confirmed immediately', async () => {
  const event = await find('Open Studio Weekend');
  const { status, body } = await buy(event, 0, 2);
  expect(status).toBe(201);
  expect(body.data.ticket).toMatchObject({ status: 'confirmed', totalAmount: 0, ticketNumber: expect.stringMatching(/^TKT-/) });
  expect(await sold(event)).toBe(314);
});

test('a paid ticket holds its seats until it is paid', async () => {
  const event = await find('Night Run: 10K by the River');
  const { body } = await buy(event, 0, 2);
  expect(body.data.ticket).toMatchObject({ status: 'pending', totalAmount: 70 });
  const paid = await pay(body.data.ticket._id);
  expect(paid.body.data.ticket).toMatchObject({ status: 'confirmed', paymentDetails: { paymentMethod: 'demo' } });
  expect((await pay(body.data.ticket._id)).status).toBe(400);
});

test('two people cannot buy the last seat', async () => {
  const event = await find('Design Systems Day');
  event.ticketTypes[0].sold = event.ticketTypes[0].quantity - 1;
  await event.save();
  const results = await Promise.all([api.user, api.organizer, api.admin].map((token) => buy(event, 0, 1, token)));
  expect(results.map((result) => result.status).sort()).toEqual([201, 409, 409]);
  expect(await sold(event)).toBe(450);
});

test('the limit per person counts seats, not orders', async () => {
  const event = await find('Strings by Candlelight');
  expect((await buy(event, 0, 3)).body.message).toMatch(/limit is 4 per person. You already have 2/);
  expect((await buy(event, 0, 2)).status).toBe(201);
});

test('refuses sold-out, started and unpublished events', async () => {
  expect((await buy(await find('Ceramics for Beginners'), 0, 1)).status).toBe(409);
  expect((await buy(await find('Winter Jazz Session'), 0, 1)).status).toBe(400);
  expect((await buy(await find('Spring Print Fair'), 0, 1)).status).toBe(400);
});

test('cancelling returns the seats exactly once', async () => {
  const event = await find('Open Studio Weekend');
  const { body } = await buy(event, 0, 3);
  const results = await Promise.all([cancel(body.data.ticket._id), cancel(body.data.ticket._id)]);
  expect(results.some((result) => result.status === 200)).toBe(true);
  expect(await sold(event)).toBe(312);
  expect((await cancel(body.data.ticket._id)).status).toBe(400);
});

test('paid tickets are refunded only when the organizer allows it', async () => {
  const strict = await find('Founders Breakfast');
  const kept = (await buy(strict, 0, 1)).body.data.ticket._id;
  await pay(kept);
  expect((await cancel(kept)).status).toBe(400);

  await Event.updateOne({ _id: strict._id }, { status: 'cancelled' });
  const refunded = await cancel(kept);
  expect(refunded.body.data.ticket).toMatchObject({ status: 'refunded', refund: { refundAmount: 45 } });
  expect(await sold(strict)).toBe(41);
});

test('unpaid reservations are released when they expire', async () => {
  const event = await find('Night Run: 10K by the River');
  const { body } = await buy(event, 0, 4);
  expect(await releaseExpired()).toBe(0);
  await Ticket.updateOne({ _id: body.data.ticket._id }, { reservedUntil: new Date(Date.now() - 1000) });
  expect((await pay(body.data.ticket._id)).status).toBe(400);
  expect(await releaseExpired()).toBe(1);
  expect(await sold(event)).toBe(610);
});

test('a ticket belongs to one person', async () => {
  const ticket = await Ticket.findOne({ status: 'confirmed' });
  expect((await api.call('get', `/tickets/${ticket.id}`, { token: api.organizer })).status).toBe(403);
  expect((await cancel(ticket.id, api.organizer)).status).toBe(403);
});

test('organizers check tickets in once, by number or QR code', async () => {
  const [first, second] = await Ticket.find({ status: 'confirmed' });
  const checkIn = (code, token = api.organizer) => api.call('post', '/tickets/check-in', { token, body: { code } });

  expect((await checkIn(first.ticketNumber, api.user)).status).toBe(403);
  const done = await checkIn(first.ticketNumber.toLowerCase());
  expect(done.body.data.ticket).toMatchObject({ status: 'used', checkIn: { isCheckedIn: true } });
  expect((await checkIn(first.qrCode)).body.message).toMatch(/already checked in/);
  expect((await checkIn(second.qrCode)).status).toBe(200);
  expect((await checkIn('TKT-NOPE')).status).toBe(404);
});

test('checked-in tickets still count as sales', async () => {
  const { body } = await api.call('get', '/admin/dashboard', { token: api.admin });
  expect(body.data.stats).toMatchObject({ totalTickets: 4, totalRevenue: 118 });
  expect((await api.call('get', '/admin/analytics', { token: api.admin })).status).toBe(200);
  expect((await api.call('get', '/admin/dashboard', { token: api.organizer })).status).toBe(403);
});
