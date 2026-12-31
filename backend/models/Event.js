const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Event title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Event description is required'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  shortDescription: {
    type: String,
    maxlength: [200, 'Short description cannot exceed 200 characters']
  },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Organizer is required']
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Category is required']
  },
  images: [{
    url: String,
    alt: String,
    isPrimary: { type: Boolean, default: false }
  }],
  venue: {
    name: {
      type: String,
      required: [true, 'Venue name is required']
    },
    address: {
      street: String,
      city: { type: String, required: true },
      state: String,
      zipCode: String,
      country: { type: String, required: true }
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    capacity: {
      type: Number,
      min: [1, 'Capacity must be at least 1']
    }
  },
  dateTime: {
    start: {
      type: Date,
      required: [true, 'Start date and time is required']
    },
    end: {
      type: Date,
      required: [true, 'End date and time is required']
    },
    timezone: {
      type: String,
      default: 'UTC',
      validate: {
        validator: (zone) => {
          try {
            return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone }));
          } catch {
            return false;
          }
        },
        message: 'Unknown time zone'
      }
    }
  },
  ticketTypes: [{
    name: {
      type: String,
      required: true
    },
    description: String,
    price: {
      type: Number,
      required: true,
      min: [0, 'Price cannot be negative']
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1']
    },
    sold: {
      type: Number,
      default: 0,
      min: [0, 'Sold tickets cannot be negative']
    },
    maxPerUser: {
      type: Number,
      default: 10,
      min: [1, 'Max per user must be at least 1']
    },
    salesStart: Date,
    salesEnd: Date,
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  status: {
    type: String,
    enum: ['draft', 'published', 'cancelled', 'completed'],
    default: 'draft'
  },
  visibility: {
    type: String,
    enum: ['public', 'private', 'unlisted'],
    default: 'public'
  },
  tags: [String],
  features: {
    isOnline: { type: Boolean, default: false },
    streamingUrl: String,
    allowRefunds: { type: Boolean, default: false },
    refundPolicy: String,
    ageRestriction: {
      minAge: Number,
      maxAge: Number
    },
    dresscode: String,
    parking: {
      available: { type: Boolean, default: false },
      cost: Number,
      instructions: String
    }
  },
  socialMedia: {
    website: String,
    facebook: String,
    twitter: String,
    instagram: String
  },
  analytics: {
    views: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    favorites: { type: Number, default: 0 }
  },
  settings: {
    allowWaitlist: { type: Boolean, default: false },
    showAttendeesCount: { type: Boolean, default: true },
    showRemainingTickets: { type: Boolean, default: true },
    requireApproval: { type: Boolean, default: false }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for total tickets available
eventSchema.virtual('totalTickets').get(function() {
  return (this.ticketTypes || []).reduce((total, type) => total + type.quantity, 0);
});

// Virtual for total tickets sold
eventSchema.virtual('totalSold').get(function() {
  return (this.ticketTypes || []).reduce((total, type) => total + type.sold, 0);
});

// Virtual for tickets remaining
eventSchema.virtual('ticketsRemaining').get(function() {
  return this.totalTickets - this.totalSold;
});

// Virtual for is sold out
eventSchema.virtual('isSoldOut').get(function() {
  return this.ticketsRemaining <= 0;
});

// Virtual for minimum price
eventSchema.virtual('minPrice').get(function() {
  if (!this.ticketTypes?.length) return 0;
  return Math.min(...this.ticketTypes.map(type => type.price));
});

// Virtual for maximum price
eventSchema.virtual('maxPrice').get(function() {
  if (!this.ticketTypes?.length) return 0;
  return Math.max(...this.ticketTypes.map(type => type.price));
});

// Virtual for event duration in hours
eventSchema.virtual('duration').get(function() {
  if (!this.dateTime?.start || !this.dateTime?.end) return 0;
  return (this.dateTime.end - this.dateTime.start) / (1000 * 60 * 60);
});

// Virtual for is upcoming
eventSchema.virtual('isUpcoming').get(function() {
  return this.dateTime?.start > new Date();
});

// Virtual for is ongoing
eventSchema.virtual('isOngoing').get(function() {
  const now = new Date();
  return this.dateTime?.start <= now && this.dateTime?.end >= now;
});

// Virtual for is past
eventSchema.virtual('isPast').get(function() {
  return this.dateTime?.end < new Date();
});

// Indexes for better query performance
eventSchema.index({ 'dateTime.start': 1 });
eventSchema.index({ category: 1 });
eventSchema.index({ organizer: 1 });
eventSchema.index({ status: 1 });
eventSchema.index({ visibility: 1 });
eventSchema.index({ 'venue.address.city': 1 });
eventSchema.index({ tags: 1 });

eventSchema.pre('validate', function () {
  const { start, end } = this.dateTime;
  if (start && end && end <= start) {
    this.invalidate('dateTime.end', 'The event must end after it starts');
  }

  if (this.images.length > 0 && !this.images.some((image) => image.isPrimary)) {
    this.images[0].isPrimary = true;
  }
});

module.exports = mongoose.model('Event', eventSchema);
