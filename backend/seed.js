const mongoose = require('mongoose');
const config = require('./config');
const { zonedTime } = require('./lib/zoned');
const Category = require('./models/Category');
const Event = require('./models/Event');
const Ticket = require('./models/Ticket');
const User = require('./models/User');

const USERS = [
  { firstName: 'Admin', lastName: 'User', email: 'admin@eventmanager.com', password: 'Admin123!', role: 'admin' },
  { firstName: 'John', lastName: 'Organizer', email: 'organizer@eventmanager.com', password: 'Organizer123!', role: 'organizer' },
  { firstName: 'Jane', lastName: 'User', email: 'user@eventmanager.com', password: 'User123!', role: 'user' }
];

const CATEGORIES = [
  ['Music & Concerts', 'music', '#ff2d55', 'Live performances, concerts and festivals'],
  ['Technology', 'technology', '#0071e3', 'Conferences, workshops and meetups'],
  ['Arts & Culture', 'arts', '#af52de', 'Exhibitions, open studios and creative workshops'],
  ['Food & Drink', 'food', '#ff9500', 'Tastings, suppers and food fairs'],
  ['Sports & Fitness', 'sports', '#34c759', 'Races, classes and days outdoors'],
  ['Health & Wellness', 'wellness', '#30b0c7', 'Retreats, yoga and time to rest'],
  ['Business & Professional', 'business', '#5e5ce6', 'Talks, breakfasts and networking'],
  ['Education', 'education', '#a2845e', 'Courses, lectures and hands-on learning']
].map(([name, icon, color, description], sortOrder) => ({ name, icon, color, description, sortOrder }));

const ZONES = {
  'New York': ['NY', 'USA', 'America/New_York'],
  'San Francisco': ['CA', 'USA', 'America/Los_Angeles'],
  Sedona: ['AZ', 'USA', 'America/Phoenix'],
  Paris: ['', 'France', 'Europe/Paris'],
  Lyon: ['', 'France', 'Europe/Paris'],
  London: ['', 'United Kingdom', 'Europe/London'],
  Vienna: ['', 'Austria', 'Europe/Vienna'],
  Berlin: ['', 'Germany', 'Europe/Berlin'],
  Lisbon: ['', 'Portugal', 'Europe/Lisbon']
};

const ticket = (name, price, quantity, sold, description, maxPerUser = 6) =>
  ({ name, price, quantity, sold, description, maxPerUser });

