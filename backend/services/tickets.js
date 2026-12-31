const config = require('../config');
const ApiError = require('../lib/ApiError');
const { pagination, readPage } = require('../lib/http');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');
const { isOwner } = require('./events');
const stripe = require('./stripe');

const EVENT_FIELDS = 'title dateTime venue images status category features organizer';
const withEvent = (query) =>
  query.populate({ path: 'event', select: EVENT_FIELDS, populate: { path: 'category', select: 'name slug icon color' } });

const listTickets = async (user, query) => {
  const page = readPage(query);
  const filter = { user: user._id, ...(query.status && { status: query.status }) };
  const [tickets, total] = await Promise.all([
    withEvent(Ticket.find(filter)).sort({ createdAt: -1 }).skip(page.skip).limit(page.limit),
    Ticket.countDocuments(filter)
  ]);
  return { tickets, pagination: pagination(page, total) };
};

const getOwnTicket = async (id, user) => {
  const ticket = await withEvent(Ticket.findById(id));
  if (!ticket) throw ApiError.notFound('Ticket');
  if (String(ticket.user) !== String(user._id) && user.role !== 'admin') throw ApiError.forbidden();
  return ticket;
};

/* ---------- Seats ---------- */

const seatsLeft = (type) => type.quantity - type.sold;

/** Takes seats in one atomic update, so two buyers can never share the last one. */
const takeSeats = async (event, type, quantity) => {
  const result = await Event.updateOne(
    {
      _id: event._id,
      status: 'published',
      ticketTypes: { $elemMatch: { _id: type._id, quantity: type.quantity, sold: { $lte: type.quantity - quantity } } }
    },
    { $inc: { 'ticketTypes.$.sold': quantity } }
  );
  if (result.modifiedCount === 1) return;

  const fresh = (await Event.findById(event._id))?.ticketTypes.id(type._id);
  const left = fresh ? Math.max(0, seatsLeft(fresh)) : 0;
  throw ApiError.conflict(left ? `Only ${left} left. Choose a smaller quantity.` : 'These tickets just sold out');
};

const returnSeats = (ticket) =>
  Event.updateOne(
    {
      _id: ticket.event._id || ticket.event,
      ticketTypes: { $elemMatch: { _id: ticket.ticketType.id, sold: { $gte: ticket.quantity } } }
    },
    { $inc: { 'ticketTypes.$.sold': -ticket.quantity } }
  );

/**
 * Moves a ticket out of `from` exactly once. Whoever wins the update does the follow-up work,
 * so repeated clicks and webhooks cannot return the same seats twice.
 */
const transition = (ticket, from, changes) =>
  Ticket.findOneAndUpdate({ _id: ticket._id, status: from }, { $set: changes }, { returnDocument: 'after' });

/* ---------- Buying ---------- */

const assertOnSale = (event, type) => {
  const now = new Date();
  if (event.status !== 'published') throw ApiError.badRequest('This event is not on sale');
  if (event.dateTime.start <= now) throw ApiError.badRequest('This event has already started');
  if (!type || !type.isActive) throw ApiError.badRequest('This ticket type is not available');
  if (type.salesStart > now) throw ApiError.badRequest('Tickets are not on sale yet');
  if (type.salesEnd < now) throw ApiError.badRequest('Ticket sales have ended');
};

const assertWithinLimit = async (user, event, type, quantity) => {
  const [held] = await Ticket.aggregate([
    {
      $match: {
        user: user._id, event: event._id, 'ticketType.id': type._id,
        status: { $in: ['pending', 'confirmed', 'used'] }
      }
    },
    { $group: { _id: null, quantity: { $sum: '$quantity' } } }
  ]);
  if ((held?.quantity || 0) + quantity > type.maxPerUser) {
    const already = held ? ` You already have ${held.quantity}.` : '';
    throw ApiError.badRequest(`The limit is ${type.maxPerUser} per person.${already}`);
  }
};

