const config = require('../config');
const ApiError = require('../lib/ApiError');
const Ticket = require('../models/Ticket');
const stripe = require('./stripe');
const tickets = require('./tickets');

const requireStripe = () => {
  if (!stripe) throw ApiError.badRequest('Card payments are not set up');
  return stripe;
};

const getPendingTicket = async (ticketId, user) => {
  const ticket = await tickets.getOwnTicket(ticketId, user);
  if (String(ticket.user) !== String(user._id)) throw ApiError.forbidden();
  if (ticket.status !== 'pending') throw ApiError.badRequest('This order is no longer waiting for payment');
  if (ticket.reservedUntil < new Date()) throw ApiError.badRequest('This reservation expired. Please start again.');
  return ticket;
};

const createIntent = async (ticketId, user) => {
  const client = requireStripe();
  const ticket = await getPendingTicket(ticketId, user);

  // Reuse the first intent, so reloading the checkout can never charge twice.
  const intent = ticket.paymentDetails.paymentId
    ? await client.paymentIntents.retrieve(ticket.paymentDetails.paymentId)
    : await client.paymentIntents.create(
        {
          amount: Math.round(ticket.totalAmount * 100),
          currency: 'usd',
          automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
          description: `${ticket.quantity} × ${ticket.event.title}`,
          receipt_email: user.email,
          metadata: { ticketId: ticket.id, userId: user.id, eventId: ticket.event.id }
        },
        { idempotencyKey: `ticket-${ticket.id}` }
      );

  await Ticket.updateOne({ _id: ticket._id }, { 'paymentDetails.paymentId': intent.id });
  return { clientSecret: intent.client_secret, paymentIntentId: intent.id };
};

/** Applies a successful Stripe payment. Safe to call from both the browser and the webhook. */
const settle = async (intent) => {
  const ticket = await Ticket.findOne({ 'paymentDetails.paymentId': intent.id });
  if (!ticket) return null;

  const confirmed = await tickets.confirm(ticket, {
    method: intent.payment_method_types?.[0],
    transactionId: typeof intent.latest_charge === 'string' ? intent.latest_charge : intent.latest_charge?.id
  });
  if (confirmed) return confirmed;

  const current = await Ticket.findById(ticket._id);
  if (current.status === 'cancelled') {
    // The money arrived after the seats were released, so it goes straight back.
    await requireStripe().refunds.create({ payment_intent: intent.id }, { idempotencyKey: `late-${ticket.id}` });
  }
  return current;
};

const confirmIntent = async (paymentIntentId, user) => {
  const owned = await Ticket.exists({ 'paymentDetails.paymentId': paymentIntentId, user: user._id });
  if (!owned) throw ApiError.notFound('Payment');

  const intent = await requireStripe().paymentIntents.retrieve(paymentIntentId);
  if (intent.status !== 'succeeded') throw ApiError.badRequest('The payment has not completed');
  const ticket = await settle(intent);
  return tickets.withEvent(Ticket.findById(ticket._id));
};

/** Development stand-in for a card payment. Unavailable in production and once Stripe is configured. */
const confirmDemo = async (ticketId, user) => {
  if (config.paymentMode !== 'demo') throw ApiError.notFound('Route');
  const ticket = await getPendingTicket(ticketId, user);
  await tickets.confirm(ticket, { method: 'demo' });
  return tickets.withEvent(Ticket.findById(ticketId));
};

const handleWebhook = async (rawBody, signature) => {
  if (!stripe || !config.stripe.webhookSecret) throw ApiError.badRequest('Webhooks are not set up');

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, config.stripe.webhookSecret);
  } catch {
    throw ApiError.badRequest('Invalid webhook signature');
  }

  if (event.type === 'payment_intent.succeeded') {
    await settle(event.data.object);
  } else if (event.type === 'payment_intent.payment_failed') {
    await Ticket.updateOne(
      { 'paymentDetails.paymentId': event.data.object.id, status: 'pending' },
      { 'paymentDetails.paymentStatus': 'failed' }
    );
  } else if (event.type === 'charge.dispute.created') {
    console.warn('Payment dispute opened:', event.data.object.id);
  }
};

/** Gives back seats held by orders that were never paid. */
const releaseExpired = async () => {
  const expired = await Ticket.find({ status: 'pending', reservedUntil: { $lt: new Date() } }).limit(200);
  let released = 0;
  for (const ticket of expired) {
    const { paymentId } = ticket.paymentDetails;
    try {
      if (stripe && paymentId) {
        const intent = await stripe.paymentIntents.retrieve(paymentId);
        if (intent.status === 'succeeded') {
          // Paid, but neither the browser nor the webhook told us.
          await settle(intent);
          continue;
        }
        if (intent.status !== 'canceled') await stripe.paymentIntents.cancel(paymentId);
      }
      if (await tickets.releasePending(ticket)) released += 1;
    } catch (error) {
      console.warn(`Kept reservation ${ticket.ticketNumber}: ${error.message}`);
    }
  }
  return released;
};

module.exports = { createIntent, confirmIntent, confirmDemo, handleWebhook, releaseExpired };
