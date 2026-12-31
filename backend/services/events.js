const mongoose = require('mongoose');
const ApiError = require('../lib/ApiError');
const { pagination, readPage } = require('../lib/http');
const { contains, pick } = require('../lib/text');
const Category = require('../models/Category');
const Event = require('../models/Event');
const Ticket = require('../models/Ticket');

const CATEGORY_FIELDS = 'name slug icon color';
const ORGANIZER_FIELDS = 'firstName lastName email avatar';

// Everything an organizer may set. Counters, ownership and `sold` are deliberately absent.
const EDITABLE_FIELDS = [
  'title', 'description', 'shortDescription', 'category', 'venue', 'dateTime', 'ticketTypes',
  'status', 'visibility', 'tags', 'features', 'socialMedia', 'settings'
];

const isOwner = (event, user) =>
  Boolean(user) && (user.role === 'admin' || String(event.organizer._id || event.organizer) === String(user._id));

const populated = (query) =>
  query.populate('category', CATEGORY_FIELDS).populate('organizer', ORGANIZER_FIELDS);

const SORTS = {
  date: (direction) => ({ 'dateTime.start': direction, _id: 1 }),
  price: (direction) => ({ minPrice: direction, 'dateTime.start': 1, _id: 1 }),
  title: (direction) => ({ title: direction, _id: 1 }),
  created: (direction) => ({ createdAt: direction, _id: 1 }),
  popularity: (direction) => ({ 'analytics.views': direction, _id: 1 })
};

const publicFilter = (query) => {
  const filter = { status: 'published', visibility: 'public' };
  const now = new Date();

  if (query.when === 'past') filter['dateTime.end'] = { $lt: now };
  else if (query.when !== 'all') filter['dateTime.end'] = { $gte: now };

  if (query.startDate || query.endDate) {
    filter['dateTime.start'] = {
      ...(query.startDate && { $gte: new Date(query.startDate) }),
      ...(query.endDate && { $lte: new Date(query.endDate) })
    };
  }

  // Aggregation does not cast strings to ObjectIds the way find() does.
  if (query.category) filter.category = new mongoose.Types.ObjectId(query.category);
  if (query.organizer) filter.organizer = new mongoose.Types.ObjectId(query.organizer);
  if (query.city) filter['venue.address.city'] = contains(query.city);
  if (query.search) {
    const match = contains(query.search);
    filter.$or = ['title', 'shortDescription', 'description', 'tags', 'venue.name', 'venue.address.city']
      .map((field) => ({ [field]: match }));
  }
  return filter;
};

const listEvents = async (query) => {
  const page = readPage(query);
  const sortBy = SORTS[query.sortBy] ? query.sortBy : 'date';
  const defaultOrder = sortBy === 'popularity' || sortBy === 'created' ? 'desc' : 'asc';
  const direction = (query.sortOrder || defaultOrder) === 'desc' ? -1 : 1;

  const priceFilter = {
    ...(query.minPrice && { maxPrice: { $gte: Number(query.minPrice) } }),
    ...(query.maxPrice && { minPrice: { $lte: Number(query.maxPrice) } })
  };

  const [result] = await Event.aggregate([
    { $match: publicFilter(query) },
    {
      $addFields: {
        minPrice: { $min: '$ticketTypes.price' },
        maxPrice: { $max: '$ticketTypes.price' },
        totalTickets: { $sum: '$ticketTypes.quantity' },
        totalSold: { $sum: '$ticketTypes.sold' }
      }
    },
    { $addFields: { ticketsRemaining: { $subtract: ['$totalTickets', '$totalSold'] } } },
    { $addFields: { isSoldOut: { $lte: ['$ticketsRemaining', 0] } } },
    { $match: priceFilter },
    {
      $facet: {
        total: [{ $count: 'count' }],
        events: [
          { $sort: SORTS[sortBy](direction) },
          { $skip: page.skip },
          { $limit: page.limit },
          {
            $lookup: {
              from: 'categories', localField: 'category', foreignField: '_id', as: 'category',
              pipeline: [{ $project: { name: 1, slug: 1, icon: 1, color: 1 } }]
            }
          },
          {
            $lookup: {
              from: 'users', localField: 'organizer', foreignField: '_id', as: 'organizer',
              pipeline: [{ $project: { firstName: 1, lastName: 1, avatar: 1 } }]
            }
          },
          { $unwind: '$category' },
          { $unwind: '$organizer' },
          { $project: { description: 0, __v: 0 } }
        ]
      }
    }
  ]);

  return { events: result.events, pagination: pagination(page, result.total[0]?.count || 0) };
};