const purchase = async ({ eventId, ticketTypeId, quantity, attendeeInfo }, user, userAgent = '') => {
  const event = await Event.findById(eventId);
  if (!event || (event.visibility === 'private' && !isOwner(event, user))) throw ApiError.notFound('Event');

  const type = event.ticketTypes.id(ticketTypeId);
  assertOnSale(event, type);
  await assertWithinLimit(user, event, type, quantity);

  const totalAmount = Math.round(type.price * quantity * 100) / 100;
  if (totalAmount > 0 && config.paymentMode === 'disabled') {
    throw ApiError.badRequest('Paid tickets are unavailable, because payments are not set up yet');
  }

  await takeSeats(event, type, quantity);
  try {
    const free = totalAmount === 0;
    const ticket = await Ticket.create({
      event: event._id,
      user: user._id,
      ticketType: { id: type._id, name: type.name, price: type.price },
      quantity,
      totalAmount,
      attendeeInfo,
      status: free ? 'confirmed' : 'pending',
      reservedUntil: free ? undefined : new Date(Date.now() + config.reservationMinutes * 60 * 1000),
      paymentDetails: free
        ? { paymentStatus: 'completed', paymentMethod: 'free', paidAt: new Date() }
        : { paymentStatus: 'pending' },
      metadata: { source: /Mobile/.test(userAgent) ? 'mobile' : 'web', userAgent }
    });
    return withEvent(Ticket.findById(ticket._id));
  } catch (error) {
    await returnSeats({ event, ticketType: { id: type._id }, quantity });
    throw error;
  }
};

const confirm = (ticket, { method, transactionId } = {}) =>
  transition(ticket, 'pending', {
    status: 'confirmed',
    'paymentDetails.paymentStatus': 'completed',
    'paymentDetails.paymentMethod': method,
    'paymentDetails.transactionId': transactionId,
    'paymentDetails.paidAt': new Date()
  });

/* ---------- Cancelling ---------- */

const releasePending = async (ticket) => {
  const cancelled = await transition(ticket, 'pending', { status: 'cancelled' });
  if (cancelled) await returnSeats(cancelled);
  return cancelled;
};

const refund = async (ticket, reason) => {
  if (!ticket.canBeRefunded) throw ApiError.badRequest('This ticket cannot be refunded');

  let refundId;
  if (ticket.totalAmount > 0 && ticket.paymentDetails.paymentId) {
    if (!stripe) throw ApiError.badRequest('Refunds are unavailable, because payments are not set up');
    const result = await stripe.refunds.create(
      { payment_intent: ticket.paymentDetails.paymentId, reason: 'requested_by_customer', metadata: { ticketId: ticket.id } },
      { idempotencyKey: `refund-${ticket.id}` }
    );
    refundId = result.id;
  }

  const refunded = await transition(ticket, 'confirmed', {
    status: 'refunded',
    'paymentDetails.paymentStatus': 'refunded',
    refund: {
      isRefunded: true, refundAmount: ticket.totalAmount, refundReason: reason, refundedAt: new Date(), refundId
    }
  });
  if (refunded) await returnSeats(refunded);
  return refunded || Ticket.findById(ticket._id);
};

/** Cancels an attendee's ticket, refunding it whenever money changed hands. */
const cancel = async (id, user) => {
  const ticket = await getOwnTicket(id, user);
  const { event } = ticket;
  const eventCancelled = event.status === 'cancelled';

  if (!['pending', 'confirmed'].includes(ticket.status)) throw ApiError.badRequest('This ticket cannot be cancelled');
  if (!eventCancelled && event.dateTime.start <= new Date()) {
    throw ApiError.badRequest('This event has already started');
  }

  if (ticket.status === 'pending') {
    if (stripe && ticket.paymentDetails.paymentId) await stripe.paymentIntents.cancel(ticket.paymentDetails.paymentId);
    await releasePending(ticket);
  } else if (ticket.totalAmount === 0) {
    const cancelled = await transition(ticket, 'confirmed', { status: 'cancelled' });
    if (cancelled) await returnSeats(cancelled);
  } else {
    if (!eventCancelled && !event.features?.allowRefunds && user.role !== 'admin') {
      throw ApiError.badRequest('The organizer does not offer refunds for this event');
    }
    await refund(ticket, 'Cancelled by attendee');
  }
  return withEvent(Ticket.findById(id));
};

/* ---------- At the door ---------- */

const findByCode = async (code, user) => {
  const ticket = await withEvent(Ticket.findOne({ $or: [{ qrCode: code }, { ticketNumber: code.toUpperCase() }] }));
  if (!ticket) throw ApiError.notFound('Ticket');
  if (!isOwner(ticket.event, user)) throw ApiError.forbidden('This ticket is for another organizer’s event');
  return ticket;
};

const checkIn = async (ticket, user) => {
  if (!isOwner(ticket.event, user)) throw ApiError.forbidden();
  const updated = await transition(ticket, 'confirmed', {
    status: 'used',
    checkIn: { isCheckedIn: true, checkedInAt: new Date(), checkedInBy: user._id }
  });
  if (updated) return updated;

  const current = await Ticket.findById(ticket._id);
  throw ApiError.badRequest(
    current.status === 'used' ? 'This ticket was already checked in' : `This ticket is ${current.status}`
  );
};

module.exports = {
  listTickets, getOwnTicket, purchase, confirm, cancel, refund, releasePending, findByCode, checkIn, withEvent
};
