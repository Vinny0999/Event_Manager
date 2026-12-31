process.env.STRIPE_SECRET_KEY = 'sk_test_unit';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_unit';
const request = require('supertest');
const api = require('./setup')();
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const stripe = require('../services/stripe');

// Webhook signatures are checked for real; only calls that would leave this machine are replaced.
beforeEach(() => {
  vi.spyOn(stripe.paymentIntents, 'create').mockResolvedValue({ id: 'pi_1', client_secret: 'secret' });
  vi.spyOn(stripe.refunds, 'create').mockResolvedValue({ id: 're_1' });
});
afterEach(() => vi.restoreAllMocks());

const reserve = async () => {
  const event = await Event.findOne({ title: 'Night Run: 10K by the River' });
  const purchase = await api.call('post', '/tickets/purchase', {
    token: api.user,
    body: {
      eventId: event.id, ticketTypeId: event.ticketTypes[0].id, quantity: 1,
      attendeeInfo: { firstName: 'Jane', lastName: 'User', email: 'jane@example.com' }
    }
  });
  const ticketId = purchase.body.data.ticket._id;
  const intent = await api.call('post', '/payments/create-payment-intent', { token: api.user, body: { ticketId } });
  expect(intent.body.data).toEqual({ clientSecret: 'secret', paymentIntentId: 'pi_1' });
  return ticketId;
};

const webhook = (secret = 'whsec_unit') => {
  const payload = JSON.stringify({
    id: 'evt_1', object: 'event', type: 'payment_intent.succeeded',
    data: { object: { id: 'pi_1', latest_charge: 'ch_1', payment_method_types: ['card'] } }
  });
  return request(api.app).post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('Stripe-Signature', stripe.webhooks.generateTestHeaderString({ payload, secret }))
    .send(payload);
};

test('charges the amount in cents, and the webhook confirms the ticket', async () => {
  const ticketId = await reserve();
  expect(stripe.paymentIntents.create.mock.calls[0][0]).toMatchObject({ amount: 3500, currency: 'usd' });
  expect((await webhook()).status).toBe(200);
  expect(await Ticket.findById(ticketId)).toMatchObject({
    status: 'confirmed', paymentDetails: { paymentStatus: 'completed', transactionId: 'ch_1' }
  });
});

test('rejects a webhook with the wrong signature', async () => {
  const ticketId = await reserve();
  expect((await webhook('whsec_wrong')).status).toBe(400);
  expect((await Ticket.findById(ticketId)).status).toBe('pending');
});

test('a payment that lands after the seats were released is refunded', async () => {
  const ticketId = await reserve();
  await Ticket.updateOne({ _id: ticketId }, { status: 'cancelled' });
  await webhook();
  expect(stripe.refunds.create).toHaveBeenCalledWith({ payment_intent: 'pi_1' }, expect.anything());
});

test('the demo checkout is off once Stripe is configured', async () => {
  const ticketId = await reserve();
  expect((await api.call('post', '/payments/demo-confirm', { token: api.user, body: { ticketId } })).status).toBe(404);
});