// `inDays` keeps the sample events in the future, whenever the seed runs. `on` moves them to the next such weekday.
const [TUESDAY, THURSDAY, FRIDAY, SATURDAY] = [2, 4, 5, 6];
const EVENTS = [
  {
    title: 'Strings by Candlelight', category: 'music', city: 'Vienna', venue: 'Kleiner Saal', street: 'Rosengasse 4',
    inDays: 9, on: SATURDAY, from: [19, 30], hours: 2, views: 1840, refunds: 'Full refund any time before the concert starts.',
    shortDescription: 'A string quartet, four hundred candles and nothing amplified.',
    description: 'Four players sit in the middle of the room and the audience sits around them. The programme moves from Haydn to Pärt without an interval, lit only by candles.\n\nDoors open at 7 PM. Latecomers are seated between pieces.',
    tickets: [ticket('Stalls', 48, 180, 164, 'Unreserved seat on the main floor', 4), ticket('Front row', 85, 20, 20, 'Closest to the players', 2)],
    tags: ['classical', 'live music', 'candlelight']
  },
  {
    title: 'Night Run: 10K by the River', category: 'sports', city: 'Paris', venue: 'Port de la Rapée', street: 'Quai de la Rapée',
    inDays: 16, on: FRIDAY, from: [21, 0], hours: 3, views: 960, refunds: 'Full refund any time before the race starts.',
    shortDescription: 'Ten flat kilometres along the Seine, after dark.',
    description: 'The quays close to traffic at 8:30 PM and the first wave leaves at 9. The course is flat, lit and marked every kilometre.\n\nYour entry includes a head torch, a timing chip and something hot at the finish.',
    tickets: [ticket('Runner', 35, 1200, 610, 'Timed entry with head torch'), ticket('Runner and shirt', 55, 400, 145, 'Everything above, plus the race shirt')],
    tags: ['running', '10k', 'outdoors']
  },
  {
    title: 'Tech Innovation Conference', category: 'technology', city: 'San Francisco', venue: 'Convention Center', street: '456 Tech Boulevard',
    inDays: 34, on: THURSDAY, from: [9, 0], hours: 8, views: 3120, refunds: 'Full refund any time before the conference starts.',
    shortDescription: 'One day of talks and workshops on what is being built next.',
    description: 'Meet the people behind the tools you use, and spend the afternoon building something with them. Morning talks cover machine learning, privacy and hardware. The workshops after lunch are small and practical.\n\nLunch and coffee are included with every ticket.',
    tickets: [ticket('Early bird', 199, 500, 420, 'All talks and one workshop', 2), ticket('Regular', 299, 400, 60, 'All talks and two workshops', 4)],
    tags: ['conference', 'workshops', 'networking']
  },
  {
    title: 'Open Studio Weekend', category: 'arts', city: 'Paris', venue: 'Ateliers de Belleville', street: 'Rue de Belleville',
    inDays: 12, on: SATURDAY, from: [11, 0], hours: 8, views: 720,
    shortDescription: 'Sixty artists open their doors. Walk in and ask anything.',
    description: 'Painters, printmakers and sculptors across Belleville open their studios for the day. Pick up a map at the entrance and wander.\n\nEntry is free. A ticket helps us keep the smaller studios comfortable.',
    tickets: [ticket('Free entry', 0, 800, 312, 'One person, all studios', 5)],
    tags: ['art', 'free', 'studios']
  },
  {
    title: 'Natural Wine Fair', category: 'food', city: 'Lyon', venue: 'La Halle', street: 'Quai Perrache',
    inDays: 23, on: SATURDAY, from: [14, 0], hours: 6, views: 1330, refunds: 'Full refund any time before the fair opens.', minAge: 18,
    shortDescription: 'Forty small growers, one long table and a glass that is yours to keep.',
    description: 'Taste wines from forty independent growers and talk to the people who made them. Bread, cheese and charcuterie are on sale all afternoon.\n\nYou must be 18 or older.',
    tickets: [ticket('Tasting', 28, 600, 240, 'Entry, tasting glass and ten pours'), ticket('Tasting and supper', 64, 80, 52, 'Everything above, plus a seated supper', 4)],
    tags: ['wine', 'tasting', 'food']
  },
  {
    title: 'Yoga & Wellness Retreat', category: 'wellness', city: 'Sedona', venue: 'Serenity Wellness Center', street: '789 Peaceful Lane',
    inDays: 48, on: FRIDAY, from: [8, 0], hours: 56, views: 890, refunds: 'Full refund any time before the retreat begins.',
    shortDescription: 'Three quiet days among the red rocks.',
    description: 'Mornings begin with yoga at sunrise. Afternoons are for walking, meditation or doing nothing at all. All meals are vegetarian and included.\n\nNo experience is needed. Mats and blankets are provided.',
    tickets: [ticket('Full retreat', 450, 40, 28, 'Three days, meals included', 2), ticket('Day pass', 180, 20, 6, 'One day of your choice', 3)],
    tags: ['yoga', 'meditation', 'retreat']
  },
  {
    title: 'Founders Breakfast', category: 'business', city: 'London', venue: 'The Corner Room', street: 'Bermondsey Street',
    inDays: 6, on: THURSDAY, from: [8, 0], hours: 2, views: 410,
    shortDescription: 'Twelve tables, one question each and very good coffee.',
    description: 'Each table hosts one founder and one question they are stuck on. Move when the bell rings.\n\nPlaces are limited so that every table stays a conversation.',
    tickets: [ticket('Seat at a table', 45, 72, 41, 'Breakfast included', 2)],
    tags: ['founders', 'breakfast', 'networking']
  },
  {
    title: 'Design Systems Day', category: 'technology', city: 'Berlin', venue: 'Funkhaus', street: 'Nalepastraße 18',
    inDays: 41, on: TUESDAY, from: [10, 0], hours: 7, views: 1560, refunds: 'Full refund any time before the conference starts.',
    shortDescription: 'How good teams keep large products consistent.',
    description: 'Eight talks from the people who maintain the components everyone else depends on: naming, versioning, accessibility and saying no.\n\nTalks are in English, with live captions.',
    tickets: [ticket('Standard', 120, 450, 188, 'All talks and lunch', 4), ticket('Student', 40, 60, 33, 'Bring a valid student card', 1)],
    tags: ['design', 'engineering', 'conference']
  },
  {
    title: 'An Evening with the Stars', category: 'education', city: 'London', venue: 'Hampstead Observatory', street: 'Lower Terrace',
    inDays: 19, from: [20, 0], hours: 2, views: 530, refunds: 'Full refund any time before the evening starts.',
    shortDescription: 'Look through a real telescope, with an astronomer beside you.',
    description: 'A short talk indoors, then up to the dome. On a clear night you will see Jupiter’s moons and the Orion Nebula for yourself.\n\nThe dome is unheated, so dress warmly.',
    tickets: [ticket('Adult', 14, 40, 31, 'Talk and telescope time', 4), ticket('Under 16', 0, 20, 12, 'With a paying adult', 3)],
    tags: ['astronomy', 'family', 'talk']
  },
  {
    title: 'Ceramics for Beginners', category: 'arts', city: 'Lisbon', venue: 'Oficina do Barro', street: 'Rua da Boavista',
    inDays: 14, on: SATURDAY, from: [15, 0], hours: 3, views: 680, refunds: 'Full refund any time before the class starts.',
    shortDescription: 'Make a bowl. Keep the bowl.',
    description: 'Learn to center clay, pull a wall and trim a foot. We fire and glaze your piece, then post it to you three weeks later.\n\nEverything is included. Wear clothes that can get dirty.',
    tickets: [ticket('One wheel', 58, 10, 10, 'Clay, firing and postage included', 2)],
    tags: ['ceramics', 'workshop', 'beginners']
  },
  {
    title: 'Summer Music Festival', category: 'music', city: 'New York', venue: 'Central Park Amphitheater', street: '123 Park Avenue',
    inDays: 75, on: SATURDAY, from: [18, 0], hours: 5, views: 4210, refunds: 'Full refund any time before the festival starts.', parking: 'Lots A and B, $20 per car.',
    shortDescription: 'Three stages, one long evening and the skyline behind it.',
    description: 'Twelve artists play across three stages as the sun goes down over the park. Food trucks open at 5 PM.\n\nBring a blanket. Chairs are not allowed near the main stage.',
    tickets: [ticket('General admission', 75, 3000, 1180, 'Access to all three stages'), ticket('VIP pass', 150, 500, 210, 'Raised viewing area and complimentary drinks', 4)],
    tags: ['festival', 'outdoor', 'live music']
  },
  {
    title: 'Winter Jazz Session', category: 'music', city: 'Paris', venue: 'Le Petit Duc', street: 'Rue des Lombards',
    inDays: -20, from: [20, 30], hours: 3, views: 300,
    shortDescription: 'Two sets and a late jam.',
    description: 'A quartet plays two sets, then opens the stage to anyone who brought an instrument.',
    tickets: [ticket('Entry', 22, 90, 90, 'Unreserved seating', 4)],
    tags: ['jazz', 'live music']
  },
  {
    title: 'Spring Print Fair', category: 'arts', city: 'Berlin', venue: 'Alte Münze', street: 'Molkenmarkt 2',
    inDays: 90, on: SATURDAY, from: [11, 0], hours: 8, views: 0, status: 'draft',
    shortDescription: 'Riso, screen and letterpress from fifty small presses.',
    description: 'Fifty small presses bring prints, zines and books. Demonstrations run every hour.',
    tickets: [ticket('Day ticket', 8, 900, 0, 'Entry for one day')],
    tags: ['print', 'books']
  }
];