/** Cities that have something coming up, for the filter menu. */
const listCities = async () => (await Event.distinct('venue.address.city', publicFilter({}))).sort();

const getEvent = async (id, user) => {
  const event = await populated(Event.findById(id));
  const hidden = event && (event.visibility === 'private' || event.status === 'draft');
  // A hidden event answers like a missing one, so its existence does not leak.
  if (!event || (hidden && !isOwner(event, user))) throw ApiError.notFound('Event');

  if (!isOwner(event, user)) await Event.updateOne({ _id: id }, { $inc: { 'analytics.views': 1 } });
  return event;
};

const getOwnedEvent = async (id, user) => {
  const event = await Event.findById(id);
  if (!event) throw ApiError.notFound('Event');
  if (!isOwner(event, user)) throw ApiError.forbidden();
  return event;
};

const listOwnEvents = async (user, query) => {
  const page = readPage(query, 50);
  const filter = { organizer: user._id, ...(query.status && { status: query.status }) };
  const [events, total] = await Promise.all([
    populated(Event.find(filter)).sort({ 'dateTime.start': -1 }).skip(page.skip).limit(page.limit),
    Event.countDocuments(filter)
  ]);
  return { events, pagination: pagination(page, total) };
};

const assertCategory = async (id) => {
  if (!(await Category.exists({ _id: id, isActive: true }))) throw ApiError.badRequest('Choose a valid category');
};

const toImages = (files = [], title) =>
  files.map((file) => ({ url: `/uploads/events/${file.filename}`, alt: title, isPrimary: false }));

const createEvent = async (input, files, user) => {
  await assertCategory(input.category);
  const event = await Event.create({
    ...pick(input, EDITABLE_FIELDS),
    ticketTypes: input.ticketTypes.map(({ _id, sold, ...type }) => type),
    images: toImages(files, input.title),
    organizer: user._id
  });
  return populated(Event.findById(event._id));
};

/** Applies edited ticket types without losing how many of each were already sold. */
const mergeTicketTypes = (current, incoming) => {
  const incomingIds = new Set(incoming.map((type) => String(type._id || '')));
  const removed = current.find((type) => type.sold > 0 && !incomingIds.has(String(type._id)));
  if (removed) throw ApiError.badRequest(`"${removed.name}" already has sales, so it cannot be removed`);

  return incoming.map(({ sold, ...type }) => {
    const existing = type._id && current.find((candidate) => String(candidate._id) === String(type._id));
    if (!existing) return { ...type, _id: undefined };
    if (type.quantity < existing.sold) {
      throw ApiError.badRequest(`"${existing.name}" has ${existing.sold} sold, so its quantity cannot be lower`);
    }
    return { ...existing.toObject(), ...type, sold: existing.sold };
  });
};

const updateEvent = async (id, input, files, user) => {
  const event = await getOwnedEvent(id, user);
  const changes = pick(input, EDITABLE_FIELDS);
  if (changes.category) await assertCategory(changes.category);
  if (changes.ticketTypes) changes.ticketTypes = mergeTicketTypes(event.ticketTypes, changes.ticketTypes);

  // New images lead, because someone replacing artwork expects to see it.
  if (files?.length) {
    const previous = event.images.map(({ url, alt }) => ({ url, alt, isPrimary: false }));
    changes.images = [...toImages(files, changes.title || event.title), ...previous].slice(0, 5);
  }

  event.set(changes);
  await event.save();
  return populated(Event.findById(id));
};

const deleteEvent = async (id, user) => {
  const event = await getOwnedEvent(id, user);
  if (await Ticket.exists({ event: id, status: { $in: ['pending', 'confirmed', 'used'] } })) {
    throw ApiError.badRequest('People hold tickets for this event. Cancel it instead of deleting it.');
  }
  await event.deleteOne();
};

const listAttendees = async (id, user) => {
  await getOwnedEvent(id, user);
  return Ticket.find({ event: id, status: { $in: ['confirmed', 'used'] } })
    .select('ticketNumber ticketType quantity totalAmount status attendeeInfo checkIn createdAt')
    .sort({ createdAt: -1 });
};

module.exports = {
  isOwner, listEvents, listCities, getEvent, listOwnEvents, createEvent, updateEvent, deleteEvent, listAttendees
};
