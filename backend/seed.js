const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('./models/User');
const Category = require('./models/Category');
const Event = require('./models/Event');

const seedData = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/event-management');
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Category.deleteMany({});
    await Event.deleteMany({});
    console.log('Cleared existing data');

    // Create admin user
    const adminUser = new User({
      firstName: 'Admin',
      lastName: 'User',
      email: 'admin@eventmanager.com',
      password: 'Admin123!',
      role: 'admin',
      isVerified: true,
      isActive: true
    });
    await adminUser.save();
    console.log('Admin user created');

    // Create organizer user
    const organizerUser = new User({
      firstName: 'John',
      lastName: 'Organizer',
      email: 'organizer@eventmanager.com',
      password: 'Organizer123!',
      role: 'organizer',
      isVerified: true,
      isActive: true
    });
    await organizerUser.save();
    console.log('Organizer user created');

    // Create regular user
    const regularUser = new User({
      firstName: 'Jane',
      lastName: 'User',
      email: 'user@eventmanager.com',
      password: 'User123!',
      role: 'user',
      isVerified: true,
      isActive: true
    });
    await regularUser.save();
    console.log('Regular user created');

    // Create categories
    const categories = [
      {
        name: 'Music & Concerts',
        slug: 'music-concerts',
        description: 'Live music performances, concerts, and festivals',
        icon: 'music_note',
        color: '#e91e63'
      },
      {
        name: 'Sports & Fitness',
        slug: 'sports-fitness',
        description: 'Sporting events, fitness classes, and outdoor activities',
        icon: 'sports_soccer',
        color: '#4caf50'
      },
      {
        name: 'Technology',
        slug: 'technology',
        description: 'Tech conferences, workshops, and networking events',
        icon: 'computer',
        color: '#2196f3'
      },
      {
        name: 'Business & Professional',
        slug: 'business-professional',
        description: 'Business conferences, seminars, and networking',
        icon: 'business',
        color: '#ff9800'
      },
      {
        name: 'Arts & Culture',
        slug: 'arts-culture',
        description: 'Art exhibitions, cultural events, and creative workshops',
        icon: 'palette',
        color: '#9c27b0'
      },
      {
        name: 'Food & Drink',
        slug: 'food-drink',
        description: 'Food festivals, wine tastings, and culinary events',
        icon: 'restaurant',
        color: '#795548'
      },
      {
        name: 'Education',
        slug: 'education',
        description: 'Educational workshops, courses, and academic events',
        icon: 'school',
        color: '#607d8b'
      },
      {
        name: 'Health & Wellness',
        slug: 'health-wellness',
        description: 'Wellness workshops, health seminars, and mindfulness events',
        icon: 'favorite',
        color: '#f44336'
      }
    ];

    // Create categories individually to trigger pre-save middleware for slug generation
    const createdCategories = [];
    for (const categoryData of categories) {
      const category = new Category(categoryData);
      await category.save();
      createdCategories.push(category);
    }
    console.log('Categories created');

    // Create sample events
    const events = [
      {
        title: 'Summer Music Festival 2024',
        description: 'Join us for an amazing summer music festival featuring top artists from around the world. Experience live performances, food trucks, and an unforgettable atmosphere.',
        shortDescription: 'Amazing summer music festival with top artists',
        organizer: organizerUser._id,
        category: createdCategories[0]._id, // Music & Concerts
        images: [
          {
            url: '/uploads/events/music-festival.jpg',
            alt: 'Summer Music Festival',
            isPrimary: true
          }
        ],
        venue: {
          name: 'Central Park Amphitheater',
          address: {
            street: '123 Park Avenue',
            city: 'New York',
            state: 'NY',
            zipCode: '10001',
            country: 'USA'
          },
          coordinates: {
            latitude: 40.7829,
            longitude: -73.9654
          },
          capacity: 5000
        },
        dateTime: {
          start: new Date('2024-07-15T18:00:00Z'),
          end: new Date('2024-07-15T23:00:00Z'),
          timezone: 'America/New_York'
        },
        ticketTypes: [
          {
            name: 'General Admission',
            description: 'Standard entry to the festival',
            price: 75,
            quantity: 3000,
            sold: 150,
            maxPerUser: 6,
            isActive: true
          },
          {
            name: 'VIP Pass',
            description: 'VIP access with premium viewing area and complimentary drinks',
            price: 150,
            quantity: 500,
            sold: 25,
            maxPerUser: 4,
            isActive: true
          }
        ],
        status: 'published',
        visibility: 'public',
        tags: ['music', 'festival', 'outdoor', 'summer'],
        features: {
          isOnline: false,
          allowRefunds: true,
          refundPolicy: 'Full refund available up to 7 days before the event',
          parking: {
            available: true,
            cost: 20,
            instructions: 'Parking available in lots A and B'
          }
        }
      },
      {
        title: 'Tech Innovation Conference 2024',
        description: 'Discover the latest trends in technology and innovation. Network with industry leaders, attend workshops, and learn about cutting-edge developments in AI, blockchain, and more.',
        shortDescription: 'Latest trends in technology and innovation',
        organizer: organizerUser._id,
        category: createdCategories[2]._id, // Technology
        venue: {
          name: 'Convention Center',
          address: {
            street: '456 Tech Boulevard',
            city: 'San Francisco',
            state: 'CA',
            zipCode: '94105',
            country: 'USA'
          },
          capacity: 1000
        },
        dateTime: {
          start: new Date('2024-08-20T09:00:00Z'),
          end: new Date('2024-08-20T17:00:00Z'),
          timezone: 'America/Los_Angeles'
        },
        ticketTypes: [
          {
            name: 'Early Bird',
            description: 'Early bird pricing for the conference',
            price: 199,
            quantity: 500,
            sold: 75,
            maxPerUser: 2,
            isActive: true
          },
          {
            name: 'Regular',
            description: 'Regular conference admission',
            price: 299,
            quantity: 400,
            sold: 20,
            maxPerUser: 2,
            isActive: true
          }
        ],
        status: 'published',
        visibility: 'public',
        tags: ['technology', 'conference', 'innovation', 'networking'],
        features: {
          isOnline: false,
          allowRefunds: true,
          refundPolicy: 'Refund available up to 14 days before the event'
        }
      },
      {
        title: 'Yoga & Wellness Retreat',
        description: 'Rejuvenate your mind and body with our comprehensive wellness retreat. Includes yoga sessions, meditation workshops, healthy meals, and spa treatments.',
        shortDescription: 'Mind and body wellness retreat',
        organizer: organizerUser._id,
        category: createdCategories[7]._id, // Health & Wellness
        venue: {
          name: 'Serenity Wellness Center',
          address: {
            street: '789 Peaceful Lane',
            city: 'Sedona',
            state: 'AZ',
            zipCode: '86336',
            country: 'USA'
          },
          capacity: 50
        },
        dateTime: {
          start: new Date('2024-09-10T08:00:00Z'),
          end: new Date('2024-09-12T16:00:00Z'),
          timezone: 'America/Phoenix'
        },
        ticketTypes: [
          {
            name: 'Weekend Package',
            description: 'Full weekend retreat package',
            price: 450,
            quantity: 40,
            sold: 12,
            maxPerUser: 2,
            isActive: true
          },
          {
            name: 'Day Pass',
            description: 'Single day access',
            price: 180,
            quantity: 20,
            sold: 3,
            maxPerUser: 3,
            isActive: true
          }
        ],
        status: 'published',
        visibility: 'public',
        tags: ['wellness', 'yoga', 'meditation', 'retreat'],
        features: {
          isOnline: false,
          allowRefunds: true,
          refundPolicy: 'Refund available up to 30 days before the event'
        }
      }
    ];

    await Event.insertMany(events);
    console.log('Sample events created');

    console.log('\n=== Seed Data Summary ===');
    console.log('Admin User: admin@eventmanager.com / Admin123!');
    console.log('Organizer User: organizer@eventmanager.com / Organizer123!');
    console.log('Regular User: user@eventmanager.com / User123!');
    console.log(`Categories: ${createdCategories.length} created`);
    console.log(`Events: ${events.length} created`);
    console.log('========================\n');

    process.exit(0);
  } catch (error) {
    console.error('Seed data error:', error);
    process.exit(1);
  }
};

seedData();