const buildEvent = (sample, categories, organizer) => {
  const [state, country, timezone] = ZONES[sample.city];
  const day = new Date(Date.now() + sample.inDays * 24 * 60 * 60 * 1000);
  if (sample.on !== undefined) day.setUTCDate(day.getUTCDate() + ((sample.on - day.getUTCDay() + 7) % 7));
  const start = zonedTime(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), ...sample.from, timezone);

  return {
    title: sample.title,
    description: sample.description,
    shortDescription: sample.shortDescription,
    organizer: organizer._id,
    category: categories.find((category) => category.icon === sample.category)._id,
    venue: {
      name: sample.venue,
      address: { street: sample.street, city: sample.city, state, country },
      capacity: sample.tickets.reduce((sum, type) => sum + type.quantity, 0)
    },
    dateTime: { start, end: new Date(start.getTime() + sample.hours * 60 * 60 * 1000), timezone },
    ticketTypes: sample.tickets,
    status: sample.status || 'published',
    tags: sample.tags,
    features: {
      allowRefunds: Boolean(sample.refunds),
      refundPolicy: sample.refunds,
      ...(sample.minAge && { ageRestriction: { minAge: sample.minAge } }),
      ...(sample.parking && { parking: { available: true, instructions: sample.parking } })
    },
    analytics: { views: sample.views }
  };
};

/** Replaces everything in the connected database with sample data. */
const seed = async () => {
  await Promise.all([User, Category, Event, Ticket].map((Model) => Model.deleteMany({})));

  const [, organizer, attendee] = await User.create(USERS.map((user) => ({ ...user, isVerified: true })), { ordered: true });
  const categories = await Category.create(CATEGORIES, { ordered: true });
  const events = await Event.create(EVENTS.map((sample) => buildEvent(sample, categories, organizer)), { ordered: true });

  const buy = (title, typeName, quantity, status) => {
    const event = events.find((candidate) => candidate.title === title);
    const type = event.ticketTypes.find((candidate) => candidate.name === typeName);
    return {
      event: event._id, user: attendee._id, quantity, status,
      ticketType: { id: type._id, name: type.name, price: type.price },
      totalAmount: type.price * quantity,
      attendeeInfo: { firstName: attendee.firstName, lastName: attendee.lastName, email: attendee.email },
      paymentDetails: { paymentStatus: 'completed', paymentMethod: type.price ? 'demo' : 'free', paidAt: new Date() },
      ...(status === 'used' && { checkIn: { isCheckedIn: true, checkedInAt: event.dateTime.start, checkedInBy: organizer._id } })
    };
  };
  await Ticket.create([
    buy('Strings by Candlelight', 'Stalls', 2, 'confirmed'),
    buy('Open Studio Weekend', 'Free entry', 1, 'confirmed'),
    buy('Winter Jazz Session', 'Entry', 1, 'used')
  ]);

  return { users: USERS, categories: categories.length, events: events.length };
};

module.exports = seed;

if (require.main === module) {
  (async () => {
    if (config.isProduction && !process.argv.includes('--force')) {
      throw new Error('Seeding deletes all existing data. In production, pass --force if you really mean it.');
    }
    await mongoose.connect(config.mongoUri);
    const summary = await seed();
    console.log(`Created ${summary.categories} categories and ${summary.events} events.\n\nSign in with:`);
    for (const { role, email, password } of summary.users) console.log(`  ${role.padEnd(10)} ${email} / ${password}`);
  })()
    .catch((error) => {
      console.error('Seeding failed:', error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
